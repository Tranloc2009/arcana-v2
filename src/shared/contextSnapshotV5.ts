import { analyzeContextLocal, normalizeVietnameseText } from './contextEngine';
import { expandVietnameseColloquialForIntent } from './intentRouter4';
import type {
  ConversationTurn,
  IntentAnalysis4,
  RelationshipEntityState,
  StructuredContextAnalysis,
} from './types';

export interface EntityReferenceV5 {
  id: string;
  roleVi: string;
  relationshipState: RelationshipEntityState;
  mentionCount: number;
  isNegatedTarget: boolean;
}

export interface TimelineEventV5 {
  marker: string;
  tense: 'past' | 'present' | 'future';
  entity: string;
  eventText: string;
}

export interface ContextSnapshotV5 {
  version: '5.0';
  confirmedFacts: string[];
  reportedStatements: string[];
  unknownFacts: string[];
  negatedFacts: string[];
  currentDecisions: string[];
  previousDecisions: string[];
  supersededFacts: string[];
  userGoal: string;
  answerRequirements: string[];
  entityReferences: EntityReferenceV5[];
  timeline: TimelineEventV5[];
  vietnamesePhrasesMatched: string[];
  summaryBlockVi: string;
}

/**
 * Trie-based longest-valid-match Vietnamese phrase & colloquialism detector.
 * Supports diacritics, no-diacritics, teen code, Southern colloquialisms, and common misspellings.
 */
interface TrieNode {
  children: Map<string, TrieNode>;
  value?: string;
}

const VIETNAMESE_PHRASE_LEXICON: Record<string, string> = {
  // Southern slang & everyday Vietnamese
  'tui': 'mình',
  'ba ay': 'cô ấy',
  'ong ay': 'anh ấy',
  'hong co': 'không có',
  'khong co': 'không có',
  'khum co': 'không có',
  'dzay': 'vậy',
  'thiet long': 'thật lòng',
  'that long': 'thật lòng',
  'mac cong': 'mất công',
  'qua troi': 'rất nhiều',
  'het suc': 'hết sức',
  'nan chi': 'nản chí',
  'bo tay': 'bế tắc',
  // Relationship & dating phrases (longest match priority!)
  'nguoi yeu tuong lai': 'unmet_future_partner',
  'nua kia tuong lai': 'unmet_future_partner',
  'ban doi tuong lai': 'unmet_future_partner',
  'nguoi moi quen': 'new_person_present',
  'nguoi moi dang nhan tin': 'new_person_talking',
  'nguoi moi dang noi chuyen': 'new_person_talking',
  'dang tim hieu': 'getting_to_know',
  'moi quan he chua chinh thuc': 'unofficial_relationship',
  'tren tinh ban duoi tinh yeu': 'unofficial_relationship',
  'thich don phuong': 'unrequited_love',
  'tung thich nhung chua yeu': 'past_unrequited_crush',
  'chua chinh thuc yeu': 'never_officially_dated',
  'nguoi yeu cu': 'actual_ex_partner',
  'nguoi yeu hien tai': 'current_partner',
  'khong muon quay lai': 'negated_reconciliation',
  'da dung theo duoi': 'stopped_pursuing',
  'bat den xanh': 'mixed_or_flirt_signal',
  'tha thinh': 'flirting_attention',
  'da xem khong tra loi': 'seen_no_reply',
  'im lang bien mat': 'ghosting_silence',
  // Study / career / decisions
  'da thi truot': 'past_exam_failure',
  'so minh se thi truot': 'fear_future_exam_failure',
  'nhay viec': 'career_transition',
  'nghi viec': 'career_exit_consideration',
  'ap luc gia dinh': 'family_expectation_pressure',
  'mat phuong huong': 'personal_direction_loss',
  'dinh chinh lai': 'user_fact_correction',
  'khong phai nhu vay': 'user_fact_correction',
};

class PhraseTrie {
  private readonly root: TrieNode = { children: new Map() };

  constructor(lexicon: Record<string, string>) {
    for (const [phrase, tag] of Object.entries(lexicon)) {
      const tokens = normalizeVietnameseText(phrase).split(' ').filter(Boolean);
      let node = this.root;
      for (const tok of tokens) {
        let next = node.children.get(tok);
        if (!next) {
          next = { children: new Map() };
          node.children.set(tok, next);
        }
        node = next;
      }
      node.value = tag;
    }
  }

  /** Longest valid match scan over tokenized normalized Vietnamese text */
  matchLongest(text: string): Array<{ phrase: string; tag: string }> {
    const tokens = expandVietnameseColloquialForIntent(text).split(' ').filter(Boolean);
    const results: Array<{ phrase: string; tag: string }> = [];
    let i = 0;
    while (i < tokens.length) {
      let node: TrieNode | undefined = this.root;
      let bestLen = 0;
      let bestTag: string | undefined;
      for (let j = i; j < tokens.length; j += 1) {
        node = node.children.get(tokens[j]);
        if (!node) break;
        if (node.value) {
          bestLen = j - i + 1;
          bestTag = node.value;
        }
      }
      if (bestLen > 0 && bestTag) {
        results.push({
          phrase: tokens.slice(i, i + bestLen).join(' '),
          tag: bestTag,
        });
        i += bestLen;
      } else {
        i += 1;
      }
    }
    return results;
  }
}

const PHRASE_TRIE = new PhraseTrie(VIETNAMESE_PHRASE_LEXICON);

export function matchVietnamesePhrasesLongest(text: string): Array<{ phrase: string; tag: string }> {
  return PHRASE_TRIE.matchLongest(text);
}

function inferTense(marker: string, normClause: string): 'past' | 'present' | 'future' {
  const m = normalizeVietnameseText(marker);
  if (
    /(?:truoc|hom qua|toi qua|nam ngoai|thang truoc|tuan truoc|da |tung )/.test(m) ||
    /\b(?:truoc day|da tung|tung |da chia tay|da thi truot|da dung|hoi truoc|nam ngoai)\b/.test(
      normClause
    )
  ) {
    return 'past';
  }
  if (
    /(?:sap toi|tuong lai|tuan sau|thang sau|nam sau|cuoi nam)/.test(m) ||
    /\b(?:sap toi|tuong lai|se |khi nao|bao gio|thang sau|tuan sau|nam sau)\b/.test(normClause)
  ) {
    return 'future';
  }
  return 'present';
}

/**
 * Builds the canonical V5 Context Snapshot BEFORE every reading or follow-up turn.
 * Separates confirmed facts, reported statements, unknown facts, negated facts,
 * current vs previous decisions, superseded facts (on corrections), entities, and timeline.
 */
export function buildContextSnapshotV5(params: {
  question: string;
  history?: ConversationTurn[];
  followUpMessage?: string;
  context?: StructuredContextAnalysis;
  intent?: IntentAnalysis4;
}): ContextSnapshotV5 {
  const ctx =
    params.context ??
    analyzeContextLocal({
      question: params.question,
      history: params.history,
      followUpMessage: params.followUpMessage,
    });

  const activeText = params.followUpMessage
    ? `${params.question}\n${params.followUpMessage}`
    : params.question;
  const matchedPhrases = matchVietnamesePhrasesLongest(activeText);

  const confirmedFacts: string[] = [...ctx.confirmedFacts];
  const reportedStatements: string[] = [];
  const negatedFacts: string[] = [...ctx.negatedEvents];
  const currentDecisions: string[] = [];
  const previousDecisions: string[] = [];
  const supersededFacts: string[] = [];
  const timeline: TimelineEventV5[] = [];

  for (const cl of ctx.clauses) {
    const norm = expandVietnameseColloquialForIntent(cl.rawText);

    if (cl.modality === 'reported_speech') {
      if (!reportedStatements.includes(cl.rawText)) {
        reportedStatements.push(cl.rawText);
      }
    }

    if (cl.polarity === 'negative' || cl.modality === 'negated') {
      if (!negatedFacts.includes(cl.rawText)) {
        negatedFacts.push(cl.rawText);
      }
    }

    // Track previous vs current decisions & superseded facts
    if (
      /\b(?:truoc day.*dinh|luc truoc.*muon|ban dau.*nghi|tung muon|truoc day.*thich|da tung muon)\b/.test(
        norm
      )
    ) {
      previousDecisions.push(cl.rawText);
      supersededFacts.push(`Trạng thái cũ (đã thay đổi): ${cl.rawText}`);
    } else if (
      /\b(?:bay gio.*quyet dinh|hien tai.*quyet dinh|da dung|khong muon quay lai|da chon|quyet dinh|muon tap trung|se khong)\b/.test(
        norm
      )
    ) {
      currentDecisions.push(cl.rawText);
    }

    // Link every temporal marker directly to its clause event & target entity
    for (const marker of cl.timeMarkers) {
      timeline.push({
        marker,
        tense: inferTense(marker, norm),
        entity: cl.targetEntity,
        eventText: cl.rawText,
      });
    }
  }

  // Corrections explicitly supersede prior assumptions from earlier turns
  for (const corr of ctx.corrections) {
    supersededFacts.push(`Đính chính ưu tiên thay thế giả định cũ: ${corr}`);
  }
  if (params.intent?.decisionsMade?.length) {
    for (const d of params.intent.decisionsMade) {
      if (!currentDecisions.includes(d)) currentDecisions.push(d);
    }
  }

  // Build entity reference graph with role & mention counts
  const entityCounts = new Map<string, { count: number; negated: boolean }>();
  for (const cl of ctx.clauses) {
    const prev = entityCounts.get(cl.targetEntity) ?? { count: 0, negated: false };
    prev.count += 1;
    if (cl.polarity === 'negative' || cl.modality === 'negated') {
      prev.negated = true;
    }
    entityCounts.set(cl.targetEntity, prev);
  }

  const roleLabels: Record<string, string> = {
    ex_partner: 'Người yêu cũ thực sự',
    new_person: 'Người mới đã xuất hiện / đang tìm hiểu',
    romantic_target: 'Đối tượng tình cảm / crush',
    friend: 'Bạn bè',
    family: 'Gia đình',
    workplace: 'Công việc / đồng nghiệp / sếp',
    self: 'Bản thân người hỏi',
  };

  const entityReferences: EntityReferenceV5[] = Array.from(entityCounts.entries()).map(
    ([id, info]) => ({
      id,
      roleVi: roleLabels[id] ?? id,
      relationshipState:
        id === 'new_person'
          ? params.intent?.relationshipState ?? 'new_person_present'
          : id === 'ex_partner'
            ? params.intent?.neverLabelAsExPartner
              ? 'past_unrequited_crush'
              : 'actual_ex_partner'
            : params.intent?.relationshipState ?? 'none',
      mentionCount: info.count,
      isNegatedTarget: info.negated,
    })
  );

  const unknownFacts = Array.from(
    new Set([
      ...(ctx.unknowns ?? []),
      ...(params.intent?.unknowns ?? []),
    ])
  ).slice(0, 6);

  const answerRequirements = (params.intent?.answerRequirements ?? []).map((r) => r.labelVi);
  const userGoal = params.followUpMessage?.trim() || ctx.coreQuestion || params.question.trim();

  const summaryLines = [
    `- Mục tiêu câu hỏi: ${userGoal}`,
    params.intent?.relationshipState && params.intent.relationshipState !== 'none'
      ? `- Trạng thái quan hệ xác định: ${params.intent.relationshipStateLabelVi}`
      : '',
    confirmedFacts.length > 0
      ? `- Dữ kiện xác nhận: ${confirmedFacts.slice(0, 6).join(' | ')}`
      : '',
    reportedStatements.length > 0
      ? `- Lời người khác thuật lại (chưa kiểm chứng tuyệt đối): ${reportedStatements.slice(0, 3).join(' | ')}`
      : '',
    negatedFacts.length > 0
      ? `- Dữ kiện PHỦ ĐỊNH (tuyệt đối không đảo nghĩa): ${negatedFacts.slice(0, 4).join(' | ')}`
      : '',
    currentDecisions.length > 0
      ? `- Quyết định hiện tại: ${currentDecisions.slice(0, 3).join(' | ')}`
      : '',
    previousDecisions.length > 0
      ? `- Quyết định trước đây (đã qua): ${previousDecisions.slice(0, 2).join(' | ')}`
      : '',
    supersededFacts.length > 0
      ? `- Thông tin đính chính / thay thế giả định cũ: ${supersededFacts.slice(0, 3).join(' | ')}`
      : '',
    timeline.length > 0
      ? `- Dòng thời gian gắn sự kiện: ${timeline
          .slice(0, 4)
          .map((t) => `[${t.tense}:${t.marker}] ${t.eventText}`)
          .join(' ; ')}`
      : '',
    unknownFacts.length > 0
      ? `- Điều chưa biết (giữ trung thực, không suy diễn): ${unknownFacts.slice(0, 3).join(' | ')}`
      : '',
  ].filter(Boolean);

  return {
    version: '5.0',
    confirmedFacts: confirmedFacts.slice(0, 8),
    reportedStatements: reportedStatements.slice(0, 5),
    unknownFacts,
    negatedFacts: negatedFacts.slice(0, 6),
    currentDecisions: currentDecisions.slice(0, 5),
    previousDecisions: previousDecisions.slice(0, 4),
    supersededFacts: supersededFacts.slice(0, 5),
    userGoal,
    answerRequirements,
    entityReferences,
    timeline: timeline.slice(0, 8),
    vietnamesePhrasesMatched: Array.from(
      new Set(matchedPhrases.map((m) => `${m.phrase}=>${m.tag}`))
    ),
    summaryBlockVi: summaryLines.join('\n'),
  };
}
