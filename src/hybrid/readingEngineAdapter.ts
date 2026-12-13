import { normalizeUnicodeInput } from '../shared/inputLimits';
import { TAROT_DECK_MAP } from '../shared/deck';
import { renderStructured4ToPlainText } from '../shared/readingResponse4';
import type {
  AIProviderMode,
  ConnectionTelemetry,
  ConversationTurn,
  DeepSeekErrorCategory,
  DrawnCard,
  ExperimentArm,
  HybridDepth,
  IntelligenceMode,
  ReadingResponseMeta,
  ReadingStyle,
  SafetyAssessment,
  SpreadType,
  TarotReadingStructured,
} from '../shared/types';
import {
  requestFollowUpReading,
  requestTarotReading,
  type ApiErrorWithMeta,
  type ReadingApiResponse,
} from '../lib/apiClient';
import type { IntelligenceBudgetMode, UsageQuotaSnapshot } from '../shared/usageEconomy';

/**
 * THE ARCANA — Hybrid Edition
 * ReadingEngineAdapter
 *
 * Bridges THE ARCANA's original Deck Engine (78-card index 0..77, roles, spreads,
 * Memory V1.0, Private Session, Offline Web Worker) with ARCANA MINI V2.0's working
 * Hybrid Intelligence API (/api/reading, /api/followup).
 *
 * Hard Guarantees:
 * 1. THE ARCANA Deck Engine remains the single source of truth for card IDs, orientations, and positions.
 * 2. Private Session strictly forces OFFLINE local execution — ZERO network requests.
 * 3. Memory V1.0 stays strictly on-device unless explicitly exported by the user.
 * 4. Offline & Mock responses are always labeled honestly and never disguised as live Gemini API.
 */

export type EngineMode = 'hybrid_ai' | 'ai_only' | 'offline';

export interface ArcanaDrawLike {
  id: number;
  rev: boolean;
}

export interface ArcanaSessionLike {
  id: string;
  question: string;
  spread: string;
  picked: ArcanaDrawLike[];
  roles: string[];
  messages: string[];
  style: number;
  depth: number;
  daily: boolean;
  topic: string;
}

export interface HybridEngineSettings {
  engineMode: EngineMode;
  provider: AIProviderMode;
  model: string;
  hybridDepth: HybridDepth;
  budgetMode?: IntelligenceBudgetMode;
}

export const DEFAULT_HYBRID_ENGINE_SETTINGS: HybridEngineSettings = {
  engineMode: 'offline',
  provider: 'deepseek_ckey',
  model: 'deepseek-v4.1-flash',
  hybridDepth: 'fast',
  budgetMode: 'standard',
};

export interface AdaptedTurnMetadata {
  effectiveMode: EngineMode;
  requestedMode: EngineMode;
  forcedByPrivacy: boolean;
  providerLabel: string;
  isOffline: boolean;
  isMock: boolean;
  apiVerified: boolean;
  model: string;
  responseTimeMs: number;
  structured?: TarotReadingStructured;
  meta?: ReadingResponseMeta;
  safety?: SafetyAssessment;
  blockedBySafety?: boolean;
}

export interface AdaptedReadingResult {
  ok: true;
  text: string;
  used: string[];
  turnMeta: AdaptedTurnMetadata;
  telemetry?: ConnectionTelemetry;
  quota?: UsageQuotaSnapshot;
  usageReceipt?: ReadingApiResponse['usageReceipt'];
  turnRefundedNoticeVi?: string;
  memoryError?: boolean;
}

export interface AdaptedReadingError {
  ok: false;
  error: string;
  errorCategory?: DeepSeekErrorCategory;
  errorCode?: string;
  aborted: boolean;
  canFallbackOffline: boolean;
  telemetry?: ConnectionTelemetry;
  quota?: UsageQuotaSnapshot;
  resetAt?: string | null;
  suggestedModes?: Array<{ mode: IntelligenceBudgetMode; labelVi: string; estimatedPoints: number }>;
}

export type AdaptedReadingOutcome = AdaptedReadingResult | AdaptedReadingError;

const PAD2 = (n: number) => String(n).padStart(2, '0');

/**
 * Exact 1-to-1 mapping from THE ARCANA's numeric card index (0..77) to ARCANA MINI canonical cardId.
 *
 * Original THE ARCANA ordering (verified in src/arcana/cards.ts & docs/ASSET_REGISTRY.md):
 * - 0..21  : Major Arcana (The Fool .. The World)
 * - 22..35 : Cups (Ace .. King)
 * - 36..49 : Pentacles (Ace .. King)
 * - 50..63 : Swords (Ace .. King)
 * - 64..77 : Wands (Ace .. King)
 */
export function arcanaIndexToCardId(index: number): string {
  if (!Number.isInteger(index) || index < 0 || index > 77) {
    throw new RangeError(`Invalid THE ARCANA card index: ${index}`);
  }
  if (index < 22) {
    return `major-${PAD2(index)}`;
  }
  const offset = index - 22;
  const suitGroup = Math.floor(offset / 14);
  const rank = (offset % 14) + 1;
  const suitPrefix = ['cups', 'pentacles', 'swords', 'wands'][suitGroup];
  const cardId = `${suitPrefix}-${PAD2(rank)}`;
  if (!TAROT_DECK_MAP[cardId]) {
    throw new Error(`Mapped cardId "${cardId}" missing in TAROT_DECK_MAP`);
  }
  return cardId;
}

export function cardIdToArcanaIndex(cardId: string): number {
  const match = /^(major|cups|pentacles|swords|wands)-(\d{2})$/.exec(cardId);
  if (!match) {
    throw new RangeError(`Invalid canonical cardId: ${cardId}`);
  }
  const [, suit, numStr] = match;
  const num = Number(numStr);
  if (suit === 'major') {
    if (num < 0 || num > 21) throw new RangeError(`Invalid major card number: ${num}`);
    return num;
  }
  if (num < 1 || num > 14) throw new RangeError(`Invalid minor card number: ${num}`);
  const suitBase: Record<string, number> = {
    cups: 22,
    pentacles: 36,
    swords: 50,
    wands: 64,
  };
  return suitBase[suit] + (num - 1);
}

/**
 * Preserves exact card IDs, orientations, order, and position labels from THE ARCANA Deck Engine.
 */
export function mapArcanaDrawToDrawnCards(
  picked: ArcanaDrawLike[],
  roles: string[],
): DrawnCard[] {
  return picked.map((draw, i) => ({
    cardId: arcanaIndexToCardId(draw.id),
    orientation: draw.rev ? 'reversed' : 'upright',
    positionIndex: i,
    positionLabel: roles[i]?.trim() || `Vị trí ${i + 1}`,
    revealed: true,
  }));
}

export function mapArcanaSpreadToSpreadType(
  spreadName: string,
  cardCount: number,
): SpreadType {
  if (cardCount === 1) return 'one';
  if (cardCount === 3) return 'three';
  if (cardCount === 4 && spreadName === 'Tình yêu') return 'four_love';
  if (cardCount === 5) return 'five_deep';
  return 'custom';
}

export function mapArcanaStyleToReadingStyle(
  styleIndex: number,
  depthIndex: number,
): ReadingStyle {
  if (styleIndex === 2) return 'direct';
  if (styleIndex === 4 || depthIndex === 2) return 'deep';
  return 'gentle';
}

/**
 * Resolves effective engine mode with non-negotiable Private Session protection.
 */
export function resolveEffectiveEngineMode(
  requestedMode: EngineMode,
  privateMode: boolean,
): { effectiveMode: EngineMode; forcedByPrivacy: boolean } {
  if (privateMode) {
    return { effectiveMode: 'offline', forcedByPrivacy: true };
  }
  return { effectiveMode: requestedMode, forcedByPrivacy: false };
}

/**
 * Converts THE ARCANA's alternating messages array [reader0, user1, reader1, user2, reader2...]
 * into structured ConversationTurn[] for /api/followup.
 */
export function buildConversationHistoryFromSession(
  session: ArcanaSessionLike,
): ConversationTurn[] {
  const turns: ConversationTurn[] = [];
  const baseTs = new Date().toISOString();
  if (session.question.trim()) {
    turns.push({
      id: `${session.id}-q0`,
      role: 'user',
      content: session.question.trim(),
      timestamp: baseTs,
    });
  }
  session.messages.forEach((msg, idx) => {
    turns.push({
      id: `${session.id}-m${idx}`,
      role: idx % 2 === 0 ? 'reader' : 'user',
      content: msg,
      timestamp: baseTs,
    });
  });
  return turns;
}

/**
 * Formats validated TarotReadingStructured output into natural, cohesive Vietnamese prose
 * suited for THE ARCANA's original reading aside without technical jargon.
 */
export function formatStructuredReadingForArcana(
  structured: TarotReadingStructured,
  isFollowUp: boolean,
): string {
  if (structured.v4) {
    return renderStructured4ToPlainText(structured.v4);
  }

  const blocks: string[] = [];

  if (structured.directAnswer?.trim()) {
    blocks.push(structured.directAnswer.trim());
  }

  if (structured.reading?.trim()) {
    blocks.push(structured.reading.trim());
  }

  if (!isFollowUp && structured.cardInterpretations?.length > 0) {
    const cardLines = structured.cardInterpretations
      .map((item) => {
        const orient = item.orientation === 'reversed' ? 'Ngược' : 'Xuôi';
        return `• ${item.positionLabel} — ${item.cardNameVi} (${orient}): ${item.interpretation.trim()}`;
      })
      .join('\n');
    if (cardLines) {
      blocks.push(cardLines);
    }
  }

  if (structured.psychologicalInsight?.trim()) {
    blocks.push(`Góc nhìn tâm lý: ${structured.psychologicalInsight.trim()}`);
  }

  if (structured.practicalGuidance?.trim()) {
    blocks.push(`Gợi ý bước tiếp theo: ${structured.practicalGuidance.trim()}`);
  }

  if (structured.signatureInsight?.trim()) {
    blocks.push(`✦ ${structured.signatureInsight.trim()}`);
  }

  return blocks.join('\n\n');
}

export function buildHonestEngineBadge(turnMeta: AdaptedTurnMetadata): string {
  if (turnMeta.forcedByPrivacy) {
    return 'Riêng tư · Offline trên thiết bị (0 kết nối ngoài)';
  }
  if (turnMeta.isOffline) {
    return 'OFFLINE INTELLIGENCE · Xử lý trên thiết bị (0 API)';
  }
  const modeLabel = turnMeta.effectiveMode === 'hybrid_ai' ? 'Hybrid AI' : 'AI Only';
  if (turnMeta.isMock) {
    return `Mock Mode (Mô phỏng) · ${modeLabel}`;
  }
  if (turnMeta.meta?.provider === 'deepseek_ckey') {
    const dsMode =
      turnMeta.effectiveMode === 'hybrid_ai' ? 'DEEPSEEK HYBRID' : 'DEEPSEEK AI ONLY';
    return `DeepSeek (${turnMeta.model}) · ${dsMode}`;
  }
  return `Gemini API (${turnMeta.model}) · ${modeLabel}`;
}

export interface AdapterDependencies {
  runOffline: (params: {
    session: ArcanaSessionLike;
    followUpText: string;
    allowMemory: boolean;
  }) => Promise<{ text: string; used: string[]; memoryError?: boolean }>;
  callReadingApi?: typeof requestTarotReading;
  callFollowUpApi?: typeof requestFollowUpReading;
}

export async function executeAdaptedReading(
  params: {
    session: ArcanaSessionLike;
    followUpText: string;
    isClarifierUpdate: boolean;
    privateMode: boolean;
    engineSettings: HybridEngineSettings;
    adminToken?: string | null;
    csrfToken?: string | null;
    idempotencyKey?: string;
    signal?: AbortSignal;
  },
  deps: AdapterDependencies,
): Promise<AdaptedReadingOutcome> {
  const startedAt = Date.now();
  const { effectiveMode, forcedByPrivacy } = resolveEffectiveEngineMode(
    params.engineSettings.engineMode,
    params.privateMode,
  );

  // 1. OFFLINE or PRIVATE SESSION: Strictly local on-device execution, zero external requests.
  if (effectiveMode === 'offline') {
    try {
      const offlineResult = await deps.runOffline({
        session: params.session,
        followUpText: params.followUpText,
        allowMemory: !params.privateMode && !params.session.daily,
      });
      const turnMeta: AdaptedTurnMetadata = {
        effectiveMode: 'offline',
        requestedMode: params.engineSettings.engineMode,
        forcedByPrivacy,
        providerLabel: forcedByPrivacy
          ? 'Riêng tư · Offline trên thiết bị'
          : 'Offline Engine · Trên thiết bị',
        isOffline: true,
        isMock: false,
        apiVerified: false,
        model: 'the-arcana-offline-v3',
        responseTimeMs: Math.max(1, Date.now() - startedAt),
      };
      return {
        ok: true,
        text: offlineResult.text,
        used: offlineResult.used,
        turnMeta,
        memoryError: offlineResult.memoryError,
      };
    } catch (err) {
      const aborted = params.signal?.aborted === true;
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Không thể diễn giải bằng bộ máy Offline. Hãy thử lại.',
        aborted,
        canFallbackOffline: false,
      };
    }
  }

  // 2. ONLINE MODES (AI_ONLY or HYBRID_AI) -> Route to verified ARCANA MINI V2.0 API
  const callReading = deps.callReadingApi ?? requestTarotReading;
  const callFollowUp = deps.callFollowUpApi ?? requestFollowUpReading;

  const drawnCards = mapArcanaDrawToDrawnCards(
    params.session.picked,
    params.session.roles,
  );
  const spreadType = mapArcanaSpreadToSpreadType(
    params.session.spread,
    drawnCards.length,
  );
  const style = mapArcanaStyleToReadingStyle(
    params.session.style,
    params.session.depth,
  );
  const intelligenceMode: IntelligenceMode =
    effectiveMode === 'hybrid_ai' ? 'hybrid_ai' : 'ai_only';
  const experimentArm: ExperimentArm =
    effectiveMode === 'hybrid_ai' ? 'C_full_hybrid' : 'A_ai_only';
  const retrievalMode = effectiveMode === 'hybrid_ai' ? 'hybrid_rag' : 'ai_only';

  const isFollowUp =
    params.followUpText.trim().length > 0 ||
    (params.isClarifierUpdate && params.session.messages.length > 0);

  try {
    let response: ReadingApiResponse;

    if (isFollowUp) {
      const followUpMessage =
        params.followUpText.trim() ||
        `Mình vừa rút thêm lá làm rõ cho vị trí "${params.session.roles[params.session.roles.length - 1] ?? 'Làm rõ'}". Hãy nối lá mới rút này vào trải bài hiện tại.`;

      response = await callFollowUp(
        {
          originalQuestion: params.session.question,
          spreadType,
          drawnCards,
          history: buildConversationHistoryFromSession(params.session),
          followUpMessage,
          style,
          provider: params.engineSettings.provider,
          model: params.engineSettings.model,
          retrievalMode,
          intelligenceMode,
          hybridDepth:
            params.engineSettings.provider === 'deepseek_ckey'
              ? 'fast'
              : params.engineSettings.hybridDepth,
          experimentArm,
          budgetMode: params.engineSettings.budgetMode ?? 'standard',
          ...(params.idempotencyKey ? { idempotencyKey: params.idempotencyKey } : {}),
        },
        params.signal,
        params.adminToken,
        params.csrfToken,
      );
    } else {
      const normalizedQuestion =
        normalizeUnicodeInput(params.session.question).trim().length >= 4
          ? normalizeUnicodeInput(params.session.question).trim()
          : 'Thông điệp dành cho tôi hôm nay';

      response = await callReading(
        {
          question: normalizedQuestion,
          spreadType,
          drawnCards,
          style,
          provider: params.engineSettings.provider,
          model: params.engineSettings.model,
          retrievalMode,
          intelligenceMode,
          hybridDepth:
            params.engineSettings.provider === 'deepseek_ckey'
              ? 'fast'
              : params.engineSettings.hybridDepth,
          experimentArm,
          budgetMode: params.engineSettings.budgetMode ?? 'standard',
          ...(params.idempotencyKey ? { idempotencyKey: params.idempotencyKey } : {}),
        },
        params.signal,
        params.adminToken,
        params.csrfToken,
      );
    }

    if (response.blockedBySafety && response.safety) {
      const hotlines = response.safety.hotlinesVi?.length
        ? `\n\nNguồn hỗ trợ khẩn cấp: ${response.safety.hotlinesVi.join(' · ')}`
        : '';
      const safetyText = `${response.safety.reasonVi}\n\n${response.safety.guidanceVi}${hotlines}`;
      return {
        ok: true,
        text: safetyText,
        used: [],
        telemetry: response.telemetry,
        turnMeta: {
          effectiveMode,
          requestedMode: params.engineSettings.engineMode,
          forcedByPrivacy: false,
          providerLabel: 'Bảo vệ an toàn · Safety Router',
          isOffline: false,
          isMock: params.engineSettings.provider === 'mock',
          apiVerified: false,
          model: params.engineSettings.model,
          responseTimeMs: Math.max(1, Date.now() - startedAt),
          safety: response.safety,
          blockedBySafety: true,
        },
      };
    }

    if (!response.structured || !response.meta) {
      return {
        ok: false,
        error: response.error || 'Phản hồi từ AI không chứa nội dung luận giải hợp lệ.',
        aborted: false,
        canFallbackOffline: true,
        telemetry: response.telemetry,
      };
    }

    const formattedText = formatStructuredReadingForArcana(
      response.structured,
      isFollowUp,
    );
    const turnMeta: AdaptedTurnMetadata = {
      effectiveMode,
      requestedMode: params.engineSettings.engineMode,
      forcedByPrivacy: false,
      providerLabel: '',
      isOffline: false,
      isMock: response.meta.isMock,
      apiVerified: response.meta.apiVerified,
      model: response.meta.model,
      responseTimeMs: response.meta.responseTimeMs,
      structured: response.structured,
      meta: response.meta,
    };
    turnMeta.providerLabel = buildHonestEngineBadge(turnMeta);

    return {
      ok: true,
      text: formattedText,
      used: response.meta.hybrid?.usedCorpusIds ?? [],
      turnMeta,
      telemetry: response.telemetry,
      quota: response.quota,
      usageReceipt: response.usageReceipt,
      turnRefundedNoticeVi: response.turnRefundedNoticeVi,
    };
  } catch (err) {
    const isAborted =
      params.signal?.aborted === true ||
      (err instanceof Error && err.name === 'AbortError');
    const typedErr = err as ApiErrorWithMeta;
    return {
      ok: false,
      error: isAborted
        ? 'Đã hủy yêu cầu luận giải.'
        : typedErr?.message ||
          'Không thể kết nối máy chủ AI. Các lá bài trên bàn vẫn được giữ nguyên — bạn có thể thử lại hoặc chuyển sang Offline.',
      errorCategory: typedErr?.errorCategory,
      errorCode: typedErr?.errorCode,
      aborted: isAborted,
      canFallbackOffline: !isAborted,
      telemetry: typedErr?.telemetry,
      quota: typedErr?.quota,
      resetAt: typedErr?.resetAt,
      suggestedModes: typedErr?.suggestedModes,
    };
  }
}
