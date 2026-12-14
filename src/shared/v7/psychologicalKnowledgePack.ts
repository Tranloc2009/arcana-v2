import { PSYCHOLOGICAL_PACK_PART_A } from './psychologicalPackPartA';
import { PSYCHOLOGICAL_PACK_PART_B } from './psychologicalPackPartB';
import type { PsychologicalCategoryV7, PsychologicalMechanismV7 } from './types';

export const PSYCHOLOGICAL_KNOWLEDGE_PACK_VERSION = '7.0.0';

/**
 * Complete ARCANA V7 Psychological Knowledge Pack (72 Scientifically Grounded Mechanisms).
 * Separate from the 10,960-entry Tarot Corpus (never overwrites corpus artifacts).
 */
export const PSYCHOLOGICAL_KNOWLEDGE_PACK_V7: PsychologicalMechanismV7[] = [
  ...PSYCHOLOGICAL_PACK_PART_A,
  ...PSYCHOLOGICAL_PACK_PART_B,
];

export const PSYCHOLOGICAL_PACK_BY_ID: ReadonlyMap<string, PsychologicalMechanismV7> = new Map(
  PSYCHOLOGICAL_KNOWLEDGE_PACK_V7.map((m) => [m.mechanismId, m])
);

export function getPsychologicalPackSummaryV7() {
  const byCategory: Record<PsychologicalCategoryV7, number> = {
    emotion: 0,
    motivation: 0,
    need: 0,
    ambivalence: 0,
    relationship: 0,
    communication: 0,
    expectation: 0,
    self_awareness: 0,
    behavior_change: 0,
    decision_making: 0,
  };
  for (const m of PSYCHOLOGICAL_KNOWLEDGE_PACK_V7) {
    byCategory[m.category] += 1;
  }
  return {
    version: PSYCHOLOGICAL_KNOWLEDGE_PACK_VERSION,
    totalMechanisms: PSYCHOLOGICAL_KNOWLEDGE_PACK_V7.length,
    byCategory,
  };
}
