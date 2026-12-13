/**
 * THE ARCANA 5.0 — Smart Usage Economy Core Engine
 *
 * Shared deterministic module (used identically by Server & UI):
 * 1. Versioned Token-Based Usage Formula:
 *    weightedTokens = inputTokens + outputWeight * effectiveOutputTokens
 *    usagePoints    = ceil(weightedTokens / divisor)
 *    Default reference for DeepSeek: outputWeight = 4, divisor = 60.
 *    Example: 2,400 input + 900 output => 2,400 + 3,600 = 6,000 => 100 AI Usage Points.
 *    If reasoning tokens are already counted inside outputTokens, NEVER double-count.
 * 2. Adaptive Intelligence Budget (Nhanh / Tiêu chuẩn / Chuyên sâu) — default Tiêu chuẩn.
 * 3. Dual Usage Limit Windows:
 *    - 5-Hour Rolling Session Window (starts on first valid AI usage after prior window ends)
 *    - Weekly Limit resetting strictly at 00:00 Monday Asia/Ho_Chi_Minh (UTC+7), no rollover.
 * 4. Server-Trimmed Welcome Preview & Usage Dashboard contracts.
 */

import type { ProductPackageId, PlanOverridePatch } from './productCatalog';

export type IntelligenceBudgetMode = 'fast' | 'standard' | 'deep';

export const DEFAULT_INTELLIGENCE_BUDGET_MODE: IntelligenceBudgetMode = 'standard';

export const FIVE_HOUR_WINDOW_MS = 5 * 60 * 60 * 1000;
export const WELCOME_READING_TTL_MS = 60 * 60 * 1000; // 60 minutes TTL for unclaimed guest reading
const VIETNAM_UTC_OFFSET_MS = 7 * 60 * 60 * 1000; // Asia/Ho_Chi_Minh (UTC+7, no DST)

export interface UsageFormulaConfig {
  version: string;
  /** Multiplier for billable output tokens relative to input tokens (default: 4) */
  outputWeight: number;
  /** Divisor converting weighted tokens to AI Usage Points (default: 60) */
  divisor: number;
  /** When true, provider outputTokens already includes reasoning tokens — never double-count */
  reasoningIncludedInOutput: boolean;
  /** Internal cost accounting rates (USD per 1M tokens) for Admin budget control */
  inputUsdPer1M: number;
  outputUsdPer1M: number;
  /** Bounded conservative fallback tokens when provider omits usage metadata */
  conservativeFallbackInputTokens: number;
  conservativeFallbackOutputTokens: number;
  minPointsPerCall: number;
  maxPointsCapPerCall: number;
}

export const DEFAULT_USAGE_FORMULA_CONFIG: UsageFormulaConfig = {
  version: 'v2.0-deepseek-economy',
  outputWeight: 4,
  divisor: 60,
  reasoningIncludedInOutput: true,
  inputUsdPer1M: 0.27,
  outputUsdPer1M: 1.1,
  conservativeFallbackInputTokens: 2400,
  conservativeFallbackOutputTokens: 900,
  minPointsPerCall: 5,
  maxPointsCapPerCall: 450,
};

export interface IntelligenceBudgetProfile {
  mode: IntelligenceBudgetMode;
  labelVi: string;
  shortDescVi: string;
  consumptionHintVi: string;
  promptDepthDirectiveVi: string;
  maxCorpusEntries: number;
  maxFewShotTokens: number;
  maxHistoryTurns: number;
  maxOutputTokens: number;
  maxInputTokenTarget: number;
  /** Conservative reservation baselines for pre-flight atomic quota lock */
  reserveBaseInputTokens: number;
  reserveExpectedOutputTokens: number;
}

export const INTELLIGENCE_BUDGET_PROFILES: Record<
  IntelligenceBudgetMode,
  IntelligenceBudgetProfile
> = {
  fast: {
    mode: 'fast',
    labelVi: 'Nhanh',
    shortDescVi: 'Phản hồi gọn rõ, đi thẳng trọng tâm — hợp câu hỏi nhanh & hỏi tiếp',
    consumptionHintVi: 'Tiêu hao nhẹ (~35–60 điểm)',
    promptDepthDirectiveVi:
      'MỨC ĐỘ SUY NGHĨ: NHANH — Trả lời súc tích, tập trung trực tiếp câu hỏi trọng tâm trong 1 tổng quan ngắn và 3–4 gạch đầu dòng sắc nét, giữ đúng 1 Golden Insight cô đọng.',
    maxCorpusEntries: 3,
    maxFewShotTokens: 0,
    maxHistoryTurns: 2,
    maxOutputTokens: 750,
    maxInputTokenTarget: 1800,
    reserveBaseInputTokens: 1100,
    reserveExpectedOutputTokens: 420,
  },
  standard: {
    mode: 'standard',
    labelVi: 'Cân bằng',
    shortDescVi: 'Cân bằng chiều sâu, gạch đầu dòng rõ ràng, kết hợp lá bài & Golden Insight',
    consumptionHintVi: 'Tiêu hao cân bằng (~75–125 điểm)',
    promptDepthDirectiveVi:
      'MỨC ĐỘ SUY NGHĨ: CÂN BẰNG — Luận giải đầy đủ mạch kết nối các lá bài, trình bày gạch đầu dòng rõ ràng, giữ giọng văn tự nhiên và chốt bằng 1 Golden Insight sâu sắc.',
    maxCorpusEntries: 6,
    maxFewShotTokens: 260,
    maxHistoryTurns: 4,
    maxOutputTokens: 1450,
    maxInputTokenTarget: 2800,
    reserveBaseInputTokens: 1950,
    reserveExpectedOutputTokens: 820,
  },
  deep: {
    mode: 'deep',
    labelVi: 'Chuyên sâu',
    shortDescVi: 'Phân tích đa góc nhìn, biểu tượng RWS, tương tác lá bài & tổng hợp sâu',
    consumptionHintVi: 'Tiêu hao cao (~130–185 điểm)',
    promptDepthDirectiveVi:
      'MỨC ĐỘ SUY NGHĨ: CHUYÊN SÂU — Phân tích sâu biểu tượng Rider-Waite-Smith, đối chiếu căng thẳng/chuyển hóa giữa các lá bài, sắc thái tâm lý hợp lệ và đúc kết 1–2 Golden Insight giàu chiều sâu.',
    maxCorpusEntries: 10,
    maxFewShotTokens: 420,
    maxHistoryTurns: 6,
    maxOutputTokens: 1950,
    maxInputTokenTarget: 3600,
    reserveBaseInputTokens: 2700,
    reserveExpectedOutputTokens: 1250,
  },
};

export function normalizeBudgetMode(raw: unknown): IntelligenceBudgetMode {
  if (raw === 'fast' || raw === 'standard' || raw === 'deep') return raw;
  return DEFAULT_INTELLIGENCE_BUDGET_MODE;
}

export interface TokenUsageInput {
  inputTokens?: number | null;
  outputTokens?: number | null;
  /** Optional separately-billed reasoning tokens ONLY if not already inside outputTokens */
  billableReasoningTokens?: number | null;
  /** Optional explicit flag from provider indicating whether reasoning tokens are already inside outputTokens */
  reasoningAlreadyInOutput?: boolean;
  /** Fallback text lengths for bounded conservative estimation if provider omitted usage */
  fallbackPromptChars?: number;
  fallbackResponseChars?: number;
}

export interface UsageCalculationResult {
  inputTokens: number;
  outputTokens: number;
  billableReasoningTokens: number;
  effectiveOutputTokens: number;
  weightedTokens: number;
  usagePoints: number;
  usageSource: 'provider' | 'estimated';
  formulaVersion: string;
  estimatedCostUsd: number;
}

/**
 * Deterministic token-to-AI-Usage-Points calculator (§2).
 * - Uses exact provider usage when available.
 * - Never double-counts reasoning tokens already contained in outputTokens.
 * - Uses bounded conservative estimation with explicit `usageSource: 'estimated'` when provider omits usage.
 */
export function calculateUsagePoints(
  usage: TokenUsageInput,
  config: UsageFormulaConfig = DEFAULT_USAGE_FORMULA_CONFIG
): UsageCalculationResult {
  const hasProviderInput =
    typeof usage.inputTokens === 'number' && Number.isFinite(usage.inputTokens) && usage.inputTokens > 0;
  const hasProviderOutput =
    typeof usage.outputTokens === 'number' && Number.isFinite(usage.outputTokens) && usage.outputTokens > 0;

  let inputTokens: number;
  let outputTokens: number;
  let usageSource: 'provider' | 'estimated';

  if (hasProviderInput && hasProviderOutput) {
    inputTokens = Math.round(usage.inputTokens!);
    outputTokens = Math.round(usage.outputTokens!);
    usageSource = 'provider';
  } else {
    usageSource = 'estimated';
    const estInFromChars =
      typeof usage.fallbackPromptChars === 'number' && usage.fallbackPromptChars > 0
        ? Math.ceil(usage.fallbackPromptChars / 2.6)
        : config.conservativeFallbackInputTokens;
    const estOutFromChars =
      typeof usage.fallbackResponseChars === 'number' && usage.fallbackResponseChars > 0
        ? Math.ceil(usage.fallbackResponseChars / 2.5)
        : config.conservativeFallbackOutputTokens;
    // Bounded conservative estimation so missing provider telemetry never under-protects or explodes
    inputTokens = hasProviderInput
      ? Math.round(usage.inputTokens!)
      : Math.max(400, Math.min(8000, estInFromChars));
    outputTokens = hasProviderOutput
      ? Math.round(usage.outputTokens!)
      : Math.max(150, Math.min(3000, estOutFromChars));
  }

  const rawReasoning =
    typeof usage.billableReasoningTokens === 'number' &&
    Number.isFinite(usage.billableReasoningTokens) &&
    usage.billableReasoningTokens > 0
      ? Math.round(usage.billableReasoningTokens)
      : 0;

  const alreadyIncluded =
    typeof usage.reasoningAlreadyInOutput === 'boolean'
      ? usage.reasoningAlreadyInOutput
      : config.reasoningIncludedInOutput;

  const billableReasoningTokens = alreadyIncluded ? 0 : rawReasoning;
  const effectiveOutputTokens = outputTokens + billableReasoningTokens;
  const weightedTokens = inputTokens + config.outputWeight * effectiveOutputTokens;

  const rawPoints = Math.ceil(weightedTokens / Math.max(1, config.divisor));
  const usagePoints = Math.max(
    config.minPointsPerCall,
    Math.min(config.maxPointsCapPerCall, rawPoints)
  );

  const estimatedCostUsd = Number(
    (
      (inputTokens / 1_000_000) * config.inputUsdPer1M +
      (effectiveOutputTokens / 1_000_000) * config.outputUsdPer1M
    ).toFixed(6)
  );

  return {
    inputTokens,
    outputTokens,
    billableReasoningTokens,
    effectiveOutputTokens,
    weightedTokens,
    usagePoints,
    usageSource,
    formulaVersion: config.version,
    estimatedCostUsd,
  };
}

/**
 * Estimates pre-flight quota reservation strictly from request size, history length,
 * card count, and chosen Intelligence Budget Mode — NEVER penalizing emotional topics.
 */
export function estimateReservationPoints(
  params: {
    mode: IntelligenceBudgetMode;
    questionChars: number;
    cardCount: number;
    historyChars?: number;
    isFollowUp?: boolean;
  },
  config: UsageFormulaConfig = DEFAULT_USAGE_FORMULA_CONFIG
): UsageCalculationResult {
  const profile = INTELLIGENCE_BUDGET_PROFILES[params.mode];
  const questionTokens = Math.ceil(Math.max(20, Math.min(2500, params.questionChars)) / 2.6);
  const cardTokens = Math.min(10, Math.max(1, params.cardCount)) * 45;
  const historyTokens = Math.min(900, Math.ceil(Math.max(0, params.historyChars ?? 0) / 2.8));

  const estInputTokens = Math.min(
    profile.maxInputTokenTarget + 600,
    profile.reserveBaseInputTokens + questionTokens + cardTokens + historyTokens
  );
  const estOutputTokens = params.isFollowUp
    ? Math.round(profile.reserveExpectedOutputTokens * 0.72)
    : profile.reserveExpectedOutputTokens;

  const calc = calculateUsagePoints(
    {
      inputTokens: estInputTokens,
      outputTokens: estOutputTokens,
      reasoningAlreadyInOutput: true,
    },
    config
  );
  return {
    ...calc,
    usageSource: 'estimated',
  };
}

/**
 * Returns which Intelligence Budget modes fit within the user's current available quota.
 * Never auto-downgrades silently — caller presents choices to the user (§5).
 */
export function findAffordableBudgetModes(
  remainingPoints: number,
  params: {
    questionChars: number;
    cardCount: number;
    historyChars?: number;
    isFollowUp?: boolean;
  },
  config: UsageFormulaConfig = DEFAULT_USAGE_FORMULA_CONFIG
): Array<{ mode: IntelligenceBudgetMode; labelVi: string; estimatedPoints: number }> {
  const modes: IntelligenceBudgetMode[] = ['standard', 'fast', 'deep'];
  const affordable: Array<{ mode: IntelligenceBudgetMode; labelVi: string; estimatedPoints: number }> = [];
  for (const mode of modes) {
    const est = estimateReservationPoints({ ...params, mode }, config);
    if (est.usagePoints <= remainingPoints) {
      affordable.push({
        mode,
        labelVi: INTELLIGENCE_BUDGET_PROFILES[mode].labelVi,
        estimatedPoints: est.usagePoints,
      });
    }
  }
  return affordable;
}

// ============================================================================
// Dual Usage Limit Time-Window Helpers (Rolling 5H + Monday 00:00 ICT Weekly)
// ============================================================================

export interface VietnamWeekBounds {
  weekKey: string; // YYYY-MM-DD of Monday in Asia/Ho_Chi_Minh
  weekStartMs: number;
  weekEndMs: number;
  weekStartIso: string;
  weekEndIso: string;
}

/**
 * Computes exact weekly reset boundaries at 00:00 Monday Asia/Ho_Chi_Minh (UTC+7),
 * independent of the host server's system timezone.
 */
export function getVietnamWeekBounds(nowMs: number = Date.now()): VietnamWeekBounds {
  const vnWall = new Date(nowMs + VIETNAM_UTC_OFFSET_MS);
  const utcDay = vnWall.getUTCDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const daysSinceMonday = (utcDay + 6) % 7;

  const mondayWallStartMs = Date.UTC(
    vnWall.getUTCFullYear(),
    vnWall.getUTCMonth(),
    vnWall.getUTCDate() - daysSinceMonday,
    0,
    0,
    0,
    0
  );
  const mondayDate = new Date(mondayWallStartMs);
  const yyyy = mondayDate.getUTCFullYear();
  const mm = String(mondayDate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(mondayDate.getUTCDate()).padStart(2, '0');

  const weekStartMs = mondayWallStartMs - VIETNAM_UTC_OFFSET_MS;
  const weekEndMs = weekStartMs + 7 * 24 * 60 * 60 * 1000;

  return {
    weekKey: `${yyyy}-${mm}-${dd}`,
    weekStartMs,
    weekEndMs,
    weekStartIso: new Date(weekStartMs).toISOString(),
    weekEndIso: new Date(weekEndMs).toISOString(),
  };
}

export type QuotaBarSeverity = 'normal' | 'warning' | 'critical';

/**
 * UI progress bar color thresholds (§12):
 * - 0–69%: normal (champagne gold / neutral)
 * - 70–89%: warning (deep amber)
 * - 90–100%: critical (clear alert)
 */
export function getQuotaBarSeverity(percentUsed: number): QuotaBarSeverity {
  if (percentUsed >= 90) return 'critical';
  if (percentUsed >= 70) return 'warning';
  return 'normal';
}

export function formatVietnamDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  const vn = new Date(ms + VIETNAM_UTC_OFFSET_MS);
  const hh = String(vn.getUTCHours()).padStart(2, '0');
  const mi = String(vn.getUTCMinutes()).padStart(2, '0');
  const dd = String(vn.getUTCDate()).padStart(2, '0');
  const mo = String(vn.getUTCMonth() + 1).padStart(2, '0');
  const yy = vn.getUTCFullYear();
  return `${hh}:${mi} · ${dd}/${mo}/${yy} (ICT)`;
}

export function formatResetCountdownVi(iso: string | null | undefined, nowMs: number = Date.now()): string {
  if (!iso) return 'Bắt đầu tính khi bạn dùng AI';
  const targetMs = Date.parse(iso);
  if (!Number.isFinite(targetMs)) return '—';
  const diffMs = Math.max(0, targetMs - nowMs);
  if (diffMs <= 60_000) return 'Sắp reset (< 1 phút)';
  const totalMins = Math.ceil(diffMs / 60_000);
  const days = Math.floor(totalMins / (60 * 24));
  const hours = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;
  if (days > 0) return `Còn ${days} ngày ${hours} giờ`;
  if (hours > 0) return `Còn ${hours} giờ ${mins} phút`;
  return `Còn ${mins} phút`;
}

// ============================================================================
// Shared API Snapshot Contracts
// ============================================================================

export interface QuotaWindowSnapshot {
  limit: number;
  used: number;
  reserved: number;
  remaining: number;
  percentUsed: number;
  severity: QuotaBarSeverity;
  windowStartAt: string | null;
  resetAt: string | null;
  weekKey?: string;
}

export interface UsageQuotaSnapshot {
  userId: string;
  planId: ProductPackageId;
  planCode: 'FREE' | 'MINI' | 'PLUS' | 'PREMIUM';
  planName: string;
  isPaidActive: boolean;
  planActivatedAt: string | null;
  planExpiresAt: string | null;
  fiveHour: QuotaWindowSnapshot;
  weekly: QuotaWindowSnapshot;
  /** Minimum of remaining 5H and remaining Weekly — immediate usable headroom */
  effectiveRemaining: number;
  nearLimit: boolean;
  exhausted: boolean;
  welcomeClaimed: boolean;
  formulaVersion: string;
  updatedAt: string;
}

/**
 * Strictly server-trimmed Welcome Reading Preview (§8).
 * Contains ZERO locked reading body text — the locked region on the client renders pure UI skeletons.
 */
export interface WelcomePreviewPayload {
  welcomeId: string;
  title: string;
  overview: string;
  previewPoints: string[];
  /** Safety notices are NEVER hidden or blurred */
  safetyNoticeVi?: string;
  lockedSectionCount: number;
  lockedGoldenInsightCount: number;
  lockedCardBreakdownCount: number;
  cards: Array<{
    cardId: string;
    cardNameVi: string;
    positionLabel: string;
    orientation: 'upright' | 'reversed';
  }>;
  expiresAt: string;
  providerMode: 'deepseek_ckey_live' | 'staging_symbolic_preview';
  stagingNoticeVi?: string;
}

export interface EconomyRuntimeConfig {
  formula: UsageFormulaConfig;
  planOverrides: Partial<Record<ProductPackageId, PlanOverridePatch>>;
  welcomeReadingPaused: boolean;
  freeCloudAiPaused: boolean;
  welcomeDailyBudgetUsd: number;
  welcomeDailyMaxRequests: number;
  estimatedPaymentFeePercent: number;
  updatedAt: string;
}

export interface AdminEconomyOverview {
  totalVisitors: number;
  welcomeRequests: number;
  guestPreviewConversions: number;
  guestPreviewConversionRate: number;
  totalRegisteredUsers: number;
  loginRate: number;
  usersByPlan: Record<ProductPackageId, number>;
  aiCostUsdByGroup: {
    welcome: number;
    arcana_free: number;
    arcana_mini: number;
    arcana_plus: number;
    arcana_premium: number;
  };
  avgInputTokens: number;
  avgOutputTokens: number;
  avgCostUsdPerReading: number;
  revenueVnd: number;
  estimatedPaymentFeesVnd: number;
  remainingDailyBudgetUsd: number;
  remainingMonthlyBudgetUsd: number;
  remainingWelcomeDailyBudgetUsd: number;
  fiveHourUsageDistribution: {
    bucket0to39: number;
    bucket40to69: number;
    bucket70to89: number;
    bucket90to100: number;
  };
  weeklyUsageDistribution: {
    bucket0to39: number;
    bucket40to69: number;
    bucket70to89: number;
    bucket90to100: number;
  };
  quotaHitRate: number;
  totalAiReadingsCount: number;
  failedAiReadingsCostUsd: number;
  config: EconomyRuntimeConfig;
}
