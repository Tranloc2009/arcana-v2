import { analyzeContextLocal, normalizeVietnameseText } from '../contextEngine';
import { analyzeIntent4 } from '../intentRouter4';
import type { ConversationTurn, DrawnCard } from '../types';
import type {
  ClauseModalityV7,
  DeepClauseV7,
  DeepContextV7,
  EntityKindV7,
  ExplicitUserConstraintV7,
  TenseV7,
} from './types';

/**
 * First-party original Vietnamese Gen Z / teencode / Southern slang / abbreviation normalization map.
 * Preserves original text separately so diacritics, nuance, and evidence spans are NEVER destroyed.
 * Zero entries copied from non-commercial corpora (ViLexNorm / ViGoEmotions).
 */
const VIETNAMESE_SLANG_V7: Record<string, string> = {
  tui: 'minh',
  mik: 'minh',
  mk: 'minh',
  t: 'toi',
  m: 'minh',
  e: 'em',
  em: 'em',
  a: 'anh',
  ny: 'nguoi yeu',
  ngiu: 'nguoi yeu',
  nycu: 'nguoi yeu cu',
  nycuu: 'nguoi yeu cu',
  nyc: 'nguoi yeu cu',
  ex: 'nguoi yeu cu',
  cr: 'crush',
  ngta: 'nguoi ta',
  ng: 'nguoi',
  mqh: 'moi quan he',
  nt: 'nhan tin',
  ntin: 'nhan tin',
  ib: 'nhan tin',
  inbox: 'nhan tin',
  rep: 'tra loi tin nhan',
  tl: 'tra loi',
  seen: 'da xem khong tra loi',
  ko: 'khong',
  k: 'khong',
  k0: 'khong',
  kh: 'khong',
  khum: 'khong',
  hok: 'khong',
  hong: 'khong',
  hongco: 'khong co',
  dc: 'duoc',
  dk: 'duoc',
  đc: 'duoc',
  r: 'roi',
  rui: 'roi',
  nx: 'nua',
  nua: 'nua',
  cx: 'cung',
  bth: 'binh thuong',
  thik: 'thich',
  thick: 'thich',
  thichh: 'thich',
  iu: 'yeu',
  qtam: 'quan tam',
  ctay: 'chia tay',
  qlai: 'quay lai',
  tc: 'tinh cam',
  tn: 'tin nhan',
  vs: 'voi',
  j: 'gi',
  lm: 'lam',
  ik: 'di',
  thui: 'thoi',
  dzay: 'vay',
  vay: 'vay',
  z: 'vay',
  cty: 'cong ty',
  cv: 'cong viec',
  cviec: 'cong viec',
  gd: 'gia dinh',
  bme: 'bo me',
  mn: 'moi nguoi',
  dh: 'dai hoc',
  kq: 'ket qua',
  hsg: 'hoc sinh gioi',
  bn: 'bao nhieu',
  ms: 'moi',
  dg: 'dang',
  đg: 'dang',
  trc: 'truoc',
  hnay: 'hom nay',
  hqua: 'hom qua',
  tcam: 'tinh cam',
  nc: 'noi chuyen',
  nch: 'noi chuyen',
  kb: 'ket ban',
  fl: 'theo doi',
  unfl: 'bo theo doi',
  trap: 'map mo thieu chan thanh',
  ghost: 'im lang bien mat',
};

const NEGATION_TOKENS = new Set([
  'khong',
  'chua',
  'chang',
  'dung',
  'thoi',
  'het',
  'cha',
  'deu khong',
]);

const TIME_MARKER_RX =
  /(?:\b\d+\s*(?:ngay|tuan|thang|nam|gio|tieng)\b|\b(?:dao nay|gan day|hom qua|toi qua|sang nay|hom nay|ngay mai|tuan truoc|tuan nay|tuan sau|thang truoc|thang nay|thang sau|nam ngoai|nam nay|nam sau|truoc day|luc truoc|ban dau|bay gio|hien tai|sap toi|tuong lai|cuoi nam|may hom nay|may tuan nay|may thang nay)\b)/g;

const DURATION_RX = /\b\d+\s*(?:ngày|tuần|tháng|năm|ngay|tuan|thang|nam)\b/giu;

const SARCASM_MARKERS_RX = [
  /\b(gioi qua ha|tuyet voi qua ha|vui ghê ha|quan tam qua troi luon|tu te qua ha|chac yeu lam nhi)\b/,
  /\b(ha ha|haha|kaka)\s*(?:chac|dung la|nhi)\b/,
  /(?:chắc|chac)\s+(?:quan tâm|quan tam|yêu|yeu|nhớ|nho)\s+(?:lắm|lam)\s+(?:nhỉ|nhi|ha)\b/i,
];

function expandDiacriticPronouns(raw: string): { text: string; replacements: Array<{ from: string; to: string }> } {
  const replacements: Array<{ from: string; to: string }> = [];
  let out = raw.normalize('NFC');
  const rules: Array<[RegExp, string, string]> = [
    [/(^|[^\p{L}])ẻm(?=$|[^\p{L}])/giu, '$1co ay', 'ẻm'],
    [/(^|[^\p{L}])ảnh(?=$|[^\p{L}])/giu, '$1anh ay', 'ảnh'],
    [/(^|[^\p{L}])bả(?=$|[^\p{L}])/giu, '$1co ay', 'bả'],
    [/(^|[^\p{L}])ổng(?=$|[^\p{L}])/giu, '$1anh ay', 'ổng'],
  ];
  for (const [rx, rep, label] of rules) {
    if (rx.test(out)) {
      replacements.push({ from: label, to: rep.replace('$1', '') });
      out = out.replace(rx, rep);
    }
  }
  return { text: out, replacements };
}

export function normalizeAndExpandVietnameseV7(raw: string): {
  normalizedText: string;
  expandedText: string;
  slangApplied: Array<{ from: string; to: string }>;
} {
  const { text: pronounSafe, replacements } = expandDiacriticPronouns(raw);
  const normalizedText = normalizeVietnameseText(pronounSafe);
  const tokens = normalizedText.split(/\s+/).filter(Boolean);
  const expandedTokens: string[] = [];

  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    if (Object.prototype.hasOwnProperty.call(VIETNAMESE_SLANG_V7, tok)) {
      const mapped = VIETNAMESE_SLANG_V7[tok];
      if (mapped !== tok) {
        replacements.push({ from: tok, to: mapped });
      }
      expandedTokens.push(mapped);
    } else {
      expandedTokens.push(tok);
    }
  }

  return {
    normalizedText,
    expandedText: expandedTokens.join(' ').replace(/\s+/g, ' ').trim(),
    slangApplied: replacements,
  };
}

function splitDeepClauses(text: string): string[] {
  const normalizedBreaks = text
    .normalize('NFC')
    .replace(/\r\n/g, '\n')
    .trim();
  if (!normalizedBreaks) return [];

  const primary = normalizedBreaks
    .split(/(?<=[.!?])\s+|\n+|(?:\s*[,;]\s+(?=(?:nhưng|nhung|mà|ma|thì|thi|dạo này|dao nay|gần đây|gan day|bây giờ|bay gio|giờ|gio|hiện tại|hien tai|tuy nhiên|tuy nhien|còn|con|xong|rồi|roi|không|khong)\b))/iu)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  // Secondary split for long run-on Vietnamese sentences joined by "mà", "thì", "nhưng"
  const refined: string[] = [];
  for (const seg of primary) {
    if (seg.length > 52) {
      const sub = seg
        .split(/\s+(?=(?:nhưng|nhung|mà chưa|ma chua|mà giờ|ma gio|thì (?:ẻm|ảnh|bả|ổng|họ|người ấy|anh ấy|cô ấy|bạn ấy|người ta)|dạo này|dao nay|nhung ma)\b)/iu)
        .map((s) => s.trim())
        .filter((s) => s.length >= 2);
      refined.push(...sub);
    } else {
      refined.push(seg);
    }
  }
  return refined;
}

function detectEntityKindsInClause(expanded: string): EntityKindV7[] {
  const kinds = new Set<EntityKindV7>();
  if (/\b(toi|minh|em|tui)\b/.test(expanded)) kinds.add('user');
  if (/\b(nguoi yeu tuong lai|nua kia tuong lai|ban doi tuong lai|nguoi se xuat hien trong tuong lai|nguoi se ket hon)\b/.test(expanded)) {
    kinds.add('future_partner_symbolic');
  }
  if (/\b(nguoi yeu cu|tinh cu|ban trai cu|ban gai cu|nguoi cu)\b/.test(expanded)) {
    kinds.add('ex_partner');
  }
  if (
    /\b(nguoi yeu hien tai|ban trai|ban gai|vo chong|vo toi|chong toi|yeu nhau)\b/.test(expanded) &&
    !/\b(chua|khong|tung).*(yeu nhau|chinh thuc|la nguoi yeu)\b/.test(expanded)
  ) {
    kinds.add('current_partner');
  } else if (
    /\bnguoi yeu\b/.test(expanded) &&
    !/\b(nguoi yeu cu|nguoi yeu tuong lai|chua tung la nguoi yeu|khong phai nguoi yeu)\b/.test(expanded)
  ) {
    kinds.add('current_partner');
  }
  if (/\b(nguoi moi|moi quen|nguoi moi quen|nguoi moi dang)\b/.test(expanded)) {
    kinds.add('new_person');
  }
  const hasRomanticCue = /\b(crush|thich|yeu|thuong|to tinh|hen ho|nhan tin|ru di|tha thinh|map mo|quan tam|lanh nhat|chu dong)\b/.test(expanded);
  if (
    /\b(crush|thich don phuong|thuong don phuong|chua to tinh|chua dam noi|thich (?:co ay|anh ay|ban ay|ban do|nguoi ay|nguoi ta|ho))\b/.test(expanded) ||
    (hasRomanticCue && /\b(co ay|anh ay|ban ay|ban do|nguoi ay|ho)\b/.test(expanded) && !kinds.has('ex_partner') && !kinds.has('current_partner') && !kinds.has('new_person'))
  ) {
    kinds.add('crush');
  }
  if (/\b(ban than|ban be|nhom ban|ban cung lop|ban cung phong|dong trang lua)\b/.test(expanded)) {
    kinds.add('friend');
  }
  if (/\b(nguoi thu ba|nguoi khac|nguoi kia|co gai kia|chang trai kia)\b/.test(expanded)) {
    kinds.add('third_party');
  }
  if (/\b(gia dinh|bo me|ba me|cha me|me toi|bo toi|me minh|bo minh|anh trai|chi gai|em gai|em trai|nguoi nha)\b/.test(expanded)) {
    kinds.add('family');
  }
  if (/\b(dong nghiep|sep|quan ly|cong ty|doi nhom)\b/.test(expanded)) {
    kinds.add('colleague');
  }
  return Array.from(kinds);
}

function detectTense(expanded: string, modality: ClauseModalityV7): TenseV7 {
  if (modality === 'hypothetical') return 'hypothetical';
  if (/\b(se|sap toi|tuong lai|thang sau|tuan sau|nam sau|khi nao|bao gio|sap thi)\b/.test(expanded)) {
    return 'future';
  }
  if (
    /\b(truoc day|luc truoc|ban dau|hom qua|toi qua|tuan truoc|thang truoc|nam ngoai|da tung|tung|da chia tay|da thi truot|da dung|chua to tinh|chua tung|7 thang|nhieu thang)\b/.test(
      expanded
    ) &&
    !/\b(dao nay|gan day|bay gio|hien tai|hom nay|vua)\b/.test(expanded)
  ) {
    return 'past';
  }
  return 'present';
}

function detectNegatedTerms(expanded: string): string[] {
  const words = expanded.split(/\s+/).filter(Boolean);
  const negated: string[] = [];
  for (let i = 0; i < words.length; i += 1) {
    if (NEGATION_TOKENS.has(words[i])) {
      const span = words.slice(i, Math.min(words.length, i + 5)).join(' ');
      negated.push(span);
    }
  }
  return negated;
}

function detectModality(original: string, expanded: string, isNegated: boolean): ClauseModalityV7 {
  if (/\b(khong phai|dinh chinh|y toi la|y minh la|noi nham|sua lai|that ra la|chu khong phai)\b/.test(expanded)) {
    return 'correction';
  }
  if (SARCASM_MARKERS_RX.some((rx) => rx.test(expanded) || rx.test(original))) {
    return 'sarcasm_suspected';
  }
  if (/^(?:neu|gia su|nho nhu|lo nhu|lo ma|lieu)\b/.test(expanded) || /\b(neu nhu|gia su rang|so minh se|lo minh se)\b/.test(expanded)) {
    return 'hypothetical';
  }
  if (/\b(ho noi|anh ay noi|co ay noi|nguoi ay noi|ban ay noi|me noi|bo noi|nghe noi|bao la|noi rang|nhan la)\b/.test(expanded)) {
    return 'reported_speech';
  }
  if (/\b(khong biet|tu hoi|phan van|thac mac|lieu co|co phai la|co nen)\b/.test(expanded) && !original.trim().endsWith('?')) {
    return 'indirect_question';
  }
  if (/\b(muon|mong|hy vong|uoc|du dinh|dinh se)\b/.test(expanded) && !isNegated) {
    return 'desire_or_goal';
  }
  if (isNegated) return 'negated_fact';
  return 'confirmed_fact';
}

function detectExplicitConstraints(expanded: string): ExplicitUserConstraintV7[] {
  const constraints = new Set<ExplicitUserConstraintV7>();
  if (/\b(khong can loi khuyen|dung khuyen|khong muon loi khuyen|chi muon tam su|chi can lang nghe|dung day doi)\b/.test(expanded)) {
    constraints.add('no_advice');
  }
  if (/\b(khong can chua lanh|dung noi chua lanh|khong muon nghe chua lanh|khong can hoan thien ban than|khong muon loi khuyen chua lanh)\b/.test(expanded)) {
    constraints.add('no_healing_lecture');
  }
  if (/\b(chi muon tam su|chi muon noi ra|chi muon duoc lang nghe|tam su thoi)\b/.test(expanded)) {
    constraints.add('only_listen');
  }
  if (/\b(phan tich tinh cach|tinh cach nguoi yeu tuong lai|hinh mau nguoi yeu tuong lai|nguoi yeu tuong lai nhu the nao)\b/.test(expanded)) {
    constraints.add('focus_future_partner_traits');
  }
  if (/\b(ban than can thay doi gi|minh can thay doi gi|can cai thien gi de gap|tu hoan thien)\b/.test(expanded)) {
    constraints.add('focus_self_growth');
  }
  if (/\b(nguoi moi chu khong phai nguoi cu|khong phai nguoi yeu cu|la nguoi moi)\b/.test(expanded)) {
    constraints.add('focus_new_person_not_ex');
  }
  if (/\b(khong muon quay lai|khong dinh quay lai|khong he muon quay lai|cham dut han)\b/.test(expanded)) {
    constraints.add('no_reconciliation');
  }
  if (/\b(da dung theo duoi|ngung theo duoi|khong chu dong nua|ngung chu dong|khong nhan truoc nua)\b/.test(expanded)) {
    constraints.add('already_stopped_pursuing');
  }
  if (/\b(chua to tinh|chua tung yeu nhau|chua chinh thuc yeu|chua yeu nhau bao gio|chua tung la nguoi yeu|chua dam noi|don phuong)\b/.test(expanded)) {
    constraints.add('never_officially_dated');
  }
  if (/\b(nen lam gi|hanh dong cu the|cach giai quyet|buoc tiep theo)\b/.test(expanded) && !constraints.has('no_advice')) {
    constraints.add('focus_practical_steps');
  }
  return Array.from(constraints);
}

function extractBehaviorsFromClause(
  clause: DeepClauseV7
): DeepContextV7['extractedBehaviors'] {
  const out: DeepContextV7['extractedBehaviors'] = [];
  const e = clause.expandedText;

  // User likes someone
  if (/\b(minh|toi|em)\b.*\b(thich|yeu|thuong|men)\b/.test(e) && !/\b(khong con|het|khong)\s+(?:thich|yeu)\b/.test(e)) {
    out.push({
      actor: 'user',
      actionTag: 'user_likes_other',
      evidenceSpan: clause.originalText,
      tense: clause.tense,
      negated: false,
    });
  }
  if (/\b(khong con|het|khong he|khong)\s+(?:thich|yeu|con tinh cam)\b/.test(e)) {
    out.push({
      actor: 'user',
      actionTag: 'user_no_longer_likes',
      evidenceSpan: clause.originalText,
      tense: clause.tense,
      negated: true,
    });
  }

  // Confessed vs not confessed
  if (/\b(chua|khong)\s+(?:tung\s+)?(?:to tinh|noi thich|bay to)\b/.test(e)) {
    out.push({
      actor: 'user',
      actionTag: 'not_confessed',
      evidenceSpan: clause.originalText,
      tense: clause.tense,
      negated: true,
    });
  } else if (/\b(da|vua)\s+(?:to tinh|bay to)\b/.test(e)) {
    out.push({
      actor: 'user',
      actionTag: 'confessed',
      evidenceSpan: clause.originalText,
      tense: 'past',
      negated: false,
    });
  }

  // User reduced / stopped initiating
  if (
    /\b(khong|ngung|dung|bot|it)\s+(?:con\s+)?(?:chu dong|nhan tin truoc|nhan truoc|theo duoi)\b/.test(
      e
    )
  ) {
    out.push({
      actor: 'user',
      actionTag: 'user_reduced_initiative',
      evidenceSpan: clause.originalText,
      tense: clause.tense,
      negated: true,
    });
  } else if (/\b(luc nao cung|toan|chi mot minh|luon phai)\s+.*(?:chu dong|nhan truoc|co gang)\b/.test(e)) {
    out.push({
      actor: 'user',
      actionTag: 'user_one_sided_initiative',
      evidenceSpan: clause.originalText,
      tense: clause.tense,
      negated: false,
    });
  }

  // Other person initiates / messages / invites out
  if (
    /\b(co ay|anh ay|ban ay|nguoi ay|nguoi ta|ho|crush)\b.*\b(lai\s+)?(?:chu dong|nhan tin|ru|moi|hen)\b/.test(
      e
    ) ||
    /\b(lai\s+nhan tin|nhan tin ru|ru di an|ru di choi|ru di ca phe|moi di an)\b/.test(e)
  ) {
    if (/\b(ru|moi|hen)\s+di\s+(?:an|choi|ca phe|uong|xem phim)\b/.test(e)) {
      out.push({
        actor: 'other',
        actionTag: 'other_invited_out',
        evidenceSpan: clause.originalText,
        tense: clause.tense,
        negated: false,
      });
    }
    if (/\b(nhan tin|chu dong)\b/.test(e)) {
      out.push({
        actor: 'other',
        actionTag: 'other_initiated_contact',
        evidenceSpan: clause.originalText,
        tense: clause.tense,
        negated: false,
      });
    }
  }

  // Hot/cold inconsistency
  if (/\b(luc.*quan tam.*luc.*lanh|nong lanh|that thuong|luc gan luc xa|luc nong luc lanh)\b/.test(e)) {
    out.push({
      actor: 'other',
      actionTag: 'other_hot_cold_inconsistent',
      evidenceSpan: clause.originalText,
      tense: clause.tense,
      negated: false,
    });
  }

  // Seen / ghost / silence
  if (/\b(da xem khong tra loi|im lang bien mat|khong tra loi|rep cham|lanh nhat|tho o)\b/.test(e)) {
    out.push({
      actor: 'other',
      actionTag: 'other_distant_or_unresponsive',
      evidenceSpan: clause.originalText,
      tense: clause.tense,
      negated: false,
    });
  }

  return out;
}

/**
 * Layer 1–2 of ARCANA V7 Pipeline: Vietnamese Deep Context Engine (§5).
 * Preserves original diacritics & wording while unpacking teencode, slang, negation scope,
 * subject-less clauses, multi-entity cues, temporal markers, sarcasm, and explicit constraints.
 */
export function analyzeVietnameseDeepContextV7(params: {
  question: string;
  history?: ConversationTurn[];
  followUpMessage?: string;
  drawnCards?: DrawnCard[];
}): DeepContextV7 {
  const combinedRaw = params.followUpMessage
    ? `${params.question.trim()}\n${params.followUpMessage.trim()}`
    : params.question.trim();

  const { normalizedText, expandedText, slangApplied } =
    normalizeAndExpandVietnameseV7(combinedRaw);

  // Reuse battle-tested V4/V5 context & intent foundation (never rebuild what already works!)
  const v5Ctx = analyzeContextLocal({
    question: params.question,
    history: params.history,
    followUpMessage: params.followUpMessage,
  });
  const intent4 = analyzeIntent4({
    question: expandedText || params.question,
    isFollowUp: Boolean(params.followUpMessage),
    followUpMessage: params.followUpMessage
      ? normalizeAndExpandVietnameseV7(params.followUpMessage).expandedText
      : undefined,
    context: v5Ctx,
    drawnCards: params.drawnCards ?? [],
  });

  const rawClauses = splitDeepClauses(combinedRaw);
  const clauses: DeepClauseV7[] = [];
  const confirmedFacts: string[] = [];
  const negatedFacts: string[] = [];
  const hypotheticalClauses: string[] = [];
  const reportedStatements: string[] = [];
  const corrections: string[] = [];
  const directQuestions: string[] = [];
  const indirectQuestions: string[] = [];
  const extractedBehaviors: DeepContextV7['extractedBehaviors'] = [];
  let sarcasmDetected = false;

  rawClauses.forEach((rawClause, idx) => {
    const exp = normalizeAndExpandVietnameseV7(rawClause);
    const negatedTerms = detectNegatedTerms(exp.expandedText);
    const isNegated = negatedTerms.length > 0;
    const modality = detectModality(rawClause, exp.expandedText, isNegated);
    const tense = detectTense(exp.expandedText, modality);
    const timeMatches = exp.expandedText.match(TIME_MARKER_RX) ?? [];
    const mentionedEntityKinds = detectEntityKindsInClause(exp.expandedText);
    const subjectLess = !/^(?:toi|minh|em|tui|anh|co ay|anh ay|ban ay|nguoi ay|nguoi ta|ho|bo|me|gia dinh|chung toi|hai dua)\b/.test(
      exp.expandedText
    );
    const sarcasmMarkers = SARCASM_MARKERS_RX.filter(
      (rx) => rx.test(exp.expandedText) || rx.test(rawClause)
    ).map((rx) => rx.source);
    if (sarcasmMarkers.length > 0) sarcasmDetected = true;

    const deepClause: DeepClauseV7 = {
      index: idx,
      originalText: rawClause,
      normalizedText: exp.normalizedText,
      expandedText: exp.expandedText,
      modality,
      tense,
      isNegated,
      negatedTerms,
      subjectLess,
      timeMarkers: Array.from(new Set(timeMatches)),
      mentionedEntityKinds,
      sarcasmMarkers,
    };
    clauses.push(deepClause);

    if (modality === 'correction') corrections.push(rawClause);
    else if (modality === 'hypothetical') hypotheticalClauses.push(rawClause);
    else if (modality === 'reported_speech') reportedStatements.push(rawClause);
    else if (modality === 'indirect_question') indirectQuestions.push(rawClause);
    else if (rawClause.trim().endsWith('?')) directQuestions.push(rawClause);
    else if (modality === 'negated_fact') {
      negatedFacts.push(rawClause);
      confirmedFacts.push(rawClause);
    } else if (modality === 'confirmed_fact' || modality === 'desire_or_goal') {
      confirmedFacts.push(rawClause);
    }

    if (modality !== 'hypothetical') {
      extractedBehaviors.push(...extractBehaviorsFromClause(deepClause));
    }
  });

  const explicitConstraints = detectExplicitConstraints(expandedText);
  const durationMarkers = Array.from(new Set(combinedRaw.match(DURATION_RX) ?? []));

  // Refine relationship state & intent using V7 deep Vietnamese linguistic signals
  let relationshipState = intent4.relationshipState ?? 'none';
  const hasNeverDated = explicitConstraints.includes('never_officially_dated');
  const hasNewNotEx = explicitConstraints.includes('focus_new_person_not_ex');
  const hasFuturePartnerCue =
    /\b(nguoi yeu tuong lai|nua kia tuong lai|ban doi tuong lai|nguoi se xuat hien trong tuong lai)\b/.test(
      expandedText
    );
  const hasActualExCue =
    /\b(nguoi yeu cu|tinh cu|da chia tay|chia tay roi|tung chinh thuc yeu)\b/.test(expandedText) &&
    !hasNewNotEx;
  const hasCurrentPartnerCue =
    (/\b(nguoi yeu hien tai|ban trai|ban gai|vo chong)\b/.test(expandedText) ||
      (/\bnguoi yeu\b/.test(expandedText) &&
        !/\b(nguoi yeu cu|nguoi yeu tuong lai|chua tung la nguoi yeu|khong phai nguoi yeu)\b/.test(
          expandedText
        ))) &&
    !hasActualExCue &&
    !hasNeverDated;
  const hasCrushCue =
    /\b(crush|thich don phuong|thuong don phuong|thich (?:co ay|anh ay|ban ay|ban do|nguoi ay|nguoi ta|ho))\b/.test(
      expandedText
    ) &&
    !hasActualExCue &&
    !hasCurrentPartnerCue &&
    !hasFuturePartnerCue;

  if (hasNewNotEx) {
    relationshipState = 'new_person_talking';
  } else if (hasNeverDated && !hasActualExCue && !hasFuturePartnerCue) {
    relationshipState = /\b(tung thich|tung thuong|truoc day thich|hoi xua|hoi dai hoc)\b/.test(
      expandedText
    )
      ? 'past_unrequited_crush'
      : 'current_crush';
  } else if (hasCurrentPartnerCue) {
    relationshipState = 'current_partner';
  } else if (hasCrushCue && relationshipState === 'none') {
    relationshipState = 'current_crush';
  }

  let intentCategory = intent4.primaryIntent;
  if (hasNewNotEx) {
    intentCategory = 'crush_love';
  } else if (
    /\b(phan van giua hai nguoi|chon ai giua|giua nguoi cu va nguoi moi)\b/.test(expandedText)
  ) {
    intentCategory = 'decision';
  } else if (hasNeverDated && !hasActualExCue && !hasFuturePartnerCue) {
    intentCategory = 'crush_love';
  } else if (hasCurrentPartnerCue) {
    intentCategory = 'current_love';
  } else if (
    (intentCategory === 'general' || intentCategory === 'decision') &&
    /\b(dinh huong ca nhan|huong phat trien moi|ap luc so sanh|thua kem|tu ti|co don|trong rong|lac long|kiet suc|qua tai|tap trung cho ban than|phat trien ban than|binh tinh va nhe long)\b/.test(
      expandedText
    ) &&
    !hasActualExCue &&
    !hasCurrentPartnerCue &&
    !hasCrushCue
  ) {
    intentCategory = 'self_direction';
  }

  const unknownFacts: string[] = [];
  if (
    relationshipState === 'current_crush' ||
    relationshipState === 'new_person_talking' ||
    relationshipState === 'getting_to_know' ||
    relationshipState === 'new_person_present'
  ) {
    unknownFacts.push('Cảm xúc và ý định thật sự của đối phương chưa được họ xác nhận trực tiếp.');
  } else if (relationshipState === 'unmet_future_partner') {
    unknownFacts.push('Danh tính, thời điểm gặp gỡ hay diễn biến cụ thể của tương lai không thể khẳng định chắc chắn.');
  } else if (relationshipState === 'actual_ex_partner') {
    unknownFacts.push('Suy nghĩ hiện tại của người yêu cũ không thể suy đoán chắc chắn nếu không có trao đổi trực tiếp.');
  } else {
    unknownFacts.push('Kết quả tương lai phụ thuộc vào hành động thực tế và những yếu tố bên ngoài chưa xuất hiện.');
  }

  return {
    version: '7.0',
    originalText: combinedRaw,
    normalizedText,
    expandedText,
    normalizedSlangApplied: slangApplied,
    clauses,
    confirmedFacts,
    negatedFacts,
    hypotheticalClauses,
    reportedStatements,
    corrections,
    explicitConstraints,
    directQuestions,
    indirectQuestions,
    sarcasmDetected,
    durationMarkers,
    intentCategory,
    relationshipState,
    extractedBehaviors,
    unknownFacts,
  };
}
