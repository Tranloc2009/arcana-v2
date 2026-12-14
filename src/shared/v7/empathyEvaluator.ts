import { normalizeVietnameseText } from '../contextEngine';
import type { DeepContextV7, EmpathyEvaluationV7 } from './types';

const EMOTIONAL_REACTION_RX =
  /\b(de hieu|tu nhien|am ap|nhe long|ton trong|nang long|khong phan xet|cam giac|hut hang|met moi|day dut|chenh venh|de chiu|binh tinh)\b/;

const INTERPRETATION_RX =
  /\b(co the|duong nhu|mot mat.*mat khac|dieu khien ban|ranh gioi giua|khong chi.*ma con|thay vi|tuong phan|hai nhu cau|co ve)\b/;

const EXPLORATION_RX =
  /(?:\?|\b(dieu gi|khia canh nao|dau hieu nao|neu dat|ban thay|buoc nho nao|trong tuan nay)\b)/;

/**
 * Computational Empathy Quality Evaluator (PSY-003 — Sharma et al., EMNLP 2020 concept).
 * Evaluates 3 orthogonal dimensions (0..2 each) + traceable evidence-span grounding:
 * 1. Emotional Reactions (ER)
 * 2. Interpretations (IP)
 * 3. Explorations (EX)
 * Plus verifies that response tokens anchor back to real user context tokens (evidence spans).
 */
export function evaluateComputationalEmpathyV7(params: {
  responseText: string;
  deepContext: DeepContextV7;
  evidenceSpansUsed?: string[];
}): EmpathyEvaluationV7 {
  const normResp = normalizeVietnameseText(params.responseText);

  // 1. Emotional Reaction (0..2)
  const erMatches = normResp.match(new RegExp(EMOTIONAL_REACTION_RX.source, 'g')) ?? [];
  const emotionalReactionScore = erMatches.length >= 2 ? 2 : erMatches.length === 1 ? 1 : 0;

  // 2. Interpretation (0..2) — requires tentative hypothesis phrasing, not absolute claims
  const ipMatches = normResp.match(new RegExp(INTERPRETATION_RX.source, 'g')) ?? [];
  const interpretationScore = ipMatches.length >= 2 ? 2 : ipMatches.length === 1 ? 1 : 0;

  // 3. Exploration (0..2) — open-ended autonomy-respecting question
  const hasQuestionMark = params.responseText.includes('?');
  const exMatches = normResp.match(new RegExp(EXPLORATION_RX.source, 'g')) ?? [];
  const explorationScore =
    hasQuestionMark && exMatches.length >= 2 ? 2 : hasQuestionMark || exMatches.length >= 1 ? 1 : 0;

  // 4. Evidence Span Grounding Coverage
  const candidateSpans = [
    ...(params.evidenceSpansUsed ?? []),
    ...params.deepContext.confirmedFacts,
    ...params.deepContext.durationMarkers,
  ].filter((s) => s && s.trim().length >= 2);

  const matchedEvidenceSpans: string[] = [];
  for (const span of candidateSpans) {
    const normSpan = normalizeVietnameseText(span);
    const spanTokens = normSpan.split(/\s+/).filter((t) => t.length >= 3);
    if (spanTokens.length === 0) continue;
    let hits = 0;
    for (const tok of spanTokens) {
      if (normResp.includes(tok)) hits += 1;
    }
    if (hits / spanTokens.length >= 0.35) {
      if (!matchedEvidenceSpans.includes(span)) {
        matchedEvidenceSpans.push(span);
      }
    }
  }

  const denom = Math.max(1, Math.min(4, candidateSpans.length));
  const evidenceSpanCoverage = Number(
    Math.min(1, matchedEvidenceSpans.length / denom).toFixed(3)
  );

  // Neutral daily questions don't require forced emotional reactions; deeper emotional stories do
  const isNeutralDaily =
    params.deepContext.intentCategory === 'general' &&
    params.deepContext.confirmedFacts.length <= 1;

  const passed = isNeutralDaily
    ? interpretationScore >= 1 || explorationScore >= 1
    : emotionalReactionScore + interpretationScore + explorationScore >= 3 &&
      (candidateSpans.length === 0 || evidenceSpanCoverage >= 0.25);

  return {
    emotionalReactionScore,
    interpretationScore,
    explorationScore,
    evidenceSpanCoverage,
    matchedEvidenceSpans,
    passed,
  };
}
