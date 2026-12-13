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
 * Dynamic Few-Shot Engine (100% local, zero paid API calls):
 * - Selects ONLY from `split === 'dev'` + operator-curated examples.
 * - STRICTLY EXCLUDES `split === 'holdout'` (and `validation`) to prevent data leakage!
 * - Caps at 1–3 concise examples within a strict token budget.
 * - Wraps examples with an explicit anti-fact-leakage boundary so the model learns
 *   reasoning & presentation style ONLY and NEVER copies facts/cards from examples.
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
  const maxExamples = Math.min(3, Math.max(1, params.maxExamples ?? 2));
  const tokenBudget = params.tokenBudget ?? 420;
  const excludedHoldoutCount = params.records.filter(
    (r) => r.split === 'holdout' || r.split === 'validation'
  ).length;

  if (!params.enabled) {
    return {
      promptBlock: '',
      trace: {
        enabled: false,
        selectedIds: [],
        candidateCount: 0,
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
