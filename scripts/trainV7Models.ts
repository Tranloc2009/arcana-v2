import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_EMOTION_LABELS_V7,
  type EmotionLabelV7,
  type LtrFeatureVectorV7,
} from '../src/shared/v7/types';
import {
  validateCommercialLicenseManifest,
  type DataProvenanceEntry,
} from '../src/shared/v7/licenseValidator';
import { analyzeVietnameseDeepContextV7 } from '../src/shared/v7/vietnameseDeepContext';
import { buildEntityRelationshipGraphV7 } from '../src/shared/v7/entityRelationshipGraph';
import { buildEmotionalTimelineV7 } from '../src/shared/v7/emotionalTimeline';
import { extractLtrFeaturesV7 } from '../src/shared/v7/hypothesisEngine';
import { PSYCHOLOGICAL_KNOWLEDGE_PACK_V7 } from '../src/shared/v7/psychologicalKnowledgePack';
import {
  getPilotDatasetSummaryV7,
  PILOT_DATASET_V7,
  type PilotRecordV7,
} from '../server/training/v7/pilotDatasetV7';

/**
 * ARCANA V7 Real Deterministic ML Training Pipeline (§30, §31, §34):
 * 1. Validates Commercial License Manifest before touching any data.
 * 2. Verifies strict scenario-group isolation across Train / Validation / Locked Holdout.
 * 3. Trains Model 1: Multi-Label Emotion Classifier (Word 1-2 grams + Char 4-grams + Negation +
 *    Semantic Cue TF-IDF -> One-vs-Rest L2-Regularized Logistic Regression).
 *    Thresholds tuned strictly on Validation; evaluated unbiased on Locked Holdout.
 * 4. Trains & Benchmarks Model 2: Psychological Learning-to-Rank across 4 families:
 *    A. Rule-Based Baseline
 *    B. Pointwise Linear Ridge Regression
 *    C. Pairwise Preference Ranking (RankNet Logistic SGD)
 *    D. Shallow Gradient-Boosted Decision Stumps (GBDT-LTR)
 *    Winner selected STRICTLY on Validation (zero holdout peeking!), then evaluated on Locked Holdout!
 */

const RANDOM_SEED = 20260707;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sigmoid(z: number): number {
  if (z >= 20) return 1 - 1e-9;
  if (z <= -20) return 1e-9;
  return 1 / (1 + Math.exp(-z));
}

const NEG_WORDS = new Set(['khong', 'chua', 'chang', 'het', 'dung', 'thoi']);

/** Domain-grounded Vietnamese semantic emotion cue clusters (shared between trainer & TS inference) */
const SEMANTIC_CUE_PATTERNS: Array<{ id: string; rx: RegExp }> = [
  { id: 'cue:longing', rx: /\b(nho|nho nhung|ky niem|van thuong|kho buong|don phuong)\b/ },
  { id: 'cue:regret', rx: /\b(tiec|tiec nuoi|hoi han|gia nhu|chua kip noi|chua to tinh|bo lo)\b/ },
  { id: 'cue:jealousy', rx: /\b(ghen|kho chiu khi thay|than thiet voi nguoi khac|nguoi thu ba)\b/ },
  { id: 'cue:disappointment', rx: /\b(that vong|hut hang|chan nan|khong nhu ky vong|lanh nhat|truot|rot|mia mai|quan tam lam nhi)\b/ },
  { id: 'cue:hope', rx: /\b(hy vong|mong|ky vong|ru di an|ru di ca phe|lai nhan tin|co hoi moi|hao hung|nhe long|binh tinh|tuong lai|tha thu|muon to tinh|muon tien toi)\b/ },
  { id: 'cue:loneliness', rx: /\b(co don|trong rong|lac long|le loi|mot minh|it noi chuyen|khong biet noi voi ai)\b/ },
  { id: 'cue:insecurity', rx: /\b(bat an|lo lang|lo au|so|phan van|boi roi|ap luc|khong du|so lap lai|so bi tu choi|so rui ro|tu ti)\b/ },
  { id: 'cue:hurt', rx: /\b(ton thuong|tui than|dau|xuc dong|vet xuoc|noi doi|bien mat|thay the|lanh nhat)\b/ },
  { id: 'cue:shame', rx: /\b(xau ho|tu trach|tu ti|thua kem|tut lai|qua luy|minh dai|mat tu trong|ngai)\b/ },
  { id: 'cue:replaced', rx: /\b(bi thay the|co nguoi moi|co bo moi|than voi nguoi khac|nguoi thu ba)\b/ },
  { id: 'cue:unchosen', rx: /\b(khong duoc chon|du phong|chi khi ranh|chu dong mot chieu|toan minh nhan|luc nao cung phai chu dong|map mo)\b/ },
  { id: 'cue:fear_loss', rx: /\b(so mat ket noi|so mat lien lac|so mat tinh ban|so bi bo roi|im lang bien mat|da xem khong tra loi)\b/ },
  { id: 'cue:exhausted', rx: /\b(met moi|kiet suc|qua tai|nong lanh|that thuong|luc quan tam|chay theo|vua hoc vua lam|nghi mai khong ra)\b/ },
  { id: 'cue:recognition', rx: /\b(cong nhan|ghi nhan|tang luong|thang chuc|khong ung ho|bo me phan doi)\b/ },
  { id: 'cue:standing', rx: /\b(vi tri|coi minh la gi|map mo|tren tinh ban|co thich minh khong|ru di an|tha thinh|dinh chinh|nguoi moi)\b/ },
  { id: 'cue:neutral_daily', rx: /\b(hom nay|ngay moi|sang nay|buoi chieu|tuan nay|rut mot la|thong diep)\b/ },
];

export function extractEmotionRawFeatures(expandedText: string): Map<string, number> {
  const counts = new Map<string, number>();
  const add = (feat: string, weight = 1) => {
    counts.set(feat, (counts.get(feat) ?? 0) + weight);
  };

  const tokens = expandedText.split(/\s+/).filter(Boolean);
  let negWindow = 0;

  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    if (NEG_WORDS.has(tok)) {
      negWindow = 3;
      add(`w:${tok}`, 0.7);
      continue;
    }
    if (negWindow > 0) {
      add(`neg:${tok}`, 1.2);
      negWindow -= 1;
    } else {
      add(`w:${tok}`, 1.0);
    }
    if (i + 1 < tokens.length) {
      const bi = `${tok}_${tokens[i + 1]}`;
      add(negWindow > 0 ? `negb:${bi}` : `b:${bi}`, 1.3);
    }
  }

  // Semantic cue features (respecting explicit negation of the cue!)
  for (const cue of SEMANTIC_CUE_PATTERNS) {
    const match = cue.rx.exec(expandedText);
    if (match) {
      const prefix = expandedText.slice(Math.max(0, match.index - 16), match.index);
      const isCueNegated = /\b(khong|het|chang|khong con|khong he)\s+$/.test(prefix);
      add(isCueNegated ? `neg_${cue.id}` : cue.id, 2.2);
    }
  }

  // Bounded char 4-grams for morphological/spelling robustness
  const compact = `_${tokens.join('_')}_`;
  for (let i = 0; i + 4 <= compact.length; i += 1) {
    const g4 = compact.slice(i, i + 4);
    if (!g4.includes('__')) add(`c4:${g4}`, 0.35);
  }

  return counts;
}

interface SparseVec {
  indices: number[];
  values: number[];
}

function buildTfIdfVectorizer(trainTexts: string[]) {
  const df = new Map<string, number>();
  const rawDocs = trainTexts.map((t) => extractEmotionRawFeatures(t));
  for (const doc of rawDocs) {
    for (const k of doc.keys()) {
      df.set(k, (df.get(k) ?? 0) + 1);
    }
  }

  const vocab: string[] = [];
  const idf: number[] = [];
  const vocabIndex = new Map<string, number>();
  const N = trainTexts.length;

  for (const [feat, count] of df.entries()) {
    const isChar = feat.startsWith('c4:');
    const isCue = feat.startsWith('cue:') || feat.startsWith('neg_cue:');
    if (isChar && count < 3) continue;
    if (!isCue && !isChar && count < 2) continue;
    const idx = vocab.length;
    vocab.push(feat);
    vocabIndex.set(feat, idx);
    idf.push(Math.log((N + 1) / (count + 1)) + 1);
  }

  const transform = (text: string): SparseVec => {
    const raw = extractEmotionRawFeatures(text);
    const indices: number[] = [];
    const values: number[] = [];
    let normSq = 0;
    for (const [feat, tf] of raw.entries()) {
      const idx = vocabIndex.get(feat);
      if (idx === undefined) continue;
      const w = (1 + Math.log(tf)) * idf[idx];
      indices.push(idx);
      values.push(w);
      normSq += w * w;
    }
    const norm = Math.sqrt(normSq) || 1;
    for (let i = 0; i < values.length; i += 1) {
      values[i] /= norm;
    }
    return { indices, values };
  };

  return { vocab, idf, vocabIndex, transform };
}

// Baseline keyword matcher for honest benchmark comparison
const BASELINE_EMOTION_KEYWORDS: Record<EmotionLabelV7, string[]> = {
  longing: ['nho', 'nho nhung'],
  regret: ['tiec', 'hoi han'],
  jealousy: ['ghen'],
  disappointment: ['that vong', 'hut hang'],
  hope: ['hy vong', 'mong'],
  loneliness: ['co don', 'trong rong'],
  insecurity: ['bat an', 'lo lang', 'so'],
  hurt: ['ton thuong', 'tui than', 'dau'],
  shame: ['xau ho', 'tu ti', 'tu trach'],
  feeling_replaced: ['bi thay the', 'co nguoi moi'],
  feeling_unchosen: ['khong duoc chon', 'du phong', 'map mo'],
  fear_of_losing_connection: ['so mat ket noi', 'mat lien lac'],
  exhausted_by_inconsistency: ['met moi', 'nong lanh', 'that thuong', 'qua tai'],
  need_for_recognition: ['duoc cong nhan', 'ghi nhan'],
  unclear_standing: ['vi tri', 'coi minh la gi', 'map mo'],
};

function evaluateEmotionPredictions(
  records: PilotRecordV7[],
  predictFn: (r: PilotRecordV7) => Set<EmotionLabelV7>
) {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  let totalPairs = 0;
  let hammingErrors = 0;
  let neutralTotal = 0;
  let neutralCorrectAbstain = 0;

  const perLabelTp = new Map<EmotionLabelV7, number>();
  const perLabelFp = new Map<EmotionLabelV7, number>();
  const perLabelFn = new Map<EmotionLabelV7, number>();

  for (const r of records) {
    const truth = new Set(r.emotionalAnnotations);
    const pred = predictFn(r);

    if (truth.size === 0) {
      neutralTotal += 1;
      if (pred.size === 0) neutralCorrectAbstain += 1;
    }

    for (const label of ALL_EMOTION_LABELS_V7) {
      const yTrue = truth.has(label);
      const yPred = pred.has(label);
      totalPairs += 1;
      if (yTrue !== yPred) hammingErrors += 1;
      if (yTrue && yPred) {
        tp += 1;
        perLabelTp.set(label, (perLabelTp.get(label) ?? 0) + 1);
      } else if (!yTrue && yPred) {
        fp += 1;
        perLabelFp.set(label, (perLabelFp.get(label) ?? 0) + 1);
      } else if (yTrue && !yPred) {
        fn += 1;
        perLabelFn.set(label, (perLabelFn.get(label) ?? 0) + 1);
      }
    }
  }

  const microPrecision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const microRecall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const microF1 =
    microPrecision + microRecall > 0
      ? (2 * microPrecision * microRecall) / (microPrecision + microRecall)
      : 0;

  let macroSum = 0;
  let activeLabels = 0;
  for (const label of ALL_EMOTION_LABELS_V7) {
    const ltp = perLabelTp.get(label) ?? 0;
    const lfp = perLabelFp.get(label) ?? 0;
    const lfn = perLabelFn.get(label) ?? 0;
    if (ltp + lfn === 0) continue;
    activeLabels += 1;
    const p = ltp + lfp > 0 ? ltp / (ltp + lfp) : 0;
    const r = ltp + lfn > 0 ? ltp / (ltp + lfn) : 0;
    macroSum += p + r > 0 ? (2 * p * r) / (p + r) : 0;
  }

  return {
    microPrecision: Number(microPrecision.toFixed(4)),
    microRecall: Number(microRecall.toFixed(4)),
    microF1: Number(microF1.toFixed(4)),
    macroF1: Number((activeLabels > 0 ? macroSum / activeLabels : 0).toFixed(4)),
    hammingLoss: Number((hammingErrors / Math.max(1, totalPairs)).toFixed(4)),
    neutralAbstentionRate: Number(
      (neutralTotal > 0 ? neutralCorrectAbstain / neutralTotal : 1).toFixed(4)
    ),
  };
}

// ================= LTR FEATURE VECTORIZATION (12 Features) =================
const LTR_FEATURE_KEYS: Array<keyof LtrFeatureVectorV7> = [
  'intentCompatibility',
  'entityCompatibility',
  'relationshipCompatibility',
  'emotionalRelevance',
  'temporalCompatibility',
  'evidenceCoverage',
  'counterEvidencePenalty',
  'explicitConstraintCompliance',
  'tarotRelevance',
  'specificity',
  'redundancyPenalty',
  'barnumRiskPenalty',
];

function featureVecToArray(f: LtrFeatureVectorV7): number[] {
  return LTR_FEATURE_KEYS.map((k) => f[k]);
}

interface LtrCandidateItem {
  mechanismId: string;
  label: number; // 2 = primary expected, 1 = secondary expected, 0 = irrelevant/forbidden
  features: number[];
}

interface LtrQueryGroup {
  recordId: string;
  split: PilotRecordV7['split'];
  candidates: LtrCandidateItem[];
}

function buildLtrGroups(records: PilotRecordV7[]): LtrQueryGroup[] {
  const groups: LtrQueryGroup[] = [];
  for (const r of records) {
    const deep = analyzeVietnameseDeepContextV7({
      question: r.originalInput,
      followUpMessage: r.followUpInput,
      drawnCards: r.fixedTarotCards,
    });
    const graph = buildEntityRelationshipGraphV7({
      deepContext: deep,
      followUpMessage: r.followUpInput,
    });
    const timeline = buildEmotionalTimelineV7(deep);

    const mockEmotions = {
      primaryEmotions: r.emotionalAnnotations.slice(0, 2).map((l) => ({
        label: l,
        labelVi: l,
        score: 0.85,
        confidence: 'high_grounded' as const,
        evidenceSpans: r.confirmedFacts,
        blockedByNegation: false,
      })),
      secondaryEmotions: r.emotionalAnnotations.slice(2).map((l) => ({
        label: l,
        labelVi: l,
        score: 0.6,
        confidence: 'moderate_tentative' as const,
        evidenceSpans: r.confirmedFacts,
        blockedByNegation: false,
      })),
      emotionalConflicts: [],
      inferredNeeds: [],
      insufficientEvidence: r.emotionalAnnotations.length === 0,
      modelVersion: 'training-ground-truth',
    };

    const searchText = `${deep.expandedText} ${deep.normalizedText}`;
    const candidates: LtrCandidateItem[] = [];

    for (const mech of PSYCHOLOGICAL_KNOWLEDGE_PACK_V7) {
      const expIdx = r.expectedMechanismIds.indexOf(mech.mechanismId);
      const isForbidden = r.forbiddenMechanismIds.includes(mech.mechanismId);
      let matchedPat = 0;
      for (const pat of mech.supportingEvidencePatterns) {
        if (pat && searchText.includes(pat)) matchedPat += 1;
      }
      let matchedCounter = 0;
      for (const ce of mech.counterEvidencePatterns) {
        if (ce && searchText.includes(ce)) matchedCounter += 1;
      }

      if (expIdx === -1 && !isForbidden && matchedPat === 0) continue;

      const feat = extractLtrFeaturesV7({
        mech,
        deepContext: deep,
        entityGraph: graph,
        timeline,
        emotions: mockEmotions,
        drawnCards: r.fixedTarotCards,
        matchedEvidenceCount: matchedPat,
        counterEvidenceCount: matchedCounter,
        alreadySelectedCategories: new Set(),
      });

      const label = expIdx === 0 ? 2 : expIdx > 0 ? 1 : 0;
      candidates.push({
        mechanismId: mech.mechanismId,
        label,
        features: featureVecToArray(feat),
      });
    }

    if (candidates.some((c) => c.label > 0) && candidates.some((c) => c.label === 0)) {
      groups.push({ recordId: r.id, split: r.split, candidates });
    }
  }
  return groups;
}

function evaluateRanker(groups: LtrQueryGroup[], scoreFn: (feat: number[]) => number) {
  let ndcg3Sum = 0;
  let mrrSum = 0;
  let top1Hits = 0;
  let pairCorrect = 0;
  let pairTotal = 0;

  const t0 = performance.now();
  let evalCount = 0;

  for (const g of groups) {
    const scored = g.candidates
      .map((c) => {
        evalCount += 1;
        return { ...c, score: scoreFn(c.features) };
      })
      .sort((a, b) => b.score - a.score);

    if (scored[0] && scored[0].label > 0) top1Hits += 1;
    const firstRel = scored.findIndex((c) => c.label > 0);
    mrrSum += firstRel >= 0 ? 1 / (firstRel + 1) : 0;

    const dcg = scored
      .slice(0, 3)
      .reduce((acc, c, i) => acc + (Math.pow(2, c.label) - 1) / Math.log2(i + 2), 0);
    const ideal = [...scored]
      .sort((a, b) => b.label - a.label)
      .slice(0, 3)
      .reduce((acc, c, i) => acc + (Math.pow(2, c.label) - 1) / Math.log2(i + 2), 0);
    ndcg3Sum += ideal > 0 ? dcg / ideal : 0;

    for (let i = 0; i < scored.length; i += 1) {
      for (let j = 0; j < scored.length; j += 1) {
        if (scored[i].label > scored[j].label) {
          pairTotal += 1;
          if (scored[i].score > scored[j].score) pairCorrect += 1;
        }
      }
    }
  }

  const elapsedMs = performance.now() - t0;
  const n = Math.max(1, groups.length);
  return {
    groupsEvaluated: groups.length,
    ndcgAt3: Number((ndcg3Sum / n).toFixed(4)),
    mrr: Number((mrrSum / n).toFixed(4)),
    top1Accuracy: Number((top1Hits / n).toFixed(4)),
    pairwiseAccuracy: Number((pairTotal > 0 ? pairCorrect / pairTotal : 0).toFixed(4)),
    avgMicrosecPerCandidate: Number(((elapsedMs * 1000) / Math.max(1, evalCount)).toFixed(2)),
  };
}

export interface DecisionStumpV7 {
  featureIdx: number;
  threshold: number;
  leftVal: number;
  rightVal: number;
  weight: number;
}

function main() {
  console.log('[V7-TRAIN] Step 1: Validating Commercial License Manifest...');
  const manifestPath = path.resolve(
    process.cwd(),
    'knowledge/manifests/DATA_PROVENANCE_MANIFEST.json'
  );
  const manifestRaw = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
    sources: DataProvenanceEntry[];
  };
  const licReport = validateCommercialLicenseManifest(manifestRaw.sources);
  if (!licReport.valid) {
    console.error('[V7-TRAIN] LICENSE VIOLATION:', licReport.violations);
    process.exit(1);
  }

  const summary = getPilotDatasetSummaryV7();
  if (!summary.zeroGroupLeakage) {
    console.error('[V7-TRAIN] SCENARIO GROUP LEAKAGE DETECTED!');
    process.exit(1);
  }
  console.log(
    `[V7-TRAIN] Pilot Dataset V7 (${summary.version}) SHA-256=${summary.checksumSha256.slice(0, 16)}... | train=${summary.bySplit.train} val=${summary.bySplit.validation} holdout=${summary.bySplit.holdout} | zeroGroupLeakage=${summary.zeroGroupLeakage}`
  );

  const trainRecords = PILOT_DATASET_V7.filter((r) => r.split === 'train');
  const valRecords = PILOT_DATASET_V7.filter((r) => r.split === 'validation');
  const holdoutRecords = PILOT_DATASET_V7.filter((r) => r.split === 'holdout');

  // ==================== MODEL 1: MULTI-LABEL EMOTION CLASSIFIER ====================
  console.log('[V7-TRAIN] Step 2: Training Multi-Label Emotion Classifier (TF-IDF + Semantic Cues + OvR L2 Logistic Regression)...');
  const vectorizer = buildTfIdfVectorizer(trainRecords.map((r) => r.normalizedInput));
  const trainX = trainRecords.map((r) => vectorizer.transform(r.normalizedInput));
  const valX = valRecords.map((r) => vectorizer.transform(r.normalizedInput));

  const rand = mulberry32(RANDOM_SEED);
  const dim = vectorizer.vocab.length;
  const epochs = 65;
  const lr0 = 0.72;
  const l2 = 0.0055;

  const emotionWeightsFull = new Map<EmotionLabelV7, Float64Array>();
  const emotionBiases = new Map<EmotionLabelV7, number>();
  const emotionThresholds = new Map<EmotionLabelV7, number>();

  for (const label of ALL_EMOTION_LABELS_V7) {
    const w = new Float64Array(dim);
    let b = -1.4;

    const posCount = trainRecords.filter((r) => r.emotionalAnnotations.includes(label)).length;
    const negCount = trainRecords.length - posCount;
    const posWeight = posCount > 0 ? Math.min(4.2, negCount / posCount) : 1.0;

    const order = trainRecords.map((_, idx) => idx);
    for (let ep = 0; ep < epochs; ep += 1) {
      const lr = lr0 * (0.2 + 0.8 * (1 - ep / epochs));
      for (let i = order.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rand() * (i + 1));
        const tmp = order[i];
        order[i] = order[j];
        order[j] = tmp;
      }

      for (const idx of order) {
        const x = trainX[idx];
        const y = trainRecords[idx].emotionalAnnotations.includes(label) ? 1 : 0;
        let z = b;
        for (let k = 0; k < x.indices.length; k += 1) {
          z += w[x.indices[k]] * x.values[k];
        }
        const pred = sigmoid(z);
        const sampleWeight = y === 1 ? posWeight : 1.0;
        const grad = (pred - y) * sampleWeight;
        b -= lr * grad * 0.35;
        for (let k = 0; k < x.indices.length; k += 1) {
          const fi = x.indices[k];
          w[fi] -= lr * (grad * x.values[k] + l2 * w[fi]);
        }
      }
    }

    // Tune threshold STRICTLY on validation split (optimizing F1 while protecting neutral abstention)
    let bestThr = 0.56;
    let bestScore = -1;
    for (const thr of [0.42, 0.48, 0.54, 0.6, 0.66, 0.72]) {
      let ltp = 0;
      let lfp = 0;
      let lfn = 0;
      let neutralFp = 0;
      for (let i = 0; i < valRecords.length; i += 1) {
        const x = valX[i];
        let z = b;
        for (let k = 0; k < x.indices.length; k += 1) {
          z += w[x.indices[k]] * x.values[k];
        }
        const p = sigmoid(z);
        const yPred = p >= thr;
        const yTrue = valRecords[i].emotionalAnnotations.includes(label);
        if (yTrue && yPred) ltp += 1;
        else if (!yTrue && yPred) {
          lfp += 1;
          if (valRecords[i].emotionalAnnotations.length === 0) neutralFp += 1;
        } else if (yTrue && !yPred) lfn += 1;
      }
      const f1 = 2 * ltp + lfp + lfn > 0 ? (2 * ltp) / (2 * ltp + lfp + lfn) : 0;
      const score = f1 - neutralFp * 0.25 - lfp * 0.02;
      if (score > bestScore) {
        bestScore = score;
        bestThr = thr;
      }
    }

    emotionWeightsFull.set(label, w);
    emotionBiases.set(label, b);
    emotionThresholds.set(label, bestThr);
  }

  // Prune compact sparse weights (top 48 features per label) for tiny runtime bundle
  const usedFeatureIndices = new Set<number>();
  const prunedPerLabel: Record<string, Array<[number, number]>> = {};

  for (const label of ALL_EMOTION_LABELS_V7) {
    const w = emotionWeightsFull.get(label)!;
    const ranked: Array<[number, number]> = [];
    for (let i = 0; i < dim; i += 1) {
      if (Math.abs(w[i]) >= 0.06) {
        ranked.push([i, Number(w[i].toFixed(4))]);
      }
    }
    ranked.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    const top = ranked.slice(0, 48);
    prunedPerLabel[label] = top;
    for (const [fi] of top) usedFeatureIndices.add(fi);
  }

  const compactVocab: string[] = [];
  const compactIdf: number[] = [];
  const oldToNewIdx = new Map<number, number>();
  for (const oldIdx of Array.from(usedFeatureIndices).sort((a, b) => a - b)) {
    oldToNewIdx.set(oldIdx, compactVocab.length);
    compactVocab.push(vectorizer.vocab[oldIdx]);
    compactIdf.push(Number(vectorizer.idf[oldIdx].toFixed(4)));
  }

  const compactWeights: Record<EmotionLabelV7, Array<[number, number]>> = {} as Record<
    EmotionLabelV7,
    Array<[number, number]>
  >;
  const compactBiases: Record<EmotionLabelV7, number> = {} as Record<EmotionLabelV7, number>;
  const compactThresholds: Record<EmotionLabelV7, number> = {} as Record<EmotionLabelV7, number>;
  for (const label of ALL_EMOTION_LABELS_V7) {
    compactWeights[label] = prunedPerLabel[label].map(([oi, val]) => [
      oldToNewIdx.get(oi)!,
      val,
    ]);
    compactBiases[label] = Number((emotionBiases.get(label) ?? -1.4).toFixed(4));
    compactThresholds[label] = emotionThresholds.get(label) ?? 0.56;
  }

  const vMap = new Map(compactVocab.map((v, i) => [v, i]));
  const predictCompactEmotion = (text: string): Set<EmotionLabelV7> => {
    const raw = extractEmotionRawFeatures(text);
    const idxs: number[] = [];
    const vals: number[] = [];
    let normSq = 0;
    for (const [f, tf] of raw.entries()) {
      const ci = vMap.get(f);
      if (ci === undefined) continue;
      const val = (1 + Math.log(tf)) * compactIdf[ci];
      idxs.push(ci);
      vals.push(val);
      normSq += val * val;
    }
    const norm = Math.sqrt(normSq) || 1;
    const vecMap = new Map<number, number>();
    for (let i = 0; i < idxs.length; i += 1) vecMap.set(idxs[i], vals[i] / norm);

    const out = new Set<EmotionLabelV7>();
    for (const label of ALL_EMOTION_LABELS_V7) {
      let z = compactBiases[label];
      for (const [ci, wt] of compactWeights[label]) {
        const xv = vecMap.get(ci);
        if (xv !== undefined) z += wt * xv;
      }
      if (sigmoid(z) >= compactThresholds[label]) out.add(label);
    }
    return out;
  };

  const baselineEmotionHoldout = evaluateEmotionPredictions(holdoutRecords, (r) => {
    const set = new Set<EmotionLabelV7>();
    for (const label of ALL_EMOTION_LABELS_V7) {
      if (BASELINE_EMOTION_KEYWORDS[label].some((kw) => r.normalizedInput.includes(kw))) {
        set.add(label);
      }
    }
    return set;
  });
  const trainedEmotionVal = evaluateEmotionPredictions(valRecords, (r) =>
    predictCompactEmotion(r.normalizedInput)
  );
  const trainedEmotionHoldout = evaluateEmotionPredictions(holdoutRecords, (r) =>
    predictCompactEmotion(r.normalizedInput)
  );

  console.log('[V7-TRAIN] Emotion Holdout Baseline:', baselineEmotionHoldout);
  console.log('[V7-TRAIN] Emotion Holdout Trained :', trainedEmotionHoldout);

  // ==================== MODEL 2: LEARNING-TO-RANK BENCHMARK (A vs B vs C vs D) ====================
  console.log('[V7-TRAIN] Step 3: Training & Benchmarking 4 LTR Families (Selection strictly on Validation!)...');
  const allGroups = buildLtrGroups(PILOT_DATASET_V7);
  const trainGroups = allGroups.filter((g) => g.split === 'train');
  const valGroups = allGroups.filter((g) => g.split === 'validation');
  const holdGroups = allGroups.filter((g) => g.split === 'holdout');

  const ruleWeights = [0.2, 0.2, 0.2, 0.2, 0.15, 0.35, -0.5, 0.3, 0.15, 0.15, -0.2, -0.4];
  const dot = (w: number[], x: number[]) => {
    let s = 0;
    for (let i = 0; i < w.length; i += 1) s += w[i] * x[i];
    return s;
  };

  // Model B: Linear Pointwise Ridge Regression
  const linearW = new Array<number>(LTR_FEATURE_KEYS.length).fill(0);
  let linearB = 0;
  for (let ep = 0; ep < 120; ep += 1) {
    const lr = 0.06 * (1 - ep / 140);
    for (const g of trainGroups) {
      for (const c of g.candidates) {
        const pred = dot(linearW, c.features) + linearB;
        const err = pred - c.label;
        linearB -= lr * err * 0.25;
        for (let k = 0; k < linearW.length; k += 1) {
          linearW[k] -= lr * (err * c.features[k] + 0.012 * linearW[k]);
        }
      }
    }
  }

  // Model C: Pairwise Preference Ranking (RankNet SGD)
  const pairW = [...ruleWeights];
  for (let ep = 0; ep < 150; ep += 1) {
    const lr = 0.075 * (1 - ep / 170);
    for (const g of trainGroups) {
      for (const pos of g.candidates) {
        for (const neg of g.candidates) {
          if (pos.label <= neg.label) continue;
          let diffDot = 0;
          for (let k = 0; k < pairW.length; k += 1) {
            diffDot += pairW[k] * (pos.features[k] - neg.features[k]);
          }
          const margin = pos.label - neg.label;
          const grad = (sigmoid(diffDot) - 1) * margin;
          for (let k = 0; k < pairW.length; k += 1) {
            pairW[k] -= lr * (grad * (pos.features[k] - neg.features[k]) + 0.01 * pairW[k]);
          }
        }
      }
    }
  }

  // Model D: Shallow Gradient-Boosted Decision Stumps (GBDT-LTR, 18 stumps)
  const flatTrain: Array<{ x: number[]; y: number; pred: number }> = [];
  for (const g of trainGroups) {
    for (const c of g.candidates) {
      flatTrain.push({ x: c.features, y: c.label, pred: 0 });
    }
  }
  const stumps: DecisionStumpV7[] = [];
  const gbdtLr = 0.22;
  for (let m = 0; m < 18; m += 1) {
    let bestLoss = Infinity;
    let bestStump: DecisionStumpV7 | null = null;
    for (let fi = 0; fi < LTR_FEATURE_KEYS.length; fi += 1) {
      for (const thr of [0.15, 0.35, 0.55, 0.75, 0.9]) {
        let lSum = 0;
        let lCnt = 0;
        let rSum = 0;
        let rCnt = 0;
        for (const row of flatTrain) {
          const resid = row.y - row.pred;
          if (row.x[fi] <= thr) {
            lSum += resid;
            lCnt += 1;
          } else {
            rSum += resid;
            rCnt += 1;
          }
        }
        const lv = lCnt > 0 ? lSum / lCnt : 0;
        const rv = rCnt > 0 ? rSum / rCnt : 0;
        let loss = 0;
        for (const row of flatTrain) {
          const resid = row.y - row.pred;
          const est = row.x[fi] <= thr ? lv : rv;
          const d = resid - est;
          loss += d * d;
        }
        if (loss < bestLoss) {
          bestLoss = loss;
          bestStump = {
            featureIdx: fi,
            threshold: thr,
            leftVal: Number(lv.toFixed(4)),
            rightVal: Number(rv.toFixed(4)),
            weight: gbdtLr,
          };
        }
      }
    }
    if (!bestStump) break;
    stumps.push(bestStump);
    for (const row of flatTrain) {
      row.pred +=
        bestStump.weight *
        (row.x[bestStump.featureIdx] <= bestStump.threshold
          ? bestStump.leftVal
          : bestStump.rightVal);
    }
  }
  const scoreGbdt = (x: number[]) => {
    let s = 0;
    for (const st of stumps) {
      s += st.weight * (x[st.featureIdx] <= st.threshold ? st.leftVal : st.rightVal);
    }
    return s;
  };

  // Evaluate ALL 4 families on VALIDATION (for unbiased model selection!)
  const valComparison = {
    A_ruleBaseline: evaluateRanker(valGroups, (x) => dot(ruleWeights, x)),
    B_linearRidge: evaluateRanker(valGroups, (x) => dot(linearW, x) + linearB),
    C_pairwiseRankNet: evaluateRanker(valGroups, (x) => dot(pairW, x)),
    D_gbdtStumps18: evaluateRanker(valGroups, scoreGbdt),
  };
  // Evaluate ALL 4 families on LOCKED HOLDOUT (never used for selection!)
  const holdComparison = {
    A_ruleBaseline: evaluateRanker(holdGroups, (x) => dot(ruleWeights, x)),
    B_linearRidge: evaluateRanker(holdGroups, (x) => dot(linearW, x) + linearB),
    C_pairwiseRankNet: evaluateRanker(holdGroups, (x) => dot(pairW, x)),
    D_gbdtStumps18: evaluateRanker(holdGroups, scoreGbdt),
  };

  console.log('[V7-TRAIN] LTR Validation Comparison:', valComparison);
  console.log('[V7-TRAIN] LTR Locked Holdout Comparison:', holdComparison);

  // Select best model strictly by validation nDCG@3 + pairwiseAccuracy tie-breaker
  const candidatesByVal: Array<{
    family: 'gbdt_stumps_18_v7' | 'pointwise_ridge_linear_v7' | 'pairwise_ranknet_linear_v7';
    score: number;
  }> = [
    {
      family: 'pointwise_ridge_linear_v7' as const,
      score: valComparison.B_linearRidge.ndcgAt3 + valComparison.B_linearRidge.pairwiseAccuracy * 0.2,
    },
    {
      family: 'pairwise_ranknet_linear_v7' as const,
      score: valComparison.C_pairwiseRankNet.ndcgAt3 + valComparison.C_pairwiseRankNet.pairwiseAccuracy * 0.2,
    },
    {
      family: 'gbdt_stumps_18_v7' as const,
      score: valComparison.D_gbdtStumps18.ndcgAt3 + valComparison.D_gbdtStumps18.pairwiseAccuracy * 0.2,
    },
  ];
  candidatesByVal.sort((a, b) => b.score - a.score);

  const selectedFamily = candidatesByVal[0].family;
  const exportedLinearWeights = (
    selectedFamily === 'pairwise_ranknet_linear_v7' ? pairW : linearW
  ).map((v) => Number(v.toFixed(4)));

  // ==================== EXPORT LIGHTWEIGHT TS ARTIFACTS ====================
  const emotionWeightsPath = path.resolve(process.cwd(), 'src/shared/v7/emotionWeightsV7.ts');
  const emotionTs = `/* AUTO-GENERATED by scripts/trainV7Models.ts — DO NOT EDIT MANUALLY */
import type { EmotionLabelV7 } from './types';

export interface EmotionModelArtifactV7 {
  modelVersion: string;
  trainedAt: string;
  datasetVersion: string;
  datasetChecksumSha256: string;
  randomSeed: number;
  vocab: string[];
  idf: number[];
  biases: Record<EmotionLabelV7, number>;
  thresholds: Record<EmotionLabelV7, number>;
  weights: Record<EmotionLabelV7, Array<[number, number]>>;
}

export const EMOTION_WEIGHTS_V7: EmotionModelArtifactV7 = ${JSON.stringify(
    {
      modelVersion: 'arcana-v7-emotion-ovr-logreg-1.1',
      trainedAt: new Date().toISOString(),
      datasetVersion: summary.version,
      datasetChecksumSha256: summary.checksumSha256,
      randomSeed: RANDOM_SEED,
      vocab: compactVocab,
      idf: compactIdf,
      biases: compactBiases,
      thresholds: compactThresholds,
      weights: compactWeights,
    },
    null,
    2
  )};
`;
  fs.writeFileSync(emotionWeightsPath, emotionTs, 'utf8');

  const ltrWeightsPath = path.resolve(process.cwd(), 'src/shared/v7/ltrWeightsV7.ts');
  const ltrTs = `/* AUTO-GENERATED by scripts/trainV7Models.ts — DO NOT EDIT MANUALLY */
import type { LtrFeatureVectorV7 } from './types';

export interface DecisionStumpV7 {
  featureIdx: number;
  threshold: number;
  leftVal: number;
  rightVal: number;
  weight: number;
}

export interface LtrModelArtifactV7 {
  modelVersion: string;
  selectedFamily: 'gbdt_stumps_18_v7' | 'pointwise_ridge_linear_v7' | 'pairwise_ranknet_linear_v7';
  trainedAt: string;
  datasetVersion: string;
  datasetChecksumSha256: string;
  randomSeed: number;
  featureOrder: Array<keyof LtrFeatureVectorV7>;
  linearWeights: number[];
  linearBias: number;
  gbdtStumps: DecisionStumpV7[];
  baselineRuleWeights: number[];
}

export const LTR_WEIGHTS_V7: LtrModelArtifactV7 = ${JSON.stringify(
    {
      modelVersion: 'arcana-v7-ltr-1.1',
      selectedFamily,
      trainedAt: new Date().toISOString(),
      datasetVersion: summary.version,
      datasetChecksumSha256: summary.checksumSha256,
      randomSeed: RANDOM_SEED,
      featureOrder: LTR_FEATURE_KEYS,
      linearWeights: exportedLinearWeights,
      linearBias: Number(linearB.toFixed(4)),
      gbdtStumps: stumps,
      baselineRuleWeights: ruleWeights,
    },
    null,
    2
  )};
`;
  fs.writeFileSync(ltrWeightsPath, ltrTs, 'utf8');

  const metricsOutPath = path.resolve(
    process.cwd(),
    'knowledge/evaluation/v7-training-metrics.json'
  );
  fs.mkdirSync(path.dirname(metricsOutPath), { recursive: true });
  const fullReport = {
    generatedAt: new Date().toISOString(),
    randomSeed: RANDOM_SEED,
    licenseAudit: licReport,
    dataset: summary,
    emotionModel: {
      hyperparameters: { epochs, lr0, l2, vocabSize: compactVocab.length },
      artifactBytes: Buffer.byteLength(emotionTs, 'utf8'),
      validationTrained: trainedEmotionVal,
      holdoutBaselineRule: baselineEmotionHoldout,
      holdoutTrainedLogReg: trainedEmotionHoldout,
    },
    ltrModel: {
      selectedFamily,
      selectionRule: 'strictly_validation_ndcg3_plus_pairwise_zero_holdout_peeking',
      artifactBytes: Buffer.byteLength(ltrTs, 'utf8'),
      groups: {
        train: trainGroups.length,
        validation: valGroups.length,
        holdout: holdGroups.length,
      },
      validationComparison: valComparison,
      holdoutComparison: holdComparison,
      exportedLinearWeightsByFeature: Object.fromEntries(
        LTR_FEATURE_KEYS.map((k, i) => [k, exportedLinearWeights[i]])
      ),
      gbdtStumpsCount: stumps.length,
    },
  };
  fs.writeFileSync(metricsOutPath, JSON.stringify(fullReport, null, 2), 'utf8');
  console.log(
    `[V7-TRAIN] Winner selected on Validation: ${selectedFamily} | emotionWeightsV7.ts=${fullReport.emotionModel.artifactBytes}B | ltrWeightsV7.ts=${fullReport.ltrModel.artifactBytes}B`
  );
}

main();
