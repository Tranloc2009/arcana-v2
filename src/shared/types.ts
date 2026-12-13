export type TarotSuit = 'major' | 'cups' | 'wands' | 'swords' | 'pentacles';

export type CardOrientation = 'upright' | 'reversed';

export type SpreadType = 'one' | 'three' | 'four_love' | 'five_deep' | 'custom';

export type ReadingStyle = 'gentle' | 'direct' | 'deep';

export type AIProviderMode = 'mock' | 'gemini' | 'deepseek_ckey';

export type RetrievalMode = 'ai_only' | 'hybrid_rag';

export type IntelligenceMode = 'ai_only' | 'hybrid_ai';

export type HybridDepth = 'fast' | 'deep';

export type ExperimentArm = 'A_ai_only' | 'B_corpus_10k' | 'C_full_hybrid';

export type CorpusStatus = 'CORPUS_READY' | 'CORPUS_NOT_AVAILABLE';

export interface TarotCard {
  id: string;
  number: number;
  code: string;
  nameVi: string;
  nameEn: string;
  suit: TarotSuit;
  elementVi: string;
  uprightMeaning: string;
  reversedMeaning: string;
  keywordsVi: string[];
  symbolsVi: string[];
  archetypeNote: string;
}

export interface SpreadPosition {
  index: number;
  key: string;
  labelVi: string;
  descriptionVi: string;
}

export interface SpreadConfig {
  id: SpreadType;
  nameVi: string;
  subtitleVi: string;
  cardCount: number;
  positions: SpreadPosition[];
}

export interface DrawnCard {
  cardId: string;
  orientation: CardOrientation;
  positionIndex: number;
  positionLabel: string;
  revealed: boolean;
}

export interface FixedCardSpec {
  cardId: string;
  orientation: CardOrientation;
  positionIndex: number;
}

export interface CardInterpretationItem {
  cardId: string;
  cardNameVi: string;
  positionLabel: string;
  orientation: CardOrientation;
  interpretation: string;
}

export type GoldenInsightType =
  | 'core_conclusion'
  | 'synthesis'
  | 'signature'
  | 'wow'
  | 'key_message';

export interface GoldenInsightItem {
  type: GoldenInsightType;
  title?: string;
  text: string;
  source?: 'synthesis' | 'signature' | 'wow' | 'model';
}

export interface ReadingBulletItem {
  label?: string;
  text: string;
}

export interface ReadingSection4 {
  id: string;
  title: string;
  summary?: string;
  items: ReadingBulletItem[];
}

export interface ResponseCompleteness {
  isComplete: boolean;
  finishReason: string | null;
  truncated: boolean;
  warningVi?: string;
  parserErrors?: string[];
  integrityIssues?: string[];
  tokenUsage?: {
    inputTokens?: number;
    outputTokens?: number;
    totalTokens?: number;
    usageReportedByApi?: boolean;
  };
}

export type RelationshipEntityState =
  | 'unmet_future_partner'
  | 'new_person_present'
  | 'new_person_talking'
  | 'getting_to_know'
  | 'current_crush'
  | 'past_unrequited_crush'
  | 'actual_ex_partner'
  | 'current_partner'
  | 'none';

export type IntentCategory4 =
  | 'future_partner'
  | 'crush_love'
  | 'ex_partner'
  | 'current_love'
  | 'study'
  | 'career'
  | 'self_direction'
  | 'decision'
  | 'follow_up'
  | 'general';

export interface AnswerRequirement {
  id: string;
  labelVi: string;
  required: boolean;
  satisfied?: boolean;
  limitationNoteVi?: string;
}

export interface AdaptiveSectionPlan {
  id: string;
  title: string;
  guidanceVi: string;
  preferBullets: boolean;
}

export interface IntentAnalysis4 {
  primaryIntent: IntentCategory4;
  secondaryIntents: IntentCategory4[];
  relationshipState?: RelationshipEntityState;
  relationshipStateLabelVi?: string;
  entitySignals?: string[];
  curiosityFocus: string[];
  personalFacts: string[];
  timelineMarkers: string[];
  emotions: string[];
  decisionsMade: string[];
  excludedTopics: string[];
  unknowns: string[];
  answerRequirements: AnswerRequirement[];
  adaptiveSections: AdaptiveSectionPlan[];
  neverLabelAsExPartner: boolean;
  suppressUnsolicitedHealing: boolean;
  psychologyCalibration: 'symbolic_first' | 'emotional_support' | 'action_advice' | 'balanced';
  summaryVi: string;
}

export interface StructuredReading4 {
  title: string;
  overview: string;
  sections: ReadingSection4[];
  cardInterpretations: CardInterpretationItem[];
  goldenInsights: GoldenInsightItem[];
  limitations: string[];
  followUpSuggestions: string[];
  completeness: ResponseCompleteness;
  duplicateRemovedCount: number;
  markdownValid: boolean;
  intentType?: IntentCategory4;
  promptVersion?: string;
}

export type FailureLabel4 =
  | 'not_direct_answer'
  | 'false_inference'
  | 'repetition'
  | 'wrong_card'
  | 'wrong_orientation'
  | 'wrong_position'
  | 'timeline_misread'
  | 'wrong_entity_label'
  | 'over_psychologizing'
  | 'shallow_reading'
  | 'cliche_generic'
  | 'ignored_requirement'
  | 'markdown_artifact'
  | 'truncated_output';

export interface QualityDimensionScore {
  id: string;
  labelVi: string;
  score: number;
  maxScore: number;
  evaluationMode: 'auto' | 'hybrid_needs_human_review';
  notesVi: string;
}

export interface QualityEvaluation4 {
  totalScore: number;
  maxScore: number;
  autoMeasuredMax: number;
  autoMeasuredScore: number;
  needsHumanReviewDimensions: string[];
  dimensions: QualityDimensionScore[];
  failureLabels: FailureLabel4[];
  recommendedModules: string[];
  evaluatedAt: string;
}

export interface FewShotSelectionTrace {
  enabled: boolean;
  selectedIds: string[];
  candidateCount: number;
  estimatedTokens: number;
  tokenBudget: number;
  excludedHoldoutCount: number;
}

export interface V4ReadingTelemetry {
  promptVersion: string;
  datasetVersion: string;
  primaryIntent: IntentCategory4;
  secondaryIntents: IntentCategory4[];
  psychologyCalibration: IntentAnalysis4['psychologyCalibration'];
  answerRequirements: AnswerRequirement[];
  retrievalBuckets: Record<string, number>;
  selectedFewShotIds: string[];
  fewShotTrace?: FewShotSelectionTrace;
  completeness: ResponseCompleteness;
  duplicateRemovedCount: number;
  markdownValid: boolean;
  qualityEvaluation?: QualityEvaluation4;
}

export interface TarotReadingStructured {
  directAnswer: string;
  reading: string;
  cardInterpretations: CardInterpretationItem[];
  psychologicalInsight: string;
  practicalGuidance: string;
  signatureInsight: string;
  supportingFacts: string[];
  usedCardIds: string[];
  v4?: StructuredReading4;
}

export interface ValidationReport {
  valid: boolean;
  issues: string[];
  strippedUnauthorizedIds: string[];
}

export type ModalityType =
  | 'confirmed'
  | 'fear'
  | 'hypothetical'
  | 'desire'
  | 'planned'
  | 'negated'
  | 'outdated'
  | 'unknown'
  | 'reported_speech';

export type PolarityType = 'positive' | 'negative';

export type SubjectType = 'user' | 'target' | 'third_party' | 'shared';

export interface ExtractedClause {
  id: string;
  rawText: string;
  normalizedText: string;
  subject: SubjectType;
  polarity: PolarityType;
  modality: ModalityType;
  storyId: string;
  targetEntity: string;
  timeMarkers: string[];
  factTags: string[];
}

export interface EntityRelation {
  subject: string;
  relation: string;
  target: string;
  status: 'active' | 'uncertain' | 'ended' | 'strained';
}

export interface StructuredContextAnalysis {
  coreQuestion: string;
  intent: string;
  topic: string;
  entities: string[];
  entityRelations: EntityRelation[];
  confirmedFacts: string[];
  timelineMarkers: string[];
  desires: string[];
  constraints: string[];
  emotions: string[];
  negatedEvents: string[];
  assumptions: string[];
  unknowns: string[];
  contradictions: string[];
  corrections: string[];
  decisionShift: string | null;
  asksForMessageTemplate: boolean;
  asksAboutOthersInnerState: boolean;
  normalizedQuery: string;
  clauses: ExtractedClause[];
  extractionSource: 'local_nlp' | 'gemini_deep';
}

export interface KnowledgeGraphEdge {
  fromCardId: string;
  toCardId: string;
  relationType: 'reinforcing' | 'contrasting' | 'complementary' | 'transition';
  labelVi: string;
  source: 'corpus_kg' | 'structural_spread';
}

export interface SpreadGraphAnalysis {
  edges: KnowledgeGraphEdge[];
  pastToPresentShift: string | null;
  desireVsActionConflict: string | null;
  emotionVsDecisionGap: string | null;
  dominantElements: string[];
  majorArcanaCount: number;
  reversedCount: number;
}

export interface PsychologicalFrame {
  principle: string;
  distinctionVi: string;
  rationaleVi: string;
}

export type GroundingProvenanceType =
  | 'fact'
  | 'tarot_symbol'
  | 'hypothesis'
  | 'psychology'
  | 'advice'
  | 'safety'
  | 'unknown';

export interface SentenceProvenanceItem {
  section: 'directAnswer' | 'reading' | 'psychologicalInsight' | 'practicalGuidance' | 'signatureInsight';
  sentence: string;
  provenance: GroundingProvenanceType;
  grounded: boolean;
  flagReason?: string;
}

export interface GroundingValidationReport {
  passed: boolean;
  validCardIntegrity: boolean;
  ungroundedClaims: string[];
  sentenceProvenance: SentenceProvenanceItem[];
  provenanceCounts: Record<GroundingProvenanceType, number>;
  issues: string[];
  strippedUnauthorizedIds: string[];
  matchedSignatureInsightId: string | null;
  matchedWowPatternId: string | null;
  locallyMitigatedCount?: number;
  mitigationNoticeVi?: string;
}

export interface SchemaValidationIssue {
  filePath: string;
  recordId: string;
  schemaUsed: string;
  field: string;
  actualType: string;
  expectedType: string;
  reason: string;
  resolution: string;
}

export interface CorpusModuleLifecycle {
  fileExists: boolean;
  fileReadable: boolean;
  schemaValid: boolean;
  indexed: boolean;
  retrievable?: boolean;
}

export interface CorpusModuleAudit {
  key: string;
  labelVi: string;
  unitLabelVi: string;
  /** File-level accounting derived directly from manifest */
  expectedFiles: number;
  existingFiles: number;
  readableFiles: number;
  /** Record-level accounting (never mixed with file counts or runtime usage) */
  expectedCount: number | null;
  sourceRecordsCount?: number;
  validatedRecordsCount?: number;
  adaptedRecordsCount?: number;
  indexedRecordsCount?: number;
  retrievableRecordsCount?: number;
  loadedCount: number;
  schemaValidCount: number;
  schemaErrorCount: number;
  lifecycle: CorpusModuleLifecycle;
  status: 'LOADED' | 'MISSING' | 'PARTIAL';
  notes: string;
}

export interface EmotionalGranularityAuditSummary {
  sourceFile: string;
  schemaUsed: string;
  sourceRecordsCount: number;
  validatedRecordsCount: number;
  adaptedRecordsCount: number;
  indexedRecordsCount: number;
  retrievableRecordsCount: number;
  schemaErrorsCount: number;
  fieldMapping: Record<string, string>;
  recordIds: string[];
}

export interface EmotionalGranularitySelectedItem {
  id: string;
  vietnameseName: string;
  mirroringCue: string;
  matchedNuances: string[];
  score: number;
  sourceFile: string;
  sourceFieldMap: Record<string, string>;
}

export interface EmotionalGranularityBlockedItem {
  id: string;
  reason: string;
}

export interface EmotionalGranularityPipelineTrace {
  indexedCount: number;
  candidateIds: string[];
  eligibleIds: string[];
  selected: EmotionalGranularitySelectedItem[];
  blocked: EmotionalGranularityBlockedItem[];
  usedInFinalResponseIds: string[];
}

export interface CorpusImportReport {
  manifestName: string;
  manifestVersion: string;
  status: CorpusStatus;
  corpusDir: string;
  totalManifestFiles: number;
  verifiedManifestFiles: number;
  checksumMismatchFiles: number;
  missingManifestFilesCount: number;
  expectedCoreEntries: number;
  loadedCoreEntries: number;
  duplicateIdsCount: number;
  schemaErrorsCount: number;
  schemaDiagnostics?: SchemaValidationIssue[];
  /** Explicit audit trail for psychology/emotional_granularity.json compatibility adapter */
  emotionalGranularityAudit?: EmotionalGranularityAuditSummary;
  /** Non-core validated datasets preserved without loss (e.g. 420 conversation examples) */
  auxiliaryRecordsValidated?: {
    conversationExamples: number;
    conversationHoldoutCount: number;
    clarificationRules: number;
    nlpLexiconTerms: number;
    atomicFactRules: number;
    emotionalExpressions: number;
    symbolicCards: number;
    psychologicalMechanisms: number;
    reasoningRules: number;
    narrativeStrategies: number;
    relationshipStates: number;
    emotionalGranularityRecords?: number;
  };
  modules: CorpusModuleAudit[];
  missingDirectories: string[];
  verifiedFilesSample: string[];
  missingFilesSample: string[];
  loadedAt: string;
  honestNoticeVi: string;
}

export interface WowPipelineTrace {
  indexedPatternsCount: number;
  candidateCount: number;
  eligibleAfterContextCount: number;
  eligibleAfterCounterEvidenceCount: number;
  selectedId: string | null;
  usedInFinalResponseId: string | null;
  blockedReasonsSample: string[];
}

export interface PsychologyRetrievalSummary {
  indexedRulesCount?: number;
  eligibleRulesCount?: number;
  selectedRulesCount?: number;
  rulesRetrievedIds: string[];
  mechanismsMatched: string[];
  emotionalExpressionsCount: number;
  symbolicCardsMatched: string[];
  reasoningRulesMatched: string[];
  narrativeStrategyUsed: string | null;
  relationshipStateMatched: string | null;
  emotionalGranularity?: EmotionalGranularityPipelineTrace;
}

export interface HybridIntelligenceTelemetry {
  model: string;
  intelligenceMode: IntelligenceMode;
  hybridDepth: HybridDepth;
  experimentArm: ExperimentArm;
  corpusStatus: CorpusStatus;
  totalImportedEntries: number;
  retrievalTimeMs: number;
  candidateCount: number;
  eligibleCount: number;
  retrievedCount: number;
  compressedCount: number;
  usedCorpusIds: string[];
  signatureInsightRetrievedIds: string[];
  signatureInsightEligibleCount: number;
  signatureInsightSelectedId: string | null;
  signatureInsightUsedId: string | null;
  wowPatternRetrievedIds: string[];
  wowPatternSelectedId: string | null;
  wowPatternUsedId: string | null;
  wowPipeline?: WowPipelineTrace;
  psychologySummary?: PsychologyRetrievalSummary;
  contextTokensEstimated: number;
  inputTokens: number;
  outputTokens: number;
  apiCallsCount: number;
  apiLatencyMs: number;
  estimatedCostUsd: string;
  groundingPassed: boolean;
  contextSummary: {
    topic: string;
    intent: string;
    extractionSource: 'local_nlp' | 'gemini_deep';
    confirmedFactsCount: number;
    negatedEventsCount: number;
    timelineMarkers: string[];
    correctionsCount: number;
    decisionShift: string | null;
  };
  graphSummary: {
    edgeCount: number;
    dominantElements: string[];
    hasTension: boolean;
  };
  psychologicalPrinciples: string[];
}

export interface ReadingResponseMeta {
  provider: AIProviderMode;
  isMock: boolean;
  model: string;
  style: ReadingStyle;
  retrievalMode: RetrievalMode;
  intelligenceMode?: IntelligenceMode;
  hybridDepth?: HybridDepth;
  experimentArm?: ExperimentArm;
  apiVerified: boolean;
  inputTokens: number;
  outputTokens: number;
  responseTimeMs: number;
  validation: ValidationReport;
  grounding?: GroundingValidationReport;
  hybrid?: HybridIntelligenceTelemetry;
  safetyFlag?: SafetyAssessment;
  v4Telemetry?: V4ReadingTelemetry;
}

export type TrainingSplit = 'dev' | 'validation' | 'holdout';

export type TrainingCategory4 =
  | 'future_partner'
  | 'crush_love'
  | 'ex_partner'
  | 'current_love'
  | 'study'
  | 'career'
  | 'self_direction'
  | 'decision'
  | 'follow_up'
  | 'general';

export interface TrainingRecord4 {
  id: string;
  split: TrainingSplit;
  category: TrainingCategory4;
  categoryLabelVi: string;
  question: string;
  conversationContext: string[];
  cards: string[];
  orientations: CardOrientation[];
  spreadPositions: string[];
  expectedIntent: IntentCategory4;
  requiredFacts: string[];
  answerRequirements: string[];
  suitableCorpusRefs: string[];
  expectedReasoningPropositions: string[];
  highQualityAnswer: string;
  lowQualityAnswer: string;
  failureLabels: FailureLabel4[];
  evaluationRubric: string[];
  source: 'golden_300_synthetic' | 'operator_curated';
  humanRating?: number;
  notesVi?: string;
}

export interface PreferencePair4 {
  id: string;
  titleVi: string;
  failureType: FailureLabel4;
  failureLabelVi: string;
  category: TrainingCategory4;
  question: string;
  cardsSummary: string;
  highQualityAnswer: string;
  lowQualityAnswer: string;
  whyHighWinsVi: string;
  whyLowFailsVi: string;
}

export interface PromptVersionEntry {
  version: string;
  labelVi: string;
  descriptionVi: string;
  systemPrompt: string;
  createdAt: string;
  isDefault?: boolean;
}

export interface ConversationTurn {
  id: string;
  role: 'user' | 'reader';
  content: string;
  timestamp: string;
  structured?: TarotReadingStructured;
  meta?: ReadingResponseMeta;
}

export type DeepSeekErrorCategory =
  | 'api_error'
  | 'parser_error'
  | 'validator_error'
  | 'budget_error'
  | 'auth_error';

export type CkeyConnectionStatus =
  | 'NOT_CONFIGURED'
  | 'CONFIGURED_UNVERIFIED'
  | 'CONNECTED'
  | 'ERROR';

export interface CkeyProviderConfigSnapshot {
  providerId: 'deepseek_ckey';
  providerLabel: string;
  baseUrl: string;
  endpoint: string;
  model: string;
  apiKeyConfigured: boolean;
  apiKeySource: 'env' | 'server_secret' | 'none';
  apiKeyMasked: string | null;
  connectionStatus: CkeyConnectionStatus;
  apiVerified: boolean;
  lastError: string | null;
  lastErrorCategory: DeepSeekErrorCategory | null;
  lastErrorCode: string | null;
  temperature: number;
  maxTokens: number;
  timeoutMs: number;
  sessionRequestCount: number;
  sessionLimit: number;
  dailyRequestCount: number;
  dailyLimit: number;
  dailyDate: string;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalTokens: number;
  usageReportedByApi: boolean;
  lastLatencyMs: number;
  adminOnlyCloudAi: boolean;
  adminConfigured: boolean;
  adminSource: 'env' | 'claimed' | 'unclaimed';
  lastUpdatedAt: string;
}

export interface ConnectionTelemetry {
  provider: AIProviderMode;
  model: string;
  connectionStatus:
    | 'MOCK_READY'
    | 'GEMINI_CONNECTED'
    | 'GEMINI_UNVERIFIED'
    | 'DEEPSEEK_CONNECTED'
    | 'DEEPSEEK_UNVERIFIED'
    | 'KEY_MISSING'
    | 'ERROR';
  apiVerified: boolean;
  apiKeyConfigured: boolean;
  requestCount: number;
  inputTokens: number;
  outputTokens: number;
  responseTimeMs: number;
  errorStatus: string | null;
  availableModels: ModelOption[];
  ckey?: CkeyProviderConfigSnapshot;
  lastUpdatedAt: string;
}

export interface ModelOption {
  id: string;
  label: string;
  tier: 'low-cost-fast' | 'lite-fast';
  provider?: AIProviderMode;
  descriptionVi: string;
  available: boolean;
}

export interface SafetyAssessment {
  level: 'safe' | 'crisis' | 'medical_caution' | 'financial_caution';
  reasonVi: string;
  guidanceVi: string;
  blockTarot: boolean;
  hotlinesVi?: string[];
  evaluatedClausesCount?: number;
}

export type BenchmarkCategory =
  | 'Tình yêu đơn phương'
  | 'Mối quan hệ mập mờ'
  | 'Người yêu cũ'
  | 'Tình bạn'
  | 'Gia đình'
  | 'Học tập'
  | 'Công việc'
  | 'Phủ định'
  | 'Đính chính'
  | 'Hội thoại nhiều lượt'
  | 'Holdout kiểm chứng';

export interface BenchmarkScenario {
  id: string;
  title: string;
  category: BenchmarkCategory;
  description: string;
  question: string;
  spreadType: SpreadType;
  fixedCards: FixedCardSpec[];
  followUpPrompt?: string;
  evaluationFocus: string[];
  defaultStyle: ReadingStyle;
  isHoldout?: boolean;
}

export interface CorpusPassage {
  id: string;
  cardId?: string;
  orientation?: CardOrientation;
  position?: string;
  topic?: string;
  layer?: string;
  excerpt: string;
  score: number;
  metadata?: Record<string, unknown>;
}

export interface CorpusRetriever {
  readonly enabled: boolean;
  readonly corpusName: string;
  retrieve(query: {
    question: string;
    cardIds: string[];
    topK?: number;
  }): Promise<CorpusPassage[]>;
}

export interface ABExperimentMetadata {
  experimentArm: RetrievalMode;
  corpusVersion: string | null;
  retrievedPassageCount: number;
}

export interface ABCArmRun {
  arm: ExperimentArm;
  labelVi: string;
  structured: TarotReadingStructured;
  meta: ReadingResponseMeta;
}

export interface ABCTestComparisonResult {
  scenarioId: string;
  question: string;
  spreadType: SpreadType;
  drawnCards: DrawnCard[];
  provider: AIProviderMode;
  model: string;
  style: ReadingStyle;
  hybridDepth: HybridDepth;
  corpusStatus: CorpusStatus;
  executedAt: string;
  arms: {
    A: ABCArmRun;
    B: ABCArmRun;
    C: ABCArmRun;
  };
}
