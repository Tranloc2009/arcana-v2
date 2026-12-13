import { normalizeVietnameseText } from './contextEngine';
import { TAROT_DECK_MAP } from './deck';
import type {
  AdaptiveSectionPlan,
  AnswerRequirement,
  DrawnCard,
  IntentAnalysis4,
  IntentCategory4,
  StructuredContextAnalysis,
} from './types';

function extractMatches(text: string, patterns: Array<{ regex: RegExp; label: string }>): string[] {
  const found: string[] = [];
  for (const p of patterns) {
    if (p.regex.test(text) && !found.includes(p.label)) {
      found.push(p.label);
    }
  }
  return found;
}

function buildAdaptiveSections(
  primary: IntentCategory4,
  suppressHealing: boolean,
  isFollowUp: boolean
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

    case 'crush_love':
      return [
        {
          id: 'current_feelings',
          title: 'Cảm xúc và động lực hiện tại',
          guidanceVi:
            'Soi chiếu động lực tương tác giữa hai người qua trải bài (không khẳng định chắc chắn suy nghĩ thầm kín trong đầu đối phương).',
          preferBullets: true,
        },
        {
          id: 'ambiguity_root',
          title: 'Điều đang khiến mối quan hệ mập mờ',
          guidanceVi: 'Chỉ ra nguyên nhân lệch nhịp, sự dè dặt hoặc thiếu rõ ràng thể hiện qua các lá bài.',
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
 * Intent Understanding 4.0:
 * Deeply decomposes Vietnamese Tarot queries into primary/secondary intents, curiosity focus,
 * confirmed personal facts, timeline markers, decisions made, excluded topics, unknowns,
 * entity-label guards (e.g., never mislabel a past unrequited crush as "người yêu cũ"),
 * psychology calibration, Answer Requirements, and Adaptive Response Sections.
 */
export function analyzeIntent4(params: {
  question: string;
  context?: StructuredContextAnalysis;
  drawnCards: DrawnCard[];
  isFollowUp?: boolean;
  followUpMessage?: string;
}): IntentAnalysis4 {
  const fullText = params.isFollowUp && params.followUpMessage
    ? `${params.question}\n${params.followUpMessage}`
    : params.question;
  const activeText = params.isFollowUp && params.followUpMessage
    ? params.followUpMessage
    : params.question;
  const normFull = normalizeVietnameseText(fullText);
  const normActive = normalizeVietnameseText(activeText);

  // 1. Detect excluded topics & explicit user boundaries FIRST
  const excludedTopics: string[] = [];
  const suppressHealingPatterns = [
    /(?:khong can|dung|khong muon|bo qua)[^\n,.]{0,36}(?:hoan thien ban than|chua lanh|yeu ban than|loi khuyen|giang dao|tu phat trien)/i,
    /(?:chu khong can|khong hoi ve)[^\n,.]{0,36}(?:hoan thien|chua lanh|ban than)/i,
  ];
  const suppressUnsolicitedHealing = suppressHealingPatterns.some((rx) => rx.test(normFull));
  if (suppressUnsolicitedHealing) {
    excludedTopics.push('Không cần lời khuyên hoàn thiện bản thân hoặc chữa lành chung chung');
  }
  if (/(?:khong muon quay lai|khong dinh quay lai|da bo cuoc|da dung theo duoi|khong con hy vong quay lai)/.test(normFull)) {
    excludedTopics.push('Không tìm kiếm lời khuyên quay lại với người cũ / người từng thích');
  }

  // 2. Entity distinction guard: past unrequited crush MUST NEVER be labeled "người yêu cũ"
  const mentionsUnrequitedCrush =
    /(?:tung thich|thich don phuong|theo duoi|crush|thich mot nguoi|cam nang)/.test(normFull) &&
    !/(?:nguoi yeu cu|nyc|ex|tung quen nhau|tung yeu nhau|chia tay nguoi yeu)/.test(normFull);
  const neverLabelAsExPartner = mentionsUnrequitedCrush;

  // 3. Score candidate intents
  const scores: Record<IntentCategory4, number> = {
    future_partner: 0,
    crush_love: 0,
    ex_partner: 0,
    current_love: 0,
    study: 0,
    career: 0,
    self_direction: 0,
    decision: 0,
    follow_up: params.isFollowUp ? 6 : 0,
    general: 1,
  };

  if (/(?:nguoi yeu tuong lai|nua kia tuong lai|nguoi sap den|nguoi moi|ban doi tuong lai|nguoi yeu tiep theo|khi nao co nguoi yeu|se gap ai|tinh duyen sap toi)/.test(normActive)) {
    scores.future_partner += 10;
  }
  if (/(?:crush|thich don phuong|map mo|situationship|theo duoi|nhan tin|seen|bat den xanh|ban ay co thich|nguoi ay co thich|tinh cam cua ban ay)/.test(normActive)) {
    scores.crush_love += 8;
  }
  if (/(?:nguoi yeu cu|nyc|chia tay|quay lai voi|nguoi cu|ex\b)/.test(normActive) && !neverLabelAsExPartner) {
    scores.ex_partner += 9;
  }
  if (/(?:nguoi yeu hien tai|ban trai|ban gai|vo chong|chong minh|vo minh|moi quan he hien tai|chung minh dang quen)/.test(normActive)) {
    scores.current_love += 8;
  }
  if (/(?:hoc tap|thi cu|dai hoc|ielts|diem so|luan van|khoa luan|hoc bong|du hoc|on thi|mon hoc|truong hoc)/.test(normActive)) {
    scores.study += 9;
  }
  if (/(?:cong viec|su nghiep|nhay viec|nghi viec|phong van|thang chuc|luong|du an|kinh doanh|startup|sếp|dong nghiep|thuc tap)/.test(normActive)) {
    scores.career += 9;
  }
  if (/(?:nen chon|lua chon|quyet dinh|hay la|phuong an|nen tiep tuc hay dung|nen o lai hay di)/.test(normActive)) {
    scores.decision += 6;
  }
  if (/(?:dinh huong ban than|tuong lai cua minh|con duong sap toi|minh nen lam gi|phat trien ban than|giai doan toi cua minh)/.test(normActive)) {
    scores.self_direction += 6;
  }

  // If question explicitly asks about future partner AFTER mentioning a past crush, future_partner dominates
  if (scores.future_partner >= 10) {
    scores.crush_love = Math.min(scores.crush_love, 3);
    scores.ex_partner = 0;
  }

  const ranked = (Object.entries(scores) as Array<[IntentCategory4, number]>)
    .filter(([k, v]) => k !== 'general' && v > 0)
    .sort((a, b) => b[1] - a[1]);

  const primaryIntent: IntentCategory4 =
    params.isFollowUp && ranked[0]?.[0] === 'follow_up'
      ? 'follow_up'
      : ranked[0]?.[0] ?? 'general';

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
    { regex: /(?:cam xuc|suy nghi|co thich|co nho|co tinh cam)/, label: 'Động lực cảm xúc & mức độ sẵn sàng' },
    { regex: /(?:tien trien|tuong lai|ket qua|di den dau)/, label: 'Xu hướng tiến triển trong thời gian tới' },
    { regex: /(?:nen lam gi|hanh dong|buoc tiep theo|cach xu ly|goi y)/, label: 'Hành động cụ thể và tiêu chí thực tế' },
    { regex: /(?:diem manh|loi the|co hoi)/, label: 'Điểm mạnh và cơ hội nổi bật' },
    { regex: /(?:rao can|rui ro|kho khan|can luu y)/, label: 'Rào cản và điểm cần lưu ý' },
  ]);

  if (curiosityFocus.length === 0) {
    if (primaryIntent === 'future_partner') {
      curiosityFocus.push('Năng lượng & tính cách người yêu tương lai', 'Bối cảnh gặp gỡ & tương tác');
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
  const timelineRegex = /\b(\d+\s*(?:ngay|tuan|thang|nam)|hom qua|tuan truoc|thang truoc|nam ngoai|gan day|sap toi|hien tai)\b/gi;
  const timelineMarkers = Array.from(
    new Set([
      ...(params.context?.timelineMarkers ?? []),
      ...Array.from(normFull.matchAll(timelineRegex)).map((m) => m[0].trim()),
    ])
  ).slice(0, 6);

  const decisionsMade = extractMatches(normFull, [
    { regex: /(?:da dung theo duoi|da buong|da dung lai|quyet dinh dung)/, label: 'Đã chủ động dừng theo đuổi' },
    { regex: /(?:khong muon quay lai|khong dinh quay lai)/, label: 'Không muốn quay lại kết nối cũ' },
    { regex: /(?:da chia tay|da ket thuc)/, label: 'Mối quan hệ cũ đã kết thúc' },
    { regex: /(?:muon doi viec|muon nghi viec|du dinh chuyen)/, label: 'Đang cân nhắc chuyển hướng' },
    { regex: /(?:da nop|da dang ky|da quyet dinh thi)/, label: 'Đã bắt đầu hành động cho mục tiêu' },
  ]);

  const emotions = Array.from(
    new Set([
      ...(params.context?.emotions ?? []),
      ...extractMatches(normFull, [
        { regex: /(?:to mo|muon biet|hao huc)/, label: 'Tò mò / muốn khám phá' },
        { regex: /(?:met moi|nan|kiet suc|ap luc)/, label: 'Mệt mỏi / áp lực' },
        { regex: /(?:lo lang|so|hoang mang|bat an)/, label: 'Lo lắng / phân vân' },
        { regex: /(?:buon|ton thuong|tiec nuoi|nho)/, label: 'Vương bận cảm xúc' },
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

  // 7. Build explicit Answer Requirements (checklist the reader MUST satisfy)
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
  } else if (primaryIntent === 'crush_love') {
    answerRequirements.push(
      { id: 'req_feelings', labelVi: 'Phân tích cảm xúc & động lực hiện tại (không đọc suy nghĩ tuyệt đối)', required: true },
      { id: 'req_ambiguity', labelVi: 'Chỉ ra nguyên nhân gây mập mờ hoặc lệch nhịp', required: true },
      { id: 'req_progress', labelVi: 'Đánh giá xu hướng tiến triển và gợi ý hành động tự tôn', required: true }
    );
  } else if (primaryIntent === 'ex_partner') {
    answerRequirements.push(
      { id: 'req_lingering', labelVi: 'Làm rõ lý do còn vướng bận hoặc nút thắt cũ', required: true },
      { id: 'req_reconnect', labelVi: 'Đánh giá trung thực khả năng kết nối lại theo các lá bài', required: true },
      { id: 'req_boundary', labelVi: 'Đưa ra góc nhìn thực tế và bước đi giữ ranh giới', required: true }
    );
  } else if (primaryIntent === 'study') {
    answerRequirements.push(
      { id: 'req_study_state', labelVi: 'Nêu rõ trạng thái học tập hiện tại từ trải bài', required: true },
      { id: 'req_study_sw', labelVi: 'Chỉ rõ điểm mạnh và rào cản cụ thể', required: true },
      { id: 'req_study_plan', labelVi: 'Đề xuất hướng hành động thực tế có thể làm ngay', required: true }
    );
  } else if (primaryIntent === 'career') {
    answerRequirements.push(
      { id: 'req_career_state', labelVi: 'Phản ánh vị thế công việc hiện tại', required: true },
      { id: 'req_career_or', labelVi: 'Cân bằng giữa cơ hội và rủi ro cần kiểm chứng', required: true },
      { id: 'req_career_action', labelVi: 'Gợi ý bước chuẩn bị hoặc hành động thực tế', required: true }
    );
  } else {
    answerRequirements.push(
      { id: 'req_direct', labelVi: 'Trả lời trực diện câu hỏi cốt lõi ngay phần mở đầu', required: true },
      { id: 'req_cards_synthesis', labelVi: 'Kết nối chặt chẽ các lá bài đã rút, đúng chiều xuôi/ngược', required: true },
      { id: 'req_practical', labelVi: 'Đưa ra gợi ý thực tế hoặc góc nhìn đắt giá', required: true }
    );
  }

  const unknowns = params.context?.unknowns?.length
    ? params.context.unknowns
    : ['Thời điểm cụ thể và quyết định chủ quan của người khác ngoài trải bài'];

  const adaptiveSections = buildAdaptiveSections(
    primaryIntent,
    suppressUnsolicitedHealing,
    Boolean(params.isFollowUp)
  );

  const summaryParts = [
    `Ý định chính: ${primaryIntent}`,
    secondaryIntents.length ? `Phụ: ${secondaryIntents.join(', ')}` : '',
    `Hiệu chỉnh tâm lý: ${psychologyCalibration}`,
    neverLabelAsExPartner ? 'Cảnh báo thực thể: KHÔNG gọi người từng thích là người yêu cũ' : '',
    suppressUnsolicitedHealing ? 'Loại trừ: KHÔNG khuyên hoàn thiện bản thân/chữa lành' : '',
  ].filter(Boolean);

  return {
    primaryIntent,
    secondaryIntents,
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
