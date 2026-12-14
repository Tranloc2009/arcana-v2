import { EMOTION_WEIGHTS_V7 } from './emotionWeightsV7';
import {
  ALL_EMOTION_LABELS_V7,
  EMOTION_LABEL_VI_V7,
  type ConfidenceCategoryV7,
  type DeepContextV7,
  type EmotionLabelV7,
  type EmotionPredictionV7,
  type MultiLabelEmotionResultV7,
} from './types';

const NEG_WORDS = new Set(['khong', 'chua', 'chang', 'het', 'dung', 'thoi']);

const SEMANTIC_CUE_PATTERNS: Array<{ id: string; label?: EmotionLabelV7; rx: RegExp }> = [
  { id: 'cue:longing', label: 'longing', rx: /\b(nho|nho nhung|ky niem|van thuong|kho buong|don phuong)\b/ },
  { id: 'cue:regret', label: 'regret', rx: /\b(tiec|tiec nuoi|hoi han|gia nhu|chua kip noi|chua to tinh|bo lo)\b/ },
  { id: 'cue:jealousy', label: 'jealousy', rx: /\b(ghen|kho chiu khi thay|than thiet voi nguoi khac|nguoi thu ba)\b/ },
  { id: 'cue:disappointment', label: 'disappointment', rx: /\b(that vong|hut hang|chan nan|khong nhu ky vong|lanh nhat|truot|rot|mia mai|quan tam lam nhi)\b/ },
  { id: 'cue:hope', label: 'hope', rx: /\b(hy vong|mong|ky vong|ru di an|ru di ca phe|lai nhan tin|co hoi moi|hao hung|nhe long|binh tinh|tuong lai|tha thu|muon to tinh|muon tien toi)\b/ },
  { id: 'cue:loneliness', label: 'loneliness', rx: /\b(co don|trong rong|lac long|le loi|mot minh|it noi chuyen|khong biet noi voi ai)\b/ },
  { id: 'cue:insecurity', label: 'insecurity', rx: /\b(bat an|lo lang|lo au|so|phan van|boi roi|ap luc|khong du|so lap lai|so bi tu choi|so rui ro|tu ti)\b/ },
  { id: 'cue:hurt', label: 'hurt', rx: /\b(ton thuong|tui than|dau|xuc dong|vet xuoc|noi doi|bien mat|thay the|lanh nhat)\b/ },
  { id: 'cue:shame', label: 'shame', rx: /\b(xau ho|tu trach|tu ti|thua kem|tut lai|qua luy|minh dai|mat tu trong|ngai)\b/ },
  { id: 'cue:replaced', label: 'feeling_replaced', rx: /\b(bi thay the|co nguoi moi|co bo moi|than voi nguoi khac|nguoi thu ba)\b/ },
  { id: 'cue:unchosen', label: 'feeling_unchosen', rx: /\b(khong duoc chon|du phong|chi khi ranh|chu dong mot chieu|toan minh nhan|luc nao cung phai chu dong|map mo)\b/ },
  { id: 'cue:fear_loss', label: 'fear_of_losing_connection', rx: /\b(so mat ket noi|so mat lien lac|so mat tinh ban|so bi bo roi|im lang bien mat|da xem khong tra loi)\b/ },
  { id: 'cue:exhausted', label: 'exhausted_by_inconsistency', rx: /\b(met moi|kiet suc|qua tai|nong lanh|that thuong|luc quan tam|chay theo|vua hoc vua lam|nghi mai khong ra)\b/ },
  { id: 'cue:recognition', label: 'need_for_recognition', rx: /\b(cong nhan|ghi nhan|tang luong|thang chuc|khong ung ho|bo me phan doi)\b/ },
  { id: 'cue:standing', label: 'unclear_standing', rx: /\b(vi tri|coi minh la gi|map mo|tren tinh ban|co thich minh khong|ru di an|tha thinh|dinh chinh|nguoi moi)\b/ },
  { id: 'cue:neutral_daily', rx: /\b(hom nay|ngay moi|sang nay|buoi chieu|tuan nay|rut mot la|thong diep)\b/ },
];

const NEED_BY_EMOTION: Partial<Record<EmotionLabelV7, string>> = {
  longing: 'nhu cầu giữ gìn sự ấm áp nhưng vẫn phân biệt rõ hiện tại với kỷ niệm cũ',
  regret: 'nhu cầu khép lại cảm giác dang dở hoặc tự tha thứ cho lựa chọn trước đây',
  disappointment: 'nhu cầu thấy sự nhất quán giữa kỳ vọng và hành động thực tế',
  loneliness: 'nhu cầu được lắng nghe và kết nối chân thành',
  insecurity: 'nhu cầu có thêm dữ kiện rõ ràng và điểm tựa ổn định',
  hurt: 'nhu cầu được tôn trọng cảm xúc và bảo vệ ranh giới an toàn',
  feeling_replaced: 'nhu cầu cảm thấy giá trị bản thân không bị đo bằng sự lựa chọn của người khác',
  feeling_unchosen: 'nhu cầu được đối xử rõ ràng thay vì ở vị trí mập mờ',
  fear_of_losing_connection: 'nhu cầu an tâm rằng kết nối không chỉ tồn tại nhờ nỗ lực một chiều',
  exhausted_by_inconsistency: 'nhu cầu sự đều đặn, rõ nhịp và khoảng thở hồi phục năng lượng',
  need_for_recognition: 'nhu cầu được ghi nhận công bằng cho nỗ lực đã bỏ ra',
  unclear_standing: 'nhu cầu biết rõ vị trí của mình để chủ động điều chỉnh kỳ vọng',
};

let cachedVocabIndex: Map<string, number> | null = null;

function getVocabIndex(): Map<string, number> {
  if (!cachedVocabIndex) {
    cachedVocabIndex = new Map(EMOTION_WEIGHTS_V7.vocab.map((v, i) => [v, i]));
  }
  return cachedVocabIndex;
}

function sigmoid(z: number): number {
  if (z >= 20) return 1 - 1e-9;
  if (z <= -20) return 1e-9;
  return 1 / (1 + Math.exp(-z));
}

function extractInferenceFeatures(expandedText: string): {
  rawCounts: Map<string, number>;
  negatedLabels: Set<EmotionLabelV7>;
  positiveCueLabels: Set<EmotionLabelV7>;
  hasNeutralDailyCue: boolean;
} {
  const rawCounts = new Map<string, number>();
  const negatedLabels = new Set<EmotionLabelV7>();
  const positiveCueLabels = new Set<EmotionLabelV7>();
  let hasNeutralDailyCue = false;

  const add = (feat: string, weight = 1) => {
    rawCounts.set(feat, (rawCounts.get(feat) ?? 0) + weight);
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

  for (const cue of SEMANTIC_CUE_PATTERNS) {
    const match = cue.rx.exec(expandedText);
    if (match) {
      const prefix = expandedText.slice(Math.max(0, match.index - 16), match.index);
      const isCueNegated = /\b(khong|het|chang|khong con|khong he)\s+$/.test(prefix);
      if (cue.id === 'cue:neutral_daily') {
        hasNeutralDailyCue = true;
      }
      if (isCueNegated) {
        add(`neg_${cue.id}`, 2.2);
        if (cue.label) negatedLabels.add(cue.label);
      } else {
        add(cue.id, 2.2);
        if (cue.label) positiveCueLabels.add(cue.label);
      }
    }
  }

  const compact = `_${tokens.join('_')}_`;
  for (let i = 0; i + 4 <= compact.length; i += 1) {
    const g4 = compact.slice(i, i + 4);
    if (!g4.includes('__')) add(`c4:${g4}`, 0.35);
  }

  return { rawCounts, negatedLabels, positiveCueLabels, hasNeutralDailyCue };
}

/**
 * Layer 6 of ARCANA V7 Pipeline: Multi-Label Emotion Recognition Engine (PSY-002, §30).
 * - Uses trained OvR L2 Logistic Regression weights (`EMOTION_WEIGHTS_V7`) in pure TypeScript.
 * - Supports multiple co-occurring emotions, emotional conflicts, unmet needs, and negation blocking.
 * - Abstains honestly (`insufficientEvidence: true`) on neutral/short queries without emotional signals!
 */
export function classifyEmotionsV7(deepContext: DeepContextV7): MultiLabelEmotionResultV7 {
  const { rawCounts, negatedLabels, positiveCueLabels, hasNeutralDailyCue } =
    extractInferenceFeatures(deepContext.expandedText);

  // Clean neutral abstention guard: if user asks a short neutral daily message with zero emotion cues
  if (
    hasNeutralDailyCue &&
    positiveCueLabels.size === 0 &&
    deepContext.intentCategory === 'general' &&
    deepContext.clauses.length <= 2
  ) {
    return {
      primaryEmotions: [],
      secondaryEmotions: [],
      emotionalConflicts: [],
      inferredNeeds: [],
      insufficientEvidence: true,
      modelVersion: EMOTION_WEIGHTS_V7.modelVersion,
    };
  }

  const vMap = getVocabIndex();
  const idxs: number[] = [];
  const vals: number[] = [];
  let normSq = 0;
  for (const [feat, tf] of rawCounts.entries()) {
    const ci = vMap.get(feat);
    if (ci === undefined) continue;
    const v = (1 + Math.log(tf)) * EMOTION_WEIGHTS_V7.idf[ci];
    idxs.push(ci);
    vals.push(v);
    normSq += v * v;
  }
  const norm = Math.sqrt(normSq) || 1;
  const vecMap = new Map<number, number>();
  for (let i = 0; i < idxs.length; i += 1) {
    vecMap.set(idxs[i], vals[i] / norm);
  }

  const predicted: EmotionPredictionV7[] = [];

  for (const label of ALL_EMOTION_LABELS_V7) {
    if (negatedLabels.has(label)) continue;

    let z = EMOTION_WEIGHTS_V7.biases[label] ?? -1.4;
    const wList = EMOTION_WEIGHTS_V7.weights[label] ?? [];
    for (let i = 0; i < wList.length; i += 1) {
      const xv = vecMap.get(wList[i][0]);
      if (xv !== undefined) z += wList[i][1] * xv;
    }
    const prob = sigmoid(z);
    const thr = EMOTION_WEIGHTS_V7.thresholds[label] ?? 0.56;

    if (prob >= thr) {
      const cueSpec = SEMANTIC_CUE_PATTERNS.find((c) => c.label === label);
      const evidenceSpans: string[] = [];
      for (const cl of deepContext.clauses) {
        if (cl.modality === 'hypothetical') continue;
        if (cueSpec && cueSpec.rx.test(cl.expandedText)) {
          evidenceSpans.push(cl.originalText);
        }
      }
      if (evidenceSpans.length === 0 && deepContext.confirmedFacts.length > 0) {
        evidenceSpans.push(deepContext.confirmedFacts[0]);
      }

      const confidence: ConfidenceCategoryV7 =
        prob >= thr + 0.18 && positiveCueLabels.has(label)
          ? 'high_grounded'
          : prob >= thr + 0.06
            ? 'moderate_tentative'
            : 'exploratory_low';

      predicted.push({
        label,
        labelVi: EMOTION_LABEL_VI_V7[label],
        score: Number(prob.toFixed(4)),
        confidence,
        evidenceSpans: evidenceSpans.slice(0, 2),
        blockedByNegation: false,
      });
    }
  }

  predicted.sort((a, b) => b.score - a.score);

  const primaryEmotions = predicted.slice(0, 2);
  const secondaryEmotions = predicted.slice(2, 4);

  // Detect emotional conflicts (e.g. hope vs insecurity/exhaustion/disappointment)
  const emotionalConflicts: MultiLabelEmotionResultV7['emotionalConflicts'] = [];
  const labelSet = new Set(predicted.map((p) => p.label));
  if (labelSet.has('hope') && (labelSet.has('insecurity') || labelSet.has('fear_of_losing_connection'))) {
    emotionalConflicts.push({
      poleA: 'hy vọng muốn mở lòng / giữ kết nối',
      poleB: 'bất an và sợ hụt hẫng hoặc mất kết nối',
      evidenceSpan: deepContext.confirmedFacts[0] ?? deepContext.originalText,
    });
  }
  if (labelSet.has('hope') && labelSet.has('exhausted_by_inconsistency')) {
    emotionalConflicts.push({
      poleA: 'vẫn còn hy vọng và tình cảm',
      poleB: 'mệt mỏi vì sự thất thường hoặc chủ động một chiều',
      evidenceSpan: deepContext.confirmedFacts[0] ?? deepContext.originalText,
    });
  }
  if (labelSet.has('longing') && (labelSet.has('hurt') || labelSet.has('disappointment'))) {
    emotionalConflicts.push({
      poleA: 'nỗi nhớ và sự gắn bó cũ',
      poleB: 'tổn thương hoặc thất vọng từ thực tế đã xảy ra',
      evidenceSpan: deepContext.confirmedFacts[0] ?? deepContext.originalText,
    });
  }

  const inferredNeeds: string[] = [];
  for (const emo of primaryEmotions) {
    const need = NEED_BY_EMOTION[emo.label];
    if (need && !inferredNeeds.includes(need)) {
      inferredNeeds.push(need);
    }
  }

  return {
    primaryEmotions,
    secondaryEmotions,
    emotionalConflicts,
    inferredNeeds,
    insufficientEvidence: predicted.length === 0,
    modelVersion: EMOTION_WEIGHTS_V7.modelVersion,
  };
}
