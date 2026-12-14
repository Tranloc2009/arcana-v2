import type { ConversationTurn, DrawnCard } from '../types';
import { evaluateAntiBarnumV7 } from './antiBarnumValidator';
import { buildCrossCardReasoningV7 } from './crossCardReasoningV7';
import { classifyEmotionsV7 } from './emotionClassifierV7';
import { buildEmotionalTimelineV7 } from './emotionalTimeline';
import { evaluateComputationalEmpathyV7 } from './empathyEvaluator';
import { buildEntityRelationshipGraphV7 } from './entityRelationshipGraph';
import { selectGoldenInsightV7 } from './goldenInsightV7';
import {
  detectAmbivalenceV7,
  evaluateRelationshipResponsivenessV7,
  generatePsychologicalHypothesesV7,
} from './hypothesisEngine';
import { rankPsychologicalHypothesesV7, type LtrScorerFamily } from './ltrRankerV7';
import {
  buildResponsePlanV7,
  formatV7ForHybridPrompt,
  renderOfflineReadingV7,
} from './responsePlannerV7';
import type { ArcanaV7PipelineOutput } from './types';
import { analyzeVietnameseDeepContextV7 } from './vietnameseDeepContext';

export interface RunArcanaV7Options {
  question: string;
  drawnCards: DrawnCard[];
  history?: ConversationTurn[];
  followUpMessage?: string;
  ltrFamily?: LtrScorerFamily;
  /** Ablation flags for controlled scientific benchmarking (§20 & §34) */
  ablation?: {
    disableEmotionModel?: boolean;
    disableLtrRanking?: boolean;
    disableAntiBarnum?: boolean;
    disableCrossCard?: boolean;
    disableCounterfactuals?: boolean;
  };
}

/**
 * Unified 16-Stage ARCANA PSYCHOLOGICAL INTELLIGENCE V7 Pipeline (§4).
 * Pure TypeScript, zero Python/LLM/external network calls, safe inside both:
 * - Browser Offline Web Worker (Mobile & Desktop)
 * - Node.js Production Server (Render Free 256 MiB Heap)
 */
export function runArcanaIntelligenceV7(
  options: RunArcanaV7Options
): ArcanaV7PipelineOutput {
  const t0 = performance.now();
  const { question, drawnCards, history, followUpMessage, ltrFamily, ablation } = options;

  // Stage 1–2: Vietnamese Deep Context + Intent & Constraints
  const deepContext = analyzeVietnameseDeepContextV7({
    question,
    history,
    followUpMessage,
    drawnCards,
  });

  // Stage 3–4: Session Entity & Relationship Graph
  const entityGraph = buildEntityRelationshipGraphV7({
    deepContext,
    history,
    followUpMessage,
  });

  // Stage 5: Emotional Timeline Engine
  const timeline = buildEmotionalTimelineV7(deepContext);

  // Stage 6: Multi-Label Emotion Classifier (or empty ablation)
  const emotions = ablation?.disableEmotionModel
    ? {
        primaryEmotions: [],
        secondaryEmotions: [],
        emotionalConflicts: [],
        inferredNeeds: [],
        insufficientEvidence: true,
        modelVersion: 'ablated',
      }
    : classifyEmotionsV7(deepContext);

  // Stage 7: Ambivalence Detection (PSY-001) + Relationship Responsiveness (PSY-004)
  const ambivalence = detectAmbivalenceV7(deepContext);
  const responsiveness = evaluateRelationshipResponsivenessV7(deepContext);

  // Stage 8–9: Multi-Hypothesis Psychological Generation + Counter-Evidence Hard-Gating
  const { candidates, blocked } = generatePsychologicalHypothesesV7({
    deepContext,
    entityGraph,
    timeline,
    emotions,
    drawnCards,
  });

  // Stage 11: Advanced Tarot Cross-Card Reasoning Graph
  const crossCard = ablation?.disableCrossCard
    ? {
        edges: [],
        dominantThemesVi: [],
        majorArcanaCount: 0,
        reversedCount: 0,
        suitDistribution: { major: 0, cups: 0, wands: 0, swords: 0, pentacles: 0 },
        unifiedArcVi: 'Luận giải từng lá riêng lẻ (ablation).',
      }
    : buildCrossCardReasoningV7(drawnCards);

  // Stage 12: Learning-to-Rank Reranking (with Hard-Gating + Diversity MMR)
  const rankedHypotheses = rankPsychologicalHypothesesV7(candidates, {
    maxResults: 3,
    family: ablation?.disableLtrRanking ? 'rule_baseline' : ltrFamily ?? 'default_validation_selected',
  });

  const finalHypotheses = ablation?.disableCounterfactuals
    ? rankedHypotheses.map((h) => ({ ...h, alternativeExplanations: [] }))
    : rankedHypotheses;

  // Stage 13: Golden Insight V7 Selection (with Anti-Barnum & Abstention)
  const goldenInsight = selectGoldenInsightV7({
    rankedHypotheses: finalHypotheses,
    ambivalence,
    deepContext,
    emotions,
    drawnCards,
  });

  // Stage 14: Structured Response Plan
  const responsePlan = buildResponsePlanV7({
    deepContext,
    entityGraph,
    timeline,
    emotions,
    ambivalence,
    responsiveness,
    selectedHypotheses: finalHypotheses,
    crossCard,
    goldenInsight,
  });

  // Stage 15: Natural Vietnamese Offline Realization + Compact Hybrid Prompt Brief
  const offlineRenderedTextVi = renderOfflineReadingV7({
    plan: responsePlan,
    deepContext,
    entityGraph,
    timeline,
    crossCard,
    drawnCards,
  });

  const hybridPromptContextBlockVi = formatV7ForHybridPrompt({
    plan: responsePlan,
    deepContext,
    entityGraph,
    timeline,
    emotions,
    crossCard,
  });

  // Stage 16: Anti-Barnum & Computational Empathy Verification
  const barnumCheck = ablation?.disableAntiBarnum
    ? { passed: true, barnumRiskScore: 0, flaggedPatterns: [] }
    : evaluateAntiBarnumV7(offlineRenderedTextVi);

  const empathyCheck = evaluateComputationalEmpathyV7({
    responseText: offlineRenderedTextVi,
    deepContext,
    evidenceSpansUsed: finalHypotheses.flatMap((h) => h.supportingEvidence),
  });

  return {
    version: '7.0',
    deepContext,
    entityGraph,
    timeline,
    emotions,
    ambivalence,
    responsiveness,
    hypotheses: finalHypotheses,
    blockedMechanisms: blocked,
    crossCard,
    goldenInsight,
    responsePlan,
    offlineRenderedTextVi,
    hybridPromptContextBlockVi,
    barnumCheck,
    empathyCheck,
    drawnCards,
    processingTimeMs: Number((performance.now() - t0).toFixed(2)),
  };
}
