import { TAROT_DECK_MAP } from './deck';
import type {
  ConversationTurn,
  DrawnCard,
  EntityRelation,
  ExtractedClause,
  KnowledgeGraphEdge,
  ModalityType,
  PolarityType,
  PsychologicalFrame,
  SpreadGraphAnalysis,
  StructuredContextAnalysis,
  SubjectType,
} from './types';

/**
 * Normalizes Vietnamese text (lowercase, removes diacritics, converts đ -> d).
 */
export function normalizeVietnameseText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ')
    .trim();
}

const TEEN_CODE_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\b(ko|k|kh|hok|hong|khum|k0|khg)\b/g, 'khong'],
  [/\b(tui|mik|mnh)\b/g, 'minh'],
  [/\b(qlai)\b/g, 'quay lai'],
  [/\b(ctay)\b/g, 'chia tay'],
  [/\b(mqh)\b/g, 'moi quan he'],
  [/\b(dc|duoc)\b/g, 'duoc'],
  [/\bnt\b/g, 'nhan tin'],
  [/\bntn\b/g, 'nhu the nao'],
  [/\bnyc\b/g, 'nguoi yeu cu'],
  [/\bny\b/g, 'nguoi yeu'],
  [/\bngta\b/g, 'nguoi ta'],
  [/\brep\b/g, 'tra loi'],
  [/\bib\b/g, 'nhan tin rieng'],
  [/\bmk\b/g, 'minh'],
  [/\bt\b/g, 'minh'],
  [/\bb\b/g, 'ban'],
  [/\bnc\b/g, 'noi chuyen'],
  [/\bmn\b/g, 'moi nguoi'],
  [/\bvs\b/g, 'voi'],
  [/\btrc\b/g, 'truoc'],
  [/\bh\b/g, 'gio'],
  [/\bcv\b/g, 'cong viec'],
  [/\bcty\b/g, 'cong ty'],
  [/\bseen\b/g, 'da xem khong tra loi'],
  [/\bghost\b/g, 'im lang bien mat'],
  [/\bcrush\b/g, 'nguoi minh thich'],
  [/\btrap\b/g, 'map mo thao tung'],
  [/\boverthinking\b/g, 'suy nghi qua muc'],
];

/**
 * Expands Vietnamese teen code & shorthand into canonical normalized Vietnamese.
 */
export function expandVietnameseSlang(normalizedText: string): string {
  let out = normalizedText;
  for (const [pattern, replacement] of TEEN_CODE_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }
  return out.replace(/\s+/g, ' ').trim();
}

export function normalizeCardIdToHyphen(rawCardId: string): string {
  return rawCardId.trim().toLowerCase().replace(/_/g, '-');
}

export function normalizeCardIdToUnderscore(rawCardId: string): string {
  return rawCardId.trim().toLowerCase().replace(/-/g, '_');
}

function splitIntoClauses(rawText: string): string[] {
  const rough = rawText
    .split(/(?:[.!?\n;]+|,(?=\s*(?:nhưng|mà|tuy nhiên|còn|chứ|dù|mặc dù|nhung|ma|tuy nhien|con|chu|du|mac du)\b))/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 3);

  const clauses: string[] = [];
  for (const seg of rough) {
    const subParts = seg
      .split(/\s+(?=(?:nhưng|tuy nhiên|mặc dù|chứ không phải|nhung|tuy nhien|mac du|chu khong phai)\b)/i)
      .map((p) => p.trim())
      .filter((p) => p.length >= 3);
    clauses.push(...subParts);
  }
  return clauses.length > 0 ? clauses : [rawText.trim()].filter(Boolean);
}

function detectSubject(normClause: string): SubjectType {
  if (/\b(ban than|ban minh|em gai|anh trai|dong nghiep|bo me|me minh|gia dinh|nguoi thu ba|ban cua minh)\b/.test(normClause)) {
    if (!/^(minh|em|toi)\b/.test(normClause)) {
      return 'third_party';
    }
  }
  if (/\b(tui minh|hai dua|ca hai|bon minh|chung minh)\b/.test(normClause)) {
    return 'shared';
  }
  if (/^(nguoi ay|anh ay|co ay|ban ay|nguoi ta|nguoi yeu cu|nguoi yeu|sep|ho)\b/.test(normClause)) {
    return 'target';
  }
  if (/\b(anh ay|co ay|ban ay|nguoi ay|nguoi yeu cu|sep)\s+(da|dang|hay|thuong|khong|chua|vua|moi|bat ngo|dot nhien|noi|nhan|hen|huy)\b/.test(normClause)) {
    return 'target';
  }
  return 'user';
}

function detectTargetEntity(normClause: string, fallbackEntity: string): string {
  if (/\bnguoi yeu cu\b/.test(normClause)) return 'ex_partner';
  if (/\b(nguoi moi|ban moi|anh moi|co moi)\b/.test(normClause)) return 'new_person';
  if (/\b(ban than|ban cu|ban be)\b/.test(normClause)) return 'friend';
  if (/\b(sep|truong nhom|dong nghiep|cong ty)\b/.test(normClause)) return 'workplace';
  if (/\b(bo me|gia dinh|me|bo|ba me)\b/.test(normClause)) return 'family';
  if (/\b(nguoi minh thich|ban hoc|nguoi ay|anh ay|co ay|ban ay|nguoi ta|nguoi yeu)\b/.test(normClause)) {
    return 'romantic_target';
  }
  return fallbackEntity;
}

function detectPolarityAndModality(normClause: string): {
  polarity: PolarityType;
  modality: ModalityType;
} {
  // Explicit negation MUST be checked before outdated/time markers so a past marker
  // like "từ năm ngoái" NEVER masks "không muốn quay lại"!
  if (
    /\b(khong phai|khong he|khong muon|khong con|khong gian|khong dinh|chua tung|khong co y dinh|chu khong phai|khong can)\b/.test(
      normClause
    )
  ) {
    return { polarity: 'negative', modality: 'negated' };
  }
  // Reported speech
  if (/\b(noi la|bao la|nghe noi|nghe ke|bao rang|nhan la|hua la|hua rang)\b/.test(normClause)) {
    return { polarity: 'positive', modality: 'reported_speech' };
  }
  // Outdated / previous state
  if (/\b(truoc day|hoi do|nam ngoai|truoc kia|tung bi|da tung|luc truoc)\b/.test(normClause)) {
    return { polarity: 'positive', modality: 'outdated' };
  }
  // Fear / anxiety
  if (/\b(so la|so rang|lo la|lo lang|so bi|so lo|so mat|so lap lai|so sai)\b/.test(normClause)) {
    return { polarity: 'positive', modality: 'fear' };
  }
  // Hypothetical
  if (/\b(neu|gia su|lo nhu|biet dau|co khi nao|khong biet co)\b/.test(normClause)) {
    return { polarity: 'positive', modality: 'hypothetical' };
  }
  // Desire / wish
  if (/\b(muon|mong|hy vong|uoc gi|can mot|muon biet|muon ro)\b/.test(normClause)) {
    return { polarity: 'positive', modality: 'desire' };
  }
  // Planned / decision (avoid bare "dinh" which collides with "xác định" / "gia đình")
  if (/\b(se|du dinh|dang dinh|minh dinh|quyet dinh|chuan bi)\b/.test(normClause)) {
    return { polarity: 'positive', modality: 'planned' };
  }
  // Unknown / uncertainty (epistemic uncertainty only — not relationship label "mập mờ")
  if (/\b(khong biet|chua biet|chua ro|phan van|khong chac)\b/.test(normClause)) {
    return { polarity: 'positive', modality: 'unknown' };
  }
  return { polarity: 'positive', modality: 'confirmed' };
}

function extractTimeMarkers(rawClause: string): string[] {
  const matches: string[] = [];
  const patterns = [
    /\b\d+\s*(?:ngày|ngay|tuần|tuan|tháng|thang|năm|nam|giờ|gio|tiếng|tieng)\b/gi,
    /\b(?:hôm qua|hom qua|tối qua|toi qua|tuần trước|tuan truoc|tháng trước|thang truoc|năm ngoái|nam ngoai|cuối tuần|cuoi tuan|gần đây|gan day|dạo này|dao nay|cuối năm|cuoi nam|sắp tới|sap toi)\b/gi,
  ];
  for (const rx of patterns) {
    const found = rawClause.match(rx);
    if (found) {
      for (const f of found) {
        if (!matches.includes(f.trim())) matches.push(f.trim());
      }
    }
  }
  return matches;
}

function extractFactTags(normClause: string): string[] {
  const tags: string[] = [];
  const rules: Array<[string, RegExp]> = [
    ['situationship', /\b(map mo|chua xac dinh|khong ro rang|khong dat ten|chua chinh thuc)\b/],
    ['slow_reply', /\b(rep cham|tra loi cham|nhan tin that thuong|thua dan|da xem khong tra loi|im lang bien mat|3 4 ngay)\b/],
    ['ex_contacted', /\b(nguoi yeu cu.*nhan|nhan tin hoi tham|quay lai|chia tay)\b/],
    ['unrequited_crush', /\b(don phuong|nguoi minh thich|thich mot ban|chua tung noi chuyen rieng)\b/],
    ['career_offer', /\b(offer|nhay viec|nghi viec|tang chuc|tang luong|cong viec moi|freelance)\b/],
    ['study_pressure', /\b(thi|dai hoc|ielts|hoc tap|nganh hoc|luan van|du hoc)\b/],
    ['friendship_drift', /\b(ban than|huy hen|day ra ria|tinh ban)\b/],
    ['family_pressure', /\b(bo me|gia dinh|ap luc gia dinh|khong ung ho)\b/],
    ['mixed_signals', /\b(quan tam|am ap|ru di an|nhung.*ne|chuyen chu de|khong ro)\b/],
    ['social_media_checking', /\b(xem story|tha tim|mo trang|unfollow|block)\b/],
    ['self_doubt', /\b(tu ti|so sai|khong du tot|so mat hinh anh|so bi tu choi)\b/],
    ['boundary_needed', /\b(ranh gioi|hoi thang|noi thang|dung lai|chon|quyet dinh)\b/],
  ];
  for (const [tag, rx] of rules) {
    if (rx.test(normClause)) tags.push(tag);
  }
  return tags;
}

function detectTopic(normAll: string): string {
  if (/\b(nguoi yeu cu|chia tay|quay lai)\b/.test(normAll)) return 'love';
  if (/\b(map mo|don phuong|nguoi minh thich|nguoi yeu|hen ho|tinh cam|yeu duong|tim hieu|xac dinh moi quan he|ep.*xac dinh)\b/.test(normAll)) {
    return 'love';
  }
  if (/\b(cong viec|cong ty|offer|sep|luong|nhay viec|nghi viec|freelance|du an|su nghiep)\b/.test(normAll)) {
    return 'career';
  }
  if (/\b(hoc tap|dai hoc|thi cu|ielts|nganh hoc|du hoc|tot nghiep|luan van)\b/.test(normAll)) {
    return 'study';
  }
  if (/\b(tai chinh|tien bac|tiet kiem|dau tu|no nan|kinh doanh)\b/.test(normAll)) {
    return 'finance';
  }
  if (/\b(bo me|gia dinh|ba me|anh chi em|nha chong|nha vo)\b/.test(normAll)) {
    return 'family';
  }
  if (/\b(ban than|tinh ban|nhom ban|dong nghiep than)\b/.test(normAll)) {
    return 'friendship';
  }
  if (/\b(phat trien ban than|dinh huong|mat phuong huong|chua lanh|can bang)\b/.test(normAll)) {
    return 'personal_growth';
  }
  return 'general';
}

function detectIntent(normAll: string): string {
  if (/\b(nhan tin sao|noi sao|tra loi sao|mo loi|viet tin|xin loi)\b/.test(normAll)) {
    return 'communication_guidance';
  }
  if (/\b(nen.*hay|tiep tuc hay dung|cho hay dung|o lai hay|nhan offer|nghi viec|quyet dinh)\b/.test(normAll)) {
    return 'decision_clarity';
  }
  if (/\b(co thich minh|nghi gi|cam thay gi|co tinh cam|co muon quay lai|co that long)\b/.test(normAll)) {
    return 'relationship_signal_check';
  }
  if (/\b(lam sao de|cach nao|vuot qua|dung vong lap|het met|bot lo)\b/.test(normAll)) {
    return 'emotional_coping';
  }
  return 'situation_reflection';
}

function extractCoreQuestion(rawText: string): string {
  const sentences = rawText
    .split(/[.!\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const questionSentences = sentences.filter(
    (s) => s.includes('?') || /\b(có nên|nên|làm sao|như thế nào|sao cho|có phải|hay là|co nen|nen|lam sao)\b/i.test(s)
  );
  if (questionSentences.length > 0) {
    return questionSentences[questionSentences.length - 1];
  }
  return sentences[sentences.length - 1] ?? rawText.trim();
}

function extractEmotions(normAll: string): string[] {
  const emotionMap: Array<[string, RegExp]> = [
    ['lo âu / căng thẳng', /\b(lo|lo lang|cang thang|bat an|hoi hop|so|hoang mang)\b/],
    ['mệt mỏi / cạn năng lượng', /\b(met|met moi|kiet suc|hao suc|nan|chan nan)\b/],
    ['hụt hẫng / tổn thương', /\b(hut hang|buon|ton thuong|day ra ria|co don|trong rong)\b/],
    ['áy náy / day dứt', /\b(ay nay|hoi han|day dut|co loi|xin loi)\b/],
    ['phân vân / giằng co', /\b(phan van|lung tung|roi|khong biet|giang co|mau thuan)\b/],
    ['hy vọng / mong đợi', /\b(hy vong|vui|mong|thich|am ap|dong long)\b/],
    ['tự ti / nghi ngờ bản thân', /\b(tu ti|ngai|suong|khong du tot|so mat mat)\b/],
  ];
  return emotionMap.filter(([, rx]) => rx.test(normAll)).map(([label]) => label);
}

/**
 * Local Smart Context Understanding Engine (FAST HYBRID path, 0 API calls).
 * Extracts structured facts, negations, timelines, entities, modalities,
 * contradictions, corrections, and decision shifts across turns.
 */
export function analyzeContextLocal(params: {
  question: string;
  history?: ConversationTurn[];
  followUpMessage?: string;
}): StructuredContextAnalysis {
  const combinedInput = params.followUpMessage
    ? `${params.question.trim()}\n${params.followUpMessage.trim()}`
    : params.question.trim();

  const activeText = params.followUpMessage?.trim() || params.question.trim();
  const normCombined = expandVietnameseSlang(normalizeVietnameseText(combinedInput));
  const normActive = expandVietnameseSlang(normalizeVietnameseText(activeText));

  const rawClauses = splitIntoClauses(combinedInput);
  let activeStoryIdx = 1;
  let currentEntity = 'primary_subject';

  const clauses: ExtractedClause[] = rawClauses.map((rawClause, idx) => {
    const normClause = expandVietnameseSlang(normalizeVietnameseText(rawClause));
    const detectedEntity = detectTargetEntity(normClause, currentEntity);
    if (
      detectedEntity !== currentEntity &&
      currentEntity !== 'primary_subject' &&
      detectedEntity !== 'primary_subject'
    ) {
      activeStoryIdx += 1;
    }
    currentEntity = detectedEntity;
    const subject = detectSubject(normClause);
    const { polarity, modality } = detectPolarityAndModality(normClause);

    return {
      id: `cl-${idx + 1}`,
      rawText: rawClause,
      normalizedText: normClause,
      subject,
      polarity,
      modality,
      storyId: `story-${activeStoryIdx}`,
      targetEntity: detectedEntity,
      timeMarkers: extractTimeMarkers(rawClause),
      factTags: extractFactTags(normClause),
    };
  });

  const confirmedFacts: string[] = [];
  const negatedEvents: string[] = [];
  const desires: string[] = [];
  const constraints: string[] = [];
  const assumptions: string[] = [];
  const unknowns: string[] = [];
  const contradictions: string[] = [];
  const corrections: string[] = [];
  const timelineMarkers: string[] = [];

  for (const cl of clauses) {
    for (const tm of cl.timeMarkers) {
      if (!timelineMarkers.includes(tm)) timelineMarkers.push(tm);
    }
    if (cl.modality === 'negated') {
      negatedEvents.push(cl.rawText);
    } else if (cl.modality === 'desire') {
      desires.push(cl.rawText);
    } else if (cl.modality === 'fear' || cl.modality === 'hypothetical') {
      assumptions.push(cl.rawText);
    } else if (cl.modality === 'unknown') {
      unknowns.push(cl.rawText);
    } else if (cl.modality === 'confirmed' || cl.modality === 'outdated' || cl.modality === 'reported_speech') {
      confirmedFacts.push(cl.rawText);
    }

    if (/\b(nhung|tuy nhien|mac du|nhung ma)\b/.test(cl.normalizedText)) {
      constraints.push(cl.rawText);
    }
    if (/\b(khoan da|hieu sai|hieu lech|ke thieu|dinh chinh|that ra|khong dung y|sua lai)\b/.test(cl.normalizedText)) {
      corrections.push(cl.rawText);
    }
  }

  // Detect internal contradiction (e.g., wanting closeness yet fearing/avoiding, or mixed signals)
  if (desires.length > 0 && (negatedEvents.length > 0 || assumptions.length > 0)) {
    contradictions.push(
      'Giằng co giữa mong muốn rõ ràng ở hiện tại và nỗi lo hoặc ranh giới tự đặt ra.'
    );
  }
  if (/\b(quan tam|am ap|noi chuyen moi toi|hop)\b/.test(normCombined) && /\b(ne|chuyen chu de|that thuong|thua dan|khong ro|chua xac dinh)\b/.test(normCombined)) {
    contradictions.push(
      'Mâu thuẫn giữa tín hiệu quan tâm ở bề mặt và sự thiếu cam kết/nhất quán trong hành động.'
    );
  }

  // Detect decision shift in follow-up or latest text
  let decisionShift: string | null = null;
  if (
    /\b(doi y|nghi ky lai|thoi minh quyet dinh|khong cho nua|quyet dinh dung|quyet dinh chon|chuyen huong)\b/.test(
      normActive
    )
  ) {
    decisionShift = activeText.slice(0, 180);
  }

  // Entities & Relations
  const entitySet = new Set<string>(['Người hỏi (Bạn)']);
  const entityRelations: EntityRelation[] = [];

  if (/\bnguoi yeu cu\b/.test(normCombined)) {
    entitySet.add('Người yêu cũ');
    entityRelations.push({
      subject: 'Người hỏi',
      relation: 'đã chia tay / có kết nối cũ',
      target: 'Người yêu cũ',
      status: 'ended',
    });
  }
  if (/\b(nguoi ay|anh ay|co ay|ban ay|nguoi ta|nguoi minh thich)\b/.test(normCombined)) {
    entitySet.add('Đối phương đang quan tâm');
    entityRelations.push({
      subject: 'Người hỏi',
      relation: /\bmap mo\b/.test(normCombined) ? 'tìm hiểu / mập mờ' : 'quan tâm / tương tác',
      target: 'Đối phương',
      status: /\b(thua dan|ne|chua xac dinh|that thuong)\b/.test(normCombined)
        ? 'uncertain'
        : 'active',
    });
  }
  if (/\b(ban than|nhom ban)\b/.test(normCombined)) {
    entitySet.add('Bạn thân');
    entityRelations.push({
      subject: 'Người hỏi',
      relation: 'tình bạn',
      target: 'Bạn thân',
      status: 'strained',
    });
  }
  if (/\b(bo me|gia dinh|ba me)\b/.test(normCombined)) {
    entitySet.add('Gia đình');
    entityRelations.push({
      subject: 'Người hỏi',
      relation: 'gia đình',
      target: 'Gia đình',
      status: 'strained',
    });
  }
  if (/\b(sep|cong ty|truong nhom|dong nghiep)\b/.test(normCombined)) {
    entitySet.add('Môi trường công việc / Sếp');
    entityRelations.push({
      subject: 'Người hỏi',
      relation: 'công việc',
      target: 'Công ty / Sếp',
      status: 'active',
    });
  }

  return {
    coreQuestion: extractCoreQuestion(activeText),
    intent: detectIntent(normActive),
    topic: detectTopic(normCombined),
    entities: Array.from(entitySet),
    entityRelations,
    confirmedFacts: confirmedFacts.slice(0, 8),
    timelineMarkers,
    desires: desires.slice(0, 5),
    constraints: constraints.slice(0, 5),
    emotions: extractEmotions(normCombined),
    negatedEvents: negatedEvents.slice(0, 5),
    assumptions: assumptions.slice(0, 5),
    unknowns: unknowns.slice(0, 5),
    contradictions,
    corrections,
    decisionShift,
    asksForMessageTemplate: /\b(nhan tin|noi sao|tra loi sao|mo loi|viet tin|xin loi|hoi thang)\b/.test(
      normActive
    ),
    asksAboutOthersInnerState: /\b(ho nghi gi|anh ay nghi gi|co ay nghi gi|ban ay co thich|nguoi ay co|ho co con|that long khong|tinh cam cua ho)\b/.test(
      normActive
    ),
    normalizedQuery: normCombined,
    clauses,
    extractionSource: 'local_nlp',
  };
}

/**
 * Knowledge Graph & Structural Spread Reasoning strictly bound to drawn cards.
 * Combines real Corpus Knowledge Graph edges (when loaded) with structural
 * Rider-Waite-Smith element/suit/orientation relationships.
 */
export function analyzeSpreadKnowledgeGraph(
  drawnCards: DrawnCard[],
  corpusEdges: KnowledgeGraphEdge[] = []
): SpreadGraphAnalysis {
  const drawnIdSet = new Set(drawnCards.map((c) => normalizeCardIdToHyphen(c.cardId)));
  const edges: KnowledgeGraphEdge[] = [];

  // 1. Include verified Corpus Knowledge Graph edges ONLY if BOTH endpoints are in drawnCards
  for (const edge of corpusEdges) {
    const fromNorm = normalizeCardIdToHyphen(edge.fromCardId);
    const toNorm = normalizeCardIdToHyphen(edge.toCardId);
    if (drawnIdSet.has(fromNorm) && drawnIdSet.has(toNorm) && fromNorm !== toNorm) {
      edges.push({ ...edge, fromCardId: fromNorm, toCardId: toNorm, source: 'corpus_kg' });
    }
  }

  // 2. Structural pairwise relationships across actually drawn cards
  const elementCounts = new Map<string, number>();
  let majorArcanaCount = 0;
  let reversedCount = 0;

  for (const drawn of drawnCards) {
    const card = TAROT_DECK_MAP[drawn.cardId];
    if (!card) continue;
    elementCounts.set(card.elementVi, (elementCounts.get(card.elementVi) ?? 0) + 1);
    if (card.suit === 'major') majorArcanaCount += 1;
    if (drawn.orientation === 'reversed') reversedCount += 1;
  }

  for (let i = 0; i < drawnCards.length; i += 1) {
    for (let j = i + 1; j < drawnCards.length; j += 1) {
      const a = drawnCards[i];
      const b = drawnCards[j];
      const cardA = TAROT_DECK_MAP[a.cardId];
      const cardB = TAROT_DECK_MAP[b.cardId];
      if (!cardA || !cardB) continue;

      // Avoid duplicating an existing corpus KG edge for this pair
      const hasKgEdge = edges.some(
        (e) =>
          (e.fromCardId === a.cardId && e.toCardId === b.cardId) ||
          (e.fromCardId === b.cardId && e.toCardId === a.cardId)
      );
      if (hasKgEdge) continue;

      if (a.orientation !== b.orientation) {
        edges.push({
          fromCardId: a.cardId,
          toCardId: b.cardId,
          relationType: 'contrasting',
          labelVi: `Lực kéo ngược chiều giữa ${cardA.nameVi} (${a.orientation === 'upright' ? 'xuôi' : 'ngược'}) và ${cardB.nameVi} (${b.orientation === 'upright' ? 'xuôi' : 'ngược'})`,
          source: 'structural_spread',
        });
      } else if (cardA.suit === cardB.suit && cardA.suit !== 'major') {
        edges.push({
          fromCardId: a.cardId,
          toCardId: b.cardId,
          relationType: 'reinforcing',
          labelVi: `Cộng hưởng cùng bộ ${cardA.elementVi}: ${cardA.nameVi} khuếch đại chủ đề của ${cardB.nameVi}`,
          source: 'structural_spread',
        });
      } else if (
        (cardA.suit === 'cups' && cardB.suit === 'swords') ||
        (cardA.suit === 'swords' && cardB.suit === 'cups')
      ) {
        edges.push({
          fromCardId: a.cardId,
          toCardId: b.cardId,
          relationType: 'contrasting',
          labelVi: `Đối thoại giữa cảm xúc (Cups) và lý trí/ranh giới (Swords): ${cardA.nameVi} ↔ ${cardB.nameVi}`,
          source: 'structural_spread',
        });
      } else if (
        (cardA.suit === 'wands' && cardB.suit === 'pentacles') ||
        (cardA.suit === 'pentacles' && cardB.suit === 'wands')
      ) {
        edges.push({
          fromCardId: a.cardId,
          toCardId: b.cardId,
          relationType: 'complementary',
          labelVi: `Bổ trợ giữa động lực hành động (Wands) và nền tảng thực tế (Pentacles): ${cardA.nameVi} + ${cardB.nameVi}`,
          source: 'structural_spread',
        });
      }
    }
  }

  const first = drawnCards[0];
  const last = drawnCards[drawnCards.length - 1];
  const firstCard = first ? TAROT_DECK_MAP[first.cardId] : undefined;
  const lastCard = last ? TAROT_DECK_MAP[last.cardId] : undefined;

  const pastToPresentShift =
    drawnCards.length >= 2 && firstCard && lastCard
      ? `Chuyển dịch trục từ "${first.positionLabel}" (${firstCard.nameVi} — ${first.orientation === 'upright' ? 'xuôi' : 'ngược'}) sang "${last.positionLabel}" (${lastCard.nameVi} — ${last.orientation === 'upright' ? 'xuôi' : 'ngược'}).`
      : null;

  const hasWandsOrMajorAction = drawnCards.some((d) => {
    const c = TAROT_DECK_MAP[d.cardId];
    return c?.suit === 'wands' || d.cardId === 'major-07' || d.cardId === 'major-01';
  });
  const hasBlockingCard = drawnCards.some(
    (d) =>
      d.orientation === 'reversed' ||
      d.cardId === 'swords-08' ||
      d.cardId === 'major-12' ||
      d.cardId === 'swords-02'
  );

  const desireVsActionConflict =
    hasWandsOrMajorAction && hasBlockingCard
      ? 'Xuất hiện xung đột giữa mong muốn chủ động tiến tới và phản xạ chần chừ/tự giữ lại.'
      : null;

  const hasCups = drawnCards.some((d) => TAROT_DECK_MAP[d.cardId]?.suit === 'cups');
  const hasSwords = drawnCards.some((d) => TAROT_DECK_MAP[d.cardId]?.suit === 'swords');
  const emotionVsDecisionGap =
    hasCups && hasSwords
      ? 'Cần tách bạch phần cảm xúc mong đợi (Cups) khỏi tiêu chí quyết định tỉnh táo (Swords).'
      : null;

  const dominantElements = Array.from(elementCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([el, count]) => `${el} (${count})`);

  return {
    edges: edges.slice(0, 8),
    pastToPresentShift,
    desireVsActionConflict,
    emotionVsDecisionGap,
    dominantElements,
    majorArcanaCount,
    reversedCount,
  };
}

/**
 * Selects grounded Psychological Intelligence 2.0 principles & nuanced distinctions
 * matched strictly to actual context signals (zero Barnum effect / ungrounded labels).
 */
export function selectPsychologicalReasoningFrames(
  context: StructuredContextAnalysis,
  graph: SpreadGraphAnalysis
): PsychologicalFrame[] {
  const frames: PsychologicalFrame[] = [];
  const norm = context.normalizedQuery;

  // Always include Emotional Validation & Personal Agency grounded to the user's real agency
  frames.push({
    principle: 'Emotional Validation & Granularity',
    distinctionVi: 'Gọi đúng sắc thái cảm xúc đang hiện hữu mà không phóng đại hay áp đặt nhãn tâm lý.',
    rationaleVi:
      context.emotions.length > 0
        ? `Cảm xúc thể hiện rõ từ lời kể: ${context.emotions.join(', ')}.`
        : 'Tôn trọng nhịp cảm xúc trung tính và nhu cầu nhìn rõ hoàn cảnh.',
  });

  if (/\b(nguoi yeu cu|chia tay|quay lai)\b/.test(norm)) {
    frames.push({
      principle: 'Cognitive Reframing',
      distinctionVi: 'Nhớ một người và thói quen cũ vs. thực sự muốn xây dựng lại mối quan hệ ở hiện tại.',
      rationaleVi: 'Bối cảnh liên quan đến người cũ và ký ức đã qua.',
    });
  }

  if (/\b(khen|cong nhan|gioi|tu ti|nguong mo)\b/.test(norm)) {
    frames.push({
      principle: 'Human Needs Detection',
      distinctionVi: 'Thích chính con người họ vs. thích cảm giác được họ công nhận giá trị của mình.',
      rationaleVi: 'Có tín hiệu tìm kiếm sự ghi nhận hoặc tự so sánh trong lời kể.',
    });
  }

  if (/\b(map mo|chua xac dinh|quan tam|ne|chuyen chu de|that thuong|thua dan)\b/.test(norm)) {
    frames.push({
      principle: 'Reality Testing & Narrative Psychology',
      distinctionVi: 'Được quan tâm ở mức trò chuyện vs. được lựa chọn rõ ràng bằng hành động nhất quán.',
      rationaleVi: 'Có khoảng cách giữa sự ấm áp nhất thời và cam kết thực tế.',
    });
  }

  if (context.intent === 'decision_clarity' || graph.desireVsActionConflict) {
    frames.push({
      principle: 'Decision Conflict & Personal Agency',
      distinctionVi: 'Kiên nhẫn có mốc kiểm chứng vs. trì hoãn vì ngại đối diện kết quả không như ý.',
      rationaleVi: 'Câu hỏi đặt ra trục chọn lựa giữa chờ đợi/ở lại và hành động/rời đi.',
    });
  }

  if (context.asksAboutOthersInnerState || context.unknowns.length > 0) {
    frames.push({
      principle: 'Uncertainty Management',
      distinctionVi: 'Muốn có câu trả lời trung thực vs. muốn được trấn an tạm thời trước điều chưa chắc chắn.',
      rationaleVi: 'Có vùng thông tin chưa biết về suy nghĩ hoặc quyết định của người khác.',
    });
  }

  if (graph.emotionVsDecisionGap) {
    frames.push({
      principle: 'Symbolic Reflection',
      distinctionVi: 'Hy vọng vào kịch bản mình mong vs. bằng chứng hành động đã thực sự diễn ra.',
      rationaleVi: graph.emotionVsDecisionGap,
    });
  }

  return frames.slice(0, 5);
}
