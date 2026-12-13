import type { EmotionalGranularityRuntimeRecord } from '../../src/shared/emotionalGranularity';
import type {
  AIProviderMode,
  ConversationTurn,
  CorpusPassage,
  CorpusRetriever,
  DrawnCard,
  ExperimentArm,
  GoldenInsightItem,
  HybridDepth,
  IntentAnalysis4,
  PsychologicalFrame,
  ReadingStyle,
  RetrievalMode,
  SpreadGraphAnalysis,
  SpreadType,
  StructuredContextAnalysis,
  TarotReadingStructured,
} from '../../src/shared/types';
import type {
  CorpusEmotionalExpression,
  CorpusNarrativeStrategy,
  CorpusPsychologicalMechanism,
  CorpusPsychologyRule,
  CorpusReasoningRule,
  CorpusRelationshipState,
  CorpusSignatureInsight,
  CorpusSymbolicConnection,
  CorpusWowPattern,
} from '../corpus/corpusLoader';

export interface ProviderReadingRequest {
  question: string;
  spreadType: SpreadType;
  drawnCards: DrawnCard[];
  style: ReadingStyle;
  model: string;
  retrievalMode: RetrievalMode;
  safetyNote?: string;
  // V2.0 Hybrid Intelligence extensions (all optional for full V1.0 compatibility)
  experimentArm?: ExperimentArm;
  hybridDepth?: HybridDepth;
  systemInstructionOverride?: string;
  promptOverride?: string;
  contextAnalysis?: StructuredContextAnalysis;
  graphAnalysis?: SpreadGraphAnalysis;
  corpusPassages?: CorpusPassage[];
  psychFrames?: PsychologicalFrame[];
  signatureSelected?: CorpusSignatureInsight[];
  wowSelected?: CorpusWowPattern | null;
  psychologyRulesSelected?: CorpusPsychologyRule[];
  emotionalGranularitySelected?: EmotionalGranularityRuntimeRecord[];
  psychologicalMechanismsSelected?: CorpusPsychologicalMechanism[];
  emotionalExpressionsSelected?: CorpusEmotionalExpression[];
  symbolicConnectionsSelected?: CorpusSymbolicConnection[];
  reasoningRulesSelected?: CorpusReasoningRule[];
  narrativeStrategySelected?: CorpusNarrativeStrategy | null;
  relationshipStateSelected?: CorpusRelationshipState | null;
  // Intelligence 4.0 extensions
  intentAnalysis4?: IntentAnalysis4;
  promptVersion?: string;
  goldenCandidate?: GoldenInsightItem | null;
  maxOutputTokens?: number;
  abortSignal?: AbortSignal;
}

export interface ProviderFollowUpRequest {
  originalQuestion: string;
  spreadType: SpreadType;
  drawnCards: DrawnCard[];
  history: ConversationTurn[];
  followUpMessage: string;
  style: ReadingStyle;
  model: string;
  retrievalMode: RetrievalMode;
  safetyNote?: string;
  // V2.0 Hybrid Intelligence extensions
  experimentArm?: ExperimentArm;
  hybridDepth?: HybridDepth;
  systemInstructionOverride?: string;
  promptOverride?: string;
  contextAnalysis?: StructuredContextAnalysis;
  graphAnalysis?: SpreadGraphAnalysis;
  corpusPassages?: CorpusPassage[];
  psychFrames?: PsychologicalFrame[];
  psychologyRulesSelected?: CorpusPsychologyRule[];
  emotionalGranularitySelected?: EmotionalGranularityRuntimeRecord[];
  wowSelected?: CorpusWowPattern | null;
  // Intelligence 4.0 extensions
  intentAnalysis4?: IntentAnalysis4;
  promptVersion?: string;
  goldenCandidate?: GoldenInsightItem | null;
  maxOutputTokens?: number;
  abortSignal?: AbortSignal;
}

export interface ProviderExecutionResult {
  provider: AIProviderMode;
  isMock: boolean;
  model: string;
  structured: TarotReadingStructured;
  inputTokens: number;
  outputTokens: number;
  responseTimeMs: number;
  finishReason?: string | null;
}

export interface TarotAIProvider {
  readonly mode: AIProviderMode;
  generateReading(req: ProviderReadingRequest): Promise<ProviderExecutionResult>;
  generateFollowUp(req: ProviderFollowUpRequest): Promise<ProviderExecutionResult>;
}

/**
 * Phase-1 placeholder retriever preserved for backward compatibility.
 * Production V2.0 Hybrid retrieval uses server/corpus/corpusLoader.ts + hybridRetriever.ts.
 */
export class PhaseOneNoopRetriever implements CorpusRetriever {
  readonly enabled = false;
  readonly corpusName = 'ARCANA Knowledge Corpus 10K (Quản lý bởi Corpus Manager V2.0)';

  async retrieve(): Promise<CorpusPassage[]> {
    return [];
  }
}

export const defaultCorpusRetriever: CorpusRetriever = new PhaseOneNoopRetriever();
