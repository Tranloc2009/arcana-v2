import type { Pool, PoolClient, QueryResult } from 'pg';
import {
  DEFAULT_USAGE_FORMULA_CONFIG,
  type EconomyRuntimeConfig,
  type IntelligenceBudgetMode,
  type WelcomePreviewPayload,
} from '../../src/shared/usageEconomy';
import type { ProductPackageId } from '../../src/shared/productCatalog';
import type {
  AiCostEventRecord,
  GuestSessionRecord,
  QuotaReservationRecord,
  StoredWelcomeReading,
  UserSubscriptionRecord,
  UserUsageWindowRecord,
} from './usageEconomyStore';

export interface PgClientLike {
  query(text: string, values?: unknown[]): Promise<Pick<QueryResult, 'rows' | 'rowCount'>>;
  release(): void;
}

export interface PgPoolLike {
  query(text: string, values?: unknown[]): Promise<Pick<QueryResult, 'rows' | 'rowCount'>>;
  connect(): Promise<PgClientLike>;
}

export interface GlobalBudgetPeriodRecord {
  periodKey: string;
  periodKind: 'daily' | 'monthly' | 'welcome_daily';
  requestCount: number;
  spentUsd: number;
  updatedAt: string;
}

export interface HydratedEconomyState {
  config: Partial<EconomyRuntimeConfig> | null;
  subscriptions: UserSubscriptionRecord[];
  windows: UserUsageWindowRecord[];
  reservations: QuotaReservationRecord[];
  guestSessions: GuestSessionRecord[];
  welcomeReadings: StoredWelcomeReading[];
  costEvents: AiCostEventRecord[];
  globalBudgets: GlobalBudgetPeriodRecord[];
  recoveredStaleCount: number;
}

function toIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Date) return val.toISOString();
  return new Date(String(val)).toISOString();
}

function toIsoOrNull(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  return new Date(String(val)).toISOString();
}

/**
 * ACID PostgreSQL Persistence Adapter for THE ARCANA V5 Smart Usage Economy (P1).
 *
 * Uses `BEGIN ... SELECT ... FOR UPDATE ... COMMIT` transactions so 5-hour limits,
 * weekly limits, 30-day subscriptions, quota reservations, settlements, idempotency,
 * guest Welcome Readings, and Global API Budgets survive Render restarts and prevent
 * double-deduction under concurrent requests.
 */
export class PgEconomyRepository {
  private readonly pool: PgPoolLike;

  constructor(pool: Pool | PgPoolLike) {
    this.pool = pool as PgPoolLike;
  }

  private async withTx<T>(fn: (client: PgClientLike) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Crash recovery on server boot (§5):
   * Atomically sweeps any orphaned `RESERVED` quota rows whose `expires_at <= now`,
   * marks them `REFUNDED` (`CRASH_RECOVERY_TIMEOUT`), and releases reserved points
   * back to `arcana_user_usage_windows`.
   */
  async recoverStaleReservations(nowMs: number = Date.now()): Promise<number> {
    const nowIso = new Date(nowMs).toISOString();
    return this.withTx(async (client) => {
      const { rows } = await client.query(
        `SELECT id, user_id, reserved_points
         FROM arcana_quota_reservations
         WHERE status = 'RESERVED' AND expires_at <= $1
         FOR UPDATE`,
        [nowIso]
      );
      if (rows.length === 0) return 0;

      for (const row of rows) {
        const resId = String(row.id);
        const userId = String(row.user_id);
        const reservedPts = Math.max(0, Number(row.reserved_points) || 0);

        await client.query(
          `UPDATE arcana_quota_reservations
           SET status = 'REFUNDED',
               actual_points = 0,
               error_code = COALESCE(error_code, 'CRASH_RECOVERY_TIMEOUT'),
               settled_at = $2
           WHERE id = $1 AND status = 'RESERVED'`,
          [resId, nowIso]
        );

        await client.query(
          `UPDATE arcana_user_usage_windows
           SET five_hour_reserved = GREATEST(0, five_hour_reserved - $2),
               weekly_reserved = GREATEST(0, weekly_reserved - $2),
               updated_at = $3
           WHERE user_id = $1`,
          [userId, reservedPts, nowIso]
        );
      }

      return rows.length;
    });
  }

  /**
   * Hydrates persisted economy state from PostgreSQL on startup after recovering stale locks.
   */
  async hydrateAll(nowMs: number = Date.now()): Promise<HydratedEconomyState> {
    const recoveredStaleCount = await this.recoverStaleReservations(nowMs);
    const nowIso = new Date(nowMs).toISOString();

    const [cfgRes, subRes, winRes, resRows, guestRows, welcomeRows, costRows, budgetRows] =
      await Promise.all([
        this.pool.query(`SELECT * FROM arcana_economy_config WHERE id = 1`),
        this.pool.query(`SELECT * FROM arcana_user_subscriptions`),
        this.pool.query(`SELECT * FROM arcana_user_usage_windows`),
        this.pool.query(
          `SELECT * FROM arcana_quota_reservations
           ORDER BY created_at DESC LIMIT 2000`
        ),
        this.pool.query(
          `SELECT * FROM arcana_guest_sessions
           WHERE expires_at > $1`,
          [nowIso]
        ),
        this.pool.query(
          `SELECT * FROM arcana_welcome_readings
           WHERE status = 'UNLOCKED' OR expires_at > $1
           ORDER BY created_at DESC LIMIT 1000`,
          [nowIso]
        ),
        this.pool.query(
          `SELECT * FROM arcana_ai_cost_events
           ORDER BY created_at DESC LIMIT 5000`
        ),
        this.pool.query(`SELECT * FROM arcana_global_budget_periods`),
      ]);

    const cfgRow = cfgRes.rows[0];
    const config: Partial<EconomyRuntimeConfig> | null = cfgRow
      ? {
          formula: {
            ...DEFAULT_USAGE_FORMULA_CONFIG,
            version: String(cfgRow.formula_version),
            outputWeight: Number(cfgRow.output_weight),
            divisor: Number(cfgRow.divisor),
            reasoningIncludedInOutput: Boolean(cfgRow.reasoning_included_in_output),
            inputUsdPer1M: Number(cfgRow.input_usd_per_1m),
            outputUsdPer1M: Number(cfgRow.output_usd_per_1m),
          },
          planOverrides: (cfgRow.plan_overrides_json ?? {}) as EconomyRuntimeConfig['planOverrides'],
          welcomeReadingPaused: Boolean(cfgRow.welcome_reading_paused),
          freeCloudAiPaused: Boolean(cfgRow.free_cloud_ai_paused),
          welcomeDailyBudgetUsd: Number(cfgRow.welcome_daily_budget_usd),
          welcomeDailyMaxRequests: Number(cfgRow.welcome_daily_max_requests),
          estimatedPaymentFeePercent: Number(cfgRow.estimated_payment_fee_percent),
          updatedAt: toIso(cfgRow.updated_at),
        }
      : null;

    const subscriptions: UserSubscriptionRecord[] = subRes.rows.map((r) => ({
      userId: String(r.user_id),
      planId: String(r.plan_id) as ProductPackageId,
      durationDays: r.duration_days != null ? Number(r.duration_days) : null,
      fiveHourLimit: Number(r.five_hour_limit),
      weeklyLimit: Number(r.weekly_limit),
      activatedAt: toIsoOrNull(r.activated_at),
      expiresAt: toIsoOrNull(r.expires_at),
      welcomeClaimed: Boolean(r.welcome_claimed),
      welcomeClaimedAt: toIsoOrNull(r.welcome_claimed_at),
      updatedAt: toIso(r.updated_at),
    }));

    const windows: UserUsageWindowRecord[] = winRes.rows.map((r) => ({
      userId: String(r.user_id),
      fiveHourWindowStartAt: toIsoOrNull(r.five_hour_window_start_at),
      fiveHourWindowEndAt: toIsoOrNull(r.five_hour_window_end_at),
      fiveHourUsed: Number(r.five_hour_used),
      fiveHourReserved: Number(r.five_hour_reserved),
      weeklyKey: String(r.weekly_key),
      weeklyResetAt: toIso(r.weekly_reset_at),
      weeklyUsed: Number(r.weekly_used),
      weeklyReserved: Number(r.weekly_reserved),
      updatedAt: toIso(r.updated_at),
    }));

    const reservations: QuotaReservationRecord[] = resRows.rows.map((r) => ({
      id: String(r.id),
      idempotencyKey: String(r.idempotency_key),
      userId: String(r.user_id),
      actionType: r.action_type === 'FOLLOWUP' ? 'FOLLOWUP' : 'READING',
      budgetMode: (r.budget_mode as IntelligenceBudgetMode) ?? 'standard',
      planId: String(r.plan_id) as ProductPackageId,
      reservedPoints: Number(r.reserved_points),
      actualPoints: Number(r.actual_points),
      status: r.status as 'RESERVED' | 'SETTLED' | 'REFUNDED',
      inputTokens: Number(r.input_tokens),
      outputTokens: Number(r.output_tokens),
      billableReasoningTokens: Number(r.billable_reasoning_tokens),
      weightedTokens: Number(r.weighted_tokens),
      usageSource: r.usage_source === 'provider' ? 'provider' : 'estimated',
      formulaVersion: String(r.formula_version),
      estimatedCostUsd: Number(r.estimated_cost_usd),
      providerModel: r.provider_model ? String(r.provider_model) : null,
      errorCode: r.error_code ? String(r.error_code) : null,
      expiresAt: toIso(r.expires_at),
      createdAt: toIso(r.created_at),
      settledAt: toIsoOrNull(r.settled_at),
    }));

    const guestSessions: GuestSessionRecord[] = guestRows.rows.map((r) => ({
      id: String(r.id),
      tokenHash: String(r.token_hash),
      ipHash: String(r.ip_hash),
      welcomeUsed: Boolean(r.welcome_used),
      welcomeReadingId: r.welcome_reading_id ? String(r.welcome_reading_id) : null,
      createdAt: toIso(r.created_at),
      expiresAt: toIso(r.expires_at),
    }));

    const welcomeReadings: StoredWelcomeReading[] = welcomeRows.rows.map((r) => ({
      id: String(r.id),
      guestSessionId: String(r.guest_session_id),
      idempotencyKey: r.idempotency_key ? String(r.idempotency_key) : null,
      ownerUserId: r.owner_user_id ? String(r.owner_user_id) : null,
      question: String(r.question),
      spreadType: String(r.spread_type),
      cards: (r.cards_json ?? []) as WelcomePreviewPayload['cards'],
      fullResponse: (r.full_response_json ?? {}) as Record<string, unknown>,
      preview: r.preview_json as WelcomePreviewPayload,
      providerMode: r.provider_mode as WelcomePreviewPayload['providerMode'],
      inputTokens: Number(r.input_tokens),
      outputTokens: Number(r.output_tokens),
      estimatedCostUsd: Number(r.estimated_cost_usd),
      status: r.status as 'LOCKED' | 'UNLOCKED' | 'EXPIRED',
      createdAt: toIso(r.created_at),
      expiresAt: toIso(r.expires_at),
      unlockedAt: toIsoOrNull(r.unlocked_at),
    }));

    const costEvents: AiCostEventRecord[] = costRows.rows.map((r) => ({
      id: String(r.id),
      groupKey: r.group_key as AiCostEventRecord['groupKey'],
      userId: r.user_id ? String(r.user_id) : null,
      guestSessionId: r.guest_session_id ? String(r.guest_session_id) : null,
      budgetMode: (r.budget_mode as IntelligenceBudgetMode) ?? 'standard',
      succeeded: Boolean(r.succeeded),
      inputTokens: Number(r.input_tokens),
      outputTokens: Number(r.output_tokens),
      billableReasoningTokens: Number(r.billable_reasoning_tokens),
      usagePoints: Number(r.usage_points),
      estimatedCostUsd: Number(r.estimated_cost_usd),
      usageSource: r.usage_source === 'provider' ? 'provider' : 'estimated',
      errorCode: r.error_code ? String(r.error_code) : null,
      createdAt: toIso(r.created_at),
    }));

    const globalBudgets: GlobalBudgetPeriodRecord[] = budgetRows.rows.map((r) => ({
      periodKey: String(r.period_key),
      periodKind: r.period_kind as GlobalBudgetPeriodRecord['periodKind'],
      requestCount: Number(r.request_count),
      spentUsd: Number(r.spent_usd),
      updatedAt: toIso(r.updated_at),
    }));

    return {
      config,
      subscriptions,
      windows,
      reservations,
      guestSessions,
      welcomeReadings,
      costEvents,
      globalBudgets,
      recoveredStaleCount,
    };
  }

  async saveConfig(cfg: EconomyRuntimeConfig): Promise<void> {
    await this.pool.query(
      `INSERT INTO arcana_economy_config (
         id, formula_version, output_weight, divisor, reasoning_included_in_output,
         input_usd_per_1m, output_usd_per_1m, plan_overrides_json,
         welcome_reading_paused, free_cloud_ai_paused,
         welcome_daily_budget_usd, welcome_daily_max_requests,
         estimated_payment_fee_percent, updated_at
       ) VALUES (1, $1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, $10, $11, $12, $13)
       ON CONFLICT (id) DO UPDATE SET
         formula_version = EXCLUDED.formula_version,
         output_weight = EXCLUDED.output_weight,
         divisor = EXCLUDED.divisor,
         reasoning_included_in_output = EXCLUDED.reasoning_included_in_output,
         input_usd_per_1m = EXCLUDED.input_usd_per_1m,
         output_usd_per_1m = EXCLUDED.output_usd_per_1m,
         plan_overrides_json = EXCLUDED.plan_overrides_json,
         welcome_reading_paused = EXCLUDED.welcome_reading_paused,
         free_cloud_ai_paused = EXCLUDED.free_cloud_ai_paused,
         welcome_daily_budget_usd = EXCLUDED.welcome_daily_budget_usd,
         welcome_daily_max_requests = EXCLUDED.welcome_daily_max_requests,
         estimated_payment_fee_percent = EXCLUDED.estimated_payment_fee_percent,
         updated_at = EXCLUDED.updated_at`,
      [
        cfg.formula.version,
        cfg.formula.outputWeight,
        cfg.formula.divisor,
        cfg.formula.reasoningIncludedInOutput,
        cfg.formula.inputUsdPer1M,
        cfg.formula.outputUsdPer1M,
        JSON.stringify(cfg.planOverrides ?? {}),
        cfg.welcomeReadingPaused,
        cfg.freeCloudAiPaused,
        cfg.welcomeDailyBudgetUsd,
        cfg.welcomeDailyMaxRequests,
        cfg.estimatedPaymentFeePercent,
        cfg.updatedAt,
      ]
    );
  }

  private async upsertSubscriptionClient(
    client: PgClientLike,
    sub: UserSubscriptionRecord
  ): Promise<void> {
    await client.query(
      `INSERT INTO arcana_user_subscriptions (
         user_id, plan_id, duration_days, five_hour_limit, weekly_limit,
         activated_at, expires_at, welcome_claimed, welcome_claimed_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (user_id) DO UPDATE SET
         plan_id = EXCLUDED.plan_id,
         duration_days = EXCLUDED.duration_days,
         five_hour_limit = EXCLUDED.five_hour_limit,
         weekly_limit = EXCLUDED.weekly_limit,
         activated_at = EXCLUDED.activated_at,
         expires_at = EXCLUDED.expires_at,
         welcome_claimed = EXCLUDED.welcome_claimed,
         welcome_claimed_at = EXCLUDED.welcome_claimed_at,
         updated_at = EXCLUDED.updated_at`,
      [
        sub.userId,
        sub.planId,
        sub.durationDays,
        sub.fiveHourLimit,
        sub.weeklyLimit,
        sub.activatedAt,
        sub.expiresAt,
        sub.welcomeClaimed,
        sub.welcomeClaimedAt,
        sub.updatedAt,
      ]
    );
  }

  private async upsertWindowClient(
    client: PgClientLike,
    win: UserUsageWindowRecord
  ): Promise<void> {
    await client.query(
      `INSERT INTO arcana_user_usage_windows (
         user_id, five_hour_window_start_at, five_hour_window_end_at,
         five_hour_used, five_hour_reserved, weekly_key, weekly_reset_at,
         weekly_used, weekly_reserved, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (user_id) DO UPDATE SET
         five_hour_window_start_at = EXCLUDED.five_hour_window_start_at,
         five_hour_window_end_at = EXCLUDED.five_hour_window_end_at,
         five_hour_used = EXCLUDED.five_hour_used,
         five_hour_reserved = EXCLUDED.five_hour_reserved,
         weekly_key = EXCLUDED.weekly_key,
         weekly_reset_at = EXCLUDED.weekly_reset_at,
         weekly_used = EXCLUDED.weekly_used,
         weekly_reserved = EXCLUDED.weekly_reserved,
         updated_at = EXCLUDED.updated_at`,
      [
        win.userId,
        win.fiveHourWindowStartAt,
        win.fiveHourWindowEndAt,
        win.fiveHourUsed,
        win.fiveHourReserved,
        win.weeklyKey,
        win.weeklyResetAt,
        win.weeklyUsed,
        win.weeklyReserved,
        win.updatedAt,
      ]
    );
  }

  private async insertCostEventClient(
    client: PgClientLike,
    ev: AiCostEventRecord
  ): Promise<void> {
    await client.query(
      `INSERT INTO arcana_ai_cost_events (
         id, group_key, user_id, guest_session_id, budget_mode, succeeded,
         input_tokens, output_tokens, billable_reasoning_tokens, usage_points,
         estimated_cost_usd, usage_source, error_code, created_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       ON CONFLICT (id) DO NOTHING`,
      [
        ev.id,
        ev.groupKey,
        ev.userId,
        ev.guestSessionId,
        ev.budgetMode,
        ev.succeeded,
        ev.inputTokens,
        ev.outputTokens,
        ev.billableReasoningTokens,
        ev.usagePoints,
        ev.estimatedCostUsd,
        ev.usageSource,
        ev.errorCode,
        ev.createdAt,
      ]
    );
  }

  private async incrementGlobalBudgetClient(
    client: PgClientLike,
    params: {
      periodKey: string;
      periodKind: 'daily' | 'monthly' | 'welcome_daily';
      deltaRequests: number;
      deltaUsd: number;
      nowIso: string;
    }
  ): Promise<void> {
    await client.query(
      `INSERT INTO arcana_global_budget_periods (period_key, period_kind, request_count, spent_usd, updated_at)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (period_key) DO UPDATE SET
         request_count = arcana_global_budget_periods.request_count + EXCLUDED.request_count,
         spent_usd = arcana_global_budget_periods.spent_usd + EXCLUDED.spent_usd,
         updated_at = EXCLUDED.updated_at`,
      [
        params.periodKey,
        params.periodKind,
        Math.max(0, params.deltaRequests),
        Math.max(0, Number(params.deltaUsd.toFixed(6))),
        params.nowIso,
      ]
    );
  }

  async saveSubscriptionAndWindow(
    sub: UserSubscriptionRecord,
    win: UserUsageWindowRecord,
    claimPayment?: (client: PgClientLike) => Promise<void>
  ): Promise<void> {
    await this.withTx(async (client) => {
      if (claimPayment) await claimPayment(client);
      await this.upsertSubscriptionClient(client, sub);
      await this.upsertWindowClient(client, win);
    });
  }

  /**
   * ACID Quota Reservation Transaction:
   * Locks `arcana_user_usage_windows` row with `FOR UPDATE`, inserts reservation with
   * `UNIQUE(idempotency_key)` protection, and persists updated reserved counters atomically.
   */
  async persistReservationTx(params: {
    sub: UserSubscriptionRecord;
    win: UserUsageWindowRecord;
    reservation: QuotaReservationRecord;
  }): Promise<{ inserted: boolean }> {
    return this.withTx(async (client) => {
      await this.upsertSubscriptionClient(client, params.sub);
      // Row-level lock on user's window prevents concurrent double-spend across replicas
      await client.query(
        `SELECT user_id FROM arcana_user_usage_windows WHERE user_id = $1 FOR UPDATE`,
        [params.win.userId]
      );
      const ins = await client.query(
        `INSERT INTO arcana_quota_reservations (
           id, idempotency_key, user_id, action_type, budget_mode, plan_id,
           reserved_points, actual_points, status, input_tokens, output_tokens,
           billable_reasoning_tokens, weighted_tokens, usage_source, formula_version,
           estimated_cost_usd, provider_model, error_code, expires_at, created_at, settled_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)
         ON CONFLICT (idempotency_key) DO NOTHING`,
        [
          params.reservation.id,
          params.reservation.idempotencyKey,
          params.reservation.userId,
          params.reservation.actionType,
          params.reservation.budgetMode,
          params.reservation.planId,
          params.reservation.reservedPoints,
          params.reservation.actualPoints,
          params.reservation.status,
          params.reservation.inputTokens,
          params.reservation.outputTokens,
          params.reservation.billableReasoningTokens,
          params.reservation.weightedTokens,
          params.reservation.usageSource,
          params.reservation.formulaVersion,
          params.reservation.estimatedCostUsd,
          params.reservation.providerModel,
          params.reservation.errorCode,
          params.reservation.expiresAt,
          params.reservation.createdAt,
          params.reservation.settledAt,
        ]
      );
      const inserted = (ins.rowCount ?? 0) > 0;
      if (inserted) {
        await this.upsertWindowClient(client, params.win);
      }
      return { inserted };
    });
  }

  /**
   * ACID Quota Settlement / Failure Refund Transaction:
   * Locks reservation row (`FOR UPDATE`), updates status (`SETTLED` or `REFUNDED`),
   * updates user's usage window, logs operational cost event, and increments Global API Budget.
   */
  async persistSettlementOrRefundTx(params: {
    reservation: QuotaReservationRecord;
    win: UserUsageWindowRecord;
    costEvent: AiCostEventRecord | null;
    nowIso: string;
  }): Promise<void> {
    const dayKey = `daily:${params.nowIso.slice(0, 10)}`;
    const monthKey = `monthly:${params.nowIso.slice(0, 7)}`;

    await this.withTx(async (client) => {
      await client.query(
        `SELECT id FROM arcana_quota_reservations WHERE id = $1 FOR UPDATE`,
        [params.reservation.id]
      );
      await client.query(
        `UPDATE arcana_quota_reservations
         SET status = $2,
             actual_points = $3,
             input_tokens = $4,
             output_tokens = $5,
             billable_reasoning_tokens = $6,
             weighted_tokens = $7,
             usage_source = $8,
             estimated_cost_usd = $9,
             provider_model = $10,
             error_code = $11,
             settled_at = $12
         WHERE id = $1`,
        [
          params.reservation.id,
          params.reservation.status,
          params.reservation.actualPoints,
          params.reservation.inputTokens,
          params.reservation.outputTokens,
          params.reservation.billableReasoningTokens,
          params.reservation.weightedTokens,
          params.reservation.usageSource,
          params.reservation.estimatedCostUsd,
          params.reservation.providerModel,
          params.reservation.errorCode,
          params.reservation.settledAt,
        ]
      );
      await this.upsertWindowClient(client, params.win);

      if (params.costEvent) {
        await this.insertCostEventClient(client, params.costEvent);
        await this.incrementGlobalBudgetClient(client, {
          periodKey: dayKey,
          periodKind: 'daily',
          deltaRequests: 1,
          deltaUsd: params.costEvent.estimatedCostUsd,
          nowIso: params.nowIso,
        });
        await this.incrementGlobalBudgetClient(client, {
          periodKey: monthKey,
          periodKind: 'monthly',
          deltaRequests: 1,
          deltaUsd: params.costEvent.estimatedCostUsd,
          nowIso: params.nowIso,
        });
      }
    });
  }

  async saveGuestSession(session: GuestSessionRecord): Promise<void> {
    await this.pool.query(
      `INSERT INTO arcana_guest_sessions (id, token_hash, ip_hash, welcome_used, welcome_reading_id, created_at, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (id) DO UPDATE SET
         welcome_used = EXCLUDED.welcome_used,
         welcome_reading_id = EXCLUDED.welcome_reading_id,
         expires_at = EXCLUDED.expires_at`,
      [
        session.id,
        session.tokenHash,
        session.ipHash,
        session.welcomeUsed,
        session.welcomeReadingId,
        session.createdAt,
        session.expiresAt,
      ]
    );
  }

  async persistWelcomeReadingTx(params: {
    session: GuestSessionRecord;
    reading: StoredWelcomeReading;
    costEvent: AiCostEventRecord;
  }): Promise<void> {
    const nowIso = params.reading.createdAt;
    const welcomeDayKey = `welcome_daily:${nowIso.slice(0, 10)}`;
    const globalDayKey = `daily:${nowIso.slice(0, 10)}`;
    const globalMonthKey = `monthly:${nowIso.slice(0, 7)}`;

    await this.withTx(async (client) => {
      await client.query(
        `INSERT INTO arcana_guest_sessions (id, token_hash, ip_hash, welcome_used, welcome_reading_id, created_at, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (id) DO UPDATE SET
           welcome_used = EXCLUDED.welcome_used,
           welcome_reading_id = EXCLUDED.welcome_reading_id`,
        [
          params.session.id,
          params.session.tokenHash,
          params.session.ipHash,
          params.session.welcomeUsed,
          params.session.welcomeReadingId,
          params.session.createdAt,
          params.session.expiresAt,
        ]
      );

      await client.query(
        `INSERT INTO arcana_welcome_readings (
           id, guest_session_id, idempotency_key, owner_user_id, question, spread_type,
           cards_json, full_response_json, preview_json, provider_mode,
           input_tokens, output_tokens, estimated_cost_usd, status, created_at, expires_at, unlocked_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9::jsonb, $10, $11, $12, $13, $14, $15, $16, $17)
         ON CONFLICT (id) DO NOTHING`,
        [
          params.reading.id,
          params.reading.guestSessionId,
          params.reading.idempotencyKey ?? null,
          params.reading.ownerUserId,
          params.reading.question,
          params.reading.spreadType,
          JSON.stringify(params.reading.cards),
          JSON.stringify(params.reading.fullResponse),
          JSON.stringify(params.reading.preview),
          params.reading.providerMode,
          params.reading.inputTokens,
          params.reading.outputTokens,
          params.reading.estimatedCostUsd,
          params.reading.status,
          params.reading.createdAt,
          params.reading.expiresAt,
          params.reading.unlockedAt,
        ]
      );

      await this.insertCostEventClient(client, params.costEvent);
      await this.incrementGlobalBudgetClient(client, {
        periodKey: welcomeDayKey,
        periodKind: 'welcome_daily',
        deltaRequests: 1,
        deltaUsd: params.costEvent.estimatedCostUsd,
        nowIso,
      });
      await this.incrementGlobalBudgetClient(client, {
        periodKey: globalDayKey,
        periodKind: 'daily',
        deltaRequests: 1,
        deltaUsd: params.costEvent.estimatedCostUsd,
        nowIso,
      });
      await this.incrementGlobalBudgetClient(client, {
        periodKey: globalMonthKey,
        periodKind: 'monthly',
        deltaRequests: 1,
        deltaUsd: params.costEvent.estimatedCostUsd,
        nowIso,
      });
    });
  }

  async persistWelcomeUnlockTx(params: {
    reading: StoredWelcomeReading;
    sub: UserSubscriptionRecord;
  }): Promise<void> {
    await this.withTx(async (client) => {
      await client.query(
        `SELECT id FROM arcana_welcome_readings WHERE id = $1 FOR UPDATE`,
        [params.reading.id]
      );
      await client.query(
        `UPDATE arcana_welcome_readings
         SET status = $2, owner_user_id = $3, unlocked_at = $4
         WHERE id = $1`,
        [
          params.reading.id,
          params.reading.status,
          params.reading.ownerUserId,
          params.reading.unlockedAt,
        ]
      );
      await this.upsertSubscriptionClient(client, params.sub);
    });
  }
}
