import { LTR_WEIGHTS_V7 } from './ltrWeightsV7';
import type { LtrFeatureVectorV7, PsychologicalHypothesisV7 } from './types';

export type LtrScorerFamily =
  | 'default_validation_selected'
  | 'pointwise_ridge_linear_v7'
  | 'gbdt_stumps_18_v7'
  | 'rule_baseline';

function featuresToArray(f: LtrFeatureVectorV7): number[] {
  return LTR_WEIGHTS_V7.featureOrder.map((k) => f[k]);
}

export function scoreLtrFeatureVectorV7(
  features: LtrFeatureVectorV7,
  family: LtrScorerFamily = 'default_validation_selected'
): number {
  // Hard-gating BEFORE ranking (§31): high emotion score NEVER overrides factual contradiction or constraint violation!
  if (features.counterEvidencePenalty > 0 || features.explicitConstraintCompliance <= 0) {
    return -10;
  }
  if (features.barnumRiskPenalty >= 0.45) {
    return -5;
  }

  const x = featuresToArray(features);
  const effectiveFamily =
    family === 'default_validation_selected' ? LTR_WEIGHTS_V7.selectedFamily : family;

  if (effectiveFamily === 'rule_baseline') {
    let s = 0;
    for (let i = 0; i < x.length; i += 1) {
      s += (LTR_WEIGHTS_V7.baselineRuleWeights[i] ?? 0) * x[i];
    }
    return Number(s.toFixed(4));
  }

  if (effectiveFamily === 'gbdt_stumps_18_v7') {
    let s = 0;
    for (const st of LTR_WEIGHTS_V7.gbdtStumps) {
      s += st.weight * (x[st.featureIdx] <= st.threshold ? st.leftVal : st.rightVal);
    }
    return Number(s.toFixed(4));
  }

  // Linear Ridge / Pairwise Linear dot product
  let s = LTR_WEIGHTS_V7.linearBias;
  for (let i = 0; i < x.length; i += 1) {
    s += (LTR_WEIGHTS_V7.linearWeights[i] ?? 0) * x[i];
  }
  return Number(s.toFixed(4));
}

/**
 * Layer 12 of ARCANA V7 Pipeline: Psychological Learning-to-Rank with Diversity Selection (§31).
 * 1. Hard-gates out any hypothesis with counter-evidence, constraint violation, or high Barnum risk.
 * 2. Scores remaining candidates using trained weights from `LTR_WEIGHTS_V7`.
 * 3. Applies category-diversity MMR re-selection so selected hypotheses cover complementary angles
 *    instead of repeating the same psychological mechanism twice.
 */
export function rankPsychologicalHypothesesV7(
  candidates: PsychologicalHypothesisV7[],
  options?: { maxResults?: number; family?: LtrScorerFamily }
): PsychologicalHypothesisV7[] {
  const maxResults = options?.maxResults ?? 3;
  const family = options?.family ?? 'default_validation_selected';

  const eligible: PsychologicalHypothesisV7[] = [];
  for (const h of candidates) {
    if (!h.ltrFeatures) continue;
    const baseScore = scoreLtrFeatureVectorV7(h.ltrFeatures, family);
    if (baseScore <= -5) continue;
    eligible.push({ ...h, ltrScore: baseScore });
  }

  eligible.sort((a, b) => (b.ltrScore ?? 0) - (a.ltrScore ?? 0));

  // MMR-style greedy diversity selection across categories
  const selected: PsychologicalHypothesisV7[] = [];
  const usedCategories = new Set<string>();
  const pool = [...eligible];

  while (selected.length < maxResults && pool.length > 0) {
    let bestIdx = 0;
    let bestMmr = -Infinity;
    for (let i = 0; i < pool.length; i += 1) {
      const cand = pool[i];
      const dupPenalty = usedCategories.has(cand.category) ? 0.28 : 0;
      const mmrScore = (cand.ltrScore ?? 0) - dupPenalty;
      if (mmrScore > bestMmr) {
        bestMmr = mmrScore;
        bestIdx = i;
      }
    }
    const chosen = pool.splice(bestIdx, 1)[0];
    usedCategories.add(chosen.category);
    selected.push({ ...chosen, ltrScore: Number(bestMmr.toFixed(4)) });
  }

  return selected;
}
