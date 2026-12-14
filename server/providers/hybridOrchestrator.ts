import {
  analyzeContextLocal,
  analyzeSpreadKnowledgeGraph,
  selectPsychologicalReasoningFrames,
} from '../../src/shared/contextEngine';
import { buildContextSnapshotV5 } from '../../src/shared/contextSnapshotV5';
import { detectUsedEmotionalGranularityIds } from '../../src/shared/emotionalGranularity';
import {
  mitigateUngroundedReadingLocally,
  validateGroundingV2,
} from '../../src/shared/groundingValidator';
import {
  analyzeIntent4,
  generateSmartFollowUpSuggestions4,
} from '../../src/shared/intentRouter4';
import {
  buildFollowUpPrompt4,
  buildMasterReadingPrompt4,
} from '../../src/shared/promptRegistry4';
import {
  buildDeepContextExtractionPrompt,
  buildHybridFollowUpPrompt,
  buildHybridReadingPrompt,
  MASTER_HYBRID_TAROT_SYSTEM_PROMPT,
  MASTER_TAROT_SYSTEM_PROMPT,
} from '../../src/shared/prompts';
import { evaluateReadingQuality4 } from '../../src/shared/qualityEvaluator4';
import { buildStructured4FromLegacy } from '../../src/shared/readingResponse4';
import { validateAndSanitizeReading } from '../../src/shared/tarotEngine';
import { buildTarotExpertSynthesis } from '../../src/shared/tarotExpertKnowledge';
import {
  DEFAULT_INTELLIGENCE_BUDGET_MODE,
  INTELLIGENCE_BUDGET_PROFILES,
  normalizeBudgetMode,
  type IntelligenceBudgetMode,
} from '../../src/shared/usageEconomy';
import type {
  AIProviderMode,
  ConversationTurn,
  DrawnCard,
  ExperimentArm,
  GoldenInsightItem,
  GroundingValidationReport,
  HybridDepth,
  HybridIntelligenceTelemetry,
  IntelligenceMode,
  PsychologicalFrame,
  PsychologyRetrievalSummary,
  ReadingResponseMeta,
  ReadingStyle,
  SafetyAssessment,
  SpreadGraphAnalysis,
  SpreadType,
  StructuredContextAnalysis,
  TarotReadingStructured,
  V4ReadingTelemetry,
  WowPipelineTrace,
} from '../../src/shared/types';
import { corpusManager, type LoadedCorpusStore } from '../corpus/corpusLoader';
import {
  HybridKnowledgeRetriever,
  type HybridRetrievalOutput,
} from '../corpus/hybridRetriever';
import { selectDynamicFewShotExamples } from '../training/dynamicFewShot';
import { GOLDEN_DATASET_VERSION } from '../training/goldenDataset300';
import { trainingLabStore } from '../training/trainingStore';
import { feedbackAndV7LabStore } from '../training/feedbackStore';
import { runArcanaIntelligenceV7 } from '../../src/shared/v7/pipelineV7';
import { evaluateAntiBarnumV7 } from '../../src/shared/v7/antiBarnumValidator';
import { evaluateComputationalEmpathyV7 } from '../../src/shared/v7/empathyEvaluator';
import {
  DeepSeekProviderError,
  deepSeekTarotProvider,
} from './deepseekProvider';
import {
  analyzeContextWithGemini,
  geminiTarotProvider,
} from './geminiProvider';
import { mockTarotProvider } from './mockProvider';
import {
  allocatePromptTokenBudget,
  summarizeHistoryLocally,
} from './tokenBudgetManager';
import type { TarotAIProvider } from './types';

function resolveProvider(
  providerMode: AIProviderMode,
  providerOverride?: TarotAIProvider
): TarotAIProvider {
  if (providerOverride) return providerOverride;
  if (providerMode === 'deepseek_ckey') return deepSeekTarotProvider;
  if (providerMode === 'gemini') return geminiTarotProvider;
  return mockTarotProvider;
}

function validateAndMitigateGrounding(params: {
  providerMode: AIProviderMode;
  sanitized: TarotReadingStructured;
  drawnCards: DrawnCard[];
  userContextText: string;
  strippedUnauthorizedIds: string[];
  selectedSignature: { id: string; text: string } | null;
  selectedWow: { id: string; text: string; altTexts?: string[] } | null;
}): { structured: TarotReadingStructured; grounding: GroundingValidationReport } {
  const initialGrounding = validateGroundingV2({
    structured: params.sanitized,
    drawnCards: params.drawnCards,
    userContextText: params.userContextText,
    strippedUnauthorizedIds: params.strippedUnauthorizedIds,
    selectedSignature: params.selectedSignature,
    selectedWow: params.selectedWow,
  });

  if (initialGrounding.passed || params.providerMode !== 'deepseek_ckey') {
    return { structured: params.sanitized, grounding: initialGrounding };
  }

  // For DeepSeek paid API: never disable validator and never trigger a paid retry call.
  // First attempt zero-cost local mitigation for flagged ungrounded sentences.
  const mitigation = mitigateUngroundedReadingLocally(params.sanitized, initialGrounding);
  if (mitigation.stillUsable && mitigation.mitigatedCount > 0) {
    const rechecked = validateGroundingV2({
      structured: mitigation.mitigated,
      drawnCards: params.drawnCards,
      userContextText: params.userContextText,
      strippedUnauthorizedIds: params.strippedUnauthorizedIds,
      selectedSignature: params.selectedSignature,
      selectedWow: params.selectedWow,
    });
    if (rechecked.passed) {
      return {
        structured: mitigation.mitigated,
        grounding: {
          ...rechecked,
          locallyMitigatedCount: mitigation.mitigatedCount,
          mitigationNoticeVi: mitigation.noticeVi,
        },
      };
    }
  }

  const reasons =
    initialGrounding.issues.length > 0
      ? initialGrounding.issues.join(' ')
      : initialGrounding.ungroundedClaims.slice(0, 2).join(' ');

  throw new DeepSeekProviderError({
    message: `Bộ kiểm định Grounding từ chối phản hồi chưa bám sát trải bài (${reasons || 'dữ kiện chưa xác thực'}). Hệ thống không tự gọi lại API trả phí — bạn có thể chuyển sang Offline mà vẫn giữ nguyên các lá bài.`,
    httpStatus: 422,
    category: 'validator_error',
    code: 'VALIDATOR_REJECTED',
  });
}

let cachedRetrieverVersion = '';
let cachedRetriever: HybridKnowledgeRetriever | null = null;

function getLiveRetriever(storeOverride?: LoadedCorpusStore): HybridKnowledgeRetriever {
  if (storeOverride) {
    return new HybridKnowledgeRetriever(storeOverride);
  }
  const store = corpusManager.getStore();
  const versionKey = [
    store.report.loadedAt,
    store.entries.length,
    store.wowPatterns.length,
    store.psychologyRules.length,
    store.signatureInsights.length,
    store.symbolicConnections.size,
  ].join(':');
  if (!cachedRetriever || cachedRetrieverVersion !== versionKey) {
    cachedRetriever = new HybridKnowledgeRetriever(store);
    cachedRetrieverVersion = versionKey;
  }
  return cachedRetriever;
}

function createEmptyRetrieval(
  wowIndexedCount: number,
  psychIndexedCount = 0,
  granularityIndexedCount = 0
): HybridRetrievalOutput {
  return {
    retrievalTimeMs: 0,
    candidateCountAfterLayer1: 0,
    eligibleCountAfterLayer1: 0,
    retrievedCountAfterLayer2: 0,
    compressedPassages: [],
    usedCorpusIds: [],
    signatureRetrievedIds: [],
    signatureEligibleCount: 0,
    signatureSelected: [],
    wowRetrievedIds: [],
    wowSelected: null,
    wowPipeline: {
      indexedPatternsCount: wowIndexedCount,
      candidateCount: 0,
      eligibleAfterContextCount: 0,
      eligibleAfterCounterEvidenceCount: 0,
      selectedId: null,
      usedInFinalResponseId: null,
      blockedReasonsSample: [],
    },
    psychRulesIndexedCount: psychIndexedCount,
    psychRulesEligibleCount: 0,
    psychologyRulesSelected: [],
    emotionalGranularitySelected: [],
    emotionalGranularityPipeline: {
      indexedCount: granularityIndexedCount,
      candidateIds: [],
      eligibleIds: [],
      selected: [],
      blocked: [],
      usedInFinalResponseIds: [],
    },
    psychologicalMechanismsSelected: [],
    emotionalExpressionsSelected: [],
    symbolicConnectionsSelected: [],
    reasoningRulesSelected: [],
    narrativeStrategySelected: null,
    relationshipStateSelected: null,
    nlpNormalizedTermsApplied: [],
    contextTokensEstimated: 0,
    retrievalBuckets: {
      A_core_tarot: 0,
      B_symbolic: 0,
      C_card_relations: 0,
      D_topic_knowledge: 0,
      E_psychological: 0,
      F_signature_insights: 0,
      G_wow_insights: 0,
      H_practical_guidance: 0,
    },
  };
}

function formatContextBlock(ctx: StructuredContextAnalysis): string {
  const lines = [
    `- Câu hỏi trọng tâm: ${ctx.coreQuestion}`,
    `- Chủ đề / Ý định: ${ctx.topic} / ${ctx.intent}`,
    `- Các đối tượng liên quan: ${ctx.entities.join(', ')}`,
    ctx.confirmedFacts.length > 0
      ? `- Dữ kiện đã xác nhận: ${ctx.confirmedFacts.join(' | ')}`
      : '',
    ctx.timelineMarkers.length > 0
      ? `- Mốc thời gian: ${ctx.timelineMarkers.join(', ')}`
      : '',
    ctx.negatedEvents.length > 0
      ? `- Điều người dùng PHỦ ĐỊNH (tuyệt đối tôn trọng): ${ctx.negatedEvents.join(' | ')}`
      : '',
    ctx.desires.length > 0 ? `- Mong muốn: ${ctx.desires.join(' | ')}` : '',
    ctx.emotions.length > 0 ? `- Sắc thái cảm xúc: ${ctx.emotions.join(', ')}` : '',
    ctx.assumptions.length > 0 ? `- Nỗi lo / Giả định: ${ctx.assumptions.join(' | ')}` : '',
    ctx.contradictions.length > 0
      ? `- Điểm giằng co: ${ctx.contradictions.join(' | ')}`
      : '',
    ctx.corrections.length > 0
      ? `- Đính chính mới của người dùng: ${ctx.corrections.join(' | ')}`
      : '',
    ctx.decisionShift ? `- Thay đổi quyết định: ${ctx.decisionShift}` : '',
  ];
  return lines.filter(Boolean).join('\n');
}

function formatGraphBlock(graph: SpreadGraphAnalysis): string {
  const lines: string[] = [];
  if (graph.pastToPresentShift) lines.push(`- Trục chuyển dịch: ${graph.pastToPresentShift}`);
  if (graph.desireVsActionConflict) {
    lines.push(`- Xung đột mong muốn/hành động: ${graph.desireVsActionConflict}`);
  }
  if (graph.emotionVsDecisionGap) {
    lines.push(`- Khoảng cách cảm xúc/quyết định: ${graph.emotionVsDecisionGap}`);
  }
  for (const edge of graph.edges.slice(0, 5)) {
    lines.push(`- [${edge.relationType}] ${edge.labelVi}`);
  }
  return lines.join('\n');
}

function formatPsychBlock(
  frames: PsychologicalFrame[],
  retrieval: HybridRetrievalOutput
): string {
  const lines: string[] = [];

  for (const rule of retrieval.psychologyRulesSelected) {
    const reframe = rule.cognitiveReframeVi ? ` | Reframe: ${rule.cognitiveReframeVi}` : '';
    const expr = rule.naturalExpressionGuide ? ` | Diễn đạt: ${rule.naturalExpressionGuide}` : '';
    lines.push(`- [${rule.principle}] ${rule.guidanceVi}${reframe}${expr}`);
  }

  for (const mech of retrieval.psychologicalMechanismsSelected) {
    lines.push(`- [${mech.name} · ${mech.kind}] ${mech.guidanceVi || mech.descriptionVi}`);
  }

  for (const f of frames) {
    lines.push(`- [${f.principle}] ${f.distinctionVi} (${f.rationaleVi})`);
  }

  return lines.slice(0, 8).join('\n');
}

function formatEmotionalVocabularyBlock(retrieval: HybridRetrievalOutput): string {
  if (retrieval.emotionalExpressionsSelected.length === 0) return '';
  return retrieval.emotionalExpressionsSelected
    .map((e) => {
      const ex = e.expressions.slice(0, 3).join('; ');
      const avoid = e.avoidCliches.length > 0 ? ` (Tránh sáo rỗng: ${e.avoidCliches.slice(0, 2).join(', ')})` : '';
      return `- ${e.emotion}${e.nuancePair ? ` (${e.nuancePair})` : ''}: ${ex}${avoid}`;
    })
    .join('\n');
}

function formatSymbolicBlock(retrieval: HybridRetrievalOutput): string {
  if (retrieval.symbolicConnectionsSelected.length === 0) return '';
  return retrieval.symbolicConnectionsSelected
    .slice(0, 4)
    .map((s) => {
      const q = s.reflectionQuestionsVi[0] ? ` | Câu hỏi phản tư: ${s.reflectionQuestionsVi[0]}` : '';
      return `- [${s.cardId}] ${s.visualBridgeVi || s.metaphorVi}${q}`;
    })
    .join('\n');
}

function formatReasoningNarrativeBlock(retrieval: HybridRetrievalOutput): string {
  const lines: string[] = [];
  for (const r of retrieval.reasoningRulesSelected) {
    lines.push(`- Suy luận (${r.title}): ${r.guidanceVi}`);
  }
  if (retrieval.relationshipStateSelected) {
    lines.push(
      `- Trạng thái quan hệ (${retrieval.relationshipStateSelected.stateName}): ${retrieval.relationshipStateSelected.guidanceVi || retrieval.relationshipStateSelected.descriptionVi}`
    );
  }
  if (retrieval.narrativeStrategySelected) {
    lines.push(
      `- Chiến lược kể chuyện (${retrieval.narrativeStrategySelected.title}): ${retrieval.narrativeStrategySelected.guidanceVi}`
    );
  }
  return lines.join('\n');
}

function collectReadingFullText(structured: TarotReadingStructured): string {
  const parts: string[] = [
    structured.directAnswer,
    structured.reading,
    structured.psychologicalInsight,
    structured.practicalGuidance,
    structured.signatureInsight,
    ...(structured.cardInterpretations ?? []).map((c) => c.interpretation),
  ];
  if (structured.v4) {
    parts.push(
      structured.v4.overview,
      ...(structured.v4.goldenInsights ?? []).map((g) => g.text),
      ...structured.v4.sections.flatMap((s) => [
        s.title,
        s.summary ?? '',
        ...s.items.map((it) => `${it.label ?? ''} ${it.text}`),
      ])
    );
  }
  return parts.filter(Boolean).join('\n');
}

function buildPsychologySummary(
  retrieval: HybridRetrievalOutput,
  finalStructured?: TarotReadingStructured
): PsychologyRetrievalSummary {
  const fullText = finalStructured ? collectReadingFullText(finalStructured) : '';
  const usedGranularityIds = finalStructured
    ? detectUsedEmotionalGranularityIds(fullText, retrieval.emotionalGranularityPipeline.selected)
    : [];

  return {
    indexedRulesCount: retrieval.psychRulesIndexedCount,
    eligibleRulesCount: retrieval.psychRulesEligibleCount,
    selectedRulesCount:
      retrieval.psychologyRulesSelected.length + retrieval.emotionalGranularitySelected.length,
    rulesRetrievedIds: [
      ...retrieval.psychologyRulesSelected.map((r) => r.id),
      ...retrieval.emotionalGranularitySelected.map((g) => g.id),
    ],
    mechanismsMatched: retrieval.psychologicalMechanismsSelected.map((m) => m.name),
    emotionalExpressionsCount: retrieval.emotionalExpressionsSelected.length,
    symbolicCardsMatched: retrieval.symbolicConnectionsSelected.map((s) => s.cardId),
    reasoningRulesMatched: retrieval.reasoningRulesSelected.map((r) => r.id),
    narrativeStrategyUsed: retrieval.narrativeStrategySelected?.title ?? null,
    relationshipStateMatched: retrieval.relationshipStateSelected?.stateName ?? null,
    emotionalGranularity: {
      ...retrieval.emotionalGranularityPipeline,
      usedInFinalResponseIds: usedGranularityIds,
    },
  };
}

export interface OrchestratedReadingResult {
  structured: TarotReadingStructured;
  meta: ReadingResponseMeta;
  grounding: GroundingValidationReport;
  hybrid: HybridIntelligenceTelemetry;
}

export function resolveExperimentArm(params: {
  intelligenceMode?: IntelligenceMode;
  experimentArm?: ExperimentArm;
}): { intelligenceMode: IntelligenceMode; experimentArm: ExperimentArm } {
  if (params.experimentArm) {
    return {
      experimentArm: params.experimentArm,
      intelligenceMode: params.experimentArm === 'A_ai_only' ? 'ai_only' : 'hybrid_ai',
    };
  }
  const mode = params.intelligenceMode ?? 'ai_only';
  return {
    intelligenceMode: mode,
    experimentArm: mode === 'ai_only' ? 'A_ai_only' : 'C_full_hybrid',
  };
}

/**
 * Executes either V1.0 Baseline (`A_ai_only`) or V2.0 Hybrid Intelligence (`B_corpus_10k` / `C_full_hybrid`)
 * for an initial Tarot reading, enforcing strict token budgets, 6-stage WOW Pipeline,
 * Grounding Validator 2.0, and honest telemetry (never faking corpus counts or pricing).
 */
export async function executeReadingPipeline(params: {
  question: string;
  spreadType: SpreadType;
  drawnCards: DrawnCard[];
  style: ReadingStyle;
  providerMode: AIProviderMode;
  model: string;
  intelligenceMode?: IntelligenceMode;
  hybridDepth?: HybridDepth;
  experimentArm?: ExperimentArm;
  safety: SafetyAssessment;
  abortSignal?: AbortSignal;
  storeOverride?: LoadedCorpusStore;
  providerOverride?: TarotAIProvider;
  /** Intelligence 4.0 toggle for Arm C (no few-shot) vs Arm D (dynamic few-shot) comparison */
  useFewShot?: boolean;
  promptVersionOverride?: string;
  /** Adaptive Intelligence Budget mode: fast (Nhanh), standard (Tiêu chuẩn), deep (Chuyên sâu) */
  budgetMode?: IntelligenceBudgetMode;
}): Promise<OrchestratedReadingResult> {
  const budgetMode = normalizeBudgetMode(params.budgetMode ?? DEFAULT_INTELLIGENCE_BUDGET_MODE);
  const budgetProfile = INTELLIGENCE_BUDGET_PROFILES[budgetMode];
  const { intelligenceMode, experimentArm } = resolveExperimentArm({
    intelligenceMode: params.intelligenceMode,
    experimentArm: params.experimentArm,
  });
  // Hard cost control: DeepSeek CKEY strictly enforces 1 API call per reading (fast local NLP + retrieval).
  const hybridDepth: HybridDepth =
    params.providerMode === 'deepseek_ckey' ? 'fast' : (params.hybridDepth ?? 'fast');
  const store = params.storeOverride ?? corpusManager.getStore();
  const provider = resolveProvider(params.providerMode, params.providerOverride);

  // Stage 1 — Semantic Understanding (local NLP + optional Gemini Deep extraction)
  let context = analyzeContextLocal({ question: params.question });
  let extraInputTokens = 0;
  let extraOutputTokens = 0;
  let extraLatencyMs = 0;
  let apiCallsCount = 1;

  if (
    experimentArm === 'C_full_hybrid' &&
    hybridDepth === 'deep' &&
    params.providerMode === 'gemini'
  ) {
    try {
      const deepPrompt = buildDeepContextExtractionPrompt({ question: params.question });
      const deepResult = await analyzeContextWithGemini({
        modelId: params.model,
        prompt: deepPrompt,
        abortSignal: params.abortSignal,
      });
      extraInputTokens += deepResult.inputTokens;
      extraOutputTokens += deepResult.outputTokens;
      extraLatencyMs += deepResult.responseTimeMs;
      apiCallsCount += 1;

      context = {
        ...context,
        coreQuestion: deepResult.partial.coreQuestion || context.coreQuestion,
        intent: deepResult.partial.intent || context.intent,
        topic: deepResult.partial.topic || context.topic,
        entities:
          deepResult.partial.entities && deepResult.partial.entities.length > 0
            ? deepResult.partial.entities
            : context.entities,
        confirmedFacts:
          deepResult.partial.confirmedFacts && deepResult.partial.confirmedFacts.length > 0
            ? deepResult.partial.confirmedFacts
            : context.confirmedFacts,
        timelineMarkers:
          deepResult.partial.timelineMarkers && deepResult.partial.timelineMarkers.length > 0
            ? deepResult.partial.timelineMarkers
            : context.timelineMarkers,
        desires: deepResult.partial.desires ?? context.desires,
        constraints: deepResult.partial.constraints ?? context.constraints,
        emotions:
          deepResult.partial.emotions && deepResult.partial.emotions.length > 0
            ? deepResult.partial.emotions
            : context.emotions,
        negatedEvents:
          deepResult.partial.negatedEvents && deepResult.partial.negatedEvents.length > 0
            ? deepResult.partial.negatedEvents
            : context.negatedEvents,
        assumptions: deepResult.partial.assumptions ?? context.assumptions,
        unknowns: deepResult.partial.unknowns ?? context.unknowns,
        contradictions: deepResult.partial.contradictions ?? context.contradictions,
        corrections: deepResult.partial.corrections ?? context.corrections,
        decisionShift: deepResult.partial.decisionShift || context.decisionShift,
        extractionSource: 'gemini_deep',
      };
    } catch {
      // Gracefully fall back to local NLP context if optional deep extraction fails
    }
  }

  const graph = analyzeSpreadKnowledgeGraph(params.drawnCards, store.knowledgeGraphEdges);
  const intentAnalysis4 = analyzeIntent4({
    question: params.question,
    context,
    drawnCards: params.drawnCards,
    isFollowUp: false,
  });
  const contextSnapshot = buildContextSnapshotV5({
    question: params.question,
    context,
    intent: intentAnalysis4,
  });
  const tarotExpert = buildTarotExpertSynthesis(params.drawnCards, intentAnalysis4);
  const v7Pipeline =
    experimentArm !== 'A_ai_only'
      ? runArcanaIntelligenceV7({
          question: params.question,
          drawnCards: params.drawnCards,
          ltrFamily: feedbackAndV7LabStore.getActiveLtrFamily(),
        })
      : null;
  const psychFrames =
    experimentArm === 'C_full_hybrid' && !intentAnalysis4.suppressUnsolicitedHealing
      ? selectPsychologicalReasoningFrames(context, graph)
      : [];

  // Stages 2-4 — 4-Layer Hybrid RAG + 8-Bucket Retrieval 4.0 + Signature + WOW + Calibrated Psychology
  const retrieval =
    experimentArm === 'A_ai_only'
      ? createEmptyRetrieval(
          store.wowPatterns.length,
          store.psychologyRules.length,
          store.emotionalGranularity?.length ?? 0
        )
      : getLiveRetriever(params.storeOverride).retrieve({
          drawnCards: params.drawnCards,
          context,
          includePsychologyLayers: experimentArm === 'C_full_hybrid',
          maxCompressedPassages: budgetProfile.maxCorpusEntries,
          intentAnalysis4,
        });

  const activePromptEntry = params.promptVersionOverride
    ? trainingLabStore
        .getAllPromptVersions()
        .find((p) => p.version === params.promptVersionOverride) ?? trainingLabStore.getActivePrompt()
    : trainingLabStore.getActivePrompt();

  const shouldUseFewShot =
    experimentArm === 'C_full_hybrid' &&
    budgetProfile.maxFewShotTokens > 0 &&
    (params.useFewShot ?? trainingLabStore.isFewShotEnabled());

  const fewShotResult = selectDynamicFewShotExamples({
    enabled: shouldUseFewShot,
    question: params.question,
    drawnCards: params.drawnCards,
    intent: intentAnalysis4,
    records: trainingLabStore.getAllTrainingRecords(),
    maxExamples: budgetMode === 'deep' ? 2 : 1,
    tokenBudget: budgetProfile.maxFewShotTokens,
  });

  const goldenCandidate: GoldenInsightItem | null = v7Pipeline?.goldenInsight.selected
    ? {
        type: 'signature',
        title: 'Điểm nhấn tâm lý',
        text: v7Pipeline.goldenInsight.selected.textVi,
        source: 'signature',
      }
    : retrieval.wowSelected
      ? {
          type: 'wow',
          title: 'Nhận định đắt giá',
          text: retrieval.wowSelected.patternText,
          source: 'wow',
        }
      : retrieval.signatureSelected[0]
        ? {
            type: 'signature',
            title: 'Điểm chạm sâu sắc',
            text: retrieval.signatureSelected[0].text,
            source: 'signature',
          }
        : null;

  let promptOverride: string | undefined;
  let systemInstructionOverride: string | undefined;

  if (params.providerMode === 'deepseek_ckey' || experimentArm === 'C_full_hybrid') {
    systemInstructionOverride =
      experimentArm === 'A_ai_only'
        ? MASTER_TAROT_SYSTEM_PROMPT
        : activePromptEntry.systemPrompt;

    if (experimentArm !== 'A_ai_only') {
      const budgetPlan = allocatePromptTokenBudget({
        systemPrompt: systemInstructionOverride,
        userQuestionAndCardsBlock: `${params.question}\n${tarotExpert.promptBlockVi}`,
        contextSnapshotBlock: contextSnapshot.summaryBlockVi,
        corpusPassages: retrieval.compressedPassages.map((p) => p.excerpt),
        fewShotBlock: fewShotResult.promptBlock,
        historySummary: '',
        maxInputTokensTarget: budgetProfile.maxInputTokenTarget,
        maxFewShotTokens: budgetProfile.maxFewShotTokens,
      });
      const budgetedCorpus = retrieval.compressedPassages.slice(
        0,
        budgetPlan.selectedCorpusPassages.length
      );
      promptOverride = `${buildMasterReadingPrompt4({
        question: params.question,
        spreadType: params.spreadType,
        drawnCards: params.drawnCards,
        style: params.style,
        intent: intentAnalysis4,
        context,
        contextSnapshot,
        graph,
        tarotExpert,
        corpusPassages: budgetedCorpus,
        psychFrames,
        psychologyRuleExcerpts: retrieval.psychologyRulesSelected.map((r) => ({
          principle: r.principle,
          guidanceVi: r.guidanceVi,
        })),
        emotionalGranularitySelected: retrieval.emotionalGranularitySelected,
        signatureExcerpts: retrieval.signatureSelected.map((s) => s.text),
        wowExcerpt: retrieval.wowSelected?.patternText ?? null,
        fewShotBlock: budgetPlan.selectedFewShotBlock,
        safetyNote: params.safety.level !== 'safe' ? params.safety.guidanceVi : undefined,
      })}${v7Pipeline ? `\n\n${v7Pipeline.hybridPromptContextBlockVi}` : ''}\n\n${budgetProfile.promptDepthDirectiveVi}`;
    }
  } else if (experimentArm !== 'A_ai_only') {
    const corpusBlock =
      retrieval.compressedPassages.length > 0
        ? retrieval.compressedPassages
            .map(
              (p, i) =>
                `${i + 1}. (${p.cardId ?? 'spread'} · ${p.topic ?? 'general'}) ${p.excerpt}`
            )
            .join('\n')
        : '';

    const signatureBlock =
      retrieval.signatureSelected.length > 0
        ? retrieval.signatureSelected.map((s, i) => `${i + 1}. ${s.text}`).join('\n')
        : '';

    const wowBlock = retrieval.wowSelected
      ? [
          `Thông điệp cốt lõi: ${retrieval.wowSelected.patternText}`,
          retrieval.wowSelected.expressionTemplates.length > 0
            ? `Gợi ý hướng diễn đạt tự nhiên (không chép y nguyên): ${retrieval.wowSelected.expressionTemplates
                .slice(0, 2)
                .join(' | ')}`
            : '',
        ]
          .filter(Boolean)
          .join('\n')
      : '';

    systemInstructionOverride = MASTER_TAROT_SYSTEM_PROMPT;

    promptOverride = buildHybridReadingPrompt({
      question: params.question,
      spreadType: params.spreadType,
      drawnCards: params.drawnCards,
      style: params.style,
      safetyNote: params.safety.level !== 'safe' ? params.safety.guidanceVi : undefined,
      contextBlock: formatContextBlock(context),
      graphBlock: '',
      corpusBlock,
      psychologyBlock: '',
      emotionalVocabularyBlock: '',
      symbolicBlock: '',
      reasoningNarrativeBlock: '',
      signatureBlock,
      wowBlock,
      includePsychologyLayers: false,
    });
  }

  // Stage 5 — AI Composition
  const execution = await provider.generateReading({
    question: params.question,
    spreadType: params.spreadType,
    drawnCards: params.drawnCards,
    style: params.style,
    model: params.model,
    retrievalMode: experimentArm === 'A_ai_only' ? 'ai_only' : 'hybrid_rag',
    safetyNote: params.safety.level !== 'safe' ? params.safety.guidanceVi : undefined,
    experimentArm,
    hybridDepth,
    systemInstructionOverride,
    promptOverride,
    maxOutputTokens: budgetProfile.maxOutputTokens,
    contextAnalysis: context,
    graphAnalysis: graph,
    corpusPassages: retrieval.compressedPassages,
    psychFrames,
    signatureSelected: retrieval.signatureSelected,
    wowSelected: retrieval.wowSelected,
    psychologyRulesSelected: retrieval.psychologyRulesSelected,
    emotionalGranularitySelected: retrieval.emotionalGranularitySelected,
    psychologicalMechanismsSelected: retrieval.psychologicalMechanismsSelected,
    emotionalExpressionsSelected: retrieval.emotionalExpressionsSelected,
    symbolicConnectionsSelected: retrieval.symbolicConnectionsSelected,
    reasoningRulesSelected: retrieval.reasoningRulesSelected,
    narrativeStrategySelected: retrieval.narrativeStrategySelected,
    relationshipStateSelected: retrieval.relationshipStateSelected,
    intentAnalysis4,
    promptVersion: activePromptEntry.version,
    goldenCandidate,
    abortSignal: params.abortSignal,
  });

  // Stage 6 — Validation (Card Integrity + Grounding Validator 2.0 + Single-Source-of-Truth V4 + Local 100-pt Quality Evaluator)
  const { sanitized, report: cardValidation } = validateAndSanitizeReading(
    execution.structured,
    params.drawnCards
  );

  const { structured: finalStructured, grounding } = validateAndMitigateGrounding({
    providerMode: params.providerMode,
    sanitized,
    drawnCards: params.drawnCards,
    userContextText: params.question,
    strippedUnauthorizedIds: cardValidation.strippedUnauthorizedIds,
    selectedSignature: retrieval.signatureSelected[0]
      ? { id: retrieval.signatureSelected[0].id, text: retrieval.signatureSelected[0].text }
      : null,
    selectedWow: retrieval.wowSelected
      ? {
          id: retrieval.wowSelected.id,
          text: retrieval.wowSelected.patternText,
          altTexts: retrieval.wowSelected.expressionTemplates,
        }
      : null,
  });

  const finalizedWowPipeline: WowPipelineTrace = {
    ...retrieval.wowPipeline,
    usedInFinalResponseId: grounding.matchedWowPatternId,
  };

  const totalInputTokens = execution.inputTokens + extraInputTokens;
  const totalOutputTokens = execution.outputTokens + extraOutputTokens;
  const totalLatencyMs = execution.responseTimeMs + extraLatencyMs;

  const combinedPsychPrinciples = Array.from(
    new Set([
      ...retrieval.psychologyRulesSelected.map((r) => r.principle),
      ...retrieval.emotionalGranularitySelected.map((g) => g.vietnameseName),
      ...psychFrames.map((f) => f.principle),
      ...(v7Pipeline ? v7Pipeline.hypotheses.map((h) => h.mechanismNameVi) : []),
    ])
  );

  // Zero-cost local V7 post-validation (Anti-Barnum PSY-005 + Computational Empathy PSY-003)
  if (v7Pipeline) {
    const composedText = [
      finalStructured.directAnswer,
      finalStructured.reading,
      finalStructured.psychologicalInsight,
      finalStructured.signatureInsight,
    ]
      .filter(Boolean)
      .join('\n');
    const barnumAudit = evaluateAntiBarnumV7(composedText);
    const empathyAudit = evaluateComputationalEmpathyV7({
      responseText: composedText,
      deepContext: v7Pipeline.deepContext,
      evidenceSpansUsed: v7Pipeline.hypotheses.flatMap((h) => h.supportingEvidence),
    });
    if (!barnumAudit.passed && barnumAudit.flaggedPatterns.length > 0) {
      grounding.issues.push(
        `[V7 Anti-Barnum] Phát hiện ${barnumAudit.flaggedPatterns.length} mẫu sáo rỗng/Barnum (${barnumAudit.flaggedPatterns[0].category}).`
      );
    }
    if (empathyAudit.evidenceSpanCoverage < 0.15 && v7Pipeline.deepContext.confirmedFacts.length > 0) {
      grounding.issues.push('[V7 Empathy] Mức độ bám evidence span còn thấp.');
    }
  }

  const hybridTelemetry: HybridIntelligenceTelemetry = {
    model: execution.model,
    intelligenceMode,
    hybridDepth,
    experimentArm,
    corpusStatus: store.report.status,
    totalImportedEntries: store.report.loadedCoreEntries,
    retrievalTimeMs: retrieval.retrievalTimeMs,
    candidateCount: retrieval.candidateCountAfterLayer1,
    eligibleCount: retrieval.eligibleCountAfterLayer1,
    retrievedCount: retrieval.retrievedCountAfterLayer2,
    compressedCount: retrieval.compressedPassages.length,
    usedCorpusIds: retrieval.usedCorpusIds,
    signatureInsightRetrievedIds: retrieval.signatureRetrievedIds,
    signatureInsightEligibleCount: retrieval.signatureEligibleCount,
    signatureInsightSelectedId: retrieval.signatureSelected[0]?.id ?? null,
    signatureInsightUsedId: grounding.matchedSignatureInsightId,
    wowPatternRetrievedIds: retrieval.wowRetrievedIds,
    wowPatternSelectedId: retrieval.wowSelected?.id ?? null,
    wowPatternUsedId: grounding.matchedWowPatternId,
    wowPipeline: finalizedWowPipeline,
    psychologySummary: buildPsychologySummary(retrieval, finalStructured),
    contextTokensEstimated: retrieval.contextTokensEstimated,
    inputTokens: totalInputTokens,
    outputTokens: totalOutputTokens,
    apiCallsCount: execution.isMock ? 0 : apiCallsCount,
    apiLatencyMs: totalLatencyMs,
    estimatedCostUsd: execution.isMock
      ? '$0.00 (Mock)'
      : execution.provider === 'deepseek_ckey'
        ? 'Theo số dư thực tế tại CKEY.VN (không giả định giá)'
        : 'N/A (chưa có bảng giá cố định)',
    groundingPassed: grounding.passed,
    contextSummary: {
      topic: context.topic,
      intent: context.intent,
      extractionSource: context.extractionSource,
      confirmedFactsCount: context.confirmedFacts.length,
      negatedEventsCount: context.negatedEvents.length,
      timelineMarkers: context.timelineMarkers,
      correctionsCount: context.corrections.length,
      decisionShift: context.decisionShift,
    },
    graphSummary: {
      edgeCount: graph.edges.length,
      dominantElements: graph.dominantElements,
      hasTension: graph.edges.some((e) => e.relationType === 'contrasting'),
    },
    psychologicalPrinciples: combinedPsychPrinciples,
  };

  const v4Model =
    finalStructured.v4 ??
    buildStructured4FromLegacy({
      structured: finalStructured,
      drawnCards: params.drawnCards,
      question: params.question,
      intentAnalysis: intentAnalysis4,
      promptVersion: activePromptEntry.version,
      goldenCandidate,
      completeness: {
        isComplete: execution.finishReason !== 'length',
        finishReason: execution.finishReason ?? 'stop',
        truncated: execution.finishReason === 'length',
      },
    });
  if (v4Model.followUpSuggestions.length < 2) {
    v4Model.followUpSuggestions = generateSmartFollowUpSuggestions4(
      params.drawnCards,
      intentAnalysis4
    );
  }
  const enrichedStructured: TarotReadingStructured = {
    ...finalStructured,
    v4: v4Model,
  };

  const qualityEvaluation = evaluateReadingQuality4({
    question: params.question,
    drawnCards: params.drawnCards,
    structured: enrichedStructured,
    intent: intentAnalysis4,
  });

  const v4Telemetry: V4ReadingTelemetry = {
    promptVersion: activePromptEntry.version,
    datasetVersion: GOLDEN_DATASET_VERSION,
    primaryIntent: intentAnalysis4.primaryIntent,
    secondaryIntents: intentAnalysis4.secondaryIntents,
    psychologyCalibration: intentAnalysis4.psychologyCalibration,
    answerRequirements: intentAnalysis4.answerRequirements,
    retrievalBuckets: retrieval.retrievalBuckets,
    selectedFewShotIds: fewShotResult.trace.selectedIds,
    fewShotTrace: fewShotResult.trace,
    completeness: v4Model.completeness,
    duplicateRemovedCount: v4Model.duplicateRemovedCount,
    markdownValid: v4Model.markdownValid,
    qualityEvaluation,
  };

  const meta: ReadingResponseMeta = {
    provider: execution.provider,
    isMock: execution.isMock,
    model: execution.model,
    style: params.style,
    retrievalMode: experimentArm === 'A_ai_only' ? 'ai_only' : 'hybrid_rag',
    intelligenceMode,
    hybridDepth,
    experimentArm,
    apiVerified:
      (execution.provider === 'gemini' || execution.provider === 'deepseek_ckey') &&
      !execution.isMock,
    inputTokens: totalInputTokens,
    outputTokens: totalOutputTokens,
    responseTimeMs: totalLatencyMs,
    validation: cardValidation,
    grounding,
    hybrid: hybridTelemetry,
    safetyFlag: params.safety.level !== 'safe' ? params.safety : undefined,
    v4Telemetry,
  };

  return {
    structured: enrichedStructured,
    meta,
    grounding,
    hybrid: hybridTelemetry,
  };
}

/**
 * Follow-up conversation pipeline supporting session memory, decision shifts,
 * corrections, and fresh per-turn corpus retrieval without full history bloat.
 */
export async function executeFollowUpPipeline(params: {
  originalQuestion: string;
  spreadType: SpreadType;
  drawnCards: DrawnCard[];
  history: ConversationTurn[];
  followUpMessage: string;
  style: ReadingStyle;
  providerMode: AIProviderMode;
  model: string;
  intelligenceMode?: IntelligenceMode;
  hybridDepth?: HybridDepth;
  experimentArm?: ExperimentArm;
  safety: SafetyAssessment;
  abortSignal?: AbortSignal;
  storeOverride?: LoadedCorpusStore;
  providerOverride?: TarotAIProvider;
  budgetMode?: IntelligenceBudgetMode;
}): Promise<OrchestratedReadingResult> {
  const budgetMode = normalizeBudgetMode(params.budgetMode ?? DEFAULT_INTELLIGENCE_BUDGET_MODE);
  const budgetProfile = INTELLIGENCE_BUDGET_PROFILES[budgetMode];
  const { intelligenceMode, experimentArm } = resolveExperimentArm({
    intelligenceMode: params.intelligenceMode,
    experimentArm: params.experimentArm,
  });
  const hybridDepth: HybridDepth =
    params.providerMode === 'deepseek_ckey' ? 'fast' : (params.hybridDepth ?? 'fast');
  const store = params.storeOverride ?? corpusManager.getStore();
  const provider = resolveProvider(params.providerMode, params.providerOverride);

  const context = analyzeContextLocal({
    question: params.originalQuestion,
    history: params.history,
    followUpMessage: params.followUpMessage,
  });
  const graph = analyzeSpreadKnowledgeGraph(params.drawnCards, store.knowledgeGraphEdges);
  const intentAnalysis4 = analyzeIntent4({
    question: params.originalQuestion,
    context,
    drawnCards: params.drawnCards,
    isFollowUp: true,
    followUpMessage: params.followUpMessage,
  });
  const contextSnapshot = buildContextSnapshotV5({
    question: params.originalQuestion,
    history: params.history,
    followUpMessage: params.followUpMessage,
    context,
    intent: intentAnalysis4,
  });
  const tarotExpert = buildTarotExpertSynthesis(params.drawnCards, intentAnalysis4);
  const v7Pipeline =
    experimentArm !== 'A_ai_only'
      ? runArcanaIntelligenceV7({
          question: params.originalQuestion,
          drawnCards: params.drawnCards,
          history: params.history,
          followUpMessage: params.followUpMessage,
          ltrFamily: feedbackAndV7LabStore.getActiveLtrFamily(),
        })
      : null;
  const psychFrames =
    experimentArm === 'C_full_hybrid' && !intentAnalysis4.suppressUnsolicitedHealing
      ? selectPsychologicalReasoningFrames(context, graph)
      : [];

  const retrieval =
    experimentArm === 'A_ai_only'
      ? createEmptyRetrieval(
          store.wowPatterns.length,
          store.psychologyRules.length,
          store.emotionalGranularity?.length ?? 0
        )
      : getLiveRetriever(params.storeOverride).retrieve({
          drawnCards: params.drawnCards,
          context,
          includePsychologyLayers: experimentArm === 'C_full_hybrid',
          maxCompressedPassages: budgetProfile.maxCorpusEntries,
          intentAnalysis4,
        });

  const activePromptEntry = trainingLabStore.getActivePrompt();
  let promptOverride: string | undefined;
  let systemInstructionOverride: string | undefined;

  if (experimentArm !== 'A_ai_only') {
    if (params.providerMode === 'deepseek_ckey' || experimentArm === 'C_full_hybrid') {
      systemInstructionOverride = activePromptEntry.systemPrompt;
      const historySummary = summarizeHistoryLocally(
        params.history,
        budgetProfile.maxHistoryTurns,
        280
      );
      const budgetPlan = allocatePromptTokenBudget({
        systemPrompt: systemInstructionOverride,
        userQuestionAndCardsBlock: `${params.originalQuestion}\n${params.followUpMessage}\n${tarotExpert.promptBlockVi}`,
        contextSnapshotBlock: contextSnapshot.summaryBlockVi,
        corpusPassages: retrieval.compressedPassages.map((p) => p.excerpt),
        fewShotBlock: null,
        historySummary: historySummary.summaryText,
        maxInputTokensTarget: budgetProfile.maxInputTokenTarget,
        maxFewShotTokens: 0,
      });
      promptOverride = `${buildFollowUpPrompt4({
        originalQuestion: params.originalQuestion,
        followUpMessage: params.followUpMessage,
        spreadType: params.spreadType,
        drawnCards: params.drawnCards,
        history: params.history,
        style: params.style,
        intent: intentAnalysis4,
        contextSnapshot,
        tarotExpert,
        corpusPassages: retrieval.compressedPassages.slice(
          0,
          budgetPlan.selectedCorpusPassages.length
        ),
        emotionalGranularitySelected: retrieval.emotionalGranularitySelected,
        safetyNote: params.safety.level !== 'safe' ? params.safety.guidanceVi : undefined,
      })}${v7Pipeline ? `\n\n${v7Pipeline.hybridPromptContextBlockVi}` : ''}\n\n${budgetProfile.promptDepthDirectiveVi}`;
    } else {
      const corpusBlock =
        retrieval.compressedPassages.length > 0
          ? retrieval.compressedPassages
              .map((p, i) => `${i + 1}. (${p.cardId ?? 'spread'}) ${p.excerpt}`)
              .join('\n')
          : '';
      systemInstructionOverride = MASTER_TAROT_SYSTEM_PROMPT;
      promptOverride = buildHybridFollowUpPrompt({
        originalQuestion: params.originalQuestion,
        spreadType: params.spreadType,
        drawnCards: params.drawnCards,
        history: params.history,
        followUpMessage: params.followUpMessage,
        style: params.style,
        safetyNote: params.safety.level !== 'safe' ? params.safety.guidanceVi : undefined,
        contextBlock: formatContextBlock(context),
        corpusBlock,
        psychologyBlock: '',
      });
    }
  }

  const execution = await provider.generateFollowUp({
    originalQuestion: params.originalQuestion,
    spreadType: params.spreadType,
    drawnCards: params.drawnCards,
    history: params.history,
    followUpMessage: params.followUpMessage,
    style: params.style,
    model: params.model,
    retrievalMode: experimentArm === 'A_ai_only' ? 'ai_only' : 'hybrid_rag',
    safetyNote: params.safety.level !== 'safe' ? params.safety.guidanceVi : undefined,
    experimentArm,
    hybridDepth,
    systemInstructionOverride,
    promptOverride,
    maxOutputTokens: Math.round(budgetProfile.maxOutputTokens * 0.85),
    contextAnalysis: context,
    graphAnalysis: graph,
    corpusPassages: retrieval.compressedPassages,
    psychFrames,
    psychologyRulesSelected: retrieval.psychologyRulesSelected,
    emotionalGranularitySelected: retrieval.emotionalGranularitySelected,
    wowSelected: retrieval.wowSelected,
    intentAnalysis4,
    promptVersion: activePromptEntry.version,
    abortSignal: params.abortSignal,
  });

  const { sanitized, report: cardValidation } = validateAndSanitizeReading(
    execution.structured,
    params.drawnCards
  );

  const { structured: finalStructured, grounding } = validateAndMitigateGrounding({
    providerMode: params.providerMode,
    sanitized,
    drawnCards: params.drawnCards,
    userContextText: `${params.originalQuestion}\n${params.followUpMessage}`,
    strippedUnauthorizedIds: cardValidation.strippedUnauthorizedIds,
    selectedSignature: retrieval.signatureSelected[0]
      ? { id: retrieval.signatureSelected[0].id, text: retrieval.signatureSelected[0].text }
      : null,
    selectedWow: retrieval.wowSelected
      ? {
          id: retrieval.wowSelected.id,
          text: retrieval.wowSelected.patternText,
          altTexts: retrieval.wowSelected.expressionTemplates,
        }
      : null,
  });

  const finalizedWowPipeline: WowPipelineTrace = {
    ...retrieval.wowPipeline,
    usedInFinalResponseId: grounding.matchedWowPatternId,
  };

  const combinedPsychPrinciples = Array.from(
    new Set([
      ...retrieval.psychologyRulesSelected.map((r) => r.principle),
      ...retrieval.emotionalGranularitySelected.map((g) => g.vietnameseName),
      ...psychFrames.map((f) => f.principle),
      ...(v7Pipeline ? v7Pipeline.hypotheses.map((h) => h.mechanismNameVi) : []),
    ])
  );

  // Zero-cost local V7 post-validation (Anti-Barnum PSY-005 + Computational Empathy PSY-003)
  if (v7Pipeline) {
    const composedText = [
      finalStructured.directAnswer,
      finalStructured.reading,
      finalStructured.psychologicalInsight,
      finalStructured.signatureInsight,
    ]
      .filter(Boolean)
      .join('\n');
    const barnumAudit = evaluateAntiBarnumV7(composedText);
    const empathyAudit = evaluateComputationalEmpathyV7({
      responseText: composedText,
      deepContext: v7Pipeline.deepContext,
      evidenceSpansUsed: v7Pipeline.hypotheses.flatMap((h) => h.supportingEvidence),
    });
    if (!barnumAudit.passed && barnumAudit.flaggedPatterns.length > 0) {
      grounding.issues.push(
        `[V7 Anti-Barnum] Phát hiện ${barnumAudit.flaggedPatterns.length} mẫu sáo rỗng/Barnum (${barnumAudit.flaggedPatterns[0].category}).`
      );
    }
    if (empathyAudit.evidenceSpanCoverage < 0.15 && v7Pipeline.deepContext.confirmedFacts.length > 0) {
      grounding.issues.push('[V7 Empathy] Mức độ bám evidence span còn thấp.');
    }
  }

  const hybridTelemetry: HybridIntelligenceTelemetry = {
    model: execution.model,
    intelligenceMode,
    hybridDepth,
    experimentArm,
    corpusStatus: store.report.status,
    totalImportedEntries: store.report.loadedCoreEntries,
    retrievalTimeMs: retrieval.retrievalTimeMs,
    candidateCount: retrieval.candidateCountAfterLayer1,
    eligibleCount: retrieval.eligibleCountAfterLayer1,
    retrievedCount: retrieval.retrievedCountAfterLayer2,
    compressedCount: retrieval.compressedPassages.length,
    usedCorpusIds: retrieval.usedCorpusIds,
    signatureInsightRetrievedIds: retrieval.signatureRetrievedIds,
    signatureInsightEligibleCount: retrieval.signatureEligibleCount,
    signatureInsightSelectedId: retrieval.signatureSelected[0]?.id ?? null,
    signatureInsightUsedId: grounding.matchedSignatureInsightId,
    wowPatternRetrievedIds: retrieval.wowRetrievedIds,
    wowPatternSelectedId: retrieval.wowSelected?.id ?? null,
    wowPatternUsedId: grounding.matchedWowPatternId,
    wowPipeline: finalizedWowPipeline,
    psychologySummary: buildPsychologySummary(retrieval, finalStructured),
    contextTokensEstimated: retrieval.contextTokensEstimated,
    inputTokens: execution.inputTokens,
    outputTokens: execution.outputTokens,
    apiCallsCount: execution.isMock ? 0 : 1,
    apiLatencyMs: execution.responseTimeMs,
    estimatedCostUsd: execution.isMock
      ? '$0.00 (Mock)'
      : execution.provider === 'deepseek_ckey'
        ? 'Theo số dư thực tế tại CKEY.VN (không giả định giá)'
        : 'N/A (chưa có bảng giá cố định)',
    groundingPassed: grounding.passed,
    contextSummary: {
      topic: context.topic,
      intent: context.intent,
      extractionSource: context.extractionSource,
      confirmedFactsCount: context.confirmedFacts.length,
      negatedEventsCount: context.negatedEvents.length,
      timelineMarkers: context.timelineMarkers,
      correctionsCount: context.corrections.length,
      decisionShift: context.decisionShift,
    },
    graphSummary: {
      edgeCount: graph.edges.length,
      dominantElements: graph.dominantElements,
      hasTension: graph.edges.some((e) => e.relationType === 'contrasting'),
    },
    psychologicalPrinciples: combinedPsychPrinciples,
  };

  const v4Model =
    finalStructured.v4 ??
    buildStructured4FromLegacy({
      structured: finalStructured,
      drawnCards: params.drawnCards,
      question: `${params.originalQuestion}\n${params.followUpMessage}`,
      intentAnalysis: intentAnalysis4,
      promptVersion: activePromptEntry.version,
      completeness: {
        isComplete: execution.finishReason !== 'length',
        finishReason: execution.finishReason ?? 'stop',
        truncated: execution.finishReason === 'length',
      },
    });
  const enrichedStructured: TarotReadingStructured = {
    ...finalStructured,
    v4: v4Model,
  };

  const qualityEvaluation = evaluateReadingQuality4({
    question: `${params.originalQuestion} ${params.followUpMessage}`,
    drawnCards: params.drawnCards,
    structured: enrichedStructured,
    intent: intentAnalysis4,
  });

  const v4Telemetry: V4ReadingTelemetry = {
    promptVersion: activePromptEntry.version,
    datasetVersion: GOLDEN_DATASET_VERSION,
    primaryIntent: intentAnalysis4.primaryIntent,
    secondaryIntents: intentAnalysis4.secondaryIntents,
    psychologyCalibration: intentAnalysis4.psychologyCalibration,
    answerRequirements: intentAnalysis4.answerRequirements,
    retrievalBuckets: retrieval.retrievalBuckets,
    selectedFewShotIds: [],
    completeness: v4Model.completeness,
    duplicateRemovedCount: v4Model.duplicateRemovedCount,
    markdownValid: v4Model.markdownValid,
    qualityEvaluation,
  };

  const meta: ReadingResponseMeta = {
    provider: execution.provider,
    isMock: execution.isMock,
    model: execution.model,
    style: params.style,
    retrievalMode: experimentArm === 'A_ai_only' ? 'ai_only' : 'hybrid_rag',
    intelligenceMode,
    hybridDepth,
    experimentArm,
    apiVerified:
      (execution.provider === 'gemini' || execution.provider === 'deepseek_ckey') &&
      !execution.isMock,
    inputTokens: execution.inputTokens,
    outputTokens: execution.outputTokens,
    responseTimeMs: execution.responseTimeMs,
    validation: cardValidation,
    grounding,
    hybrid: hybridTelemetry,
    safetyFlag: params.safety.level !== 'safe' ? params.safety : undefined,
    v4Telemetry,
  };

  return {
    structured: enrichedStructured,
    meta,
    grounding,
    hybrid: hybridTelemetry,
  };
}
