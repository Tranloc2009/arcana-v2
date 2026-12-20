import crypto from 'node:crypto';
import {
  DEFAULT_PRODUCT_CATALOG,
  getPlanSpec,
  mergeProductCatalog,
  type PlanOverridePatch,
  type ProductPackageId,
  type ProductPackageSpec,
} from '../../src/shared/productCatalog';
import {
  calculateUsagePoints,
  DEFAULT_USAGE_FORMULA_CONFIG,
  estimateReservationPoints,
  findAffordableBudgetModes,
  FIVE_HOUR_WINDOW_MS,
  getQuotaBarSeverity,
  getVietnamWeekBounds,
  WELCOME_READING_TTL_MS,
  type AdminEconomyOverview,
  type EconomyRuntimeConfig,
  type IntelligenceBudgetMode,
  type UsageFormulaConfig,
  type UsageQuotaSnapshot,
  type WelcomePreviewPayload,
} from '../../src/shared/usageEconomy';
import {
  PgEconomyRepository,
  type GlobalBudgetPeriodRecord,
  type PgPoolLike,
} from './pgEconomyRepository';

const RESERVATION_STALE_MS = 95_000; // Auto-release orphaned reservations after crash/restart
const GUEST_SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24h signed guest cookie
const GUEST_IP_WINDOW_MS = 60 * 60 * 1000; // 1h IP rate-limit bucket
const GUEST_IP_MAX_WELCOME_PER_HOUR = 4;

export interface UserSubscriptionRecord {
  userId: string;
  planId: ProductPackageId;
  durationDays: number | null;
  /** Snapshot of granted limits at activation time — protected against mid-cycle retroactive cuts (§15) */
  fiveHourLimit: number;
  weeklyLimit: number;
  activatedAt: string | null;
  expiresAt: string | null;
  welcomeClaimed: boolean;
  welcomeClaimedAt: string | null;
  updatedAt: string;
}

export interface UserUsageWindowRecord {
  userId: string;
  fiveHourWindowStartAt: string | null;
  fiveHourWindowEndAt: string | null;
  fiveHourUsed: number;
  fiveHourReserved: number;
  weeklyKey: string;
  weeklyResetAt: string;
  weeklyUsed: number;
  weeklyReserved: number;
  updatedAt: string;
}

export type QuotaReservationStatus = 'RESERVED' | 'SETTLED' | 'REFUNDED';

export interface QuotaReservationRecord {
  id: string;
  idempotencyKey: string;
  userId: string;
  actionType: 'READING' | 'FOLLOWUP';
  budgetMode: IntelligenceBudgetMode;
  planId: ProductPackageId;
  reservedPoints: number;
  actualPoints: number;
  status: QuotaReservationStatus;
  inputTokens: number;
  outputTokens: number;
  billableReasoningTokens: number;
  weightedTokens: number;
  usageSource: 'provider' | 'estimated';
  formulaVersion: string;
  estimatedCostUsd: number;
  providerModel: string | null;
  errorCode: string | null;
  expiresAt: string;
  createdAt: string;
  settledAt: string | null;
}

export interface GuestSessionRecord {
  id: string;
  tokenHash: string;
  ipHash: string;
  welcomeUsed: boolean;
  welcomeReadingId: string | null;
  createdAt: string;
  expiresAt: string;
}

export interface StoredWelcomeReading {
  id: string;
  guestSessionId: string;
  idempotencyKey?: string | null;
  ownerUserId: string | null;
  question: string;
  spreadType: string;
  cards: WelcomePreviewPayload['cards'];
  fullResponse: Record<string, unknown>;
  preview: WelcomePreviewPayload;
  providerMode: WelcomePreviewPayload['providerMode'];
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  status: 'LOCKED' | 'UNLOCKED' | 'EXPIRED';
  createdAt: string;
  expiresAt: string;
  unlockedAt: string | null;
}

export interface AiCostEventRecord {
  id: string;
  groupKey: 'welcome' | ProductPackageId;
  userId: string | null;
  guestSessionId: string | null;
  budgetMode: IntelligenceBudgetMode | 'welcome';
  succeeded: boolean;
  inputTokens: number;
  outputTokens: number;
  billableReasoningTokens: number;
  usagePoints: number;
  estimatedCostUsd: number;
  usageSource: 'provider' | 'estimated';
  errorCode: string | null;
  createdAt: string;
}

export interface QuotaReserveResult {
  ok: boolean;
  idempotentReplay: boolean;
  reservation?: QuotaReservationRecord;
  quota?: UsageQuotaSnapshot;
  errorCode?:
    | 'QUOTA_EXCEEDED_5H'
    | 'QUOTA_EXCEEDED_WEEKLY'
    | 'QUOTA_INSUFFICIENT_FOR_MODE'
    | 'DUPLICATE_IN_FLIGHT'
    | 'FREE_CLOUD_AI_PAUSED';
  errorVi?: string;
  resetAt?: string | null;
  suggestedModes?: Array<{ mode: IntelligenceBudgetMode; labelVi: string; estimatedPoints: number }>;
}

export interface WelcomeUnlockResult {
  ok: boolean;
  idempotentReplay?: boolean;
  errorCode?:
    | 'WELCOME_NOT_FOUND'
    | 'WELCOME_OWNERSHIP_MISMATCH'
    | 'WELCOME_EXPIRED'
    | 'WELCOME_ALREADY_CLAIMED';
  errorVi?: string;
  reading?: {
    welcomeId: string;
    question: string;
    spreadType: string;
    cards: WelcomePreviewPayload['cards'];
    fullResponse: Record<string, unknown>;
    providerMode: WelcomePreviewPayload['providerMode'];
    unlockedAt: string;
  };
  quota?: UsageQuotaSnapshot;
}

class EconomyMutex {
  private chain: Promise<void> = Promise.resolve();

  async runExclusive<T>(fn: () => Promise<T>): Promise<T> {
    let release!: () => void;
    const next = new Promise<void>((res) => {
      release = res;
    });
    const prev = this.chain;
    this.chain = prev.then(() => next);
    await prev;
    try {
      return await fn();
    } finally {
      release();
    }
  }
}

export class UsageEconomyStore {
  private readonly mutex = new EconomyMutex();
  private readonly guestSigningSecret: string;
  private readonly ephemeralIpSalt = crypto.randomBytes(16).toString('hex');
  private pgRepo: PgEconomyRepository | null = null;

  get backendKind(): 'postgres' | 'memory_dev' {
    return this.pgRepo ? 'postgres' : 'memory_dev';
  }

  private config: EconomyRuntimeConfig = {
    formula: { ...DEFAULT_USAGE_FORMULA_CONFIG },
    planOverrides: {},
    welcomeReadingPaused: false,
    freeCloudAiPaused: false,
    welcomeDailyBudgetUsd: Number(process.env.ARCANA_WELCOME_DAILY_BUDGET_USD ?? 2.0),
    welcomeDailyMaxRequests: Number(process.env.ARCANA_WELCOME_DAILY_MAX_REQUESTS ?? 200),
    estimatedPaymentFeePercent: 1.5,
    updatedAt: new Date().toISOString(),
  };

  private subscriptions = new Map<string, UserSubscriptionRecord>();
  private windows = new Map<string, UserUsageWindowRecord>();
  private reservations = new Map<string, QuotaReservationRecord>();
  private reservationByIdempotency = new Map<string, string>();
  private guestSessions = new Map<string, GuestSessionRecord>();
  private guestByTokenHash = new Map<string, string>();
  private welcomeReadings = new Map<string, StoredWelcomeReading>();
  private welcomeByIdempotency = new Map<string, string>();
  private welcomeInFlightBySession = new Set<string>();
  private guestIpWelcomeTimestamps = new Map<string, number[]>();
  private costEvents: AiCostEventRecord[] = [];
  private totalVisitors = 0;
  private visitedGuestIds = new Set<string>();
  private quotaHitEvents = 0;
  private activeWelcomeConcurrent = 0;
  private readonly maxConcurrentWelcome = Number(process.env.ARCANA_MAX_CONCURRENT_WELCOME ?? 6);

  constructor(options?: { guestSigningSecret?: string; pool?: PgPoolLike | null }) {
    this.guestSigningSecret =
      options?.guestSigningSecret ??
      process.env.ARCANA_GUEST_SIGNING_SECRET?.trim() ??
      crypto.randomBytes(32).toString('hex');
    if (options?.pool) {
      this.pgRepo = new PgEconomyRepository(options.pool);
    }
  }

  /**
   * Attaches PostgreSQL persistence, runs crash recovery for stale `RESERVED` rows,
   * and hydrates subscriptions, 5H/weekly windows, reservations, guest sessions,
   * Welcome Readings, operational cost events, and Global API Budget counters (P1).
   */
  async initializePersistence(
    pool: PgPoolLike | null | undefined,
    nowMs: number = Date.now()
  ): Promise<{
    backend: 'postgres' | 'memory_dev';
    recoveredStaleCount: number;
    globalBudgets: GlobalBudgetPeriodRecord[];
  }> {
    return this.mutex.runExclusive(async () => {
      if (!pool) {
        this.pgRepo = null;
        return { backend: 'memory_dev', recoveredStaleCount: 0, globalBudgets: [] };
      }

      this.pgRepo = new PgEconomyRepository(pool);
      const hydrated = await this.pgRepo.hydrateAll(nowMs);

      if (hydrated.config) {
        this.config = {
          ...this.config,
          ...hydrated.config,
          formula: {
            ...this.config.formula,
            ...(hydrated.config.formula ?? {}),
          },
          planOverrides: {
            ...this.config.planOverrides,
            ...(hydrated.config.planOverrides ?? {}),
          },
        };
      }

      this.subscriptions.clear();
      for (const s of hydrated.subscriptions) {
        this.subscriptions.set(s.userId, s);
      }

      this.windows.clear();
      for (const w of hydrated.windows) {
        this.windows.set(w.userId, w);
      }

      this.reservations.clear();
      this.reservationByIdempotency.clear();
      for (const r of hydrated.reservations) {
        this.reservations.set(r.id, r);
        this.reservationByIdempotency.set(r.idempotencyKey, r.id);
      }

      this.guestSessions.clear();
      this.guestByTokenHash.clear();
      for (const g of hydrated.guestSessions) {
        this.guestSessions.set(g.id, g);
        this.guestByTokenHash.set(g.tokenHash, g.id);
        this.visitedGuestIds.add(g.id);
      }
      this.totalVisitors = Math.max(this.totalVisitors, this.visitedGuestIds.size);

      this.welcomeReadings.clear();
      this.welcomeByIdempotency.clear();
      for (const wr of hydrated.welcomeReadings) {
        this.welcomeReadings.set(wr.id, wr);
        if (wr.idempotencyKey) {
          this.welcomeByIdempotency.set(wr.idempotencyKey, wr.id);
        }
      }

      this.costEvents = [...hydrated.costEvents].reverse();

      return {
        backend: 'postgres',
        recoveredStaleCount: hydrated.recoveredStaleCount,
        globalBudgets: hydrated.globalBudgets,
      };
    });
  }

  // --------------------------------------------------------------------------
  // Runtime Config & Dynamic Catalog (§1, §2, §15)
  // --------------------------------------------------------------------------

  getRuntimeConfig(): EconomyRuntimeConfig {
    return {
      ...this.config,
      formula: { ...this.config.formula },
      planOverrides: structuredClone(this.config.planOverrides),
    };
  }

  getActiveCatalog(): ProductPackageSpec[] {
    return mergeProductCatalog(this.config.planOverrides);
  }

  updateRuntimeConfig(patch: {
    formula?: Partial<UsageFormulaConfig>;
    planOverrides?: Partial<Record<ProductPackageId, PlanOverridePatch>>;
    welcomeReadingPaused?: boolean;
    freeCloudAiPaused?: boolean;
    welcomeDailyBudgetUsd?: number;
    welcomeDailyMaxRequests?: number;
    estimatedPaymentFeePercent?: number;
  }): EconomyRuntimeConfig {
    if (patch.formula) {
      const f = patch.formula;
      if (typeof f.outputWeight === 'number' && f.outputWeight >= 1 && f.outputWeight <= 20) {
        this.config.formula.outputWeight = f.outputWeight;
      }
      if (typeof f.divisor === 'number' && f.divisor >= 10 && f.divisor <= 500) {
        this.config.formula.divisor = f.divisor;
      }
      if (typeof f.reasoningIncludedInOutput === 'boolean') {
        this.config.formula.reasoningIncludedInOutput = f.reasoningIncludedInOutput;
      }
      if (typeof f.inputUsdPer1M === 'number' && f.inputUsdPer1M >= 0) {
        this.config.formula.inputUsdPer1M = f.inputUsdPer1M;
      }
      if (typeof f.outputUsdPer1M === 'number' && f.outputUsdPer1M >= 0) {
        this.config.formula.outputUsdPer1M = f.outputUsdPer1M;
      }
      if (typeof f.version === 'string' && f.version.trim()) {
        this.config.formula.version = f.version.trim();
      }
    }

    if (patch.planOverrides) {
      for (const [planId, override] of Object.entries(patch.planOverrides)) {
        if (!override) continue;
        const pid = planId as ProductPackageId;
        if (!DEFAULT_PRODUCT_CATALOG.some((p) => p.id === pid)) continue;
        this.config.planOverrides[pid] = {
          ...(this.config.planOverrides[pid] ?? {}),
          ...override,
        };
      }
    }

    if (typeof patch.welcomeReadingPaused === 'boolean') {
      this.config.welcomeReadingPaused = patch.welcomeReadingPaused;
    }
    if (typeof patch.freeCloudAiPaused === 'boolean') {
      this.config.freeCloudAiPaused = patch.freeCloudAiPaused;
    }
    if (typeof patch.welcomeDailyBudgetUsd === 'number' && patch.welcomeDailyBudgetUsd >= 0) {
      this.config.welcomeDailyBudgetUsd = patch.welcomeDailyBudgetUsd;
    }
    if (typeof patch.welcomeDailyMaxRequests === 'number' && patch.welcomeDailyMaxRequests >= 0) {
      this.config.welcomeDailyMaxRequests = Math.round(patch.welcomeDailyMaxRequests);
    }
    if (
      typeof patch.estimatedPaymentFeePercent === 'number' &&
      patch.estimatedPaymentFeePercent >= 0 &&
      patch.estimatedPaymentFeePercent <= 10
    ) {
      this.config.estimatedPaymentFeePercent = patch.estimatedPaymentFeePercent;
    }

    this.config.updatedAt = new Date().toISOString();
    if (this.pgRepo) {
      void this.pgRepo.saveConfig(this.config).catch((err) => {
        console.error('[UsageEconomyStore] Failed to persist runtime config:', err);
      });
    }
    return this.getRuntimeConfig();
  }

  // --------------------------------------------------------------------------
  // Plan Resolution & Dual Usage Windows (§3, §11, §14)
  // --------------------------------------------------------------------------

  private ensureSubscriptionLocked(userId: string, nowMs: number): UserSubscriptionRecord {
    const catalog = this.getActiveCatalog();
    const freeSpec = getPlanSpec('arcana_free', catalog)!;
    let sub = this.subscriptions.get(userId);

    if (!sub) {
      sub = {
        userId,
        planId: 'arcana_free',
        durationDays: null,
        fiveHourLimit: freeSpec.fiveHourLimit,
        weeklyLimit: freeSpec.weeklyLimit,
        activatedAt: null,
        expiresAt: null,
        welcomeClaimed: false,
        welcomeClaimedAt: null,
        updatedAt: new Date(nowMs).toISOString(),
      };
      this.subscriptions.set(userId, sub);
      return sub;
    }

    // Automatic downgrade back to FREE on 30-day plan expiry (NO auto-renewal, §14)
    if (sub.planId !== 'arcana_free' && sub.expiresAt && nowMs >= Date.parse(sub.expiresAt)) {
      sub = {
        ...sub,
        planId: 'arcana_free',
        durationDays: null,
        fiveHourLimit: freeSpec.fiveHourLimit,
        weeklyLimit: freeSpec.weeklyLimit,
        activatedAt: null,
        expiresAt: null,
        updatedAt: new Date(nowMs).toISOString(),
      };
      this.subscriptions.set(userId, sub);
      return sub;
    }

    // For FREE plan, reflect live admin-configured FREE limits immediately
    if (sub.planId === 'arcana_free') {
      if (sub.fiveHourLimit !== freeSpec.fiveHourLimit || sub.weeklyLimit !== freeSpec.weeklyLimit) {
        sub = {
          ...sub,
          fiveHourLimit: freeSpec.fiveHourLimit,
          weeklyLimit: freeSpec.weeklyLimit,
          updatedAt: new Date(nowMs).toISOString(),
        };
        this.subscriptions.set(userId, sub);
      }
    }

    return sub;
  }

  private ensureWindowLocked(userId: string, nowMs: number): UserUsageWindowRecord {
    const week = getVietnamWeekBounds(nowMs);
    let win = this.windows.get(userId);
    if (!win) {
      win = {
        userId,
        fiveHourWindowStartAt: null,
        fiveHourWindowEndAt: null,
        fiveHourUsed: 0,
        fiveHourReserved: 0,
        weeklyKey: week.weekKey,
        weeklyResetAt: week.weekEndIso,
        weeklyUsed: 0,
        weeklyReserved: 0,
        updatedAt: new Date(nowMs).toISOString(),
      };
      this.windows.set(userId, win);
      return win;
    }

    let changed = false;

    // 1. Reclaim stale orphaned reservations (e.g. after server crash / restart, §4)
    for (const res of this.reservations.values()) {
      if (res.userId === userId && res.status === 'RESERVED' && nowMs >= Date.parse(res.expiresAt)) {
        res.status = 'REFUNDED';
        res.errorCode = 'STALE_RESERVATION_RECLAIMED';
        res.settledAt = new Date(nowMs).toISOString();
        win.fiveHourReserved = Math.max(0, win.fiveHourReserved - res.reservedPoints);
        win.weeklyReserved = Math.max(0, win.weeklyReserved - res.reservedPoints);
        changed = true;
      }
    }

    // 2. Roll 5-hour window once expired (stays idle until next valid AI usage starts a new window)
    if (win.fiveHourWindowEndAt && nowMs >= Date.parse(win.fiveHourWindowEndAt)) {
      win.fiveHourWindowStartAt = null;
      win.fiveHourWindowEndAt = null;
      win.fiveHourUsed = 0;
      win.fiveHourReserved = 0;
      changed = true;
    }

    // 3. Roll weekly window at Monday 00:00 Asia/Ho_Chi_Minh (no rollover of unused points, §3)
    if (win.weeklyKey !== week.weekKey) {
      win.weeklyKey = week.weekKey;
      win.weeklyResetAt = week.weekEndIso;
      win.weeklyUsed = 0;
      win.weeklyReserved = 0;
      changed = true;
    }

    if (changed) {
      win.updatedAt = new Date(nowMs).toISOString();
      this.windows.set(userId, win);
    }
    return win;
  }

  private buildSnapshotLocked(
    sub: UserSubscriptionRecord,
    win: UserUsageWindowRecord,
    nowMs: number
  ): UsageQuotaSnapshot {
    const catalog = this.getActiveCatalog();
    const spec = getPlanSpec(sub.planId, catalog) ?? DEFAULT_PRODUCT_CATALOG[0];
    const fiveHourConsumed = win.fiveHourUsed + win.fiveHourReserved;
    const fiveHourRemaining = Math.max(0, sub.fiveHourLimit - fiveHourConsumed);
    const fiveHourPercent = Math.min(100, Math.round((fiveHourConsumed / Math.max(1, sub.fiveHourLimit)) * 100));

    const weeklyConsumed = win.weeklyUsed + win.weeklyReserved;
    const weeklyRemaining = Math.max(0, sub.weeklyLimit - weeklyConsumed);
    const weeklyPercent = Math.min(100, Math.round((weeklyConsumed / Math.max(1, sub.weeklyLimit)) * 100));

    const effectiveRemaining = Math.min(fiveHourRemaining, weeklyRemaining);
    const maxPct = Math.max(fiveHourPercent, weeklyPercent);

    return {
      userId: sub.userId,
      planId: sub.planId,
      planCode: spec.code,
      planName: spec.name,
      isPaidActive: sub.planId !== 'arcana_free' && Boolean(sub.expiresAt && nowMs < Date.parse(sub.expiresAt)),
      planActivatedAt: sub.activatedAt,
      planExpiresAt: sub.expiresAt,
      fiveHour: {
        limit: sub.fiveHourLimit,
        used: win.fiveHourUsed,
        reserved: win.fiveHourReserved,
        remaining: fiveHourRemaining,
        percentUsed: fiveHourPercent,
        severity: getQuotaBarSeverity(fiveHourPercent),
        windowStartAt: win.fiveHourWindowStartAt,
        resetAt: win.fiveHourWindowEndAt,
      },
      weekly: {
        limit: sub.weeklyLimit,
        used: win.weeklyUsed,
        reserved: win.weeklyReserved,
        remaining: weeklyRemaining,
        percentUsed: weeklyPercent,
        severity: getQuotaBarSeverity(weeklyPercent),
        windowStartAt: getVietnamWeekBounds(nowMs).weekStartIso,
        resetAt: win.weeklyResetAt,
        weekKey: win.weeklyKey,
      },
      effectiveRemaining,
      nearLimit: maxPct >= 75 && effectiveRemaining > 0,
      exhausted: effectiveRemaining < this.config.formula.minPointsPerCall,
      welcomeClaimed: sub.welcomeClaimed,
      formulaVersion: this.config.formula.version,
      updatedAt: new Date(nowMs).toISOString(),
    };
  }

  async getQuotaSnapshot(userId: string, nowMs: number = Date.now()): Promise<UsageQuotaSnapshot> {
    return this.mutex.runExclusive(async () => {
      const sub = this.ensureSubscriptionLocked(userId, nowMs);
      const win = this.ensureWindowLocked(userId, nowMs);
      return this.buildSnapshotLocked(sub, win, nowMs);
    });
  }

  /**
   * Checks subscription overlap policy BEFORE creating a PayOS order (§14):
   * - Rejects duplicate same-tier or lower-tier purchase while a paid plan is active
   *   (prevents accidental double-billing & quota-reset exploits).
   * - Allows upgrading strictly to a higher tier (raises quota ceiling immediately while
   *   PRESERVING already-used points in the current 5H & Weekly windows).
   */
  async checkPurchaseEligibility(
    userId: string,
    targetPackageId: ProductPackageId,
    nowMs: number = Date.now()
  ): Promise<{ ok: true; pkg: ProductPackageSpec; isUpgrade: boolean } | { ok: false; errorVi: string; errorCode: string }> {
    return this.mutex.runExclusive(async () => {
      const catalog = this.getActiveCatalog();
      const target = getPlanSpec(targetPackageId, catalog);
      if (!target || !target.purchasable || target.priceVnd <= 0 || !target.durationDays) {
        return {
          ok: false,
          errorCode: 'INVALID_PLAN',
          errorVi: 'Gói dịch vụ không hợp lệ hoặc không hỗ trợ mua trực tiếp.',
        };
      }

      const sub = this.ensureSubscriptionLocked(userId, nowMs);
      if (sub.planId !== 'arcana_free' && sub.expiresAt && nowMs < Date.parse(sub.expiresAt)) {
        const current = getPlanSpec(sub.planId, catalog);
        if (current && target.tierRank <= current.tierRank) {
          return {
            ok: false,
            errorCode: 'SUBSCRIPTION_ACTIVE_CONFLICT',
            errorVi:
              target.id === current.id
                ? `Bạn đang dùng ${current.name} (còn hiệu lực đến ${sub.expiresAt.slice(0, 10)}). Hệ thống không bán chồng cùng một gói khi gói hiện tại chưa hết hạn.`
                : `Bạn đang dùng gói cao hơn (${current.name}). Không thể hạ gói khi thời hạn 30 ngày hiện tại chưa kết thúc.`,
          };
        }
        return { ok: true, pkg: target, isUpgrade: true };
      }

      return { ok: true, pkg: target, isUpgrade: false };
    });
  }

  /**
   * Activates a verified 30-day paid plan AFTER PayOS webhook signature verification (§14).
   * CRITICAL INVARIANT:
   * - Preserves `fiveHourUsed`, `fiveHourReserved`, `weeklyUsed`, `weeklyReserved` in active windows!
   * - NEVER resets usage to zero on purchase/upgrade (prevents infinite quota reset abuse).
   */
  async activatePaidPlanAtomic(params: {
    claimPayment?: (client: import('./pgEconomyRepository').PgClientLike) => Promise<void>;
    userId: string;
    packageId: ProductPackageId;
    durationDays?: number;
    fiveHourLimitSnapshot?: number;
    weeklyLimitSnapshot?: number;
    nowMs?: number;
  }): Promise<UsageQuotaSnapshot> {
    return this.mutex.runExclusive(async () => {
      const nowMs = params.nowMs ?? Date.now();
      const catalog = this.getActiveCatalog();
      const spec = getPlanSpec(params.packageId, catalog);
      if (!spec || spec.id === 'arcana_free') {
        throw new Error(`Invalid paid packageId: ${params.packageId}`);
      }

      const currentSub = this.ensureSubscriptionLocked(params.userId, nowMs);
      const win = this.ensureWindowLocked(params.userId, nowMs);

      const durationDays = params.durationDays ?? spec.durationDays ?? 30;
      const fiveHourLimit = params.fiveHourLimitSnapshot ?? spec.fiveHourLimit;
      const weeklyLimit = params.weeklyLimitSnapshot ?? spec.weeklyLimit;

      const updatedSub: UserSubscriptionRecord = {
        ...currentSub,
        planId: spec.id,
        durationDays,
        fiveHourLimit,
        weeklyLimit,
        activatedAt: new Date(nowMs).toISOString(),
        expiresAt: new Date(nowMs + durationDays * 24 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date(nowMs).toISOString(),
      };
      if (params.claimPayment && !this.pgRepo) throw Error('Persistent payment storage required');
      if (this.pgRepo) {
        await this.pgRepo.saveSubscriptionAndWindow(updatedSub, win, params.claimPayment);
      }
      this.subscriptions.set(params.userId, updatedSub);

      // Usage window `win` is intentionally untouched so already-consumed points remain counted!
      return this.buildSnapshotLocked(updatedSub, win, nowMs);
    });
  }

  // --------------------------------------------------------------------------
  // Atomic Quota Reservation -> Settlement / Refund (§2, §3, §4, §5)
  // --------------------------------------------------------------------------

  async reserveQuotaAtomic(params: {
    userId: string;
    idempotencyKey: string;
    actionType: 'READING' | 'FOLLOWUP';
    budgetMode: IntelligenceBudgetMode;
    questionChars: number;
    cardCount: number;
    historyChars?: number;
    overrideReservePoints?: number;
    nowMs?: number;
  }): Promise<QuotaReserveResult> {
    return this.mutex.runExclusive(async () => {
      const nowMs = params.nowMs ?? Date.now();
      const sub = this.ensureSubscriptionLocked(params.userId, nowMs);
      const win = this.ensureWindowLocked(params.userId, nowMs);

      // Idempotency guard (blocks double-click & replay double-charging, §4)
      const existingId = this.reservationByIdempotency.get(params.idempotencyKey);
      if (existingId) {
        const existing = this.reservations.get(existingId);
        if (existing) {
          if (existing.status === 'RESERVED') {
            return {
              ok: false,
              idempotentReplay: true,
              reservation: existing,
              quota: this.buildSnapshotLocked(sub, win, nowMs),
              errorCode: 'DUPLICATE_IN_FLIGHT',
              errorVi: 'Yêu cầu luận giải này đang được xử lý. Vui lòng chờ trong giây lát.',
            };
          }
          return {
            ok: true,
            idempotentReplay: true,
            reservation: existing,
            quota: this.buildSnapshotLocked(sub, win, nowMs),
          };
        }
      }

      // Admin pause toggle for Free Cloud AI (§15)
      if (sub.planId === 'arcana_free' && this.config.freeCloudAiPaused) {
        return {
          ok: false,
          idempotentReplay: false,
          quota: this.buildSnapshotLocked(sub, win, nowMs),
          errorCode: 'FREE_CLOUD_AI_PAUSED',
          errorVi:
            'Hybrid AI miễn phí đang tạm dừng bảo trì ngân sách. Bạn vẫn có thể dùng Tarot Offline không giới hạn hoặc nâng cấp gói.',
        };
      }

      const estimate = estimateReservationPoints(
        {
          mode: params.budgetMode,
          questionChars: params.questionChars,
          cardCount: params.cardCount,
          historyChars: params.historyChars,
          isFollowUp: params.actionType === 'FOLLOWUP',
        },
        this.config.formula
      );
      const reservedPoints =
        typeof params.overrideReservePoints === 'number' && params.overrideReservePoints > 0
          ? Math.round(params.overrideReservePoints)
          : estimate.usagePoints;

      const fiveHourRem = Math.max(0, sub.fiveHourLimit - (win.fiveHourUsed + win.fiveHourReserved));
      const weeklyRem = Math.max(0, sub.weeklyLimit - (win.weeklyUsed + win.weeklyReserved));
      const effectiveRem = Math.min(fiveHourRem, weeklyRem);

      if (fiveHourRem < reservedPoints || weeklyRem < reservedPoints) {
        this.quotaHitEvents += 1;
        const suggestedModes = findAffordableBudgetModes(
          effectiveRem,
          {
            questionChars: params.questionChars,
            cardCount: params.cardCount,
            historyChars: params.historyChars,
            isFollowUp: params.actionType === 'FOLLOWUP',
          },
          this.config.formula
        ).filter((m) => m.mode !== params.budgetMode);

        const limitedByWeekly = weeklyRem < reservedPoints && weeklyRem <= fiveHourRem;
        const resetAt = limitedByWeekly ? win.weeklyResetAt : win.fiveHourWindowEndAt;

        if (suggestedModes.length > 0) {
          return {
            ok: false,
            idempotentReplay: false,
            quota: this.buildSnapshotLocked(sub, win, nowMs),
            errorCode: 'QUOTA_INSUFFICIENT_FOR_MODE',
            errorVi: `Quota hiện tại (còn ${effectiveRem} điểm) chưa đủ cho chế độ "${params.budgetMode === 'deep' ? 'Chuyên sâu' : 'Cân bằng'}". Bạn có thể chọn mức nhẹ hơn hoặc dùng Tarot Offline miễn phí.`,
            resetAt,
            suggestedModes,
          };
        }

        return {
          ok: false,
          idempotentReplay: false,
          quota: this.buildSnapshotLocked(sub, win, nowMs),
          errorCode: limitedByWeekly ? 'QUOTA_EXCEEDED_WEEKLY' : 'QUOTA_EXCEEDED_5H',
          errorVi: limitedByWeekly
            ? 'Bạn đã dùng hết giới hạn tuần này. Bạn có thể chờ lịch reset thứ Hai 00:00 (ICT), tiếp tục Tarot Offline miễn phí, hoặc xem các gói nâng cấp.'
            : 'Bạn đã dùng hết giới hạn phiên 5 giờ hiện tại. Bạn có thể chờ cửa sổ 5 giờ reset, tiếp tục Tarot Offline miễn phí, hoặc xem các gói nâng cấp.',
          resetAt,
          suggestedModes: [],
        };
      }

      // Start 5-hour rolling window on FIRST valid AI usage after prior window ended (§3)
      if (!win.fiveHourWindowStartAt || !win.fiveHourWindowEndAt) {
        win.fiveHourWindowStartAt = new Date(nowMs).toISOString();
        win.fiveHourWindowEndAt = new Date(nowMs + FIVE_HOUR_WINDOW_MS).toISOString();
      }

      win.fiveHourReserved += reservedPoints;
      win.weeklyReserved += reservedPoints;
      win.updatedAt = new Date(nowMs).toISOString();
      this.windows.set(params.userId, win);

      const record: QuotaReservationRecord = {
        id: crypto.randomUUID(),
        idempotencyKey: params.idempotencyKey,
        userId: params.userId,
        actionType: params.actionType,
        budgetMode: params.budgetMode,
        planId: sub.planId,
        reservedPoints,
        actualPoints: 0,
        status: 'RESERVED',
        inputTokens: 0,
        outputTokens: 0,
        billableReasoningTokens: 0,
        weightedTokens: 0,
        usageSource: 'estimated',
        formulaVersion: this.config.formula.version,
        estimatedCostUsd: 0,
        providerModel: null,
        errorCode: null,
        expiresAt: new Date(nowMs + RESERVATION_STALE_MS).toISOString(),
        createdAt: new Date(nowMs).toISOString(),
        settledAt: null,
      };

      this.reservations.set(record.id, record);
      this.reservationByIdempotency.set(params.idempotencyKey, record.id);
      if (this.pgRepo) {
        await this.pgRepo.persistReservationTx({ sub, win, reservation: record });
      }

      return {
        ok: true,
        idempotentReplay: false,
        reservation: record,
        quota: this.buildSnapshotLocked(sub, win, nowMs),
      };
    });
  }

  async settleQuotaAtomic(params: {
    reservationId: string;
    providerModel?: string | null;
    inputTokens?: number | null;
    outputTokens?: number | null;
    billableReasoningTokens?: number | null;
    reasoningAlreadyInOutput?: boolean;
    fallbackPromptChars?: number;
    fallbackResponseChars?: number;
    nowMs?: number;
  }): Promise<{
    reservation: QuotaReservationRecord | null;
    quota: UsageQuotaSnapshot | null;
    refundedExcessPoints: number;
  }> {
    return this.mutex.runExclusive(async () => {
      const nowMs = params.nowMs ?? Date.now();
      const res = this.reservations.get(params.reservationId);
      if (!res || res.status !== 'RESERVED') {
        const sub = res ? this.ensureSubscriptionLocked(res.userId, nowMs) : null;
        const win = res ? this.ensureWindowLocked(res.userId, nowMs) : null;
        return {
          reservation: res ?? null,
          quota: sub && win ? this.buildSnapshotLocked(sub, win, nowMs) : null,
          refundedExcessPoints: 0,
        };
      }

      const sub = this.ensureSubscriptionLocked(res.userId, nowMs);
      const win = this.ensureWindowLocked(res.userId, nowMs);

      const calc = calculateUsagePoints(
        {
          inputTokens: params.inputTokens,
          outputTokens: params.outputTokens,
          billableReasoningTokens: params.billableReasoningTokens,
          reasoningAlreadyInOutput: params.reasoningAlreadyInOutput,
          fallbackPromptChars: params.fallbackPromptChars,
          fallbackResponseChars: params.fallbackResponseChars,
        },
        this.config.formula
      );

      // Release reservation first, then apply actual points clamped so quota NEVER goes negative (§4)
      win.fiveHourReserved = Math.max(0, win.fiveHourReserved - res.reservedPoints);
      win.weeklyReserved = Math.max(0, win.weeklyReserved - res.reservedPoints);

      const maxChargeable5h = Math.max(0, sub.fiveHourLimit - win.fiveHourUsed);
      const maxChargeableWeekly = Math.max(0, sub.weeklyLimit - win.weeklyUsed);
      const settledPoints = Math.min(calc.usagePoints, maxChargeable5h, maxChargeableWeekly);

      win.fiveHourUsed += settledPoints;
      win.weeklyUsed += settledPoints;
      win.updatedAt = new Date(nowMs).toISOString();
      this.windows.set(res.userId, win);

      const refundedExcessPoints = Math.max(0, res.reservedPoints - settledPoints);

      res.status = 'SETTLED';
      res.actualPoints = settledPoints;
      res.inputTokens = calc.inputTokens;
      res.outputTokens = calc.outputTokens;
      res.billableReasoningTokens = calc.billableReasoningTokens;
      res.weightedTokens = calc.weightedTokens;
      res.usageSource = calc.usageSource;
      res.formulaVersion = calc.formulaVersion;
      res.estimatedCostUsd = calc.estimatedCostUsd;
      res.providerModel = params.providerModel ?? null;
      res.settledAt = new Date(nowMs).toISOString();
      this.reservations.set(res.id, res);

      const nowIso = new Date(nowMs).toISOString();
      const costEvent: AiCostEventRecord = {
        id: crypto.randomUUID(),
        groupKey: res.planId,
        userId: res.userId,
        guestSessionId: null,
        budgetMode: res.budgetMode,
        succeeded: true,
        inputTokens: calc.inputTokens,
        outputTokens: calc.outputTokens,
        billableReasoningTokens: calc.billableReasoningTokens,
        usagePoints: settledPoints,
        estimatedCostUsd: calc.estimatedCostUsd,
        usageSource: calc.usageSource,
        errorCode: null,
        createdAt: nowIso,
      };
      this.costEvents.push(costEvent);

      if (this.pgRepo) {
        await this.pgRepo.persistSettlementOrRefundTx({
          reservation: res,
          win,
          costEvent,
          nowIso,
        });
      }

      return {
        reservation: res,
        quota: this.buildSnapshotLocked(sub, win, nowMs),
        refundedExcessPoints,
      };
    });
  }

  /**
   * Full user quota refund on provider error / invalid / truncated response,
   * while STILL accounting actual provider USD spend in operational telemetry (§4)!
   */
  async refundQuotaAtomic(params: {
    reservationId: string;
    errorCode: string;
    providerInputTokens?: number | null;
    providerOutputTokens?: number | null;
    nowMs?: number;
  }): Promise<{ reservation: QuotaReservationRecord | null; quota: UsageQuotaSnapshot | null }> {
    return this.mutex.runExclusive(async () => {
      const nowMs = params.nowMs ?? Date.now();
      const res = this.reservations.get(params.reservationId);
      if (!res || res.status !== 'RESERVED') {
        const sub = res ? this.ensureSubscriptionLocked(res.userId, nowMs) : null;
        const win = res ? this.ensureWindowLocked(res.userId, nowMs) : null;
        return {
          reservation: res ?? null,
          quota: sub && win ? this.buildSnapshotLocked(sub, win, nowMs) : null,
        };
      }

      const sub = this.ensureSubscriptionLocked(res.userId, nowMs);
      const win = this.ensureWindowLocked(res.userId, nowMs);

      win.fiveHourReserved = Math.max(0, win.fiveHourReserved - res.reservedPoints);
      win.weeklyReserved = Math.max(0, win.weeklyReserved - res.reservedPoints);

      // If this was the only request that opened an empty 5H window and it failed before any usage,
      // clear the unused window start so the user doesn't lose 5-hour clock time on a failed API call.
      if (win.fiveHourUsed === 0 && win.fiveHourReserved === 0) {
        win.fiveHourWindowStartAt = null;
        win.fiveHourWindowEndAt = null;
      }

      win.updatedAt = new Date(nowMs).toISOString();
      this.windows.set(res.userId, win);

      // Record actual operational cost if provider billed tokens despite failure/truncation (§4)
      let failedCostUsd = 0;
      const billedIn = Math.max(0, Math.round(params.providerInputTokens ?? 0));
      const billedOut = Math.max(0, Math.round(params.providerOutputTokens ?? 0));
      if (billedIn > 0 || billedOut > 0) {
        const costCalc = calculateUsagePoints(
          { inputTokens: billedIn, outputTokens: billedOut },
          this.config.formula
        );
        failedCostUsd = costCalc.estimatedCostUsd;
      }

      res.status = 'REFUNDED';
      res.actualPoints = 0;
      res.inputTokens = billedIn;
      res.outputTokens = billedOut;
      res.estimatedCostUsd = failedCostUsd;
      res.errorCode = params.errorCode;
      res.settledAt = new Date(nowMs).toISOString();
      this.reservations.set(res.id, res);

      const nowIso = new Date(nowMs).toISOString();
      const costEvent: AiCostEventRecord = {
        id: crypto.randomUUID(),
        groupKey: res.planId,
        userId: res.userId,
        guestSessionId: null,
        budgetMode: res.budgetMode,
        succeeded: false,
        inputTokens: billedIn,
        outputTokens: billedOut,
        billableReasoningTokens: 0,
        usagePoints: 0,
        estimatedCostUsd: failedCostUsd,
        usageSource: billedIn > 0 || billedOut > 0 ? 'provider' : 'estimated',
        errorCode: params.errorCode,
        createdAt: nowIso,
      };
      this.costEvents.push(costEvent);

      if (this.pgRepo) {
        await this.pgRepo.persistSettlementOrRefundTx({
          reservation: res,
          win,
          costEvent,
          nowIso,
        });
      }

      return {
        reservation: res,
        quota: this.buildSnapshotLocked(sub, win, nowMs),
      };
    });
  }

  async listUserUsageEvents(userId: string, limit = 25): Promise<QuotaReservationRecord[]> {
    return Array.from(this.reservations.values())
      .filter((r) => r.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  }

  // --------------------------------------------------------------------------
  // Signed Guest Sessions & Welcome Reading Engine (§6–§10)
  // --------------------------------------------------------------------------

  private hashGuestToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  private hashGuestIp(ip: string): string {
    return crypto
      .createHmac('sha256', this.ephemeralIpSalt)
      .update(ip || 'unknown')
      .digest('hex')
      .slice(0, 20);
  }

  signGuestCookieValue(rawToken: string): string {
    const sig = crypto
      .createHmac('sha256', this.guestSigningSecret)
      .update(rawToken)
      .digest('base64url');
    return `${rawToken}.${sig}`;
  }

  verifyGuestCookieValue(cookieValue: string | undefined): string | null {
    if (!cookieValue || typeof cookieValue !== 'string') return null;
    const dotIdx = cookieValue.lastIndexOf('.');
    if (dotIdx <= 10) return null;
    const rawToken = cookieValue.slice(0, dotIdx);
    const providedSig = cookieValue.slice(dotIdx + 1);
    const expectedSig = crypto
      .createHmac('sha256', this.guestSigningSecret)
      .update(rawToken)
      .digest('base64url');
    const a = Buffer.from(providedSig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    return rawToken;
  }

  async createOrResolveGuestSession(params: {
    signedCookieValue?: string;
    clientIp: string;
    nowMs?: number;
  }): Promise<{ session: GuestSessionRecord; rawCookieValue: string; isNew: boolean }> {
    return this.mutex.runExclusive(async () => {
      const nowMs = params.nowMs ?? Date.now();
      const verifiedToken = this.verifyGuestCookieValue(params.signedCookieValue);
      if (verifiedToken) {
        const existingId = this.guestByTokenHash.get(this.hashGuestToken(verifiedToken));
        const existing = existingId ? this.guestSessions.get(existingId) : undefined;
        if (existing && nowMs < Date.parse(existing.expiresAt)) {
          return {
            session: existing,
            rawCookieValue: params.signedCookieValue!,
            isNew: false,
          };
        }
      }

      const rawToken = crypto.randomBytes(32).toString('base64url');
      const tokenHash = this.hashGuestToken(rawToken);
      const session: GuestSessionRecord = {
        id: crypto.randomUUID(),
        tokenHash,
        ipHash: this.hashGuestIp(params.clientIp),
        welcomeUsed: false,
        welcomeReadingId: null,
        createdAt: new Date(nowMs).toISOString(),
        expiresAt: new Date(nowMs + GUEST_SESSION_TTL_MS).toISOString(),
      };
      this.guestSessions.set(session.id, session);
      this.guestByTokenHash.set(tokenHash, session.id);

      if (!this.visitedGuestIds.has(session.id)) {
        this.visitedGuestIds.add(session.id);
        this.totalVisitors += 1;
      }
      if (this.pgRepo) {
        await this.pgRepo.saveGuestSession(session);
      }

      return {
        session,
        rawCookieValue: this.signGuestCookieValue(rawToken),
        isNew: true,
      };
    });
  }

  /**
   * Anti-abuse & budget gate BEFORE generating a guest WELCOME_PREMIUM_READING (§10).
   */
  async acquireWelcomeSlot(params: {
    guestSessionId: string;
    clientIp: string;
    idempotencyKey?: string;
    nowMs?: number;
  }): Promise<
    | { ok: true; replayReading?: StoredWelcomeReading; release: () => void }
    | {
        ok: false;
        errorCode:
          | 'WELCOME_PAUSED'
          | 'WELCOME_BUDGET_EXHAUSTED'
          | 'WELCOME_SESSION_LIMIT'
          | 'WELCOME_IP_RATE_LIMITED'
          | 'WELCOME_CONCURRENT_LIMIT'
          | 'WELCOME_DUPLICATE_IN_FLIGHT';
        errorVi: string;
        allowOfflineFallback: boolean;
        challengeRequired?: boolean;
      }
  > {
    return this.mutex.runExclusive(async () => {
      const nowMs = params.nowMs ?? Date.now();

      // 1. Idempotency replay returns already-generated preview without calling AI again!
      if (params.idempotencyKey) {
        const existingWelcomeId = this.welcomeByIdempotency.get(params.idempotencyKey);
        if (existingWelcomeId) {
          const existing = this.welcomeReadings.get(existingWelcomeId);
          if (existing && existing.guestSessionId === params.guestSessionId && nowMs < Date.parse(existing.expiresAt)) {
            return { ok: true, replayReading: existing, release: () => {} };
          }
        }
      }

      const session = this.guestSessions.get(params.guestSessionId);
      if (!session) {
        return {
          ok: false,
          errorCode: 'WELCOME_SESSION_LIMIT',
          errorVi: 'Phiên trải nghiệm khách không hợp lệ. Vui lòng tải lại trang hoặc chọn chế độ Offline miễn phí.',
          allowOfflineFallback: true,
        };
      }

      // 2. Per-session limit: if this guest already generated a Welcome Reading, return it if valid or block duplicate spend
      if (session.welcomeUsed && session.welcomeReadingId) {
        const existing = this.welcomeReadings.get(session.welcomeReadingId);
        if (existing && nowMs < Date.parse(existing.expiresAt) && existing.status === 'LOCKED') {
          return { ok: true, replayReading: existing, release: () => {} };
        }
        return {
          ok: false,
          errorCode: 'WELCOME_SESSION_LIMIT',
          errorVi:
            'Bạn đã dùng quyền xem trước Welcome Reading của phiên này. Đăng nhập miễn phí để nhận 150 điểm/5 giờ và 200 điểm/tuần, hoặc tiếp tục Tarot Offline.',
          allowOfflineFallback: true,
        };
      }

      if (this.welcomeInFlightBySession.has(params.guestSessionId)) {
        return {
          ok: false,
          errorCode: 'WELCOME_DUPLICATE_IN_FLIGHT',
          errorVi: 'Trải bài Welcome Reading của bạn đang được xử lý. Vui lòng chờ trong giây lát.',
          allowOfflineFallback: false,
        };
      }

      // 3. Admin pause toggle (§15)
      if (this.config.welcomeReadingPaused) {
        return {
          ok: false,
          errorCode: 'WELCOME_PAUSED',
          errorVi:
            'Trải nghiệm xem trước AI đang tạm nghỉ. Bạn có thể dùng Tarot Offline miễn phí ngay lập tức hoặc đăng nhập để dùng gói Free.',
          allowOfflineFallback: true,
        };
      }

      // 4. Global Welcome Reading daily budget & request cap (§7, §10)
      const dayKey = new Date(nowMs).toISOString().slice(0, 10);
      const todayWelcomeEvents = this.costEvents.filter(
        (e) => e.groupKey === 'welcome' && e.createdAt.slice(0, 10) === dayKey
      );
      const todayWelcomeUsd = todayWelcomeEvents.reduce((acc, e) => acc + e.estimatedCostUsd, 0);
      if (
        todayWelcomeEvents.length >= this.config.welcomeDailyMaxRequests ||
        todayWelcomeUsd >= this.config.welcomeDailyBudgetUsd
      ) {
        return {
          ok: false,
          errorCode: 'WELCOME_BUDGET_EXHAUSTED',
          errorVi:
            'Ngân sách trải nghiệm Welcome AI hôm nay đã đạt giới hạn an toàn. Hệ thống chuyển sang Tarot Offline miễn phí để bạn vẫn đọc bài trọn vẹn.',
          allowOfflineFallback: true,
        };
      }

      // 5. IP rate limit & anti-spam challenge trigger (§10, no invasive fingerprinting)
      const ipHash = this.hashGuestIp(params.clientIp);
      const hits = (this.guestIpWelcomeTimestamps.get(ipHash) ?? []).filter(
        (ts) => nowMs - ts < GUEST_IP_WINDOW_MS
      );
      if (hits.length >= GUEST_IP_MAX_WELCOME_PER_HOUR) {
        return {
          ok: false,
          errorCode: 'WELCOME_IP_RATE_LIMITED',
          errorVi:
            'Phát hiện quá nhiều yêu cầu xem thử từ cùng kết nối mạng trong thời gian ngắn. Vui lòng đăng nhập miễn phí hoặc tiếp tục với Tarot Offline.',
          allowOfflineFallback: true,
          challengeRequired: true,
        };
      }

      // 6. Concurrency limit
      if (this.activeWelcomeConcurrent >= this.maxConcurrentWelcome) {
        return {
          ok: false,
          errorCode: 'WELCOME_CONCURRENT_LIMIT',
          errorVi: 'Hệ thống xem trước AI đang có nhiều lượt cùng lúc. Bạn có thể thử lại sau ít giây hoặc chọn Tarot Offline.',
          allowOfflineFallback: true,
        };
      }

      this.welcomeInFlightBySession.add(params.guestSessionId);
      this.activeWelcomeConcurrent += 1;
      hits.push(nowMs);
      this.guestIpWelcomeTimestamps.set(ipHash, hits);

      let released = false;
      const release = () => {
        if (released) return;
        released = true;
        this.welcomeInFlightBySession.delete(params.guestSessionId);
        this.activeWelcomeConcurrent = Math.max(0, this.activeWelcomeConcurrent - 1);
      };

      return { ok: true, release };
    });
  }

  async storeWelcomeReading(params: {
    guestSessionId: string;
    idempotencyKey?: string;
    question: string;
    spreadType: string;
    cards: WelcomePreviewPayload['cards'];
    fullResponse: Record<string, unknown>;
    preview: Omit<WelcomePreviewPayload, 'welcomeId' | 'expiresAt'>;
    inputTokens: number;
    outputTokens: number;
    usageSource: 'provider' | 'estimated';
    ttlMs?: number;
    nowMs?: number;
  }): Promise<StoredWelcomeReading> {
    return this.mutex.runExclusive(async () => {
      const nowMs = params.nowMs ?? Date.now();
      const welcomeId = crypto.randomUUID();
      const expiresAt = new Date(nowMs + (params.ttlMs ?? WELCOME_READING_TTL_MS)).toISOString();

      const calc = calculateUsagePoints(
        {
          inputTokens: params.inputTokens,
          outputTokens: params.outputTokens,
        },
        this.config.formula
      );

      const previewPayload: WelcomePreviewPayload = {
        ...params.preview,
        welcomeId,
        expiresAt,
      };

      const stored: StoredWelcomeReading = {
        id: welcomeId,
        guestSessionId: params.guestSessionId,
        idempotencyKey: params.idempotencyKey ?? null,
        ownerUserId: null,
        question: params.question,
        spreadType: params.spreadType,
        cards: params.cards,
        fullResponse: params.fullResponse,
        preview: previewPayload,
        providerMode: params.preview.providerMode,
        inputTokens: calc.inputTokens,
        outputTokens: calc.outputTokens,
        estimatedCostUsd: params.preview.providerMode === 'deepseek_ckey_live' ? calc.estimatedCostUsd : 0,
        status: 'LOCKED',
        createdAt: new Date(nowMs).toISOString(),
        expiresAt,
        unlockedAt: null,
      };

      this.welcomeReadings.set(welcomeId, stored);
      if (params.idempotencyKey) {
        this.welcomeByIdempotency.set(params.idempotencyKey, welcomeId);
      }

      const session = this.guestSessions.get(params.guestSessionId);
      if (session) {
        session.welcomeUsed = true;
        session.welcomeReadingId = welcomeId;
        this.guestSessions.set(session.id, session);
      }

      const costEvent: AiCostEventRecord = {
        id: crypto.randomUUID(),
        groupKey: 'welcome',
        userId: null,
        guestSessionId: params.guestSessionId,
        budgetMode: 'welcome',
        succeeded: true,
        inputTokens: calc.inputTokens,
        outputTokens: calc.outputTokens,
        billableReasoningTokens: calc.billableReasoningTokens,
        usagePoints: 0, // Welcome reading never deducts user Free quota (§9)
        estimatedCostUsd: stored.estimatedCostUsd,
        usageSource: params.usageSource,
        errorCode: null,
        createdAt: new Date(nowMs).toISOString(),
      };
      this.costEvents.push(costEvent);

      if (this.pgRepo && session) {
        await this.pgRepo.persistWelcomeReadingTx({
          session,
          reading: stored,
          costEvent,
        });
      }

      return stored;
    });
  }

  /**
   * Unlocks a stored Welcome Reading AFTER user authentication with ZERO extra AI API calls
   * and ZERO Free quota deduction (§9):
   * - Strictly verifies `guestSessionId` ownership (blocks cross-guest/IDOR theft!)
   * - Enforces 60-minute TTL on unclaimed guest readings
   * - Enforces max 1 Welcome Reading per user account (idempotent for same welcomeId)
   */
  async unlockWelcomeReadingForUser(params: {
    welcomeId: string;
    userId: string;
    guestSessionId: string | null;
    nowMs?: number;
  }): Promise<WelcomeUnlockResult> {
    return this.mutex.runExclusive(async () => {
      const nowMs = params.nowMs ?? Date.now();
      const stored = this.welcomeReadings.get(params.welcomeId);
      if (!stored) {
        return {
          ok: false,
          errorCode: 'WELCOME_NOT_FOUND',
          errorVi: 'Không tìm thấy trải bài xem trước này hoặc phiên đã hết hạn.',
        };
      }

      // Idempotent unlock if this user ALREADY owns and unlocked this exact welcomeId
      if (stored.ownerUserId === params.userId && stored.status === 'UNLOCKED') {
        const sub = this.ensureSubscriptionLocked(params.userId, nowMs);
        const win = this.ensureWindowLocked(params.userId, nowMs);
        return {
          ok: true,
          idempotentReplay: true,
          reading: {
            welcomeId: stored.id,
            question: stored.question,
            spreadType: stored.spreadType,
            cards: stored.cards,
            fullResponse: stored.fullResponse,
            providerMode: stored.providerMode,
            unlockedAt: stored.unlockedAt ?? new Date(nowMs).toISOString(),
          },
          quota: this.buildSnapshotLocked(sub, win, nowMs),
        };
      }

      // Cross-account / Cross-guest theft guard (§9, §17)
      if (stored.ownerUserId && stored.ownerUserId !== params.userId) {
        return {
          ok: false,
          errorCode: 'WELCOME_OWNERSHIP_MISMATCH',
          errorVi: 'Trải bài này thuộc về tài khoản khác và không thể mở khóa.',
        };
      }
      if (!params.guestSessionId || stored.guestSessionId !== params.guestSessionId) {
        return {
          ok: false,
          errorCode: 'WELCOME_OWNERSHIP_MISMATCH',
          errorVi: 'Không xác minh được quyền sở hữu phiên khách cho trải bài này.',
        };
      }

      // Enforce 60-min guest TTL on unclaimed readings (§9)
      if (nowMs >= Date.parse(stored.expiresAt)) {
        stored.status = 'EXPIRED';
        this.welcomeReadings.set(stored.id, stored);
        return {
          ok: false,
          errorCode: 'WELCOME_EXPIRED',
          errorVi: 'Trải bài xem trước đã hết hạn sau 60 phút. Bạn có thể rút trải bài mới với quota miễn phí.',
        };
      }

      // Enforce max 1 Welcome Reading per user account (§10)
      const sub = this.ensureSubscriptionLocked(params.userId, nowMs);
      const win = this.ensureWindowLocked(params.userId, nowMs);
      if (sub.welcomeClaimed) {
        return {
          ok: false,
          errorCode: 'WELCOME_ALREADY_CLAIMED',
          errorVi:
            'Tài khoản này đã sử dụng quyền Welcome Reading trước đó. Bạn có thể tiếp tục với quota 5 giờ & tuần hiện có.',
        };
      }

      const unlockedAt = new Date(nowMs).toISOString();
      stored.ownerUserId = params.userId;
      stored.status = 'UNLOCKED';
      stored.unlockedAt = unlockedAt;
      this.welcomeReadings.set(stored.id, stored);

      sub.welcomeClaimed = true;
      sub.welcomeClaimedAt = unlockedAt;
      sub.updatedAt = unlockedAt;
      this.subscriptions.set(params.userId, sub);

      if (this.pgRepo) {
        await this.pgRepo.persistWelcomeUnlockTx({ reading: stored, sub });
      }

      // Zero Free quota deducted (`win` completely unchanged!) and ZERO extra DeepSeek call!
      return {
        ok: true,
        idempotentReplay: false,
        reading: {
          welcomeId: stored.id,
          question: stored.question,
          spreadType: stored.spreadType,
          cards: stored.cards,
          fullResponse: stored.fullResponse,
          providerMode: stored.providerMode,
          unlockedAt,
        },
        quota: this.buildSnapshotLocked(sub, win, nowMs),
      };
    });
  }

  async getWelcomePreviewForGuest(params: {
    welcomeId: string;
    guestSessionId: string | null;
    nowMs?: number;
  }): Promise<{ ok: true; preview: WelcomePreviewPayload } | { ok: false; errorCode: string; errorVi: string }> {
    const nowMs = params.nowMs ?? Date.now();
    const stored = this.welcomeReadings.get(params.welcomeId);
    if (!stored) {
      return { ok: false, errorCode: 'WELCOME_NOT_FOUND', errorVi: 'Không tìm thấy trải bài xem trước.' };
    }
    if (!params.guestSessionId || stored.guestSessionId !== params.guestSessionId) {
      return { ok: false, errorCode: 'WELCOME_OWNERSHIP_MISMATCH', errorVi: 'Không có quyền xem trải bài này.' };
    }
    if (nowMs >= Date.parse(stored.expiresAt) && stored.status !== 'UNLOCKED') {
      return { ok: false, errorCode: 'WELCOME_EXPIRED', errorVi: 'Bản xem trước đã hết hạn sau 60 phút.' };
    }
    // Strictly returns ONLY `preview`, NEVER `fullResponse`!
    return { ok: true, preview: stored.preview };
  }

  // --------------------------------------------------------------------------
  // Admin Revenue & Cost Control Dashboard Analytics (§15 — Privacy-Safe!)
  // --------------------------------------------------------------------------

  async getAdminEconomyOverview(params: {
    totalRegisteredUsers: number;
    paidOrdersRevenueVnd: number;
    remainingDailyBudgetUsd: number;
    remainingMonthlyBudgetUsd: number;
    nowMs?: number;
  }): Promise<AdminEconomyOverview> {
    return this.mutex.runExclusive(async () => {
      const nowMs = params.nowMs ?? Date.now();
      const usersByPlan: Record<ProductPackageId, number> = {
        arcana_free: 0,
        arcana_mini: 0,
        arcana_plus: 0,
        arcana_premium: 0,
      };
      const fiveHourDist = { bucket0to39: 0, bucket40to69: 0, bucket70to89: 0, bucket90to100: 0 };
      const weeklyDist = { bucket0to39: 0, bucket40to69: 0, bucket70to89: 0, bucket90to100: 0 };

      for (const userId of this.subscriptions.keys()) {
        const sub = this.ensureSubscriptionLocked(userId, nowMs);
        const win = this.ensureWindowLocked(userId, nowMs);
        const snap = this.buildSnapshotLocked(sub, win, nowMs);
        usersByPlan[snap.planId] += 1;

        const addBucket = (dist: typeof fiveHourDist, pct: number) => {
          if (pct >= 90) dist.bucket90to100 += 1;
          else if (pct >= 70) dist.bucket70to89 += 1;
          else if (pct >= 40) dist.bucket40to69 += 1;
          else dist.bucket0to39 += 1;
        };
        addBucket(fiveHourDist, snap.fiveHour.percentUsed);
        addBucket(weeklyDist, snap.weekly.percentUsed);
      }

      // Account for registered users who haven't made a quota snapshot call yet
      const trackedSubCount = Object.values(usersByPlan).reduce((a, b) => a + b, 0);
      if (params.totalRegisteredUsers > trackedSubCount) {
        usersByPlan.arcana_free += params.totalRegisteredUsers - trackedSubCount;
      }

      const aiCostUsdByGroup = {
        welcome: 0,
        arcana_free: 0,
        arcana_mini: 0,
        arcana_plus: 0,
        arcana_premium: 0,
      };
      let totalIn = 0;
      let totalOut = 0;
      let totalCostUsd = 0;
      let failedCostUsd = 0;
      let succeededCount = 0;

      const todayKey = new Date(nowMs).toISOString().slice(0, 10);
      let todayWelcomeUsd = 0;

      for (const ev of this.costEvents) {
        aiCostUsdByGroup[ev.groupKey] = Number(
          (aiCostUsdByGroup[ev.groupKey] + ev.estimatedCostUsd).toFixed(6)
        );
        totalCostUsd += ev.estimatedCostUsd;
        if (ev.groupKey === 'welcome' && ev.createdAt.slice(0, 10) === todayKey) {
          todayWelcomeUsd += ev.estimatedCostUsd;
        }
        if (ev.succeeded) {
          succeededCount += 1;
          totalIn += ev.inputTokens;
          totalOut += ev.outputTokens;
        } else {
          failedCostUsd += ev.estimatedCostUsd;
        }
      }

      const welcomeRequests = this.welcomeReadings.size;
      const guestPreviewConversions = Array.from(this.welcomeReadings.values()).filter(
        (w) => w.status === 'UNLOCKED'
      ).length;
      const totalVisitors = Math.max(this.totalVisitors, params.totalRegisteredUsers);
      const totalAttemptedAi = this.costEvents.length + this.quotaHitEvents;

      const estimatedPaymentFeesVnd = Math.round(
        params.paidOrdersRevenueVnd * (this.config.estimatedPaymentFeePercent / 100)
      );

      return {
        totalVisitors,
        welcomeRequests,
        guestPreviewConversions,
        guestPreviewConversionRate:
          welcomeRequests > 0 ? Number(((guestPreviewConversions / welcomeRequests) * 100).toFixed(1)) : 0,
        totalRegisteredUsers: params.totalRegisteredUsers,
        loginRate:
          totalVisitors > 0 ? Number(((params.totalRegisteredUsers / totalVisitors) * 100).toFixed(1)) : 0,
        usersByPlan,
        aiCostUsdByGroup,
        avgInputTokens: succeededCount > 0 ? Math.round(totalIn / succeededCount) : 0,
        avgOutputTokens: succeededCount > 0 ? Math.round(totalOut / succeededCount) : 0,
        avgCostUsdPerReading:
          succeededCount > 0 ? Number((totalCostUsd / succeededCount).toFixed(6)) : 0,
        revenueVnd: params.paidOrdersRevenueVnd,
        estimatedPaymentFeesVnd,
        remainingDailyBudgetUsd: Number(params.remainingDailyBudgetUsd.toFixed(4)),
        remainingMonthlyBudgetUsd: Number(params.remainingMonthlyBudgetUsd.toFixed(4)),
        remainingWelcomeDailyBudgetUsd: Number(
          Math.max(0, this.config.welcomeDailyBudgetUsd - todayWelcomeUsd).toFixed(4)
        ),
        fiveHourUsageDistribution: fiveHourDist,
        weeklyUsageDistribution: weeklyDist,
        quotaHitRate:
          totalAttemptedAi > 0 ? Number(((this.quotaHitEvents / totalAttemptedAi) * 100).toFixed(1)) : 0,
        totalAiReadingsCount: succeededCount,
        failedAiReadingsCostUsd: Number(failedCostUsd.toFixed(6)),
        config: this.getRuntimeConfig(),
      };
    });
  }

  /** Test helper to expire a user's subscription cleanly without wall-clock sleeps */
  async _setSubscriptionExpiryForTest(userId: string, expiresAtIso: string): Promise<void> {
    const sub = this.subscriptions.get(userId);
    if (sub) {
      sub.expiresAt = expiresAtIso;
      this.subscriptions.set(userId, sub);
    }
  }
}

export const usageEconomyStore = new UsageEconomyStore();
