import {
  normalizeCardIdToHyphen,
  normalizeVietnameseText,
} from '../../src/shared/contextEngine';
import {
  evaluateEmotionalGranularity,
  type EmotionalGranularityRuntimeRecord,
} from '../../src/shared/emotionalGranularity';
import type {
  CorpusPassage,
  DrawnCard,
  EmotionalGranularityPipelineTrace,
  IntentAnalysis4,
  StructuredContextAnalysis,
  WowPipelineTrace,
} from '../../src/shared/types';
import type {
  CorpusEmotionalExpression,
  CorpusKnowledgeEntry,
  CorpusNarrativeStrategy,
  CorpusPsychologicalMechanism,
  CorpusPsychologyRule,
  CorpusReasoningRule,
  CorpusRelationshipState,
  CorpusSignatureInsight,
  CorpusSymbolicConnection,
  CorpusWowPattern,
  LoadedCorpusStore,
} from './corpusLoader';

export interface HybridRetrievalOutput {
  retrievalTimeMs: number;
  /** Raw candidates sharing at least one drawn card (before eligibility gates) */
  candidateCountAfterLayer1: number;
  /** Eligible entries surviving Layer 1 (card bounds, orientation, topic, facts, exclusions) */
  eligibleCountAfterLayer1: number;
  retrievedCountAfterLayer2: number;
  compressedPassages: CorpusPassage[];
  usedCorpusIds: string[];
  signatureRetrievedIds: string[];
  signatureEligibleCount: number;
  signatureSelected: CorpusSignatureInsight[];
  wowRetrievedIds: string[];
  wowSelected: CorpusWowPattern | null;
  wowPipeline: WowPipelineTrace;
  psychRulesIndexedCount: number;
  psychRulesEligibleCount: number;
  psychologyRulesSelected: CorpusPsychologyRule[];
  emotionalGranularitySelected: EmotionalGranularityRuntimeRecord[];
  emotionalGranularityPipeline: EmotionalGranularityPipelineTrace;
  psychologicalMechanismsSelected: CorpusPsychologicalMechanism[];
  emotionalExpressionsSelected: CorpusEmotionalExpression[];
  symbolicConnectionsSelected: CorpusSymbolicConnection[];
  reasoningRulesSelected: CorpusReasoningRule[];
  narrativeStrategySelected: CorpusNarrativeStrategy | null;
  relationshipStateSelected: CorpusRelationshipState | null;
  nlpNormalizedTermsApplied: string[];
  contextTokensEstimated: number;
  /** Intelligence 4.0 categorized 8-bucket retrieval counts (A..H) */
  retrievalBuckets: Record<string, number>;
}

function tokenizeVietnamese(text: string): string[] {
  return normalizeVietnameseText(text)
    .split(/[^a-z0-9]+/)
    .filter((tok) => tok.length >= 2);
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const item of a) {
    if (b.has(item)) inter += 1;
  }
  return inter / (a.size + b.size - inter);
}

function estimateTokens(text: string): number {
  // Approximate Vietnamese/Latin token ratio (~3.4 chars per token)
  return Math.ceil(text.length / 3.4);
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

interface IndexedEntry {
  entry: CorpusKnowledgeEntry;
  tokens: string[];
  tokenFreq: Map<string, number>;
  tokenSet: Set<string>;
}

/**
 * 4-Layer Local Hybrid RAG Retriever + Signature Insight Engine
 * + 6-Stage Hard-Gated WOW Insight Engine
 * + Neon Psychological Reasoning / Emotional / Symbolic / Narrative / Relationship Retrieval.
 *
 * Runs 100% locally in memory with zero paid embedding API calls.
 */
export class HybridKnowledgeRetriever {
  private readonly store: LoadedCorpusStore;
  private readonly indexedEntries: IndexedEntry[];
  private readonly invertedIndex: Map<string, number[]>;
  private readonly cardInvertedIndex: Map<string, number[]>;
  private readonly avgDocLen: number;

  constructor(store: LoadedCorpusStore) {
    this.store = store;
    this.indexedEntries = [];
    this.invertedIndex = new Map();
    this.cardInvertedIndex = new Map();

    let totalLen = 0;
    for (let i = 0; i < store.entries.length; i += 1) {
      const entry = store.entries[i];
      const docText = `${entry.content} ${entry.keywords.join(' ')} ${entry.topic} ${entry.position ?? ''}`;
      const tokens = tokenizeVietnamese(docText);
      const tokenFreq = new Map<string, number>();
      for (const tok of tokens) {
        tokenFreq.set(tok, (tokenFreq.get(tok) ?? 0) + 1);
      }
      const tokenSet = new Set(tokens);
      totalLen += tokens.length;

      this.indexedEntries.push({ entry, tokens, tokenFreq, tokenSet });

      for (const tok of tokenSet) {
        const list = this.invertedIndex.get(tok);
        if (list) list.push(i);
        else this.invertedIndex.set(tok, [i]);
      }

      for (const cid of entry.cardIds) {
        const list = this.cardInvertedIndex.get(cid);
        if (list) list.push(i);
        else this.cardInvertedIndex.set(cid, [i]);
      }
    }

    this.avgDocLen =
      this.indexedEntries.length > 0 ? totalLen / this.indexedEntries.length : 1;
  }

  /**
   * Checks whether every required fact tag is confirmed positively in the same story
   * (never negated, hypothetical, fear, or outdated) and optionally meets minFacts count.
   */
  private hasConfirmedFacts(
    requiredFacts: string[],
    context: StructuredContextAnalysis,
    requiredTargetEntity?: string,
    minFacts = 0
  ): { ok: boolean; reason?: string } {
    if (requiredFacts.length === 0 && minFacts <= 0) {
      return { ok: true };
    }

    const confirmedClauses = context.clauses.filter(
      (c) =>
        c.polarity === 'positive' &&
        (c.modality === 'confirmed' || c.modality === 'reported_speech')
    );

    if (confirmedClauses.length === 0) {
      return { ok: false, reason: 'Chưa có mệnh đề sự kiện xác nhận (confirmed clause = 0).' };
    }

    const storiesMap = new Map<
      string,
      { entities: Set<string>; tags: Set<string>; text: string; clauseCount: number }
    >();
    for (const cl of confirmedClauses) {
      const bucket = storiesMap.get(cl.storyId) ?? {
        entities: new Set<string>(),
        tags: new Set<string>(),
        text: '',
        clauseCount: 0,
      };
      bucket.entities.add(cl.targetEntity);
      for (const t of cl.factTags) bucket.tags.add(normalizeVietnameseText(t));
      bucket.text = `${bucket.text} ${cl.normalizedText}`.trim();
      bucket.clauseCount += 1;
      storiesMap.set(cl.storyId, bucket);
    }

    for (const bucket of storiesMap.values()) {
      if (
        requiredTargetEntity &&
        requiredTargetEntity !== 'any' &&
        !bucket.entities.has(requiredTargetEntity)
      ) {
        continue;
      }

      const effectiveFactsInStory = Math.max(bucket.tags.size, bucket.clauseCount);
      if (minFacts > 0 && effectiveFactsInStory < minFacts && context.confirmedFacts.length < minFacts) {
        continue;
      }

      const allMatchedInSameStory = requiredFacts.every((req) => {
        const normReq = normalizeVietnameseText(req);
        const spacedReq = normReq.replace(/_/g, ' ');
        return (
          bucket.tags.has(normReq) ||
          bucket.tags.has(spacedReq) ||
          bucket.text.includes(spacedReq)
        );
      });

      if (allMatchedInSameStory) {
        return { ok: true };
      }
    }

    return {
      ok: false,
      reason: `Thiếu dữ kiện bắt buộc trong cùng storyId (${requiredFacts.join(', ') || `minFacts=${minFacts}`}).`,
    };
  }

  private matchesExcludedContext(
    excludedContexts: string[],
    context: StructuredContextAnalysis
  ): string | null {
    const normQuery = context.normalizedQuery;
    const normTopic = normalizeVietnameseText(context.topic);

    for (const ex of excludedContexts) {
      const normEx = normalizeVietnameseText(ex).replace(/_/g, ' ');
      if (normEx.length >= 3 && (normQuery.includes(normEx) || normTopic === normEx)) {
        return `Bị loại trừ bởi excludedContext "${ex}".`;
      }
    }
    return null;
  }

  private matchesCounterEvidence(
    counterEvidence: string[],
    context: StructuredContextAnalysis
  ): string | null {
    if (counterEvidence.length === 0) return null;
    const normQuery = context.normalizedQuery;
    const confirmedNorm = normalizeVietnameseText(context.confirmedFacts.join(' '));
    const negatedNorm = normalizeVietnameseText(context.negatedEvents.join(' '));
    const correctionsNorm = normalizeVietnameseText(context.corrections.join(' '));

    for (const ce of counterEvidence) {
      const normCe = normalizeVietnameseText(ce).replace(/_/g, ' ');
      if (normCe.length < 3) continue;
      if (
        normQuery.includes(normCe) ||
        confirmedNorm.includes(normCe) ||
        negatedNorm.includes(normCe) ||
        correctionsNorm.includes(normCe)
      ) {
        return `Bị chặn bởi counter-evidence "${ce}".`;
      }
    }
    return null;
  }

  private violatesExclusion(
    excludedContexts: string[],
    counterEvidence: string[],
    context: StructuredContextAnalysis
  ): boolean {
    return (
      this.matchesExcludedContext(excludedContexts, context) !== null ||
      this.matchesCounterEvidence(counterEvidence, context) !== null
    );
  }

  /**
   * Applies loaded Gen Z / Vietnamese NLP lexicon to expand query tokens without mutating user text.
   */
  private applyGenZNlpLexicon(normQuery: string): {
    appliedTerms: string[];
    expandedTokens: string[];
  } {
    const appliedTerms: string[] = [];
    const expandedTokens: string[] = [];
    const entries = Object.entries(this.store.genZNlpLexicon);
    if (entries.length === 0) return { appliedTerms, expandedTokens };

    for (const [slang, meaning] of entries) {
      if (appliedTerms.length >= 8) break;
      if (slang.length < 2 || !meaning) continue;
      const rx = new RegExp(`(?:^|\\s)${escapeRegExp(slang)}(?:$|\\s)`);
      if (rx.test(normQuery)) {
        appliedTerms.push(`${slang}→${meaning}`);
        expandedTokens.push(...tokenizeVietnamese(meaning));
      }
    }
    return { appliedTerms, expandedTokens };
  }

  /**
   * Executes the full 4-Layer Hybrid RAG Retrieval + Signature Insight Engine
   * + 6-Stage WOW Insight Engine + Neon Psychological Subsystems.
   */
  retrieve(params: {
    drawnCards: DrawnCard[];
    context: StructuredContextAnalysis;
    includePsychologyLayers: boolean;
    maxCompressedPassages?: number;
    maxContextTokens?: number;
    intentAnalysis4?: IntentAnalysis4;
  }): HybridRetrievalOutput {
    const startedAt = Date.now();
    const maxCompressed = params.maxCompressedPassages ?? 10;
    const maxContextTokens = params.maxContextTokens ?? 5500;

    const drawnMap = new Map(
      params.drawnCards.map((c) => [normalizeCardIdToHyphen(c.cardId), c])
    );
    const drawnIdSet = new Set(drawnMap.keys());

    const nlpExpansion = this.applyGenZNlpLexicon(params.context.normalizedQuery);
    const queryTokens = [
      ...tokenizeVietnamese(`${params.context.coreQuestion} ${params.context.normalizedQuery}`),
      ...nlpExpansion.expandedTokens,
    ];
    const queryTokenSet = new Set(queryTokens);

    let runningTokens = 0;

    // =========================================================================
    // LAYER 1 — CONTEXT FILTERING (strictly bound to drawn cards & eligibility)
    // =========================================================================
    const candidateIdxSet = new Set<number>();
    if (this.indexedEntries.length > 0) {
      for (const cid of drawnIdSet) {
        const postings = this.cardInvertedIndex.get(cid);
        if (postings) {
          for (const idx of postings) candidateIdxSet.add(idx);
        }
      }
    }

    const layer1Eligible: number[] = [];
    for (const idx of candidateIdxSet) {
      const { entry } = this.indexedEntries[idx];

      // Every card referenced by the entry must belong to drawnCards (no undrawn card leakage!)
      if (entry.cardIds.length === 0) continue;
      const allCardsDrawn = entry.cardIds.every((cid) => drawnIdSet.has(cid));
      if (!allCardsDrawn) continue;

      // Orientation compatibility
      if (entry.cardIds.length === 1 && entry.orientation && entry.orientation !== 'any') {
        const drawn = drawnMap.get(entry.cardIds[0]);
        if (drawn && drawn.orientation !== entry.orientation) continue;
      }

      // Topic compatibility (exact match or general)
      if (
        entry.topic !== 'general' &&
        params.context.topic !== 'general' &&
        entry.topic !== params.context.topic
      ) {
        continue;
      }

      // Required facts & excluded contexts / counter-evidence
      if (!this.hasConfirmedFacts(entry.requiredFacts, params.context).ok) continue;
      if (this.violatesExclusion(entry.excludedContexts, entry.counterEvidence, params.context)) {
        continue;
      }

      layer1Eligible.push(idx);
    }

    // =========================================================================
    // LAYER 2 — KNOWLEDGE RETRIEVAL (Local BM25) & LAYER 3 — RERANKING
    // =========================================================================
    const N = Math.max(this.indexedEntries.length, 1);
    const k1 = 1.4;
    const b = 0.75;

    const scoredLayer2: Array<{ idx: number; bm25: number; rerankScore: number }> = [];

    for (const idx of layer1Eligible) {
      const doc = this.indexedEntries[idx];
      let bm25 = 0;

      for (const qTok of queryTokens) {
        const tf = doc.tokenFreq.get(qTok) ?? 0;
        if (tf === 0) continue;
        const df = this.invertedIndex.get(qTok)?.length ?? 1;
        const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
        const denom = tf + k1 * (1 - b + b * (doc.tokens.length / this.avgDocLen));
        bm25 += idf * ((tf * (k1 + 1)) / denom);
      }

      let bonus = 0;
      if (doc.entry.topic === params.context.topic && params.context.topic !== 'general') {
        bonus += 2.2;
      }
      if (doc.entry.cardIds.length >= 2) {
        bonus += 3.0;
      }
      if (doc.entry.position) {
        const normPos = normalizeVietnameseText(doc.entry.position);
        const matchesDrawnPos = params.drawnCards.some((d) =>
          normalizeVietnameseText(d.positionLabel).includes(normPos)
        );
        if (matchesDrawnPos) bonus += 1.8;
      }
      if (doc.entry.layer.includes('deep') || doc.entry.layer.includes('situation')) {
        bonus += 1.1;
      }
      if (doc.entry.requiredFacts.length > 0) {
        bonus += 1.5;
      }

      scoredLayer2.push({
        idx,
        bm25,
        rerankScore: Number((bm25 + bonus).toFixed(4)),
      });
    }

    scoredLayer2.sort((a, bItem) => bItem.rerankScore - a.rerankScore);
    const topCandidates = scoredLayer2.slice(0, 30);

    // =========================================================================
    // LAYER 4 — CONTEXT COMPRESSION & DIVERSITY DEDUPLICATION (15-30 -> 5-12)
    // =========================================================================
    const compressedPassages: CorpusPassage[] = [];
    const selectedTokenSets: Set<string>[] = [];

    for (const cand of topCandidates) {
      if (compressedPassages.length >= maxCompressed) break;
      const doc = this.indexedEntries[cand.idx];

      const isTooSimilar = selectedTokenSets.some(
        (prevSet) => jaccardSimilarity(prevSet, doc.tokenSet) >= 0.65
      );
      if (isTooSimilar) continue;

      const passageTokens = estimateTokens(doc.entry.content);
      if (runningTokens + passageTokens > maxContextTokens && compressedPassages.length >= 5) {
        break;
      }

      runningTokens += passageTokens;
      selectedTokenSets.push(doc.tokenSet);
      compressedPassages.push({
        id: doc.entry.id,
        cardId: doc.entry.cardIds[0],
        orientation:
          doc.entry.orientation === 'upright' || doc.entry.orientation === 'reversed'
            ? doc.entry.orientation
            : undefined,
        position: doc.entry.position,
        topic: doc.entry.topic,
        layer: doc.entry.layer,
        excerpt: doc.entry.content,
        score: cand.rerankScore,
        metadata: {
          originalCardIds: doc.entry.originalCardIds,
        },
      });
    }

    // =========================================================================
    // SIGNATURE INSIGHT ENGINE (Retrieve -> Eligibility -> Context Match -> Select 1-3)
    // =========================================================================
    const signatureRetrievedIds: string[] = [];
    const signatureSelected: CorpusSignatureInsight[] = [];
    let signatureEligibleCount = 0;

    if (params.includePsychologyLayers && this.store.signatureInsights.length > 0) {
      const sigCandidates = this.store.signatureInsights.filter((sig) => {
        if (sig.cardIds.length > 0 && !sig.cardIds.some((cid) => drawnIdSet.has(cid))) {
          return false;
        }
        if (
          sig.cardIds.length === 1 &&
          sig.orientation &&
          sig.orientation !== 'any' &&
          drawnMap.get(sig.cardIds[0])?.orientation !== sig.orientation
        ) {
          return false;
        }
        return true;
      });

      for (const s of sigCandidates.slice(0, 12)) {
        signatureRetrievedIds.push(s.id);
      }

      const eligibleSigs = sigCandidates
        .filter((sig) => {
          if (
            sig.topic !== 'general' &&
            params.context.topic !== 'general' &&
            sig.topic !== params.context.topic
          ) {
            return false;
          }
          if (!this.hasConfirmedFacts(sig.requiredFacts, params.context).ok) return false;
          if (this.violatesExclusion(sig.excludedContexts, sig.counterEvidence, params.context)) {
            return false;
          }
          return true;
        })
        .sort((a, bSig) => bSig.requiredFacts.length - a.requiredFacts.length);

      signatureEligibleCount = eligibleSigs.length;
      for (const sig of eligibleSigs.slice(0, 3)) {
        signatureSelected.push(sig);
        runningTokens += estimateTokens(sig.text);
      }
    }

    // =========================================================================
    // 6-STAGE WOW INSIGHT ENGINE
    // Stage 1: Semantic Understanding (params.context)
    // Stage 2: Candidate Retrieval
    // Stage 3: Context Eligibility (storyId + minFacts + detailTokens + excludedContexts)
    // Stage 4: Counter Evidence Check (counterEvidence + negatedEvents contradiction)
    // Stage 5 & 6: AI Composition & Grounding Validation (completed in hybridOrchestrator)
    // =========================================================================
    const wowRetrievedIds: string[] = [];
    let wowSelected: CorpusWowPattern | null = null;
    const blockedReasonsSample: string[] = [];
    let wowCandidateCount = 0;
    let wowEligibleAfterContextCount = 0;
    let wowEligibleAfterCounterEvidenceCount = 0;

    if (params.includePsychologyLayers && this.store.wowPatterns.length > 0) {
      // Stage 2: Candidate Retrieval
      const wowCandidates = this.store.wowPatterns.filter((w) => {
        if (w.cardIds.length > 0 && !w.cardIds.some((cid) => drawnIdSet.has(cid))) {
          return false;
        }
        if (
          w.topic !== 'general' &&
          params.context.topic !== 'general' &&
          w.topic !== params.context.topic
        ) {
          return false;
        }
        return true;
      });

      wowCandidateCount = wowCandidates.length;
      for (const w of wowCandidates.slice(0, 8)) {
        wowRetrievedIds.push(w.id);
      }

      const confirmedTextNorm = normalizeVietnameseText(
        [
          ...params.context.confirmedFacts,
          ...params.context.clauses
            .filter(
              (c) =>
                c.polarity === 'positive' &&
                (c.modality === 'confirmed' || c.modality === 'reported_speech')
            )
            .map((c) => c.normalizedText),
        ].join(' ')
      );
      const negatedTextNorm = normalizeVietnameseText(params.context.negatedEvents.join(' '));

      // Stage 3: Context Eligibility
      const contextEligibleWow: CorpusWowPattern[] = [];
      for (const cand of wowCandidates) {
        const factCheck = this.hasConfirmedFacts(
          cand.requiredFacts,
          params.context,
          cand.targetEntity,
          cand.minFacts
        );
        if (!factCheck.ok) {
          if (blockedReasonsSample.length < 6) {
            blockedReasonsSample.push(`${cand.id}: ${factCheck.reason}`);
          }
          continue;
        }

        const exclReason = this.matchesExcludedContext(cand.excludedContexts, params.context);
        if (exclReason) {
          if (blockedReasonsSample.length < 6) {
            blockedReasonsSample.push(`${cand.id}: ${exclReason}`);
          }
          continue;
        }

        const missingDetail = cand.detailTokens.find((dt) => !confirmedTextNorm.includes(dt));
        if (missingDetail) {
          if (blockedReasonsSample.length < 6) {
            blockedReasonsSample.push(
              `${cand.id}: Chi tiết cụ thể "${missingDetail}" không có trong dữ kiện xác nhận.`
            );
          }
          continue;
        }

        contextEligibleWow.push(cand);
      }
      wowEligibleAfterContextCount = contextEligibleWow.length;

      // Stage 4: Counter Evidence Check
      const counterCheckedWow: Array<{ pattern: CorpusWowPattern; score: number }> = [];
      for (const cand of contextEligibleWow) {
        const ceReason = this.matchesCounterEvidence(cand.counterEvidence, params.context);
        if (ceReason) {
          if (blockedReasonsSample.length < 6) {
            blockedReasonsSample.push(`${cand.id}: ${ceReason}`);
          }
          continue;
        }

        // Check if any required fact or detail token was explicitly negated by the user
        const negatedContradiction = [...cand.requiredFacts, ...cand.detailTokens].find((tok) => {
          const normTok = normalizeVietnameseText(tok).replace(/_/g, ' ');
          return normTok.length >= 3 && negatedTextNorm.includes(normTok);
        });
        if (negatedContradiction) {
          if (blockedReasonsSample.length < 6) {
            blockedReasonsSample.push(
              `${cand.id}: Mâu thuẫn với sự kiện người dùng đã phủ định ("${negatedContradiction}").`
            );
          }
          continue;
        }

        const drawnOverlapCount = cand.cardIds.filter((cid) => drawnIdSet.has(cid)).length;
        const patternTokens = tokenizeVietnamese(cand.patternText);
        let lexicalOverlap = 0;
        for (const t of patternTokens) {
          if (queryTokenSet.has(t)) lexicalOverlap += 1;
        }
        const score =
          drawnOverlapCount * 2.5 +
          cand.requiredFacts.length * 1.8 +
          (cand.topic === params.context.topic && params.context.topic !== 'general' ? 2.0 : 0) +
          Math.min(lexicalOverlap * 0.4, 3.0);

        counterCheckedWow.push({ pattern: cand, score });
      }

      wowEligibleAfterCounterEvidenceCount = counterCheckedWow.length;
      counterCheckedWow.sort((a, bItem) => bItem.score - a.score);

      if (counterCheckedWow.length > 0) {
        wowSelected = counterCheckedWow[0].pattern;
        runningTokens += estimateTokens(wowSelected.patternText);
      }
    }

    const wowPipeline: WowPipelineTrace = {
      indexedPatternsCount: this.store.wowPatterns.length,
      candidateCount: wowCandidateCount,
      eligibleAfterContextCount: wowEligibleAfterContextCount,
      eligibleAfterCounterEvidenceCount: wowEligibleAfterCounterEvidenceCount,
      selectedId: wowSelected?.id ?? null,
      usedInFinalResponseId: null,
      blockedReasonsSample,
    };

    // =========================================================================
    // NEON PSYCHOLOGICAL SUBSYSTEMS RETRIEVAL (Rules, Emotional Granularity, Resonance, Emotions, Symbols, Reasoning, Narrative, Relationships)
    // =========================================================================
    const corePsychRules = this.store.psychologyRules.filter(
      (r) => r.sourceModule !== 'emotional_granularity'
    );
    const granularityRecords = this.store.emotionalGranularity ?? [];

    let psychRulesEligibleCount = 0;
    let psychologyRulesSelected: CorpusPsychologyRule[] = [];
    let emotionalGranularitySelected: EmotionalGranularityRuntimeRecord[] = [];
    let emotionalGranularityPipeline: EmotionalGranularityPipelineTrace = {
      indexedCount: granularityRecords.length,
      candidateIds: [],
      eligibleIds: [],
      selected: [],
      blocked: [],
      usedInFinalResponseIds: [],
    };
    let psychologicalMechanismsSelected: CorpusPsychologicalMechanism[] = [];
    let emotionalExpressionsSelected: CorpusEmotionalExpression[] = [];
    const symbolicConnectionsSelected: CorpusSymbolicConnection[] = [];
    const reasoningRulesSelected: CorpusReasoningRule[] = [];
    let narrativeStrategySelected: CorpusNarrativeStrategy | null = null;
    let relationshipStateSelected: CorpusRelationshipState | null = null;

    if (params.includePsychologyLayers) {
      const confirmedTagsSet = new Set(
        params.context.clauses.flatMap((c) => c.factTags.map((t) => normalizeVietnameseText(t)))
      );
      const normEmotions = params.context.emotions.map((e) => normalizeVietnameseText(e));

      // 1a. Core Psychological Insight Rules (up to 3)
      if (corePsychRules.length > 0) {
        const scoredRules: Array<{ rule: CorpusPsychologyRule; score: number }> = [];
        for (const rule of corePsychRules) {
          if (
            rule.topic !== 'general' &&
            params.context.topic !== 'general' &&
            rule.topic !== params.context.topic
          ) {
            continue;
          }
          if (this.matchesCounterEvidence(rule.counterEvidence, params.context)) {
            continue;
          }

          let score = rule.topic === params.context.topic && params.context.topic !== 'general' ? 2.0 : 0.4;
          for (const trig of rule.triggers) {
            const normTrig = normalizeVietnameseText(trig).replace(/_/g, ' ');
            if (
              confirmedTagsSet.has(normalizeVietnameseText(trig)) ||
              params.context.normalizedQuery.includes(normTrig) ||
              normEmotions.some((em) => em.includes(normTrig) || normTrig.includes(em))
            ) {
              score += 2.2;
            }
          }
          const ruleTokens = tokenizeVietnamese(`${rule.principle} ${rule.tensionCategory} ${rule.guidanceVi}`);
          let overlap = 0;
          for (const tok of ruleTokens) {
            if (queryTokenSet.has(tok)) overlap += 1;
          }
          score += Math.min(overlap * 0.45, 3.0);

          if (score >= 1.5) {
            scoredRules.push({ rule, score });
          }
        }
        psychRulesEligibleCount = scoredRules.length;
        scoredRules.sort((a, bItem) => bItem.score - a.score);
        for (const item of scoredRules.slice(0, 3)) {
          psychologyRulesSelected.push(item.rule);
          runningTokens += estimateTokens(`${item.rule.principle} ${item.rule.guidanceVi}`);
        }
      }

      // 1b. Emotional Granularity (strict situational + negation + third-party + opt-out gating)
      if (granularityRecords.length > 0) {
        const granEval = evaluateEmotionalGranularity({
          question: params.context.coreQuestion,
          normalizedQuery: params.context.normalizedQuery,
          negatedEvents: params.context.negatedEvents,
          suppressUnsolicitedHealing: params.intentAnalysis4?.suppressUnsolicitedHealing,
          records: granularityRecords,
          maxSelected: params.intentAnalysis4?.psychologyCalibration === 'symbolic_first' ? 1 : 2,
        });
        emotionalGranularitySelected = granEval.selectedRecords;
        emotionalGranularityPipeline = granEval.trace;
        for (const gran of emotionalGranularitySelected) {
          runningTokens += estimateTokens(`${gran.vietnameseName} ${gran.mirroringCue}`);
        }
      }

      // 2. Psychological Resonance & Human Needs Mechanisms (up to 2: 1 constructive + 1 guardrail)
      if (this.store.psychologicalMechanisms.length > 0) {
        const scoredMech = this.store.psychologicalMechanisms.map((mech) => {
          let score = 0.5;
          for (const trig of mech.triggers) {
            const normTrig = normalizeVietnameseText(trig).replace(/_/g, ' ');
            if (params.context.normalizedQuery.includes(normTrig) || confirmedTagsSet.has(normalizeVietnameseText(trig))) {
              score += 2.0;
            }
          }
          const mechTokens = tokenizeVietnamese(`${mech.name} ${mech.descriptionVi} ${mech.guidanceVi}`);
          for (const tok of mechTokens) {
            if (queryTokenSet.has(tok)) score += 0.35;
          }
          return { mech, score };
        });
        scoredMech.sort((a, bItem) => bItem.score - a.score);

        const constructive = scoredMech.find(
          (m) => m.mech.kind === 'constructive' || m.mech.kind === 'resonance_rule'
        );
        const guardrail = scoredMech.find(
          (m) => m.mech.kind === 'falsification_guardrail' || m.mech.kind === 'grounding_rule'
        );
        if (constructive) {
          psychologicalMechanismsSelected.push(constructive.mech);
          runningTokens += estimateTokens(constructive.mech.guidanceVi);
        }
        if (guardrail && guardrail.mech.id !== constructive?.mech.id) {
          psychologicalMechanismsSelected.push(guardrail.mech);
          runningTokens += estimateTokens(guardrail.mech.guidanceVi);
        }
      }

      // 3. Emotional Expression Library (up to 2)
      if (this.store.emotionalExpressions.length > 0) {
        const scoredEmotions: Array<{ expr: CorpusEmotionalExpression; score: number }> = [];
        for (const expr of this.store.emotionalExpressions) {
          let score = 0;
          const normEmo = normalizeVietnameseText(expr.emotion);
          if (normEmotions.some((em) => em.includes(normEmo) || normEmo.includes(em))) {
            score += 3.0;
          }
          const exprTokens = tokenizeVietnamese(
            `${expr.emotion} ${expr.nuancePair ?? ''} ${expr.expressions.slice(0, 3).join(' ')}`
          );
          for (const tok of exprTokens) {
            if (queryTokenSet.has(tok)) score += 0.5;
          }
          if (score >= 1.0) scoredEmotions.push({ expr, score });
        }
        scoredEmotions.sort((a, bItem) => bItem.score - a.score);
        for (const item of scoredEmotions.slice(0, 2)) {
          emotionalExpressionsSelected.push(item.expr);
          runningTokens += estimateTokens(item.expr.expressions.slice(0, 2).join(' '));
        }
      }

      // 4. Symbolic Connections (STRICTLY ONLY for drawnCards)
      if (this.store.symbolicConnections.size > 0) {
        for (const drawn of params.drawnCards) {
          const cid = normalizeCardIdToHyphen(drawn.cardId);
          const sym = this.store.symbolicConnections.get(cid);
          if (sym && !symbolicConnectionsSelected.some((s) => s.cardId === sym.cardId)) {
            symbolicConnectionsSelected.push(sym);
            runningTokens += estimateTokens(`${sym.visualBridgeVi} ${sym.metaphorVi}`);
          }
        }
      }

      // 5. Contextual & Spread Reasoning Rules (up to 2)
      if (this.store.contextualReasoningRules.length > 0) {
        const majorCount = params.drawnCards.filter((c) => c.cardId.startsWith('major-')).length;
        const reversedCount = params.drawnCards.filter((c) => c.orientation === 'reversed').length;
        const scoredReasoning: Array<{ rule: CorpusReasoningRule; score: number }> = [];
        for (const rule of this.store.contextualReasoningRules) {
          if (this.matchesCounterEvidence(rule.counterEvidence, params.context)) continue;
          let score = 0.4;
          const normCat = normalizeVietnameseText(`${rule.category} ${rule.title} ${rule.sourceFile}`);
          if (majorCount >= 2 && (normCat.includes('major') || normCat.includes('arcana'))) {
            score += 2.2;
          }
          if (reversedCount >= 1 && (normCat.includes('revers') || normCat.includes('nguoc') || normCat.includes('block'))) {
            score += 2.0;
          }
          if (params.drawnCards.length >= 3 && (normCat.includes('spread') || normCat.includes('conflict') || normCat.includes('tension'))) {
            score += 1.5;
          }
          for (const trig of rule.triggers) {
            const normTrig = normalizeVietnameseText(trig).replace(/_/g, ' ');
            if (params.context.normalizedQuery.includes(normTrig)) score += 1.8;
          }
          const tokens = tokenizeVietnamese(`${rule.title} ${rule.guidanceVi}`);
          for (const tok of tokens) {
            if (queryTokenSet.has(tok)) score += 0.3;
          }
          if (score >= 1.2) scoredReasoning.push({ rule, score });
        }
        scoredReasoning.sort((a, bItem) => bItem.score - a.score);
        for (const item of scoredReasoning.slice(0, 2)) {
          reasoningRulesSelected.push(item.rule);
          runningTokens += estimateTokens(item.rule.guidanceVi);
        }
      }

      // 6. Narrative Strategy (1 best matching spread / intent)
      if (this.store.narrativeStrategies.length > 0) {
        const scoredNarr = this.store.narrativeStrategies.map((strat) => {
          let score = 0.5;
          const normMeta = normalizeVietnameseText(`${strat.category} ${strat.title} ${strat.sourceFile}`);
          if (params.drawnCards.length === 1 && normMeta.includes('single')) score += 2.0;
          if (params.drawnCards.length >= 3 && (normMeta.includes('arc') || normMeta.includes('spread') || normMeta.includes('synthesis'))) {
            score += 1.8;
          }
          if (normMeta.includes(normalizeVietnameseText(params.context.topic))) score += 1.5;
          if (normMeta.includes(normalizeVietnameseText(params.context.intent))) score += 1.5;
          const tokens = tokenizeVietnamese(`${strat.title} ${strat.guidanceVi}`);
          for (const tok of tokens) {
            if (queryTokenSet.has(tok)) score += 0.25;
          }
          return { strat, score };
        });
        scoredNarr.sort((a, bItem) => bItem.score - a.score);
        narrativeStrategySelected = scoredNarr[0]?.strat ?? null;
        if (narrativeStrategySelected) {
          runningTokens += estimateTokens(narrativeStrategySelected.guidanceVi);
        }
      }

      // 7. Relationship Intelligence State (when love/relationship context applies)
      if (
        this.store.relationshipStates.length > 0 &&
        (params.context.topic === 'love' ||
          params.context.topic === 'relationship' ||
          params.context.topic === 'friendship' ||
          params.context.entities.length > 1)
      ) {
        const scoredRel = this.store.relationshipStates
          .map((state) => {
            let score = 0;
            for (const sig of state.behavioralSignals) {
              const normSig = normalizeVietnameseText(sig).replace(/_/g, ' ');
              if (
                params.context.normalizedQuery.includes(normSig) ||
                confirmedTagsSet.has(normalizeVietnameseText(sig))
              ) {
                score += 2.5;
              }
            }
            const tokens = tokenizeVietnamese(`${state.stateName} ${state.descriptionVi}`);
            for (const tok of tokens) {
              if (queryTokenSet.has(tok)) score += 0.45;
            }
            return { state, score };
          })
          .filter((item) => item.score >= 1.2)
          .sort((a, bItem) => bItem.score - a.score);

        relationshipStateSelected = scoredRel[0]?.state ?? null;
        if (relationshipStateSelected) {
          runningTokens += estimateTokens(relationshipStateSelected.guidanceVi);
        }
      }
    }

    // Intelligence 4.0 Psychology Calibration Guard:
    // When the user explicitly opted out of healing/self-improvement advice or asked a pure symbolic query,
    // keep psychology rules restrained so they never hijack the primary answer.
    if (params.intentAnalysis4?.suppressUnsolicitedHealing) {
      psychologyRulesSelected = [];
      emotionalGranularitySelected = [];
      psychologicalMechanismsSelected = [];
      emotionalExpressionsSelected = [];
    } else if (params.intentAnalysis4?.psychologyCalibration === 'symbolic_first') {
      psychologyRulesSelected = psychologyRulesSelected.slice(0, 1);
      emotionalGranularitySelected = emotionalGranularitySelected.slice(0, 1);
      psychologicalMechanismsSelected = psychologicalMechanismsSelected.slice(0, 1);
    }

    // Intelligence 4.0 Categorized 8-Bucket Accounting (A..H)
    const retrievalBuckets: Record<string, number> = {
      A_core_tarot: compressedPassages.filter((p) => !p.layer || p.layer === 'core' || p.layer === 'card').length,
      B_symbolic: symbolicConnectionsSelected.length,
      C_card_relations: compressedPassages.filter((p) => (p.layer ?? '').includes('combination') || (p.layer ?? '').includes('relation')).length,
      D_topic_knowledge: compressedPassages.filter((p) => p.topic && p.topic !== 'general').length,
      E_psychological:
        psychologyRulesSelected.length +
        emotionalGranularitySelected.length +
        psychologicalMechanismsSelected.length +
        emotionalExpressionsSelected.length,
      F_signature_insights: signatureSelected.length,
      G_wow_insights: wowSelected ? 1 : 0,
      H_practical_guidance: (narrativeStrategySelected ? 1 : 0) + (relationshipStateSelected ? 1 : 0) + reasoningRulesSelected.length,
    };

    return {
      retrievalTimeMs: Date.now() - startedAt,
      candidateCountAfterLayer1: candidateIdxSet.size,
      eligibleCountAfterLayer1: layer1Eligible.length,
      retrievedCountAfterLayer2: topCandidates.length,
      compressedPassages,
      usedCorpusIds: compressedPassages.map((p) => p.id),
      signatureRetrievedIds,
      signatureEligibleCount,
      signatureSelected,
      wowRetrievedIds,
      wowSelected,
      wowPipeline,
      psychRulesIndexedCount: corePsychRules.length + granularityRecords.length,
      psychRulesEligibleCount: psychRulesEligibleCount + emotionalGranularityPipeline.eligibleIds.length,
      psychologyRulesSelected,
      emotionalGranularitySelected,
      emotionalGranularityPipeline,
      psychologicalMechanismsSelected,
      emotionalExpressionsSelected,
      symbolicConnectionsSelected,
      reasoningRulesSelected,
      narrativeStrategySelected,
      relationshipStateSelected,
      nlpNormalizedTermsApplied: nlpExpansion.appliedTerms,
      contextTokensEstimated: runningTokens,
      retrievalBuckets,
    };
  }
}
