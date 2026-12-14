import { normalizeVietnameseText } from '../contextEngine';
import { TAROT_DECK_MAP } from '../deck';
import type { DrawnCard } from '../types';
import { evaluateAntiBarnumV7 } from './antiBarnumValidator';
import type {
  AmbivalencePairV7,
  DeepContextV7,
  GoldenInsightCandidateScoreV7,
  GoldenInsightResultV7,
  MultiLabelEmotionResultV7,
  PsychologicalHypothesisV7,
} from './types';

function tokenOverlapRatio(a: string, b: string): number {
  const ta = new Set(normalizeVietnameseText(a).split(/\s+/).filter((t) => t.length >= 3));
  const tb = new Set(normalizeVietnameseText(b).split(/\s+/).filter((t) => t.length >= 3));
  if (ta.size === 0 || tb.size === 0) return 0;
  let inter = 0;
  for (const t of ta) {
    if (tb.has(t)) inter += 1;
  }
  return inter / Math.min(ta.size, tb.size);
}

/**
 * Exact §9 weighted scoring for a Golden Insight candidate:
 * - Context specificity: 25%
 * - Evidence grounding:  30%
 * - Emotional relevance: 20%
 * - Novelty (non-verbatim & reframing angle): 15%
 * - Tarot relevance:     10%
 * Hard-gates out any candidate with factual mismatch, counter-evidence, or Barnum failure!
 */
export function scoreGoldenInsightCandidateV7(params: {
  textVi: string;
  hypothesis: PsychologicalHypothesisV7;
  deepContext: DeepContextV7;
  emotions: MultiLabelEmotionResultV7;
  drawnCards: DrawnCard[];
}): GoldenInsightCandidateScoreV7 {
  const { textVi, hypothesis, deepContext, emotions, drawnCards } = params;
  const hardGateFailures: string[] = [];

  const barnumCheck = evaluateAntiBarnumV7(textVi);
  if (!barnumCheck.passed) {
    hardGateFailures.push(
      `Không đạt Anti-Barnum: ${barnumCheck.flaggedPatterns.map((f) => f.category).join(', ')}`
    );
  }
  if (hypothesis.counterEvidence.length > 0) {
    hardGateFailures.push('Giả thuyết nền có counter-evidence bác bỏ.');
  }
  if (hypothesis.supportingEvidence.length === 0) {
    hardGateFailures.push('Thiếu evidence span trực tiếp từ lời người dùng.');
  }

  // Hard-gate: Never contradict explicit no_reconciliation or never_officially_dated
  const normInsight = normalizeVietnameseText(textVi);
  if (
    deepContext.explicitConstraints.includes('no_reconciliation') &&
    /\b(quay lai voi nhau|tai hop)\b/.test(normInsight) &&
    !/\b(khong quay lai)\b/.test(normInsight)
  ) {
    hardGateFailures.push('Mâu thuẫn với khẳng định không muốn quay lại của người dùng.');
  }
  if (
    deepContext.explicitConstraints.includes('never_officially_dated') &&
    /\b(chia tay|nguoi yeu cu)\b/.test(normInsight) &&
    !/\b(chua tung|khong phai)\b/.test(normInsight)
  ) {
    hardGateFailures.push('Gọi nhầm người chưa từng yêu là người yêu cũ / chia tay.');
  }

  // 1. Context specificity (0..100, weight 25%)
  const feat = hypothesis.ltrFeatures;
  const contextSpecificity = Math.round(
    Math.min(
      100,
      ((feat?.specificity ?? 0.5) * 0.5 +
        (feat?.entityCompatibility ?? 0.5) * 0.3 +
        (feat?.intentCompatibility ?? 0.5) * 0.2) *
        100
    )
  );

  // 2. Evidence grounding (0..100, weight 30%)
  const evidenceCountScore = Math.min(1, hypothesis.supportingEvidence.length / 2);
  const evidenceGrounding = Math.round(
    Math.min(
      100,
      (evidenceCountScore * 0.55 + (feat?.evidenceCoverage ?? 0.5) * 0.45) * 100
    )
  );

  // 3. Emotional relevance (0..100, weight 20%)
  const emotionalRelevance = Math.round(
    Math.min(
      100,
      (emotions.insufficientEvidence
        ? 55
        : (feat?.emotionalRelevance ?? 0.4) * 75 +
          (emotions.emotionalConflicts.length > 0 ? 25 : 15))
    )
  );

  // 4. Novelty (0..100, weight 15%) — must NOT verbatim repeat user question, and SHOULD offer contrast/reframe
  const verbatimOverlap = tokenOverlapRatio(textVi, deepContext.originalText);
  const hasReframingContrast = /\b(khong phai.*ma la|thay vi|khong nhat thiet|doi khi|khac voi|hon la)\b/.test(
    normInsight
  );
  const novelty = Math.round(
    Math.max(
      0,
      Math.min(100, (1 - Math.min(0.85, verbatimOverlap)) * 65 + (hasReframingContrast ? 35 : 10))
    )
  );

  // 5. Tarot relevance (0..100, weight 10%)
  const drawnEnNames = drawnCards
    .map((d) => TAROT_DECK_MAP[d.cardId]?.nameEn ?? '')
    .filter(Boolean);
  const tarotDirectHit = hypothesis.relevantTarotSymbolism.some((sym) =>
    drawnEnNames.some((n) => n.toLowerCase() === sym.toLowerCase())
  );
  const tarotRelevance = tarotDirectHit
    ? 95
    : drawnCards.length > 0
      ? Math.round((feat?.tarotRelevance ?? 0.45) * 100)
      : 40;

  const weightedTotal = Number(
    (
      contextSpecificity * 0.25 +
      evidenceGrounding * 0.3 +
      emotionalRelevance * 0.2 +
      novelty * 0.15 +
      tarotRelevance * 0.1
    ).toFixed(1)
  );

  return {
    contextSpecificity,
    evidenceGrounding,
    emotionalRelevance,
    novelty,
    tarotRelevance,
    weightedTotal,
    hardGatePassed: hardGateFailures.length === 0,
    hardGateFailures,
    barnumCheck,
  };
}

/**
 * Layer 13 of ARCANA V7 Pipeline: Golden Insight Research Pipeline (§9 & §33).
 * Selects ONE truly high-grounding, context-specific Golden Insight if it clears
 * both hard-gating and the quality threshold (>= 64/100).
 * Honestly returns `selected: null` when context is too brief/generic (never forces fake depth!).
 */
export function selectGoldenInsightV7(params: {
  rankedHypotheses: PsychologicalHypothesisV7[];
  ambivalence: AmbivalencePairV7[];
  deepContext: DeepContextV7;
  emotions: MultiLabelEmotionResultV7;
  drawnCards: DrawnCard[];
}): GoldenInsightResultV7 {
  const { rankedHypotheses, deepContext, emotions, drawnCards } = params;

  // Abstain honestly on ultra-short / neutral daily queries lacking personal story context
  const wordCount = deepContext.normalizedText.split(/\s+/).filter(Boolean).length;
  if (
    wordCount < 6 ||
    (deepContext.intentCategory === 'general' &&
      emotions.insufficientEvidence &&
      deepContext.extractedBehaviors.length === 0)
  ) {
    return {
      selected: null,
      abstainedReasonVi:
        'Câu hỏi ngắn hoặc mang tính tổng quan nhẹ — không ép tạo Golden Insight tâm lý khi thiếu dữ kiện câu chuyện cụ thể.',
      evaluatedCandidatesCount: 0,
    };
  }

  let best: GoldenInsightResultV7['selected'] = null;
  let evaluated = 0;

  const linkedCardNames = drawnCards
    .slice(0, 3)
    .map((d) => TAROT_DECK_MAP[d.cardId]?.nameVi ?? d.cardId);

  for (const hyp of rankedHypotheses) {
    const candidateText = hyp.goldenInsightCandidateVi?.trim();
    if (!candidateText) continue;
    evaluated += 1;

    const score = scoreGoldenInsightCandidateV7({
      textVi: candidateText,
      hypothesis: hyp,
      deepContext,
      emotions,
      drawnCards,
    });

    if (!score.hardGatePassed || score.weightedTotal < 62) {
      continue;
    }

    if (!best || score.weightedTotal > best.score.weightedTotal) {
      best = {
        textVi: candidateText,
        hypothesisId: hyp.hypothesisId,
        mechanismId: hyp.mechanismId,
        evidenceSpans: [...hyp.supportingEvidence],
        linkedCards: linkedCardNames,
        score,
      };
    }
  }

  if (!best) {
    return {
      selected: null,
      abstainedReasonVi:
        'Không có ứng viên Golden Insight nào vượt qua đồng thời ngưỡng điểm grounding (62/100) và kiểm định Anti-Barnum.',
      evaluatedCandidatesCount: evaluated,
    };
  }

  return {
    selected: best,
    abstainedReasonVi: null,
    evaluatedCandidatesCount: evaluated,
  };
}
