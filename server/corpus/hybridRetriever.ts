import {
  normalizeCardIdToHyphen,
  normalizeVietnameseText,
} from '../../src/shared/contextEngine';
import { matchVietnamesePhrasesLongest } from '../../src/shared/contextSnapshotV5';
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
  /** Intelligence 4.0/5.0 categorized 8-bucket retrieval counts (A..H) */
  retrievalBuckets: Record<string, number>;
  /** Retrieval V5 Multi-Channel + RRF + MMR diagnostic summary */
  rrfSummary?: {
    rrfK: number;
    mmrLambda: number;
    channelsUsed: string[];
    kgEdgesMatched: number;
    derivedV5SelectedCount: number;
    avgPairwiseRedundancy: number;
  };
}

function extractCharTrigrams(text: string): Set<string> {
  const norm = normalizeVietnameseText(text).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const grams = new Set<string>();
  if (norm.length < 3) return grams;
  // Cap length to keep trigram set fast & bounded in memory
  const bounded = norm.slice(0, 320);
  for (let i = 0; i <= bounded.length - 3; i += 1) {
    const g = bounded.slice(i, i + 3);
    if (!g.includes('  ')) grams.add(g);
  }
  return grams;
}

const DERIVED_CATEGORY_TO_TOPICS: Record<string, string[]> = {
  new_person_getting_to_know: ['love', 'general'],
  unofficial_relationship: ['love', 'general'],
  unrequited_love: ['love', 'general'],
  future_partner: ['love', 'general'],
  affection_vs_attention: ['love', 'general'],
  decision_conflict: ['general', 'career', 'love', 'study', 'finance', 'personal_growth'],
  study: ['study', 'general'],
  family: ['family', 'general'],
  friendship: ['friendship', 'general'],
  career: ['career', 'finance', 'general'],
  personal_direction: ['personal_growth', 'general', 'career', 'study'],
  self_awareness: ['personal_growth', 'general', 'love'],
  multi_entity_queries: ['love', 'general', 'family', 'friendship', 'career'],
  conversation_corrections: ['general', 'love', 'career', 'study', 'family', 'friendship', 'personal_growth'],
  multi_timeline_queries: ['general', 'love', 'career', 'study', 'personal_growth'],
  negation_and_counterfactual: ['general', 'love', 'career', 'study', 'personal_growth'],
};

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

function buildEntryDocText(entry: CorpusKnowledgeEntry): string {
  return `${entry.content} ${entry.keywords.join(' ')} ${entry.topic} ${entry.position ?? ''}`;
}

/**
 * 4-Layer Local Hybrid RAG Retriever + Signature Insight Engine
 * + 6-Stage Hard-Gated WOW Insight Engine
 * + Neon Psychological Reasoning / Emotional / Symbolic / Narrative / Relationship Retrieval.
 *
 * Memory-optimized for 256 MiB Node.js heap limits (Render Free):
 * - Retains ONLY compact docLengths (Uint32Array), unique token document frequencies (docFreq),
 *   and per-card posting lists (Int32Array) across all 10,960 corpus records.
 * - Computes candidate normalized text, query-scoped TF, character 3-grams, and MMR token sets
 *   strictly on demand for Layer-1 eligible candidates, producing identical rankings & hard gates.
 */
export class HybridKnowledgeRetriever {
  private readonly store: LoadedCorpusStore;
  private readonly docLengths: Uint32Array;
  private readonly docFreq: Map<string, number>;
  private readonly cardInvertedIndex: Map<string, Int32Array>;
  private readonly avgDocLen: number;

  constructor(store: LoadedCorpusStore) {
    this.store = store;
    const count = store.entries.length;
    this.docLengths = new Uint32Array(count);
    this.docFreq = new Map<string, number>();
    const tempCardPostings = new Map<string, number[]>();

    let totalLen = 0;
    for (let i = 0; i < count; i += 1) {
      const entry = store.entries[i];
      const tokens = tokenizeVietnamese(buildEntryDocText(entry));
      this.docLengths[i] = tokens.length;
      totalLen += tokens.length;

      const seen = new Set<string>();
      for (let t = 0; t < tokens.length; t += 1) {
        const tok = tokens[t];
        if (!seen.has(tok)) {
          seen.add(tok);
          this.docFreq.set(tok, (this.docFreq.get(tok) ?? 0) + 1);
        }
      }

      for (let c = 0; c < entry.cardIds.length; c += 1) {
        const cid = entry.cardIds[c];
        const list = tempCardPostings.get(cid);
        if (list) list.push(i);
        else tempCardPostings.set(cid, [i]);
      }
    }

    this.cardInvertedIndex = new Map<string, Int32Array>();
    for (const [cid, list] of tempCardPostings.entries()) {
      this.cardInvertedIndex.set(cid, Int32Array.from(list));
    }

    this.avgDocLen = count > 0 ? totalLen / count : 1;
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
      if (slang.length < 2 || !meaning || !normQuery.includes(slang)) continue;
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
    rrfK?: number;
    mmrLambda?: number;
  }): HybridRetrievalOutput {
    const startedAt = Date.now();
    const maxCompressed = Math.min(10, Math.max(4, params.maxCompressedPassages ?? 8));
    const maxContextTokens = params.maxContextTokens ?? 4200;
    const rrfK = params.rrfK ?? 60;
    const mmrLambda = params.mmrLambda ?? 0.72;

    const drawnMap = new Map(
      params.drawnCards.map((c) => [normalizeCardIdToHyphen(c.cardId), c])
    );
    const drawnIdSet = new Set(drawnMap.keys());

    const nlpExpansion = this.applyGenZNlpLexicon(params.context.normalizedQuery);
    const matchedPhrases = matchVietnamesePhrasesLongest(
      `${params.context.coreQuestion} ${params.context.normalizedQuery}`
    );
    const queryTokens = [
      ...tokenizeVietnamese(`${params.context.coreQuestion} ${params.context.normalizedQuery}`),
      ...nlpExpansion.expandedTokens,
      ...matchedPhrases.flatMap((p) => tokenizeVietnamese(p.phrase)),
    ];
    const queryTokenSet = new Set(queryTokens);
    const queryNgrams = extractCharTrigrams(
      `${params.context.coreQuestion} ${params.context.normalizedQuery}`
    );

    // Channel 6 pre-check: KG edges strictly between drawn cards
    const activeKgEdges = this.store.knowledgeGraphEdges.filter(
      (e) => drawnIdSet.has(e.fromCardId) && drawnIdSet.has(e.toCardId)
    );
    const kgEdgeCardPairs = new Set(
      activeKgEdges.map((e) => [e.fromCardId, e.toCardId].sort().join('|'))
    );

    let runningTokens = 0;

    // =========================================================================
    // LAYER 1 — HARD ELIGIBILITY FILTERING (NEVER overridden by keyword score)
    // Checks: cardId, orientation, spread position/compatibility, topic/intent,
    // relationship state, required facts, negation, excluded contexts, counter-evidence
    // =========================================================================
    const candidateIdxSet = new Set<number>();
    if (this.store.entries.length > 0) {
      for (const cid of drawnIdSet) {
        const postings = this.cardInvertedIndex.get(cid);
        if (postings) {
          for (let p = 0; p < postings.length; p += 1) candidateIdxSet.add(postings[p]);
        }
      }
    }

    const layer1Eligible: number[] = [];
    for (const idx of candidateIdxSet) {
      const entry = this.store.entries[idx];

      // 1. Strict Card ID boundary (no undrawn card leakage!)
      if (entry.cardIds.length === 0) continue;
      const allCardsDrawn = entry.cardIds.every((cid) => drawnIdSet.has(cid));
      if (!allCardsDrawn) continue;

      // 2. Strict Orientation compatibility
      if (entry.cardIds.length === 1 && entry.orientation && entry.orientation !== 'any') {
        const drawn = drawnMap.get(entry.cardIds[0]);
        if (drawn && drawn.orientation !== entry.orientation) continue;
      }

      // 3. Topic / Intent / RelationshipState compatibility
      const isDerivedV5 = entry.layer === 'derived_v5';
      if (isDerivedV5) {
        const allowedTopics = DERIVED_CATEGORY_TO_TOPICS[entry.topic] ?? ['general'];
        const entryIntent = String(entry.metadata?.intent ?? '');
        const entryRelState = String(entry.metadata?.relationshipState ?? 'none');
        const userIntent = params.intentAnalysis4?.primaryIntent;
        const userRelState = params.intentAnalysis4?.relationshipState;

        // Hard relationship-state & contextual eligibility guards for derived_v5
        if (
          entryRelState === 'unmet_future_partner' &&
          userRelState &&
          userRelState !== 'unmet_future_partner' &&
          userRelState !== 'none'
        ) {
          continue;
        }
        if (
          (entryRelState === 'new_person_talking' ||
            entryRelState === 'new_person_present' ||
            entryRelState === 'getting_to_know' ||
            entryRelState === 'past_unrequited_crush') &&
          userRelState === 'unmet_future_partner'
        ) {
          continue;
        }
        if (
          entry.topic === 'unrequited_love' &&
          userRelState !== 'past_unrequited_crush' &&
          userRelState !== 'current_crush'
        ) {
          continue;
        }
        if (
          entry.topic === 'unofficial_relationship' &&
          userRelState !== 'getting_to_know' &&
          userRelState !== 'new_person_talking'
        ) {
          continue;
        }
        if (
          entry.topic === 'self_awareness' &&
          (params.intentAnalysis4?.suppressUnsolicitedHealing ||
            params.intentAnalysis4?.psychologyCalibration === 'symbolic_first')
        ) {
          continue;
        }
        if (
          entry.topic === 'multi_entity_queries' &&
          params.context.entities.length < 2
        ) {
          continue;
        }
        if (
          entry.topic === 'decision_conflict' &&
          userIntent !== 'decision' &&
          !params.intentAnalysis4?.secondaryIntents?.includes('decision')
        ) {
          continue;
        }
        if (
          entry.topic === 'personal_direction' &&
          userIntent !== 'self_direction' &&
          !params.intentAnalysis4?.secondaryIntents?.includes('self_direction')
        ) {
          continue;
        }
        if (
          entry.topic === 'conversation_corrections' &&
          params.context.corrections.length === 0 &&
          userIntent !== 'follow_up'
        ) {
          continue;
        }
        if (
          params.context.topic !== 'general' &&
          !allowedTopics.includes(params.context.topic) &&
          entryIntent !== userIntent
        ) {
          continue;
        }
      } else {
        if (
          entry.topic !== 'general' &&
          params.context.topic !== 'general' &&
          entry.topic !== params.context.topic
        ) {
          continue;
        }
      }

      // 4. Hard Required Facts (for source corpus) & Exclusions / Counter-Evidence
      if (!isDerivedV5) {
        if (!this.hasConfirmedFacts(entry.requiredFacts, params.context).ok) continue;
      } else {
        // For derived_v5 gap-fill entries, still strictly enforce negation/exclusion/counter-evidence
        // and require topic/intent alignment
        if (
          entry.topic === 'negation_and_counterfactual' &&
          params.context.negatedEvents.length === 0
        ) {
          continue;
        }
        if (
          entry.topic === 'multi_timeline_queries' &&
          params.context.timelineMarkers.length < 2
        ) {
          continue;
        }
      }

      if (this.violatesExclusion(entry.excludedContexts, entry.counterEvidence, params.context)) {
        continue;
      }

      layer1Eligible.push(idx);
    }

    // =========================================================================
    // LAYER 2 — MULTI-CHANNEL RETRIEVAL V5 + RECIPROCAL RANK FUSION (RRF)
    // Channels 1..6: Exact Card/Pos | Intent/RelState | VN Phrase | BM25 | Char 3-gram | KG Traversal
    // =========================================================================
    const N = Math.max(this.store.entries.length, 1);
    const k1 = 1.4;
    const b = 0.75;

    const chExact: Array<{ idx: number; score: number }> = [];
    const chIntent: Array<{ idx: number; score: number }> = [];
    const chPhrase: Array<{ idx: number; score: number }> = [];
    const chBm25: Array<{ idx: number; score: number }> = [];
    const chNgram: Array<{ idx: number; score: number }> = [];
    const chKg: Array<{ idx: number; score: number }> = [];

    for (const idx of layer1Eligible) {
      const entry = this.store.entries[idx];
      const normDocText = normalizeVietnameseText(buildEntryDocText(entry));

      // Channel 1: Exact Card + Orientation + Spread Position
      let exactScore = entry.cardIds.length >= 2 ? 3.5 : 1.0;
      if (entry.cardIds.length === 1 && entry.orientation && entry.orientation !== 'any') {
        exactScore += 1.2;
      }
      if (entry.position) {
        const normPos = normalizeVietnameseText(entry.position);
        const matchesDrawnPos = params.drawnCards.some((d) =>
          normalizeVietnameseText(d.positionLabel).includes(normPos)
        );
        if (matchesDrawnPos) exactScore += 2.4;
      }
      chExact.push({ idx, score: exactScore });

      // Channel 2: Intent & Relationship State Match
      let intentScore = 0;
      const normEntryTopic =
        entry.topic === 'relationship' || entry.topic === 'relationships'
          ? 'love'
          : entry.topic === 'work'
            ? 'career'
            : entry.topic;
      if (normEntryTopic === params.context.topic && params.context.topic !== 'general') {
        intentScore += 3.2;
      }
      const entryIntent = String(entry.metadata?.intent ?? '');
      const entryRelState = String(entry.metadata?.relationshipState ?? '');
      if (params.intentAnalysis4?.primaryIntent && entryIntent === params.intentAnalysis4.primaryIntent) {
        intentScore += 4.2;
      }
      if (
        params.intentAnalysis4?.relationshipState &&
        params.intentAnalysis4.relationshipState !== 'none' &&
        entryRelState === params.intentAnalysis4.relationshipState
      ) {
        intentScore += 5.0;
      }
      if (entry.layer === 'derived_v5' && intentScore > 0) {
        intentScore += 0.4;
      } else if (entry.layer !== 'derived_v5' && normEntryTopic === params.context.topic) {
        // Keep immutable 10K source entries competitive alongside derived V5 entries
        intentScore += 2.2;
      }
      if (intentScore > 0) chIntent.push({ idx, score: intentScore });

      // Channel 3: Vietnamese Phrase Match
      let phraseScore = 0;
      for (const mp of matchedPhrases) {
        if (normDocText.includes(mp.phrase) || entry.keywords.includes(mp.tag)) {
          phraseScore += 2.0;
        }
      }
      if (phraseScore > 0) chPhrase.push({ idx, score: phraseScore });

      // Channel 4: BM25 Full-Text Retrieval (on-demand candidate TF for query tokens)
      let bm25 = 0;
      if (queryTokens.length > 0) {
        const docTokens = normDocText.split(/[^a-z0-9]+/).filter((tok) => tok.length >= 2);
        const candidateTf = new Map<string, number>();
        for (let t = 0; t < docTokens.length; t += 1) {
          const tok = docTokens[t];
          if (queryTokenSet.has(tok)) {
            candidateTf.set(tok, (candidateTf.get(tok) ?? 0) + 1);
          }
        }
        if (candidateTf.size > 0) {
          const docLen = this.docLengths[idx];
          for (const qTok of queryTokens) {
            const tf = candidateTf.get(qTok) ?? 0;
            if (tf === 0) continue;
            const df = this.docFreq.get(qTok) ?? 1;
            const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
            const denom = tf + k1 * (1 - b + b * (docLen / this.avgDocLen));
            bm25 += idf * ((tf * (k1 + 1)) / denom);
          }
        }
      }
      if (bm25 > 0) chBm25.push({ idx, score: bm25 });

      // Channel 5: Character 3-Gram Similarity (on-demand per eligible candidate)
      if (queryNgrams.size > 0) {
        const ngramSim = jaccardSimilarity(queryNgrams, extractCharTrigrams(normDocText));
        if (ngramSim >= 0.04) chNgram.push({ idx, score: ngramSim });
      }

      // Channel 6: Knowledge Graph Traversal Boost
      if (entry.cardIds.length >= 2) {
        const pairKey = [entry.cardIds[0], entry.cardIds[1]].sort().join('|');
        if (kgEdgeCardPairs.has(pairKey)) {
          chKg.push({ idx, score: 3.0 });
        }
      } else if (
        activeKgEdges.some((e) => e.fromCardId === entry.cardIds[0] || e.toCardId === entry.cardIds[0])
      ) {
        chKg.push({ idx, score: 1.0 });
      }
    }

    const rrfScores = new Map<number, number>();
    const channels: Array<{ name: string; weight: number; list: Array<{ idx: number; score: number }> }> = [
      { name: 'exact_card', weight: 1.0, list: chExact },
      { name: 'intent_state', weight: 1.75, list: chIntent },
      { name: 'vn_phrase', weight: 1.15, list: chPhrase },
      { name: 'bm25', weight: 1.25, list: chBm25 },
      { name: 'char_ngram', weight: 0.75, list: chNgram },
      { name: 'kg_traversal', weight: 0.9, list: chKg },
    ];
    const channelsUsed: string[] = [];

    for (const ch of channels) {
      if (ch.list.length === 0) continue;
      channelsUsed.push(ch.name);
      ch.list.sort((a, bItem) => bItem.score - a.score);
      for (let rank = 0; rank < ch.list.length; rank += 1) {
        const item = ch.list[rank];
        const prev = rrfScores.get(item.idx) ?? 0;
        rrfScores.set(item.idx, prev + ch.weight * (1 / (rrfK + rank + 1)));
      }
    }

    const scoredLayer2 = layer1Eligible
      .map((idx) => {
        const entry = this.store.entries[idx];
        const rrf = rrfScores.get(idx) ?? 0;
        const qualityTieBreak =
          (entry.layer.includes('deep') || entry.layer.includes('situation') ? 0.002 : 0) +
          (entry.requiredFacts.length > 0 ? 0.0015 : 0);
        return {
          idx,
          rerankScore: Number((rrf + qualityTieBreak).toFixed(6)),
        };
      })
      .sort((a, bItem) => bItem.rerankScore - a.rerankScore);

    const topCandidates = scoredLayer2.slice(0, 36);
    const maxRrfScore = topCandidates[0]?.rerankScore || 1;

    // =========================================================================
    // LAYER 4 — MAXIMAL MARGINAL RELEVANCE (MMR) DIVERSITY COMPRESSION (4–10)
    // Compute token sets strictly for the ≤36 topCandidates on demand.
    // =========================================================================
    const topTokenSets = new Map<number, Set<string>>();
    for (const cand of topCandidates) {
      const entry = this.store.entries[cand.idx];
      topTokenSets.set(cand.idx, new Set(tokenizeVietnamese(buildEntryDocText(entry))));
    }

    const compressedPassages: CorpusPassage[] = [];
    const selectedTokenSets: Set<string>[] = [];
    const remaining = [...topCandidates];
    let derivedV5SelectedCount = 0;

    while (remaining.length > 0 && compressedPassages.length < maxCompressed) {
      let bestPos = -1;
      let bestMmr = -Infinity;

      for (let i = 0; i < remaining.length; i += 1) {
        const cand = remaining[i];
        const candTokenSet = topTokenSets.get(cand.idx)!;
        const normRel = cand.rerankScore / maxRrfScore;
        let maxSim = 0;
        for (const prevSet of selectedTokenSets) {
          const sim = jaccardSimilarity(prevSet, candTokenSet);
          if (sim > maxSim) maxSim = sim;
        }
        // Reject near-duplicate proposition directly
        if (maxSim >= 0.62) continue;
        const mmrScore = mmrLambda * normRel - (1 - mmrLambda) * maxSim;
        if (mmrScore > bestMmr) {
          bestMmr = mmrScore;
          bestPos = i;
        }
      }

      if (bestPos < 0) break;
      const chosen = remaining.splice(bestPos, 1)[0];
      const entry = this.store.entries[chosen.idx];
      const chosenTokenSet = topTokenSets.get(chosen.idx)!;
      const passageTokens = estimateTokens(entry.content);
      if (runningTokens + passageTokens > maxContextTokens && compressedPassages.length >= 4) {
        break;
      }

      runningTokens += passageTokens;
      selectedTokenSets.push(chosenTokenSet);
      if (entry.layer === 'derived_v5') derivedV5SelectedCount += 1;

      compressedPassages.push({
        id: entry.id,
        cardId: entry.cardIds[0],
        orientation:
          entry.orientation === 'upright' || entry.orientation === 'reversed'
            ? entry.orientation
            : undefined,
        position: entry.position,
        topic: entry.topic,
        layer: entry.layer,
        excerpt: entry.content,
        score: chosen.rerankScore,
        metadata: {
          originalCardIds: entry.originalCardIds,
          sourceType: entry.metadata?.sourceType,
          epistemicLimitations: entry.metadata?.epistemicLimitations,
        },
      });
    }

    // Compute average pairwise lexical redundancy of selected passages for retrieval QA telemetry
    let pairCount = 0;
    let simSum = 0;
    for (let i = 0; i < selectedTokenSets.length; i += 1) {
      for (let j = i + 1; j < selectedTokenSets.length; j += 1) {
        simSum += jaccardSimilarity(selectedTokenSets[i], selectedTokenSets[j]);
        pairCount += 1;
      }
    }
    const avgPairwiseRedundancy =
      pairCount > 0 ? Number((simSum / pairCount).toFixed(4)) : 0;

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
      rrfSummary: {
        rrfK,
        mmrLambda,
        channelsUsed,
        kgEdgesMatched: activeKgEdges.length,
        derivedV5SelectedCount,
        avgPairwiseRedundancy,
      },
    };
  }
}
