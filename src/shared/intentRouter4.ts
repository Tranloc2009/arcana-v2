import { normalizeVietnameseText } from './contextEngine';
import { TAROT_DECK_MAP } from './deck';
import type {
  AdaptiveSectionPlan,
  AnswerRequirement,
  DrawnCard,
  IntentAnalysis4,
  IntentCategory4,
  RelationshipEntityState,
  StructuredContextAnalysis,
} from './types';

const RELATIONSHIP_STATE_LABELS_VI: Record<RelationshipEntityState, string> = {
  unmet_future_partner: 'Người yêu tương lai chưa xuất hiện',
  new_person_present: 'Người mới đã xuất hiện',
  new_person_talking: 'Người mới đang trò chuyện',
  getting_to_know: 'Người đang tìm hiểu / mối quan hệ chưa chính thức',
  current_crush: 'Crush hiện tại',
  past_unrequited_crush: 'Người từng thích nhưng chưa chính thức yêu',
  actual_ex_partner: 'Người yêu cũ thực sự',
  current_partner: 'Người yêu hiện tại',
  none: 'Không thuộc ngữ cảnh tình cảm đôi lứa cụ thể',
};

/**
 * Expands Vietnamese teen code, Southern colloquialisms, and common abbreviations
 * AFTER diacritic normalization so downstream intent & entity matching handles
 * real Vietnamese user input reliably without mutating the original text.
 */
export function expandVietnameseColloquialForIntent(raw: string): string {
  const base = normalizeVietnameseText(raw);
  const replacements: Array<[RegExp, string]> = [
    [/\b(?:nyc|nycu|nycuu|ngyeucu)\b/g, 'nguoi yeu cu'],
    [/\b(?:ny|ngiu|ngyeu)\b/g, 'nguoi yeu'],
    [/\b(?:mqh)\b/g, 'moi quan he'],
    [/\b(?:nt|ntin|ib|inbox)\b/g, 'nhan tin'],
    [/\b(?:nc|nch)\b/g, 'noi chuyen'],
    [/\b(?:qlai)\b/g, 'quay lai'],
    [/\b(?:ctay)\b/g, 'chia tay'],
    [/\b(?:cr)\b/g, 'crush'],
    [/\b(?:ngta|ng ta)\b/g, 'nguoi ta'],
    [/\b(?:thik|thick|thichh)\b/g, 'thich'],
    [/\b(?:hok|hong|khum|k0|khg|ko|k)\b/g, 'khong'],
    [/\b(?:dc|dk)\b/g, 'duoc'],
    [/\b(?:tui|mik|mk|mnh)\b/g, 'minh'],
    [/\b(?:bth|bt)\b/g, 'binh thuong'],
    [/\b(?:qtam)\b/g, 'quan tam'],
    [/\b(?:tl|rep)\b/g, 'tra loi'],
    [/\b(?:cty)\b/g, 'cong ty'],
    [/\b(?:cviec|cv)\b/g, 'cong viec'],
    [/\b(?:gd)\b/g, 'gia dinh'],
    [/\b(?:dh)\b/g, 'dai hoc'],
    [/\b(?:ng)\b/g, 'nguoi'],
    [/\b(?:vs)\b/g, 'voi'],
    [/\b(?:iu)\b/g, 'yeu'],
    [/\b(?:thui)\b/g, 'thoi'],
  ];
  let expanded = base;
  for (const [rx, rep] of replacements) {
    expanded = expanded.replace(rx, rep);
  }
  return expanded.replace(/\s+/g, ' ').trim();
}

interface IntentClause {
  raw: string;
  norm: string;
  isActiveQuestion: boolean;
  isPastBackground: boolean;
  isNegatedPastTarget: boolean;
  weight: number;
}

function splitIntentClauses(rawText: string): IntentClause[] {
  const roughParts = rawText
    .split(/(?<=[.!?;\n])|\b(?=(?:nhưng mà|nhưng|tuy nhiên|còn hiện tại|bây giờ|giờ thì|hiện tại thì|chỉ là|mình chỉ muốn hỏi|tui chỉ muốn hỏi|cho mình hỏi|cho tui hỏi)\b)/i)
    .map((p) => p.trim())
    .filter((p) => p.length >= 2);

  const parts = roughParts.length > 0 ? roughParts : [rawText.trim()];
  const total = parts.length;

  return parts.map((raw, idx) => {
    const norm = expandVietnameseColloquialForIntent(raw);
    const hasQuestionCue =
      /\?/.test(raw) ||
      /\b(?:muon biet|muon hoi|cho minh hoi|hoi ve|lieu|co nen|co phai|co that|co thich|co hop|co tien trien|co co hoi|nhu the nao|ra sao|the nao|khi nao|bao gio|o dau|nen lam gi|nen chon|khong nhi)\b/.test(
        norm
      );
    const isFinalClause = idx === total - 1;
    const isActiveQuestion = hasQuestionCue || (total > 1 && isFinalClause);
    const isPastBackground =
      idx < total - 1 &&
      /\b(?:truoc day|hoi truoc|tung |da dung|da bo|nam ngoai|thang truoc|lau roi|truoc kia|da chia tay|het thich)\b/.test(
        norm
      ) &&
      !hasQuestionCue;
    const isNegatedPastTarget =
      /\b(?:khong muon quay lai|khong dinh quay lai|khong hoi ve|khong quan tam|da buong|da dung theo duoi|da ket thuc|khong con tinh cam|het tinh cam)\b/.test(
        norm
      );

    let weight = 1.0;
    if (isActiveQuestion) weight = 1.6;
    if (isPastBackground) weight = 0.65;
    if (isNegatedPastTarget && !isActiveQuestion) weight = 0.3;

    return {
      raw,
      norm,
      isActiveQuestion,
      isPastBackground,
      isNegatedPastTarget,
      weight,
    };
  });
}

function extractMatches(text: string, patterns: Array<{ regex: RegExp; label: string }>): string[] {
  const found: string[] = [];
  for (const p of patterns) {
    if (p.regex.test(text) && !found.includes(p.label)) {
      found.push(p.label);
    }
  }
  return found;
}

interface RelationshipClassification {
  state: RelationshipEntityState;
  labelVi: string;
  signals: string[];
  neverLabelAsExPartner: boolean;
  hasExistingNewPerson: boolean;
  hasUnmetFuturePartnerAsk: boolean;
  isExsNewPartnerMention: boolean;
}

/**
 * Classifies the exact Vietnamese relationship entity state without allowing
 * a single keyword (such as "người mới") to override the entire narrative.
 */
export function classifyRelationshipEntityState(
  rawFullText: string,
  rawActiveText: string
): RelationshipClassification {
  const normFull = expandVietnameseColloquialForIntent(rawFullText);
  const normActive = expandVietnameseColloquialForIntent(rawActiveText);
  const clauses = splitIntentClauses(rawActiveText);
  const activeClausesText =
    clauses
      .filter((c) => c.isActiveQuestion)
      .map((c) => c.norm)
      .join(' ') || normActive;

  const signals: string[] = [];

  // Guard 0: Ex-partner's new partner ("người yêu cũ có người mới") -> third-party detail, NOT user's future partner!
  const isExsNewPartnerMention =
    /\b(?:nguoi yeu cu|nguoi cu|ban trai cu|ban gai cu|ex)\b[^.!?\n]{0,36}\b(?:co nguoi moi|quen nguoi moi|yeu nguoi moi|ben nguoi moi|voi nguoi moi)\b/.test(
      normFull
    );
  if (isExsNewPartnerMention) {
    signals.push('Nhắc tới "người mới" của người yêu cũ (không phải người yêu tương lai của người hỏi)');
  }

  // Guard 1: Past unrequited crush vs actual ex-partner
  const explicitNeverDated =
    /\b(?:chua chinh thuc yeu|chua tung yeu nhau|chua yeu nhau|chua tung quen nhau|chua quen nhau|khong phai nguoi yeu cu|chua phai nguoi yeu|chi tung thich|chi thich don phuong|don phuong chu chua yeu)\b/.test(
      normFull
    );
  const actualExRegex =
    /\b(?:nguoi yeu cu|ban trai cu|ban gai cu|tung chinh thuc yeu|chinh thuc yeu nhau|tung yeu nhau|yeu nhau duoc|tung quen nhau|chia tay nguoi yeu|sau chia tay|hau chia tay|da chia tay|quay lai voi ex|ex)\b/;
  const hasActualExEvidence = actualExRegex.test(normFull) && !explicitNeverDated;
  const hasUnrequitedPastCrushEvidence =
    (/\b(?:tung thich|tung theo duoi|tung crush|thich don phuong|cam nang|theo duoi)\b/.test(normFull) ||
      explicitNeverDated) &&
    !hasActualExEvidence;

  const neverLabelAsExPartner =
    explicitNeverDated ||
    hasUnrequitedPastCrushEvidence ||
    (/\b(?:crush|thich don phuong|cam nang)\b/.test(normFull) && !hasActualExEvidence);

  if (neverLabelAsExPartner) {
    signals.push('Bảo vệ thực thể: người từng thích đơn phương / chưa chính thức yêu KHÔNG phải người yêu cũ');
  }

  // Detect present-tense / already-appeared new person cues
  const hasNewPersonWord =
    /\b(?:nguoi moi|ban moi|anh moi quen|co ay moi quen|nguoi vua quen|nguoi moi quen|nguoi moi gap|nguoi moi xuat hien)\b/.test(
      normFull
    );
  const hasPresentNewPersonCue =
    !isExsNewPartnerMention &&
    ((hasNewPersonWord &&
      /\b(?:nay|do|ay|quen|gap|xuat hien|da xuat hien|co mot nguoi moi|co nguoi moi|vua quen|vua gap|dang thich|dang nhan tin|dang noi chuyen|dang tro chuyen|dang tim hieu|o cong ty|cung lop|cung truong|duoc \d+|may tuan|gan day|dao nay|ban ay|anh ay|co ay|ho hay|hai dua|tui minh|chung minh|tha thinh|nhay tin)\b/.test(
        normFull
      )) ||
      /\b(?:moi quen mot|moi gap mot|vua quen mot|co mot nguoi moi|co nguoi moi xuat hien|nguoi moi da xuat hien|nguoi moi quen|nguoi moi nay|nguoi moi do|dang thich mot nguoi moi|thich nguoi moi)\b/.test(
        normFull
      ));

  // Distinguish talking / getting-to-know / present / crush
  const hasTalkingCue =
    /\b(?:dang nhan tin|hay nhan tin|nhan tin moi toi|nhan tin qua lai|nhan tin moi ngay|nhan tin dao nay|dang noi chuyen|noi chuyen voi|tro chuyen voi|dang tro chuyen|chat voi|goi dien|call moi toi|hay tra loi tin nhan|rep tin nhan)\b/.test(
      normFull
    );
  const hasGettingToKnowCue =
    /\b(?:dang tim hieu|tim hieu nhau|moi tim hieu|giai doan tim hieu|map mo|situationship|tren tinh ban duoi tinh yeu|chua goi ten|chua ro rang|hen ho thu)\b/.test(
      normFull
    ) ||
    (/\b(?:chua chinh thuc|chua phai nguoi yeu)\b/.test(normFull) &&
      /\b(?:dang |hien tai|map mo|tim hieu|hai dua|tui minh|chung minh|moi quan he nay)\b/.test(
        normFull
      ) &&
      !/\b(?:tung thich|chua chinh thuc yeu nhau bao gio|chua tung yeu nhau)\b/.test(normFull));
  const hasCurrentCrushCue =
    /\b(?:crush|dang thich|thich don phuong|tham thich|cam nang|dang theo duoi|de y ban ay|co thich minh|co tinh cam voi minh|bat den xanh|tha thinh|to tinh)\b/.test(
      normFull
    );

  // Detect unmet future partner cues (STRICT: never bare "nguoi moi" alone!)
  const explicitUnmetFuturePhrase =
    /\b(?:nguoi yeu tuong lai|nua kia tuong lai|ban doi tuong lai|nguoi yeu tiep theo|nguoi se ket hon|ban doi sau nay|nua kia sau nay|nguoi sap den trong tuong lai|nguoi sap den|khi nao co nguoi yeu|bao gio co nguoi yeu|se gap ai|tinh duyen sap toi|nguoi se xuat hien trong tuong lai|nguoi ay trong tuong lai)\b/;
  const unmetNewPersonFuturePhrase =
    /\b(?:khi nao gap nguoi moi|bao gio gap nguoi moi|se gap nguoi moi|co gap nguoi moi|co nguoi moi nao sap den|lieu co nguoi moi xuat hien|chua co ai[^\n,.]{0,30}nguoi moi|mo long don nguoi moi|tinh duyen moi sap toi|se den trong tuong lai)\b/;

  const hasExplicitFutureInActive =
    explicitUnmetFuturePhrase.test(activeClausesText) ||
    (!hasPresentNewPersonCue && unmetNewPersonFuturePhrase.test(activeClausesText));
  const hasExplicitFutureInFull =
    explicitUnmetFuturePhrase.test(normFull) ||
    (!hasPresentNewPersonCue && unmetNewPersonFuturePhrase.test(normFull));
  const hasUnmetFuturePartnerAsk =
    (hasExplicitFutureInActive || (hasExplicitFutureInFull && !hasPresentNewPersonCue)) &&
    !isExsNewPartnerMention;

  // Detect current official partner cues
  const hasCurrentPartnerCue =
    /\b(?:nguoi yeu hien tai|nguoi yeu minh|nguoi yeu cua minh|ban trai hien tai|ban trai minh|ban trai cua minh|ban gai hien tai|ban gai minh|ban gai cua minh|vo chong|chong minh|vo minh|chung minh dang yeu|minh va nguoi yeu|dang quen nhau chinh thuc|dang yeu nhau|yeu xa voi nguoi yeu|da yeu nhau duoc)\b/.test(
      normFull
    ) && !/\b(?:da chia tay|chia tay roi|chia tay duoc)\b/.test(activeClausesText);

  // Score all 8 relationship states with clause-level context awareness
  const stateScores: Record<RelationshipEntityState, number> = {
    unmet_future_partner: 0,
    new_person_present: 0,
    new_person_talking: 0,
    getting_to_know: 0,
    current_crush: 0,
    past_unrequited_crush: 0,
    actual_ex_partner: 0,
    current_partner: 0,
    none: 0,
  };

  if (hasUnmetFuturePartnerAsk) {
    stateScores.unmet_future_partner += hasExplicitFutureInActive ? 14 : 9;
    signals.push('Hỏi về người yêu tương lai chưa xuất hiện');
  }

  if (hasPresentNewPersonCue) {
    if (hasTalkingCue) {
      stateScores.new_person_talking += 13;
      signals.push('Người mới đã xuất hiện và đang trò chuyện/nhắn tin');
    }
    if (hasGettingToKnowCue) {
      stateScores.getting_to_know += 12;
      signals.push('Đang trong giai đoạn tìm hiểu / chưa chính thức');
    }
    stateScores.new_person_present += 11;
    signals.push('Đã có người mới xuất hiện trong hiện tại');
  } else {
    if (hasGettingToKnowCue && !hasUnmetFuturePartnerAsk) {
      stateScores.getting_to_know += 11;
      signals.push('Đang tìm hiểu hoặc mối quan hệ chưa chính thức');
    }
    if (hasTalkingCue && /\b(?:ban ay|nguoi ay|anh ay|co ay|ho|doi phuong)\b/.test(normFull) && !hasCurrentPartnerCue && !hasActualExEvidence) {
      stateScores.new_person_talking += 8;
      signals.push('Đang nhắn tin / trò chuyện với đối tượng hiện tại');
    }
  }

  if (hasCurrentCrushCue && !hasUnmetFuturePartnerAsk) {
    // Check if the crush is strictly past/stopped vs active now
    const onlyPastCrush =
      /\b(?:tung thich|tung crush|tung theo duoi)\b/.test(normFull) &&
      !/\b(?:dang thich|hien tai dang thich|crush hien tai|moi thich|van dang thich)\b/.test(normFull);
    if (onlyPastCrush) {
      stateScores.past_unrequited_crush += 11;
      signals.push('Người từng thích đơn phương trong quá khứ (chưa chính thức yêu)');
    } else {
      stateScores.current_crush += 10;
      signals.push('Crush hiện tại / đang thích');
    }
  }

  if (hasUnrequitedPastCrushEvidence) {
    // If active question is about future partner or a new person, past crush is background only
    const pastInActive = /\b(?:tung thich|tung theo duoi|tung crush|nguoi do|ban do|nhan lai)\b/.test(
      activeClausesText
    );
    stateScores.past_unrequited_crush += pastInActive && !hasUnmetFuturePartnerAsk && !hasPresentNewPersonCue ? 12 : 4;
  }

  if (hasActualExEvidence) {
    // Check whether active clause is actually asking about the ex vs rejecting/moving past the ex
    let exScore = 0;
    for (const c of clauses) {
      if (actualExRegex.test(c.norm) || /\b(?:nguoi cu|quay lai|tai hop|lien lac lai)\b/.test(c.norm)) {
        if (c.isNegatedPastTarget && !/\b(?:lieu co|co nen quay lai|co quay lai khong)\b/.test(c.norm)) {
          exScore += 1.5; // Background rejected ex
        } else {
          exScore += 8 * c.weight;
        }
      }
    }
    if (exScore === 0 && !clauses.some((c) => c.isNegatedPastTarget)) {
      exScore = 9;
    }
    stateScores.actual_ex_partner += Math.round(exScore);
    signals.push('Ngữ cảnh người yêu cũ thực sự');
  }

  if (hasCurrentPartnerCue) {
    stateScores.current_partner += 12;
    signals.push('Ngữ cảnh người yêu / mối quan hệ chính thức hiện tại');
  }

  // Pick highest scoring relationship state (with deterministic tie-break favoring specificity)
  const priorityOrder: RelationshipEntityState[] = [
    'unmet_future_partner',
    'new_person_talking',
    'getting_to_know',
    'new_person_present',
    'current_partner',
    'actual_ex_partner',
    'current_crush',
    'past_unrequited_crush',
  ];

  let bestState: RelationshipEntityState = 'none';
  let bestScore = 0;
  for (const st of priorityOrder) {
    if (stateScores[st] > bestScore) {
      bestScore = stateScores[st];
      bestState = st;
    }
  }

  // If user explicitly asks about an unmet future partner in the active clause, ensure unmet_future_partner wins over past background
  if (
    hasExplicitFutureInActive &&
    !hasPresentNewPersonCue &&
    !hasCurrentPartnerCue &&
    bestState !== 'unmet_future_partner'
  ) {
    bestState = 'unmet_future_partner';
  }

  return {
    state: bestState,
    labelVi: RELATIONSHIP_STATE_LABELS_VI[bestState],
    signals,
    neverLabelAsExPartner,
    hasExistingNewPerson: hasPresentNewPersonCue,
    hasUnmetFuturePartnerAsk,
    isExsNewPartnerMention,
  };
}

function buildAdaptiveSections(
  primary: IntentCategory4,
  suppressHealing: boolean,
  isFollowUp: boolean,
  relationshipState: RelationshipEntityState = 'none'
): AdaptiveSectionPlan[] {
  if (isFollowUp || primary === 'follow_up') {
    return [
      {
        id: 'direct_followup',
        title: 'Trả lời thẳng câu hỏi tiếp nối',
        guidanceVi: 'Đi thẳng vào góc hỏi mới hoặc phần đính chính; không lặp lại bài cũ.',
        preferBullets: false,
      },
      {
        id: 'card_evidence',
        title: 'Dẫn chứng từ các lá bài đã rút',
        guidanceVi: 'Gắn cụ thể câu trả lời vào đúng lá bài, vị trí và chiều xuôi/ngược hiện có.',
        preferBullets: true,
      },
      {
        id: 'next_angle',
        title: 'Gợi ý góc nhìn hoặc bước tiếp theo',
        guidanceVi: '1-2 gợi ý gọn, sắc, thực tế dựa trên dữ kiện mới.',
        preferBullets: true,
      },
    ];
  }

  switch (primary) {
    case 'future_partner':
      return [
        {
          id: 'personality_energy',
          title: 'Năng lượng & tính cách nổi bật',
          guidanceVi:
            'Mô tả khí chất, kiểu tính cách và cách ứng xử biểu tượng từ các lá bài (ưu tiên Court Cards, nguyên tố, chiều xuôi/ngược). Không khẳng định cứng như tiên tri tuyệt đối.',
          preferBullets: true,
        },
        {
          id: 'meeting_context',
          title: 'Cách hai người có thể gặp nhau',
          guidanceVi:
            'Gợi mở bối cảnh đời sống dễ nảy sinh kết nối (học tập, công việc, hoạt động chung, vòng bạn bè) dựa trên biểu tượng lá bài; nêu rõ giới hạn nếu lá bài không chỉ rõ thời điểm/địa điểm.',
          preferBullets: true,
        },
        {
          id: 'chemistry_dynamics',
          title: 'Động lực & điểm hòa hợp',
          guidanceVi: 'Phân tích sự tương tác giữa các lá bài (hòa hợp, bổ trợ, hoặc điểm lệch nhịp).',
          preferBullets: true,
        },
        {
          id: 'future_notes',
          title: 'Điều cần lưu ý trong tương lai',
          guidanceVi: suppressHealing
            ? 'Chỉ nêu điểm cần quan sát ở đối phương và cách giữ nhịp tương tác lành mạnh; TUYỆT ĐỐI không giảng giải chữa lành hay hoàn thiện bản thân.'
            : 'Nêu 2-3 điểm thực tế nên để ý khi kết nối mới xuất hiện.',
          preferBullets: true,
        },
      ];

    case 'crush_love': {
      const isNewConnection =
        relationshipState === 'new_person_present' ||
        relationshipState === 'new_person_talking' ||
        relationshipState === 'getting_to_know';
      return [
        {
          id: 'current_feelings',
          title: isNewConnection
            ? 'Nhịp kết nối với người mới hiện tại'
            : 'Cảm xúc và động lực hiện tại',
          guidanceVi: isNewConnection
            ? 'Phân tích trực diện tương tác với người mới đang xuất hiện/tìm hiểu (tách biệt sự hứng thú ban đầu với mức độ đầu tư thực chất; không đoán suy nghĩ tuyệt đối).'
            : 'Soi chiếu động lực tương tác giữa hai người qua trải bài (không khẳng định chắc chắn suy nghĩ thầm kín trong đầu đối phương).',
          preferBullets: true,
        },
        {
          id: 'ambiguity_root',
          title: isNewConnection
            ? 'Điểm cần quan sát khi tìm hiểu'
            : 'Điều đang khiến mối quan hệ mập mờ',
          guidanceVi:
            'Chỉ ra nguyên nhân lệch nhịp, sự dè dặt hoặc khoảng cách giữa kỳ vọng và hành động thể hiện qua các lá bài.',
          preferBullets: true,
        },
        {
          id: 'progression',
          title: 'Khả năng tiến triển',
          guidanceVi: 'Phân tích kịch bản mở rộng hoặc giữ nguyên nếu cả hai giữ nhịp hiện tại.',
          preferBullets: true,
        },
        {
          id: 'practical_steps',
          title: 'Gợi ý thực tế',
          guidanceVi: '2-3 tiêu chí quan sát hoặc bước giao tiếp rõ ràng, tự tôn.',
          preferBullets: true,
        },
      ];
    }

    case 'ex_partner':
      return [
        {
          id: 'lingering_energy',
          title: 'Lý do còn vướng bận',
          guidanceVi: 'Làm rõ nút thắt cảm xúc hoặc kỳ vọng chưa khép lại theo các lá bài.',
          preferBullets: true,
        },
        {
          id: 'reconnection_outlook',
          title: 'Khả năng kết nối lại',
          guidanceVi:
            'Đánh giá trung thực xu hướng năng lượng (không hứa hẹn quay lại chắc chắn, cũng không phủ định cực đoan).',
          preferBullets: true,
        },
        {
          id: 'reality_check',
          title: 'Góc nhìn thực tế',
          guidanceVi: 'Tách giữa nỗi nhớ/thói quen với thay đổi thực chất cần có nếu hai người nói chuyện lại.',
          preferBullets: true,
        },
        {
          id: 'next_step',
          title: 'Gợi ý bước tiếp theo',
          guidanceVi: 'Hành động cụ thể giúp giữ ranh giới và sự chủ động.',
          preferBullets: true,
        },
      ];

    case 'study':
      return [
        {
          id: 'study_snapshot',
          title: 'Bức tranh hiện tại',
          guidanceVi: 'Đánh giá trạng thái học tập, sự tập trung và áp lực qua trải bài.',
          preferBullets: false,
        },
        {
          id: 'study_strengths',
          title: 'Điểm mạnh',
          guidanceVi: '2-3 lợi thế về năng lực, kỷ luật hoặc tư duy đang ủng hộ bạn.',
          preferBullets: true,
        },
        {
          id: 'study_barriers',
          title: 'Rào cản',
          guidanceVi: '2-3 thói quen, sự phân tâm hoặc lỗ hổng phương pháp thể hiện qua các lá bài.',
          preferBullets: true,
        },
        {
          id: 'study_direction',
          title: 'Hướng đi tiếp theo',
          guidanceVi: 'Kế hoạch thực tế, ngắn gọn có thể áp dụng ngay trong tuần tới.',
          preferBullets: true,
        },
      ];

    case 'career':
      return [
        {
          id: 'career_state',
          title: 'Trạng thái công việc',
          guidanceVi: 'Phản ánh vị thế hiện tại, động lực và áp lực công việc qua trải bài.',
          preferBullets: false,
        },
        {
          id: 'career_opportunity_risk',
          title: 'Cơ hội và rủi ro',
          guidanceVi: 'Cân bằng giữa cửa sáng (cơ hội tăng trưởng) và điểm cần kiểm chứng (rủi ro).',
          preferBullets: true,
        },
        {
          id: 'career_actions',
          title: 'Gợi ý hành động cụ thể',
          guidanceVi: '2-3 bước thực thi rõ ràng, đo được trước khi ra quyết định lớn.',
          preferBullets: true,
        },
      ];

    case 'decision':
      return [
        {
          id: 'option_dynamics',
          title: 'Soi chiếu các phương án',
          guidanceVi: 'Đặt ưu điểm, cái giá và năng lượng các phương án cạnh nhau theo vị trí lá bài.',
          preferBullets: true,
        },
        {
          id: 'hidden_factor',
          title: 'Yếu tố dễ bị bỏ sót',
          guidanceVi: 'Chỉ ra biến số quan trọng hoặc nỗi sợ đang chi phối quyết định.',
          preferBullets: true,
        },
        {
          id: 'decision_criteria',
          title: 'Tiêu chí chốt quyết định',
          guidanceVi: '2-3 câu hỏi/điều kiện kiểm chứng thực tế để tự tin chọn.',
          preferBullets: true,
        },
      ];

    case 'current_love':
      return [
        {
          id: 'relationship_pulse',
          title: 'Nhịp đập mối quan hệ hiện tại',
          guidanceVi: 'Mô tả điểm kết nối và cảm xúc chủ đạo của cả hai trong giai đoạn này.',
          preferBullets: true,
        },
        {
          id: 'friction_points',
          title: 'Điểm lệch nhịp cần chú ý',
          guidanceVi: 'Nêu thẳng các kỳ vọng khác nhau hoặc cách giao tiếp dễ gây hiểu lầm.',
          preferBullets: true,
        },
        {
          id: 'relationship_guidance',
          title: 'Gợi ý giữ nhịp bền vững',
          guidanceVi: '2-3 hành động giao tiếp thực tế, tôn trọng không gian của cả hai.',
          preferBullets: true,
        },
      ];

    default:
      return [
        {
          id: 'spread_synthesis',
          title: 'Luận giải trải bài',
          guidanceVi: 'Kết nối mạch lạc các lá bài đã rút, đúng chiều xuôi/ngược và đúng câu hỏi.',
          preferBullets: true,
        },
        ...(suppressHealing
          ? []
          : [
              {
                id: 'psychology',
                title: 'Góc nhìn tâm lý tinh tế',
                guidanceVi: 'Chỉ phân tích động lực bên trong nếu thật sự liên quan tới câu hỏi.',
                preferBullets: false,
              },
            ]),
        {
          id: 'guidance',
          title: 'Gợi ý thực tế',
          guidanceVi: '2-3 gạch đầu dòng rõ ràng, dễ áp dụng ngay.',
          preferBullets: true,
        },
      ];
  }
}

/**
 * Intent Understanding 5.0 (backward-compatible with IntentAnalysis4):
 * - Multi-clause weighted scoring (no single keyword overrides the whole story).
 * - Distinguishes all 8 relationship entity states (unmet future partner, new person present,
 *   new person talking, getting to know, current crush, past unrequited crush, actual ex-partner,
 *   current partner).
 * - Respects negation, past vs active clause separation, Vietnamese teen code & Southern colloquialisms.
 */
export function analyzeIntent4(params: {
  question: string;
  context?: StructuredContextAnalysis;
  drawnCards: DrawnCard[];
  isFollowUp?: boolean;
  followUpMessage?: string;
}): IntentAnalysis4 {
  const fullText =
    params.isFollowUp && params.followUpMessage
      ? `${params.question}\n${params.followUpMessage}`
      : params.question;
  const activeText =
    params.isFollowUp && params.followUpMessage ? params.followUpMessage : params.question;
  const normFull = expandVietnameseColloquialForIntent(fullText);
  const normActive = expandVietnameseColloquialForIntent(activeText);
  const clauses = splitIntentClauses(activeText);

  // 1. Detect excluded topics & explicit user boundaries FIRST
  const excludedTopics: string[] = [];
  const suppressHealingPatterns = [
    /(?:khong can|dung|khong muon|bo qua)[^\n,.]{0,40}(?:hoan thien ban than|chua lanh|yeu ban than|loi khuyen|giang dao|tu phat trien)/i,
    /(?:chu khong can|khong hoi ve)[^\n,.]{0,40}(?:hoan thien|chua lanh|ban than)/i,
  ];
  const suppressUnsolicitedHealing = suppressHealingPatterns.some((rx) => rx.test(normFull));
  if (suppressUnsolicitedHealing) {
    excludedTopics.push('Không cần lời khuyên hoàn thiện bản thân hoặc chữa lành chung chung');
  }
  if (
    /(?:khong muon quay lai|khong dinh quay lai|da bo cuoc|da dung theo duoi|khong con hy vong quay lai)/.test(
      normFull
    )
  ) {
    excludedTopics.push('Không tìm kiếm lời khuyên quay lại với người cũ / người từng thích');
  }

  // 2. Classify the 8 relationship entity states cleanly
  const relClass = classifyRelationshipEntityState(fullText, activeText);
  const neverLabelAsExPartner = relClass.neverLabelAsExPartner;

  // 3. Clause-weighted multi-feature intent scoring (NO single-keyword hijack!)
  const scores: Record<IntentCategory4, number> = {
    future_partner: 0,
    crush_love: 0,
    ex_partner: 0,
    current_love: 0,
    study: 0,
    career: 0,
    self_direction: 0,
    decision: 0,
    follow_up: params.isFollowUp ? 7 : 0,
    general: 1,
  };

  // Relationship-state informed scoring
  switch (relClass.state) {
    case 'unmet_future_partner':
      scores.future_partner += 12;
      break;
    case 'new_person_talking':
    case 'getting_to_know':
    case 'new_person_present':
    case 'current_crush':
      scores.crush_love += 11;
      break;
    case 'past_unrequited_crush':
      scores.crush_love += 9;
      break;
    case 'actual_ex_partner':
      scores.ex_partner += 11;
      break;
    case 'current_partner':
      scores.current_love += 11;
      break;
    case 'none':
      break;
  }

  // Clause-level topic & goal scoring across ALL clauses
  for (const clause of clauses) {
    const w = clause.weight;
    const t = clause.norm;

    if (
      /\b(?:hoc tap|thi cu|dai hoc|ielts|toeic|diem so|luan van|khoa luan|hoc bong|du hoc|on thi|mon hoc|truong hoc|thi truot|rot mon|qua mon|do dai hoc|dau dai hoc|ky thi|diem thi|hoc sinh|sinh vien)\b/.test(
        t
      )
    ) {
      scores.study += 7 * w;
    }

    if (
      /\b(?:cong viec|su nghiep|nhay viec|nghi viec|phong van|thang chuc|luong|du an|kinh doanh|startup|sep|dong nghiep|thuc tap|cong ty|offer|doi nghe|chuyen viec|lam viec|thu viec|viec lam)\b/.test(
        t
      )
    ) {
      scores.career += 7 * w;
    }

    if (
      /\b(?:nen chon|lua chon|quyet dinh|giua hai|phuong an|nen tiep tuc hay dung|nen o lai hay di|co nen nghi|co nen nhan|co nen chuyen|chon ben nao|phan van giua)\b/.test(
        t
      )
    ) {
      scores.decision += 5.5 * w;
    }

    if (
      /\b(?:dinh huong ban than|tuong lai cua minh|con duong sap toi|minh nen lam gi|phat trien ban than|giai doan toi cua minh|mat phuong huong|lac loi|ban than minh|tu nhan thuc|hieu ban than|muc tieu song|nang luong tinh than|trang thai cam xuc|nhu cau that cua ban than|kiet suc|tu trach|co don|goc nhin phan tu|binh tinh va ro rang)\b/.test(
        t
      )
    ) {
      scores.self_direction += 7.5 * w;
    }

    // Secondary love/relationship evidence within active clause
    if (
      !relClass.hasExistingNewPerson &&
      !relClass.isExsNewPartnerMention &&
      /\b(?:nguoi yeu tuong lai|nua kia tuong lai|ban doi tuong lai|nguoi sap den|nguoi yeu tiep theo|khi nao co nguoi yeu|se gap ai|tinh duyen sap toi)\b/.test(
        t
      )
    ) {
      scores.future_partner += 5 * w;
    }

    if (
      /\b(?:crush|thich don phuong|map mo|situationship|theo duoi|dang tim hieu|nhan tin|seen|bat den xanh|tha thinh|ban ay co thich|nguoi ay co thich|tinh cam cua ban ay|nguoi moi quen|nguoi moi nay)\b/.test(
        t
      )
    ) {
      scores.crush_love += 4 * w;
    }

    if (
      !neverLabelAsExPartner &&
      !clause.isNegatedPastTarget &&
      /\b(?:nguoi yeu cu|chia tay|quay lai voi|nguoi cu|ex)\b/.test(t)
    ) {
      scores.ex_partner += 4.5 * w;
    }

    if (
      /\b(?:nguoi yeu hien tai|ban trai|ban gai|vo chong|chong minh|vo minh|moi quan he hien tai|chung minh dang yeu|dang quen nhau)\b/.test(
        t
      ) &&
      !/\b(?:ban trai cu|ban gai cu|chia tay)\b/.test(t)
    ) {
      scores.current_love += 4.5 * w;
    }
  }

  // When active question explicitly asks about unmet future partner / tình duyên tương lai,
  // incidental mentions of "công việc / học tập" as meeting context or background must not hijack it
  if (relClass.state === 'unmet_future_partner' && relClass.hasUnmetFuturePartnerAsk) {
    scores.future_partner += 8;
  }

  // If user clearly has an existing new person ("người mới đang nhắn tin / tìm hiểu / đã xuất hiện"),
  // never let future_partner misclassify it unless active question explicitly asks about an unmet future partner.
  if (relClass.hasExistingNewPerson && !relClass.hasUnmetFuturePartnerAsk) {
    scores.future_partner = Math.min(scores.future_partner, 2);
  }

  // If user asks a concrete career/study decision with no relationship state, decision vs career/study balances naturally
  const ranked = (Object.entries(scores) as Array<[IntentCategory4, number]>)
    .filter(([k, v]) => k !== 'general' && v > 0)
    .sort((a, b) => b[1] - a[1]);

  let primaryIntent: IntentCategory4 = ranked[0]?.[0] ?? 'general';
  if (params.isFollowUp && ranked[0]?.[0] === 'follow_up') {
    primaryIntent = 'follow_up';
  }

  const secondaryIntents = ranked
    .slice(1, 3)
    .filter(([, sc]) => sc >= 3)
    .map(([k]) => k);

  // 4. Curiosity focus (what the user explicitly wants described)
  const curiosityFocus = extractMatches(normFull, [
    { regex: /(?:tinh cach|khi chat|con nguoi|la nguoi nhu the nao|kieu nguoi)/, label: 'Tính cách & khí chất đối phương' },
    { regex: /(?:ngoai hinh|ve ngoai|dien mao)/, label: 'Ấn tượng/khí chất bên ngoài (cần nêu rõ giới hạn Tarot không tả chính xác ngoại hình)' },
    { regex: /(?:gap nhau|quen nhau|o dau|boi canh|trong hoan canh)/, label: 'Bối cảnh hoặc cách hai người gặp nhau' },
    { regex: /(?:khi nao|bao gio|thoi diem|bao lau)/, label: 'Nhịp thời gian / giai đoạn xuất hiện (cần giữ trung thực, không chốt ngày cứng)' },
    { regex: /(?:cam xuc|suy nghi|co thich|co nho|co tinh cam|that long|nghiem tuc)/, label: 'Động lực cảm xúc & mức độ nghiêm túc' },
    { regex: /(?:tien trien|tuong lai|ket qua|di den dau|co hop)/, label: 'Xu hướng tiến triển trong thời gian tới' },
    { regex: /(?:nen lam gi|hanh dong|buoc tiep theo|cach xu ly|goi y)/, label: 'Hành động cụ thể và tiêu chí thực tế' },
    { regex: /(?:diem manh|loi the|co hoi)/, label: 'Điểm mạnh và cơ hội nổi bật' },
    { regex: /(?:rao can|rui ro|kho khan|can luu y)/, label: 'Rào cản và điểm cần lưu ý' },
  ]);

  if (curiosityFocus.length === 0) {
    if (primaryIntent === 'future_partner') {
      curiosityFocus.push('Năng lượng & tính cách người yêu tương lai', 'Bối cảnh gặp gỡ & tương tác');
    } else if (
      relClass.state === 'new_person_talking' ||
      relClass.state === 'new_person_present' ||
      relClass.state === 'getting_to_know'
    ) {
      curiosityFocus.push(
        'Động lực tương tác với người mới hiện tại',
        'Phân biệt sự chú ý ban đầu với mức độ nghiêm túc & hướng tiến triển'
      );
    } else if (primaryIntent === 'study') {
      curiosityFocus.push('Trạng thái học tập hiện tại', 'Điểm mạnh, rào cản & hướng cải thiện');
    } else if (primaryIntent === 'career') {
      curiosityFocus.push('Trạng thái công việc', 'Cơ hội, rủi ro & bước đi cụ thể');
    } else {
      curiosityFocus.push('Trả lời trực diện câu hỏi cốt lõi dựa trên trải bài');
    }
  }

  // 5. Personal facts, timeline markers, decisions made, emotions
  const personalFacts = [...(params.context?.confirmedFacts ?? [])];
  const timelineRegex =
    /\b(\d+\s*(?:ngay|tuan|thang|nam)|hom qua|hom nay|tuan truoc|tuan sau|thang truoc|thang sau|nam ngoai|nam nay|nam sau|gan day|dao nay|sap toi|hien tai|truoc day|tuong lai)\b/gi;
  const timelineMarkers = Array.from(
    new Set([
      ...(params.context?.timelineMarkers ?? []),
      ...Array.from(normFull.matchAll(timelineRegex)).map((m) => m[0].trim()),
    ])
  ).slice(0, 8);

  const decisionsMade = extractMatches(normFull, [
    { regex: /(?:da dung theo duoi|da buong|da dung lai|quyet dinh dung)/, label: 'Đã chủ động dừng theo đuổi' },
    { regex: /(?:khong muon quay lai|khong dinh quay lai)/, label: 'Không muốn quay lại kết nối cũ' },
    { regex: /(?:da chia tay|da ket thuc)/, label: 'Mối quan hệ cũ đã kết thúc' },
    { regex: /(?:muon doi viec|muon nghi viec|du dinh chuyen)/, label: 'Đang cân nhắc chuyển hướng' },
    { regex: /(?:da nop|da dang ky|da quyet dinh thi)/, label: 'Đã bắt đầu hành động cho mục tiêu' },
    { regex: /(?:da thi truot|da rot mon|thi truot roi)/, label: 'Đã trải qua kết quả thi chưa như ý (sự kiện đã xảy ra)' },
  ]);

  const emotions = Array.from(
    new Set([
      ...(params.context?.emotions ?? []),
      ...extractMatches(normFull, [
        { regex: /(?:to mo|muon biet|hao huc)/, label: 'Tò mò / muốn khám phá' },
        { regex: /(?:met moi|nan|kiet suc|ap luc)/, label: 'Mệt mỏi / áp lực' },
        { regex: /(?:lo lang|so |hoang mang|bat an|so minh se)/, label: 'Lo lắng / phân vân' },
        { regex: /(?:buon|ton thuong|tiec nuoi|nho |co don)/, label: 'Vương bận cảm xúc' },
        { regex: /(?:thoai mai|on roi|binh tinh|ro rang)/, label: 'Bình tĩnh / đã rõ lựa chọn' },
      ]),
    ])
  );

  // 6. Psychology calibration — NEVER force trauma/healing when user asks a symbolic/curiosity question
  let psychologyCalibration: IntentAnalysis4['psychologyCalibration'] = 'balanced';
  if (suppressUnsolicitedHealing || primaryIntent === 'future_partner') {
    psychologyCalibration = 'symbolic_first';
  } else if (primaryIntent === 'career' || primaryIntent === 'study' || primaryIntent === 'decision') {
    psychologyCalibration = 'action_advice';
  } else if (
    emotions.some((e) => e.includes('Mệt mỏi') || e.includes('Vương bận') || e.includes('Lo lắng'))
  ) {
    psychologyCalibration = 'emotional_support';
  }

  // 7. Build explicit Answer Requirements (differentiated by exact facts, negation, and relationship state!)
  const answerRequirements: AnswerRequirement[] = [];
  if (primaryIntent === 'future_partner') {
    answerRequirements.push(
      {
        id: 'req_personality',
        labelVi: 'Mô tả năng lượng, tính cách và cách ứng xử biểu tượng của người yêu tương lai từ các lá bài',
        required: true,
      },
      {
        id: 'req_meeting',
        labelVi: 'Gợi mở bối cảnh/cách hai người có thể gặp nhau và tương tác ban đầu',
        required: true,
      },
      {
        id: 'req_compatibility',
        labelVi: 'Phân tích điểm hòa hợp và điều cần lưu ý giữa hai người',
        required: true,
      }
    );
    if (/(?:ngoai hinh|dien mao|cao|dep|tuoi|nghe nghiep cu the|ten)/.test(normFull)) {
      answerRequirements.push({
        id: 'req_honest_limit',
        labelVi: 'Nêu rõ giới hạn: Tarot gợi mở khí chất/biểu tượng, không xác định chính xác danh tính hay ngoại hình cụ thể',
        required: true,
        limitationNoteVi:
          'Tarot chỉ phản ánh khí chất, phong thái và bối cảnh năng lượng biểu tượng; trải bài không thể xác định chính xác danh tính, ngoại hình chi tiết hay ngày giờ cụ thể.',
      });
    }
  } else if (primaryIntent === 'crush_love') {
    if (
      relClass.state === 'new_person_present' ||
      relClass.state === 'new_person_talking' ||
      relClass.state === 'getting_to_know'
    ) {
      answerRequirements.push(
        {
          id: 'req_new_person_focus',
          labelVi: `Tập trung đúng vào ${relClass.labelVi.toLowerCase()} (KHÔNG nhầm sang người yêu tương lai chưa xuất hiện)`,
          required: true,
        },
        {
          id: 'req_attention_vs_affection',
          labelVi: 'Phân biệt sự chú ý / hào hứng ban đầu với mức độ chân thành và sẵn sàng tìm hiểu lâu dài',
          required: true,
        },
        {
          id: 'req_new_person_next',
          labelVi: 'Đề xuất tiêu chí quan sát thực tế và nhịp tương tác tự nhiên, rõ ràng',
          required: true,
        }
      );
    } else if (relClass.state === 'past_unrequited_crush') {
      answerRequirements.push(
        {
          id: 'req_past_crush_honesty',
          labelVi: 'Nhận diện đúng bối cảnh người từng thích đơn phương (chưa từng yêu chính thức)',
          required: true,
        },
        {
          id: 'req_past_crush_clarity',
          labelVi: 'Phân tích dư âm còn lại và hướng xử lý tôn trọng ranh giới hiện tại',
          required: true,
        }
      );
    } else {
      answerRequirements.push(
        {
          id: 'req_feelings',
          labelVi: 'Phân tích cảm xúc & động lực hiện tại (không đọc suy nghĩ tuyệt đối)',
          required: true,
        },
        {
          id: 'req_ambiguity',
          labelVi: 'Chỉ ra nguyên nhân gây mập mờ hoặc lệch nhịp',
          required: true,
        },
        {
          id: 'req_progress',
          labelVi: 'Đánh giá xu hướng tiến triển và gợi ý hành động tự tôn',
          required: true,
        }
      );
    }
  } else if (primaryIntent === 'ex_partner') {
    const wantsReconnect =
      /\b(?:muon quay lai|mong quay lai|co nen quay lai|co quay lai khong)\b/.test(normFull) &&
      !/\b(?:khong muon quay lai|khong dinh quay lai|khong can quay lai)\b/.test(normFull);
    const rejectsReconnect = /\b(?:khong muon quay lai|khong dinh quay lai|khong can quay lai)\b/.test(
      normFull
    );

    answerRequirements.push(
      { id: 'req_lingering', labelVi: 'Làm rõ lý do còn vướng bận hoặc nút thắt cũ', required: true },
      rejectsReconnect
        ? {
            id: 'req_respect_no_reconnect',
            labelVi: 'Tôn trọng quyết định KHÔNG quay lại; tập trung vào khép lại dư âm và giữ ranh giới',
            required: true,
          }
        : wantsReconnect
          ? {
              id: 'req_reconnect_eval',
              labelVi: 'Đánh giá trung thực mong muốn quay lại và điều kiện thực tế cần thay đổi trước khi nối lại',
              required: true,
            }
          : {
              id: 'req_reconnect',
              labelVi: 'Đánh giá trung thực khả năng kết nối lại theo các lá bài',
              required: true,
            },
      { id: 'req_boundary', labelVi: 'Đưa ra góc nhìn thực tế và bước đi giữ ranh giới', required: true }
    );
  } else if (primaryIntent === 'current_love') {
    answerRequirements.push(
      { id: 'req_current_pulse', labelVi: 'Phản ánh nhịp kết nối hiện tại của mối quan hệ chính thức', required: true },
      { id: 'req_current_friction', labelVi: 'Chỉ rõ điểm lệch nhịp hoặc nhu cầu chưa được nói thẳng', required: true },
      { id: 'req_current_action', labelVi: 'Gợi ý cách đối thoại tôn trọng và bền vững cho cả hai', required: true }
    );
  } else if (primaryIntent === 'study') {
    const alreadyFailed = /\b(?:da thi truot|da rot mon|thi truot roi|rot roi)\b/.test(normFull);
    const fearsFailing = /\b(?:so minh se thi truot|so thi truot|so rot mon|lo truot|so bi rot)\b/.test(normFull);
    answerRequirements.push(
      {
        id: 'req_study_state',
        labelVi: alreadyFailed
          ? 'Ghi nhận đúng sự kiện đã thi trượt/chưa đạt và tập trung vào phương án phục hồi thực tế'
          : fearsFailing
            ? 'Ghi nhận nỗi lo sợ thi trượt (chưa xảy ra) và phân tách lo âu với năng lực chuẩn bị thực tế'
            : 'Nêu rõ trạng thái học tập hiện tại từ trải bài',
        required: true,
      },
      { id: 'req_study_sw', labelVi: 'Chỉ rõ điểm mạnh và rào cản cụ thể', required: true },
      { id: 'req_study_plan', labelVi: 'Đề xuất hướng hành động thực tế có thể làm ngay', required: true }
    );
  } else if (primaryIntent === 'career') {
    answerRequirements.push(
      { id: 'req_career_state', labelVi: 'Phản ánh vị thế công việc hiện tại', required: true },
      { id: 'req_career_or', labelVi: 'Cân bằng giữa cơ hội và rủi ro cần kiểm chứng', required: true },
      { id: 'req_career_action', labelVi: 'Gợi ý bước chuẩn bị hoặc hành động thực tế', required: true }
    );
  } else if (primaryIntent === 'decision') {
    answerRequirements.push(
      { id: 'req_decision_compare', labelVi: 'Đặt rõ ưu/nhược và cái giá của từng phương án theo lá bài', required: true },
      { id: 'req_decision_criteria', labelVi: 'Đưa ra tiêu chí kiểm chứng thực tế để người xem tự chốt lựa chọn', required: true }
    );
  } else {
    answerRequirements.push(
      { id: 'req_direct', labelVi: 'Trả lời trực diện câu hỏi cốt lõi ngay phần mở đầu', required: true },
      { id: 'req_cards_synthesis', labelVi: 'Kết nối chặt chẽ các lá bài đã rút, đúng chiều xuôi/ngược', required: true },
      { id: 'req_practical', labelVi: 'Đưa ra gợi ý thực tế hoặc góc nhìn đắt giá', required: true }
    );
  }

  // Global cross-intent guards
  if (neverLabelAsExPartner) {
    answerRequirements.push({
      id: 'req_entity_accuracy',
      labelVi: 'Tôn trọng sự thật: người từng thích đơn phương KHÔNG PHẢI là người yêu cũ',
      required: true,
    });
  }
  if (suppressUnsolicitedHealing) {
    answerRequirements.push({
      id: 'req_no_unsolicited_healing',
      labelVi: 'Tôn trọng yêu cầu không giảng giải chữa lành / hoàn thiện bản thân',
      required: true,
    });
  }

  const unknowns = params.context?.unknowns?.length
    ? params.context.unknowns
    : ['Thời điểm cụ thể và quyết định chủ quan của người khác ngoài trải bài'];

  const adaptiveSections = buildAdaptiveSections(
    primaryIntent,
    suppressUnsolicitedHealing,
    Boolean(params.isFollowUp),
    relClass.state
  );

  const summaryParts = [
    `Ý định chính: ${primaryIntent}`,
    relClass.state !== 'none' ? `Trạng thái quan hệ: ${relClass.labelVi}` : '',
    secondaryIntents.length ? `Phụ: ${secondaryIntents.join(', ')}` : '',
    `Hiệu chỉnh tâm lý: ${psychologyCalibration}`,
    neverLabelAsExPartner ? 'Cảnh báo thực thể: KHÔNG gọi người từng thích là người yêu cũ' : '',
    suppressUnsolicitedHealing ? 'Loại trừ: KHÔNG khuyên hoàn thiện bản thân/chữa lành' : '',
  ].filter(Boolean);

  return {
    primaryIntent,
    secondaryIntents,
    relationshipState: relClass.state,
    relationshipStateLabelVi: relClass.labelVi,
    entitySignals: relClass.signals,
    curiosityFocus,
    personalFacts,
    timelineMarkers,
    emotions,
    decisionsMade,
    excludedTopics,
    unknowns,
    answerRequirements,
    adaptiveSections,
    neverLabelAsExPartner,
    suppressUnsolicitedHealing,
    psychologyCalibration,
    summaryVi: summaryParts.join(' · '),
  };
}

/**
 * Generates 2-3 context-aware follow-up suggestions that NEVER re-ask facts the user already provided.
 */
export function generateSmartFollowUpSuggestions4(
  drawnCards: DrawnCard[],
  intent: IntentAnalysis4
): string[] {
  const first = drawnCards[0]
    ? TAROT_DECK_MAP[drawnCards[0].cardId]?.nameVi ?? drawnCards[0].cardId
    : 'lá bài mở đầu';
  const last =
    drawnCards.length > 1
      ? TAROT_DECK_MAP[drawnCards[drawnCards.length - 1].cardId]?.nameVi ??
        drawnCards[drawnCards.length - 1].cardId
      : first;

  switch (intent.primaryIntent) {
    case 'future_partner':
      return [
        `Phong cách giao tiếp và cách thể hiện tình cảm của người yêu tương lai qua ${first} ra sao?`,
        `Trong bối cảnh nào hai người dễ chú ý đến nhau nhất theo mạch ${first} → ${last}?`,
        `Điểm dễ hòa hợp nhất và điểm dễ khác nhịp nhất khi hai người bắt đầu tìm hiểu là gì?`,
      ];
    case 'crush_love':
      if (
        intent.relationshipState === 'new_person_present' ||
        intent.relationshipState === 'new_person_talking' ||
        intent.relationshipState === 'getting_to_know'
      ) {
        return [
          `Điều gì ở ${first} giúp phân biệt sự hào hứng mới quen với ý định tìm hiểu nghiêm túc?`,
          `Nếu mình giữ nhịp trò chuyện tự nhiên và rõ ràng hơn, ${last} gợi mở phản hồi thế nào?`,
          `Mình nên quan sát tiêu chí thực tế nào ở người mới này trong 2–3 tuần tới?`,
        ];
      }
      return [
        `Dấu hiệu thực tế nào cho thấy đối phương thực sự có ý tiến tới thay vì chỉ giữ nhịp xã giao?`,
        `Nếu mình chủ động rõ ràng hơn một bước, năng lượng lá ${last} gợi mở phản hồi thế nào?`,
        `Điều gì giúp mình giữ sự chủ động mà không bị cuốn vào vòng suy đoán?`,
      ];
    case 'ex_partner':
      return [
        `Lá ${first} đang nói nhiều hơn về nỗi nhớ thói quen hay về một cơ hội thực sự?`,
        `Nếu có tương tác lại, tiêu chí cụ thể nào cho thấy vấn đề cũ đã thực sự thay đổi?`,
        `Cách khép lại dư âm gọn gàng nhất cho giai đoạn này theo ${last} là gì?`,
      ];
    case 'study':
      return [
        `Điểm nghẽn nào trong cách học hiện tại cần gỡ đầu tiên theo lá ${first}?`,
        `Trong 2 tuần tới nên ưu tiên củng cố nền tảng hay tăng tốc luyện bài theo ${last}?`,
        `Một thay đổi nhỏ trong lịch học giúp giảm quá tải nhưng vẫn giữ tiến độ là gì?`,
      ];
    case 'career':
      return [
        `Đâu là lợi thế nổi bật nhất của mình cần tận dụng lúc này theo ${first}?`,
        `Biến số rủi ro nào nên kiểm chứng kỹ trước khi chốt hướng đi ở ${last}?`,
        `Trong 30 ngày tới, bước chuẩn bị cụ thể nào giúp mình tăng quyền chủ động?`,
      ];
    default:
      return [
        `Đào sâu sự tương tác giữa ${first} và ${last} trong trải bài hiện tại.`,
        `Dấu hiệu thực tế nào mình nên quan sát trong thời gian tới để kiểm chứng?`,
        `Một bước đi gọn và rõ ràng nhất mình có thể thử ngay tuần này là gì?`,
      ];
  }
}
