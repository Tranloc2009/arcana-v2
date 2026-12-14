import crypto from 'node:crypto';

export interface CostProtectionConfig {
  globalDailyRequestLimit: number;
  globalMonthlyRequestLimit: number;
  globalDailyUsdCap: number;
  globalMonthlyUsdCap: number;
  perUserDailyRequestLimit: number;
  perUserPerMinuteLimit: number;
  perIpPerMinuteLimit: number;
  maxConcurrentGlobal: number;
  maxConcurrentPerUser: number;
  circuitBreakerFailureThreshold: number;
  circuitBreakerCooldownMs: number;
  /** Conservative estimated USD per 1M input/output tokens for alerting only; actual cost must be verified against CKEY billing */
  estimatedInputUsdPerMillion: number;
  estimatedOutputUsdPerMillion: number;
}

export const DEFAULT_COST_PROTECTION_CONFIG: CostProtectionConfig = {
  globalDailyRequestLimit: Number(process.env.ARCANA_GLOBAL_DAILY_LIMIT || 500),
  globalMonthlyRequestLimit: Number(process.env.ARCANA_GLOBAL_MONTHLY_LIMIT || 10000),
  globalDailyUsdCap: Number(process.env.ARCANA_GLOBAL_DAILY_USD_CAP || 5.0),
  globalMonthlyUsdCap: Number(process.env.ARCANA_GLOBAL_MONTHLY_USD_CAP || 80.0),
  perUserDailyRequestLimit: Number(process.env.ARCANA_USER_DAILY_LIMIT || 30),
  perUserPerMinuteLimit: Number(process.env.ARCANA_USER_RPM_LIMIT || 6),
  perIpPerMinuteLimit: Number(process.env.ARCANA_IP_RPM_LIMIT || 30),
  maxConcurrentGlobal: Number(process.env.ARCANA_MAX_CONCURRENT_GLOBAL || 12),
  maxConcurrentPerUser: 1,
  circuitBreakerFailureThreshold: 5,
  circuitBreakerCooldownMs: 60_000,
  estimatedInputUsdPerMillion: 0.28,
  estimatedOutputUsdPerMillion: 0.42,
};

export interface SpendingAlertEvent {
  level: 'warning_70' | 'critical_90' | 'cap_reached_100' | 'circuit_open' | 'kill_switch';
  messageVi: string;
  at: string;
}

export interface CostGuardCheckResult {
  allowed: boolean;
  httpStatus?: number;
  errorCode?:
    | 'KILL_SWITCH_ACTIVE'
    | 'CIRCUIT_BREAKER_OPEN'
    | 'GLOBAL_DAILY_BUDGET_REACHED'
    | 'GLOBAL_MONTHLY_BUDGET_REACHED'
    | 'USER_RATE_LIMITED'
    | 'IP_RATE_LIMITED'
    | 'CONCURRENT_LIMIT_REACHED'
    | 'DUPLICATE_IN_FLIGHT';
  errorVi?: string;
  allowOfflineFallback: boolean;
}

/**
 * Production Cost Protection System (§27):
 * Protects CKEY API spend with global daily/monthly budgets, per-user & per-IP sliding rate limits,
 * concurrency caps, duplicate-request suppression, circuit breaker, spending alerts, and emergency kill switch.
 * Uses ephemeral salted SHA-256 hashes of IPs in RAM only (no persistent or invasive IP fingerprinting).
 */
export class CostProtectionGuard {
  private config: CostProtectionConfig;
  private killSwitchActive: boolean;
  private currentDay: string;
  private currentMonth: string;
  private dailyRequests = 0;
  private monthlyRequests = 0;
  private dailyEstimatedUsd = 0;
  private monthlyEstimatedUsd = 0;

  private activeGlobalCount = 0;
  private activePerUser = new Map<string, number>();
  private inFlightFingerprints = new Set<string>();
  private userMinuteHits = new Map<string, number[]>();
  private ipMinuteHits = new Map<string, number[]>();
  private readonly ipSalt = crypto.randomBytes(16).toString('hex');

  private consecutiveProviderFailures = 0;
  private circuitOpenUntilMs = 0;
  private alerts: SpendingAlertEvent[] = [];

  constructor(config?: Partial<CostProtectionConfig>) {
    this.config = { ...DEFAULT_COST_PROTECTION_CONFIG, ...config };
    this.killSwitchActive = process.env.ARCANA_AI_KILL_SWITCH === 'true';
    const now = new Date().toISOString();
    this.currentDay = now.slice(0, 10);
    this.currentMonth = now.slice(0, 7);
  }

  /**
   * Restores persisted daily & monthly Global API Budget counters from PostgreSQL on boot (P1).
   */
  hydratePersistedBudgets(
    periods: Array<{
      periodKey: string;
      periodKind: string;
      requestCount: number;
      spentUsd: number;
    }>
  ): void {
    this.rollPeriods();
    const dailyKey = `daily:${this.currentDay}`;
    const monthlyKey = `monthly:${this.currentMonth}`;
    for (const p of periods) {
      if (p.periodKey === dailyKey) {
        this.dailyRequests = Math.max(this.dailyRequests, Number(p.requestCount) || 0);
        this.dailyEstimatedUsd = Math.max(this.dailyEstimatedUsd, Number(p.spentUsd) || 0);
      } else if (p.periodKey === monthlyKey) {
        this.monthlyRequests = Math.max(this.monthlyRequests, Number(p.requestCount) || 0);
        this.monthlyEstimatedUsd = Math.max(this.monthlyEstimatedUsd, Number(p.spentUsd) || 0);
      }
    }
  }

  private rollPeriods(): void {
    const now = new Date().toISOString();
    const day = now.slice(0, 10);
    const month = now.slice(0, 7);
    if (day !== this.currentDay) {
      this.currentDay = day;
      this.dailyRequests = 0;
      this.dailyEstimatedUsd = 0;
    }
    if (month !== this.currentMonth) {
      this.currentMonth = month;
      this.monthlyRequests = 0;
      this.monthlyEstimatedUsd = 0;
    }
  }

  private hashIpEphemerally(rawIp: string): string {
    return crypto
      .createHash('sha256')
      .update(`${this.ipSalt}:${rawIp || 'unknown'}`)
      .digest('hex')
      .slice(0, 16);
  }

  private pruneWindow(map: Map<string, number[]>, key: string, windowMs: number, now: number): number[] {
    const list = (map.get(key) ?? []).filter((ts) => now - ts < windowMs);
    map.set(key, list);
    return list;
  }

  private pushAlert(level: SpendingAlertEvent['level'], messageVi: string): void {
    const last = this.alerts[this.alerts.length - 1];
    if (last && last.level === level && last.messageVi === messageVi) return;
    this.alerts.push({ level, messageVi, at: new Date().toISOString() });
    if (this.alerts.length > 50) this.alerts.shift();
  }

  setKillSwitch(active: boolean, reasonVi?: string): void {
    this.killSwitchActive = active;
    if (active) {
      this.pushAlert(
        'kill_switch',
        reasonVi || 'Emergency Kill Switch đã được kích hoạt — tạm dừng mọi lượt gọi CKEY trả phí.'
      );
    }
  }

  updateConfig(patch: Partial<CostProtectionConfig>): CostProtectionConfig {
    this.config = { ...this.config, ...patch };
    return { ...this.config };
  }

  checkAndAcquireGeneralRateLimit(rawIp: string, bucket = 'api', maxPerMinute = 60): boolean {
    const now = Date.now();
    const key = `${bucket}:${this.hashIpEphemerally(rawIp)}`;
    const hits = this.pruneWindow(this.ipMinuteHits, key, 60_000, now);
    if (hits.length >= maxPerMinute) return false;
    hits.push(now);
    return true;
  }

  acquirePaidAiSlot(params: {
    userId: string;
    rawIp: string;
    requestFingerprint: string;
  }): CostGuardCheckResult {
    this.rollPeriods();
    const now = Date.now();

    if (this.killSwitchActive) {
      return {
        allowed: false,
        httpStatus: 503,
        errorCode: 'KILL_SWITCH_ACTIVE',
        errorVi:
          'Dịch vụ Hybrid AI đang tạm bảo trì kiểm soát hệ thống. Lượt đã mua của bạn được bảo toàn nguyên vẹn — bạn có thể dùng chế độ Offline miễn phí ngay lúc này.',
        allowOfflineFallback: true,
      };
    }

    if (this.circuitOpenUntilMs > now) {
      const waitSec = Math.ceil((this.circuitOpenUntilMs - now) / 1000);
      return {
        allowed: false,
        httpStatus: 503,
        errorCode: 'CIRCUIT_BREAKER_OPEN',
        errorVi: `Cổng AI đang tạm nghỉ phục hồi sau lỗi kết nối liên tiếp (thử lại sau ~${waitSec} giây). Lượt của bạn không bị trừ — bạn có thể chuyển sang Offline miễn phí.`,
        allowOfflineFallback: true,
      };
    }

    if (
      this.dailyRequests >= this.config.globalDailyRequestLimit ||
      this.dailyEstimatedUsd >= this.config.globalDailyUsdCap
    ) {
      this.pushAlert('cap_reached_100', 'Đã chạm trần ngân sách AI ngày toàn hệ thống.');
      return {
        allowed: false,
        httpStatus: 503,
        errorCode: 'GLOBAL_DAILY_BUDGET_REACHED',
        errorVi:
          'Hệ thống AI đã chạm ngưỡng an toàn chi phí trong ngày. Lượt đã mua của bạn được bảo toàn — bạn có thể dùng chế độ Offline miễn phí hoặc quay lại sau.',
        allowOfflineFallback: true,
      };
    }

    if (
      this.monthlyRequests >= this.config.globalMonthlyRequestLimit ||
      this.monthlyEstimatedUsd >= this.config.globalMonthlyUsdCap
    ) {
      this.pushAlert('cap_reached_100', 'Đã chạm trần ngân sách AI tháng toàn hệ thống.');
      return {
        allowed: false,
        httpStatus: 503,
        errorCode: 'GLOBAL_MONTHLY_BUDGET_REACHED',
        errorVi:
          'Hệ thống AI đã chạm giới hạn ngân sách tháng. Lượt đã mua của bạn không bị mất — bạn có thể sử dụng chế độ Offline miễn phí.',
        allowOfflineFallback: true,
      };
    }

    const userHits = this.pruneWindow(this.userMinuteHits, params.userId, 60_000, now);
    if (userHits.length >= this.config.perUserPerMinuteLimit) {
      return {
        allowed: false,
        httpStatus: 429,
        errorCode: 'USER_RATE_LIMITED',
        errorVi: `Bạn đang gửi yêu cầu quá nhanh (tối đa ${this.config.perUserPerMinuteLimit} lượt/phút). Vui lòng đợi vài giây rồi thử lại.`,
        allowOfflineFallback: true,
      };
    }

    const ipKey = `ai:${this.hashIpEphemerally(params.rawIp)}`;
    const ipHits = this.pruneWindow(this.ipMinuteHits, ipKey, 60_000, now);
    if (ipHits.length >= this.config.perIpPerMinuteLimit) {
      return {
        allowed: false,
        httpStatus: 429,
        errorCode: 'IP_RATE_LIMITED',
        errorVi: 'Lưu lượng từ kết nối hiện tại đang vượt giới hạn tạm thời. Vui lòng thử lại sau ít phút.',
        allowOfflineFallback: true,
      };
    }

    if (this.inFlightFingerprints.has(params.requestFingerprint)) {
      return {
        allowed: false,
        httpStatus: 409,
        errorCode: 'DUPLICATE_IN_FLIGHT',
        errorVi: 'Yêu cầu luận giải này đang được xử lý — vui lòng chờ hoàn tất để tránh gửi trùng.',
        allowOfflineFallback: false,
      };
    }

    const userActive = this.activePerUser.get(params.userId) ?? 0;
    if (
      this.activeGlobalCount >= this.config.maxConcurrentGlobal ||
      userActive >= this.config.maxConcurrentPerUser
    ) {
      return {
        allowed: false,
        httpStatus: 429,
        errorCode: 'CONCURRENT_LIMIT_REACHED',
        errorVi: 'Yêu cầu trước của bạn vẫn đang xử lý. Vui lòng chờ hoàn tất trước khi gửi lượt tiếp theo.',
        allowOfflineFallback: false,
      };
    }

    // Reserve concurrency & rate-limit slots
    userHits.push(now);
    ipHits.push(now);
    this.activeGlobalCount += 1;
    this.activePerUser.set(params.userId, userActive + 1);
    this.inFlightFingerprints.add(params.requestFingerprint);

    return { allowed: true, allowOfflineFallback: true };
  }

  releasePaidAiSlot(params: {
    userId: string;
    requestFingerprint: string;
    succeeded: boolean;
    providerFailure?: boolean;
    inputTokens?: number;
    outputTokens?: number;
  }): void {
    this.rollPeriods();
    this.activeGlobalCount = Math.max(0, this.activeGlobalCount - 1);
    const curUser = this.activePerUser.get(params.userId) ?? 0;
    if (curUser <= 1) this.activePerUser.delete(params.userId);
    else this.activePerUser.set(params.userId, curUser - 1);
    this.inFlightFingerprints.delete(params.requestFingerprint);

    if (params.succeeded) {
      this.consecutiveProviderFailures = 0;
      this.dailyRequests += 1;
      this.monthlyRequests += 1;
      const estCost =
        ((params.inputTokens ?? 2500) / 1_000_000) * this.config.estimatedInputUsdPerMillion +
        ((params.outputTokens ?? 650) / 1_000_000) * this.config.estimatedOutputUsdPerMillion;
      this.dailyEstimatedUsd += estCost;
      this.monthlyEstimatedUsd += estCost;

      const dailyRatio = Math.max(
        this.dailyRequests / Math.max(1, this.config.globalDailyRequestLimit),
        this.dailyEstimatedUsd / Math.max(0.01, this.config.globalDailyUsdCap)
      );
      if (dailyRatio >= 0.9) {
        this.pushAlert('critical_90', `Cảnh báo chi phí AI: đã đạt ${Math.round(dailyRatio * 100)}% hạn mức ngày.`);
      } else if (dailyRatio >= 0.7) {
        this.pushAlert('warning_70', `Lưu ý chi phí AI: đã dùng ${Math.round(dailyRatio * 100)}% hạn mức ngày.`);
      }
    } else {
      // Operational cost accounting (§4): even when user quota is refunded on a failed/truncated
      // API response, any real tokens billed by the provider MUST still count against operating budget!
      if ((params.inputTokens ?? 0) > 0 || (params.outputTokens ?? 0) > 0) {
        const failedCost =
          ((params.inputTokens ?? 0) / 1_000_000) * this.config.estimatedInputUsdPerMillion +
          ((params.outputTokens ?? 0) / 1_000_000) * this.config.estimatedOutputUsdPerMillion;
        this.dailyEstimatedUsd += failedCost;
        this.monthlyEstimatedUsd += failedCost;
      }
      if (params.providerFailure) {
        this.consecutiveProviderFailures += 1;
        if (this.consecutiveProviderFailures >= this.config.circuitBreakerFailureThreshold) {
          this.circuitOpenUntilMs = Date.now() + this.config.circuitBreakerCooldownMs;
          this.pushAlert(
            'circuit_open',
            `Circuit Breaker kích hoạt sau ${this.consecutiveProviderFailures} lỗi liên tiếp từ nhà cung cấp AI.`
          );
        }
      }
    }
  }

  updateBudgetCaps(patch: {
    globalDailyUsdCap?: number;
    globalMonthlyUsdCap?: number;
    globalDailyRequestLimit?: number;
    globalMonthlyRequestLimit?: number;
  }): void {
    if (typeof patch.globalDailyUsdCap === 'number' && patch.globalDailyUsdCap >= 0) {
      this.config.globalDailyUsdCap = patch.globalDailyUsdCap;
    }
    if (typeof patch.globalMonthlyUsdCap === 'number' && patch.globalMonthlyUsdCap >= 0) {
      this.config.globalMonthlyUsdCap = patch.globalMonthlyUsdCap;
    }
    if (typeof patch.globalDailyRequestLimit === 'number' && patch.globalDailyRequestLimit >= 0) {
      this.config.globalDailyRequestLimit = Math.round(patch.globalDailyRequestLimit);
    }
    if (typeof patch.globalMonthlyRequestLimit === 'number' && patch.globalMonthlyRequestLimit >= 0) {
      this.config.globalMonthlyRequestLimit = Math.round(patch.globalMonthlyRequestLimit);
    }
  }

  getSnapshot() {
    this.rollPeriods();
    const now = Date.now();
    return {
      killSwitchActive: this.killSwitchActive,
      circuitBreakerOpen: this.circuitOpenUntilMs > now,
      circuitCooldownRemainingMs: Math.max(0, this.circuitOpenUntilMs - now),
      consecutiveProviderFailures: this.consecutiveProviderFailures,
      activeGlobalCount: this.activeGlobalCount,
      currentDay: this.currentDay,
      currentMonth: this.currentMonth,
      dailyRequests: this.dailyRequests,
      monthlyRequests: this.monthlyRequests,
      dailyEstimatedUsd: Number(this.dailyEstimatedUsd.toFixed(4)),
      monthlyEstimatedUsd: Number(this.monthlyEstimatedUsd.toFixed(4)),
      config: { ...this.config },
      recentAlerts: this.alerts.slice(-10),
    };
  }
}

export const costProtectionGuard = new CostProtectionGuard();
