import type { DrawnCard, IntentCategory4, RelationshipEntityState } from '../types';

export type PsychologicalCategoryV7 =
  | 'emotion'
  | 'motivation'
  | 'need'
  | 'ambivalence'
  | 'relationship'
  | 'communication'
  | 'expectation'
  | 'self_awareness'
  | 'behavior_change'
  | 'decision_making';

export type EmotionLabelV7 =
  | 'longing'                     // Nhớ nhung
  | 'regret'                      // Tiếc nuối
  | 'jealousy'                    // Ghen
  | 'disappointment'              // Thất vọng
  | 'hope'                        // Hy vọng
  | 'loneliness'                  // Cô đơn
  | 'insecurity'                  // Bất an
  | 'hurt'                        // Tổn thương
  | 'shame'                       // Xấu hổ
  | 'feeling_replaced'            // Cảm giác bị thay thế
  | 'feeling_unchosen'            // Cảm giác không được lựa chọn
  | 'fear_of_losing_connection'   // Sợ mất kết nối
  | 'exhausted_by_inconsistency'  // Mệt mỏi vì thiếu nhất quán
  | 'need_for_recognition'        // Muốn được công nhận
  | 'unclear_standing';           // Muốn biết vị trí của mình trong mối quan hệ

export const ALL_EMOTION_LABELS_V7: EmotionLabelV7[] = [
  'longing',
  'regret',
  'jealousy',
  'disappointment',
  'hope',
  'loneliness',
  'insecurity',
  'hurt',
  'shame',
  'feeling_replaced',
  'feeling_unchosen',
  'fear_of_losing_connection',
  'exhausted_by_inconsistency',
  'need_for_recognition',
  'unclear_standing',
];

export const EMOTION_LABEL_VI_V7: Record<EmotionLabelV7, string> = {
  longing: 'nhớ nhung',
  regret: 'tiếc nuối',
  jealousy: 'ghen tị / nhạy cảm trước sự so sánh',
  disappointment: 'thất vọng',
  hope: 'hy vọng',
  loneliness: 'cô đơn',
  insecurity: 'bất an',
  hurt: 'tổn thương',
  shame: 'xấu hổ / tự trách',
  feeling_replaced: 'cảm giác bị thay thế',
  feeling_unchosen: 'cảm giác không được ưu tiên lựa chọn',
  fear_of_losing_connection: 'sợ mất kết nối',
  exhausted_by_inconsistency: 'mệt mỏi vì sự thất thường / thiếu nhất quán',
  need_for_recognition: 'mong muốn được công nhận',
  unclear_standing: 'băn khoăn về vị trí của mình trong mối quan hệ',
};

export type ConfidenceCategoryV7 =
  | 'high_grounded'
  | 'moderate_tentative'
  | 'exploratory_low'
  | 'insufficient_evidence';

export type ExplicitUserConstraintV7 =
  | 'no_advice'
  | 'no_healing_lecture'
  | 'only_listen'
  | 'focus_future_partner_traits'
  | 'focus_self_growth'
  | 'focus_new_person_not_ex'
  | 'focus_practical_steps'
  | 'no_reconciliation'
  | 'already_stopped_pursuing'
  | 'never_officially_dated';

export type ClauseModalityV7 =
  | 'confirmed_fact'
  | 'negated_fact'
  | 'hypothetical'
  | 'reported_speech'
  | 'indirect_question'
  | 'sarcasm_suspected'
  | 'desire_or_goal'
  | 'correction';

export type TenseV7 = 'past' | 'present' | 'future' | 'hypothetical';

export interface DeepClauseV7 {
  index: number;
  originalText: string;
  normalizedText: string;
  expandedText: string;
  modality: ClauseModalityV7;
  tense: TenseV7;
  isNegated: boolean;
  negatedTerms: string[];
  subjectLess: boolean;
  timeMarkers: string[];
  mentionedEntityKinds: EntityKindV7[];
  sarcasmMarkers: string[];
}

export interface DeepContextV7 {
  version: '7.0';
  originalText: string;
  normalizedText: string;
  expandedText: string;
  normalizedSlangApplied: Array<{ from: string; to: string }>;
  clauses: DeepClauseV7[];
  confirmedFacts: string[];
  negatedFacts: string[];
  hypotheticalClauses: string[];
  reportedStatements: string[];
  corrections: string[];
  explicitConstraints: ExplicitUserConstraintV7[];
  directQuestions: string[];
  indirectQuestions: string[];
  sarcasmDetected: boolean;
  durationMarkers: string[];
  intentCategory: IntentCategory4;
  relationshipState: RelationshipEntityState;
  extractedBehaviors: Array<{
    actor: 'user' | 'other' | 'mutual';
    actionTag: string;
    evidenceSpan: string;
    tense: TenseV7;
    negated: boolean;
  }>;
  unknownFacts: string[];
}

export type EntityKindV7 =
  | 'user'
  | 'crush'
  | 'current_partner'
  | 'ex_partner'
  | 'new_person'
  | 'friend'
  | 'third_party'
  | 'family'
  | 'colleague'
  | 'future_partner_symbolic';

export interface EntityNodeV7 {
  entityId: string;
  kind: EntityKindV7;
  labelVi: string;
  relationStatus: 'confirmed' | 'unconfirmed' | 'superseded' | 'symbolic';
  confirmedAttributes: string[];
  observedBehaviors: string[];
  reportedStatements: string[];
  unconfirmedInferences: string[];
  mentionCount: number;
  firstTurnIndex: number;
  lastTurnIndex: number;
}

export interface RelationshipEdgeV7 {
  fromEntityId: string;
  toEntityId: string;
  relationLabelVi: string;
  confirmed: boolean;
  officialStatus: 'official' | 'unofficial' | 'ended' | 'unmet' | 'unknown';
  evidenceSpans: string[];
  supersededByTurn?: number;
}

export interface ContradictionRecordV7 {
  turnIndex: number;
  previousStatement: string;
  updatedStatement: string;
  resolutionVi: string;
}

export interface EntityRelationshipGraphV7 {
  entities: EntityNodeV7[];
  edges: RelationshipEdgeV7[];
  primaryTargetEntityId: string | null;
  userConfirmedFeelings: string[];
  contradictions: ContradictionRecordV7[];
  supersededEntityIds: string[];
}

export interface TimelineEntryV7 {
  stage:
    | 'initial_context'
    | 'progression'
    | 'behavioral_shift'
    | 'emotional_shift'
    | 'current_state'
    | 'desired_next_step';
  tense: TenseV7;
  marker: string;
  summaryVi: string;
  evidenceSpan: string;
  isHypothetical: boolean;
}

export interface EmotionalTimelineV7 {
  entries: TimelineEntryV7[];
  initialContext: string | null;
  progression: string[];
  behavioralShifts: string[];
  emotionalShifts: string[];
  currentState: string | null;
  desiredNextStep: string | null;
  hypotheticalEventsSeparated: string[];
  temporalOrderingValid: boolean;
}

export interface EmotionPredictionV7 {
  label: EmotionLabelV7;
  labelVi: string;
  score: number; // internal model logit/sigmoid score for ranking only — never shown as fake % to user!
  confidence: ConfidenceCategoryV7;
  evidenceSpans: string[];
  blockedByNegation: boolean;
}

export interface MultiLabelEmotionResultV7 {
  primaryEmotions: EmotionPredictionV7[];
  secondaryEmotions: EmotionPredictionV7[];
  emotionalConflicts: Array<{
    poleA: string;
    poleB: string;
    evidenceSpan: string;
  }>;
  inferredNeeds: string[];
  insufficientEvidence: boolean;
  modelVersion: string;
}

export interface AmbivalencePairV7 {
  id: string;
  desireA: string;
  desireB: string;
  evidenceSpans: string[];
  doubleSidedReflectionVi: string;
}

export interface RelationshipResponsivenessProfileV7 {
  applicable: boolean;
  understanding: 'high' | 'mixed' | 'low' | 'unknown';
  validation: 'high' | 'mixed' | 'low' | 'unknown';
  caring: 'high' | 'mixed' | 'low' | 'unknown';
  reciprocity: 'balanced' | 'user_heavy' | 'other_heavy' | 'mixed' | 'unknown';
  behavioralConsistency: 'consistent' | 'inconsistent_hot_cold' | 'shifted_recently' | 'unknown';
  observedSignals: string[];
  unconfirmedMotivesDisclaimerVi: string;
}

export interface PsychologicalMechanismV7 {
  mechanismId: string;
  category: PsychologicalCategoryV7;
  nameVi: string;
  nameEn: string;
  scientificDefinition: string;
  applicabilityConditions: string[];
  supportingEvidencePatterns: string[];
  counterEvidencePatterns: string[];
  emotionalIndicators: EmotionLabelV7[];
  relationshipIndicators: string[];
  alternativeExplanations: string[];
  commonMisinterpretations: string[];
  contraindications: string[];
  relevantTarotSymbols: string[];
  sourceIds: string[];
  safeExpressionRules: {
    reflectiveTemplateVi: string;
    goldenInsightSeedVi: string;
    openQuestionVi: string;
    avoidAbsoluteClaim: true;
  };
  testCases: Array<{
    input: string;
    shouldTrigger: boolean;
    reason: string;
  }>;
}

export interface PsychologicalHypothesisV7 {
  hypothesisId: string;
  mechanismId: string;
  category: PsychologicalCategoryV7;
  targetEntityId: string;
  mechanismNameVi: string;
  mechanismNameEn: string;
  supportingEvidence: string[];
  counterEvidence: string[];
  missingInformation: string[];
  alternativeExplanations: string[];
  confidenceCategory: ConfidenceCategoryV7;
  appropriateWordingVi: string;
  goldenInsightCandidateVi: string;
  openQuestionVi: string;
  relevantTarotSymbolism: string[];
  sourceIds: string[];
  ltrFeatures?: LtrFeatureVectorV7;
  ltrScore?: number;
}

export interface LtrFeatureVectorV7 {
  intentCompatibility: number;
  entityCompatibility: number;
  relationshipCompatibility: number;
  emotionalRelevance: number;
  temporalCompatibility: number;
  evidenceCoverage: number;
  counterEvidencePenalty: number;
  explicitConstraintCompliance: number;
  tarotRelevance: number;
  specificity: number;
  redundancyPenalty: number;
  barnumRiskPenalty: number;
}

export type CrossCardRelationTypeV7 =
  | 'reinforcement'
  | 'modification'
  | 'opposing_needs'
  | 'obstacle_explanation'
  | 'shared_theme'
  | 'emotional_progression'
  | 'transformation';

export interface CrossCardEdgeV7 {
  fromCardId: string;
  toCardId: string;
  fromCardLabelVi: string;
  toCardLabelVi: string;
  relationType: CrossCardRelationTypeV7;
  symbolicSynthesisVi: string;
  reflectiveBoundaryVi: string;
}

export interface CrossCardReasoningV7 {
  edges: CrossCardEdgeV7[];
  dominantThemesVi: string[];
  majorArcanaCount: number;
  reversedCount: number;
  suitDistribution: Record<'major' | 'cups' | 'wands' | 'swords' | 'pentacles', number>;
  unifiedArcVi: string;
}

export interface BarnumCheckResultV7 {
  passed: boolean;
  barnumRiskScore: number; // 0 (clean) -> 1 (severe Barnum / cold reading / cliché)
  flaggedPatterns: Array<{
    category:
      | 'universal_platitude'
      | 'fake_personalization'
      | 'unfalsifiable_double_speak'
      | 'mind_reading_third_party'
      | 'deterministic_future'
      | 'insecurity_exploitation'
      | 'banned_tarot_cliche';
    snippet: string;
    reasonVi: string;
  }>;
}

export interface EmpathyEvaluationV7 {
  emotionalReactionScore: number; // 0..2 (Sharma et al. 2020)
  interpretationScore: number;    // 0..2
  explorationScore: number;       // 0..2
  evidenceSpanCoverage: number;   // 0..1
  matchedEvidenceSpans: string[];
  passed: boolean;
}

export interface GoldenInsightCandidateScoreV7 {
  contextSpecificity: number; // weight 0.25
  evidenceGrounding: number;  // weight 0.30
  emotionalRelevance: number; // weight 0.20
  novelty: number;            // weight 0.15
  tarotRelevance: number;     // weight 0.10
  weightedTotal: number;      // 0..100
  hardGatePassed: boolean;
  hardGateFailures: string[];
  barnumCheck: BarnumCheckResultV7;
}

export interface GoldenInsightResultV7 {
  selected: {
    textVi: string;
    hypothesisId: string;
    mechanismId: string;
    evidenceSpans: string[];
    linkedCards: string[];
    score: GoldenInsightCandidateScoreV7;
  } | null;
  abstainedReasonVi: string | null;
  evaluatedCandidatesCount: number;
}

export interface ResponsePlanV7 {
  planId: string;
  intentCategory: IntentCategory4;
  relationshipState: RelationshipEntityState;
  primaryFocusVi: string;
  explicitConstraintsHonored: ExplicitUserConstraintV7[];
  factsSummaryVi: string[];
  unknownsBoundaryVi: string[];
  reflectiveMirrorVi: string | null;
  complexOrDoubleSidedReflectionVi: string | null;
  selectedHypotheses: PsychologicalHypothesisV7[];
  counterfactualAlternativesVi: string[];
  crossCardNarrativeVi: string;
  goldenInsight: GoldenInsightResultV7;
  practicalGuidanceAllowed: boolean;
  openEndedQuestionVi: string | null;
  toneDirectiveVi: string;
}

export interface ArcanaV7PipelineOutput {
  version: '7.0';
  deepContext: DeepContextV7;
  entityGraph: EntityRelationshipGraphV7;
  timeline: EmotionalTimelineV7;
  emotions: MultiLabelEmotionResultV7;
  ambivalence: AmbivalencePairV7[];
  responsiveness: RelationshipResponsivenessProfileV7;
  hypotheses: PsychologicalHypothesisV7[];
  blockedMechanisms: Array<{ mechanismId: string; reasonVi: string }>;
  crossCard: CrossCardReasoningV7;
  goldenInsight: GoldenInsightResultV7;
  responsePlan: ResponsePlanV7;
  offlineRenderedTextVi: string;
  hybridPromptContextBlockVi: string;
  barnumCheck: BarnumCheckResultV7;
  empathyCheck: EmpathyEvaluationV7;
  drawnCards: DrawnCard[];
  processingTimeMs: number;
}
