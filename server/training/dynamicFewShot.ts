import { normalizeVietnameseText } from '../../src/shared/contextEngine';
import type {
  DrawnCard,
  FewShotSelectionTrace,
  IntentAnalysis4,
  TrainingRecord4,
} from '../../src/shared/types';

export interface DynamicFewShotResult {
  promptBlock: string;
  trace: FewShotSelectionTrace;
}

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 3.4);
}

function tokenize(text: string): Set<string> {
  return new Set(
    normalizeVietnameseText(text)
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 2)
  );
}

/**
 * Dynamic Few-Shot Engine V5 (100% local, zero paid API calls):
 * - Selects ONLY from `split === 'dev'` + operator-curated dev examples.
 * - STRICTLY EXCLUDES `split === 'holdout'` and `split === 'validation'` to prevent leakage.
 * - Adaptive example budget (§16):
 *     * 0 examples for simple straightforward queries (saves input tokens)
 *     * 1 concise example when misclassification risk exists (e.g. new person vs future partner,
 *       past crush vs ex, negation, healing opt-out)
 *     * At most 2 examples for complex multi-clause / multi-entity / correction queries
 * - Hard token budget cap: <= 420 tokens.
 * - Explicit anti-fact-leakage boundary so model never copies facts from examples.
 */
export function selectDynamicFewShotExamples(params: {
  enabled: boolean;
  question: string;
  drawnCards: DrawnCard[];
  intent: IntentAnalysis4;
  records: TrainingRecord4[];
  maxExamples?: number;
  tokenBudget?: number;
}): DynamicFewShotResult {
  const tokenBudget = Math.min(420, Math.max(200, params.tokenBudget ?? 420));
  const excludedHoldoutCount = params.records.filter(
    (r) => r.split === 'holdout' || r.split === 'validation'
  ).length;

  // Determine adaptive example count (0 / 1 / max 2)
  const normQ = normalizeVietnameseText(params.question);
  const hasMisclassRisk =
    params.intent.primaryIntent === 'future_partner' ||
    params.intent.primaryIntent === 'ex_partner' ||
    params.intent.neverLabelAsExPartner ||
    params.intent.suppressUnsolicitedHealing ||
    params.intent.relationshipState === 'new_person_talking' ||
    params.intent.relationshipState === 'new_person_present' ||
    params.intent.relationshipState === 'getting_to_know' ||
    params.intent.relationshipState === 'past_unrequited_crush' ||
    /\b(khong muon|chua tung|nguoi moi|dinh chinh)\b/.test(normQ);

  const isComplexQuery =
    params.question.length >= 160 ||
    params.intent.secondaryIntents.length >= 1 ||
    params.intent.excludedTopics.length >= 1 ||
    params.intent.timelineMarkers.length >= 2;

  const adaptiveMax = !hasMisclassRisk && !isComplexQuery
    ? 0
    : isComplexQuery && hasMisclassRisk
      ? 2
      : 1;
  const maxExamples = Math.min(2, params.maxExamples !== undefined ? Math.min(params.maxExamples, adaptiveMax) : adaptiveMax);

  if (!params.enabled || maxExamples === 0) {
    return {
      promptBlock: '',
      trace: {
        enabled: params.enabled,
        selectedIds: [],
        candidateCount: params.enabled ? params.records.filter((r) => r.split === 'dev').length : 0,
        estimatedTokens: 0,
        tokenBudget,
        excludedHoldoutCount,
      },
    };
  }

  // STRICT ANTI-LEAKAGE: Only dev split or operator-curated dev examples
  const eligible = params.records.filter((r) => r.split === 'dev');
  const qTokens = tokenize(params.question);
  const drawnIdSet = new Set(params.drawnCards.map((c) => c.cardId));

  const scored = eligible.map((rec) => {
    let score = 0;

    // 1. Primary intent / category match (strongest signal)
    if (rec.expectedIntent === params.intent.primaryIntent) score += 10;
    if (params.intent.secondaryIntents.includes(rec.expectedIntent)) score += 4;

    // 1b. Relationship state alignment (V5)
    const recRelState = (rec as unknown as { expectedRelationshipState?: string }).expectedRelationshipState;
    if (
      recRelState &&
      params.intent.relationshipState &&
      params.intent.relationshipState !== 'none' &&
      recRelState === params.intent.relationshipState
    ) {
      score += 6;
    }

    // 2. Operator curated examples get mild boost if same intent
    if (rec.source === 'operator_curated' && rec.expectedIntent === params.intent.primaryIntent) {
      score += 3;
    }

    // 3. Failure-guard alignment (e.g., future partner + suppress healing + never label ex)
    if (params.intent.suppressUnsolicitedHealing && rec.failureLabels.includes('over_psychologizing')) {
      score += 4;
    }
    if (params.intent.neverLabelAsExPartner && rec.failureLabels.includes('wrong_entity_label')) {
      score += 4;
    }

    // 4. Spread complexity match
    if (rec.cards.length === params.drawnCards.length) score += 1.5;

    // 5. Card overlap (small bonus for symbolic familiarity, never copying)
    const cardHits = rec.cards.filter((cid) => drawnIdSet.has(cid)).length;
    score += cardHits * 1.2;

    // 6. Lexical similarity
    const recTokens = tokenize(rec.question);
    let overlap = 0;
    for (const t of qTokens) {
      if (recTokens.has(t)) overlap += 1;
    }
    score += Math.min(3, overlap * 0.45);

    return { rec, score };
  });

  scored.sort((a, b) => b.score - a.score);

  const selected: TrainingRecord4[] = [];
  const formattedChunks: string[] = [];
  let usedTokens = 45; // header boundary overhead

  for (const item of scored) {
    if (selected.length >= maxExamples) break;
    if (item.score < 4) break;

    // Keep each example ultra-concise (reasoning pattern + compact style excerpt)
    const reasoning = item.rec.expectedReasoningPropositions.slice(0, 2).join(' | ');
    const answerExcerpt = item.rec.highQualityAnswer
      .split('\n')
      .filter((l) => l.trim())
      .slice(0, 6)
      .join('\n')
      .slice(0, 380);

    const chunk = [
      `Ví dụ mẫu (${item.rec.categoryLabelVi}):`,
      `- Cách lập luận chuẩn: ${reasoning}`,
      `- Phong cách trình bày chuẩn:\n${answerExcerpt}`,
    ].join('\n');

    const chunkTokens = estimateTokens(chunk);
    if (usedTokens + chunkTokens > tokenBudget && selected.length >= 1) {
      continue;
    }

    selected.push(item.rec);
    formattedChunks.push(chunk);
    usedTokens += chunkTokens;
  }

  if (selected.length === 0) {
    return {
      promptBlock: '',
      trace: {
        enabled: true,
        selectedIds: [],
        candidateCount: eligible.length,
        estimatedTokens: 0,
        tokenBudget,
        excludedHoldoutCount,
      },
    };
  }

  const promptBlock = [
    `HƯỚNG DẪN PHONG CÁCH & TƯ DUY TỪ VÍ DỤ CHUẨN (CHỈ HỌC CÁCH CẤU TRÚC VÀ LẬP LUẬN — TUYỆT ĐỐI KHÔNG SAO CHÉP DỮ KIỆN, SỰ KIỆN HAY TÊN LÁ BÀI TỪ VÍ DỤ SANG CÂU HỎI CỦA NGƯỜI XEM HIỆN TẠI):`,
    ...formattedChunks,
  ].join('\n\n');

  return {
    promptBlock,
    trace: {
      enabled: true,
      selectedIds: selected.map((s) => s.id),
      candidateCount: eligible.length,
      estimatedTokens: estimateTokens(promptBlock),
      tokenBudget,
      excludedHoldoutCount,
    },
  };
}
