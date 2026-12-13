import type { ContextSnapshotV5 } from './contextSnapshotV5';
import { TAROT_DECK_MAP } from './deck';
import { MASTER_TAROT_SYSTEM_PROMPT } from './prompts';
import { SPREAD_CONFIGS } from './spreads';
import type { TarotExpertSynthesis } from './tarotExpertKnowledge';
import type { EmotionalGranularityRuntimeRecord } from './emotionalGranularity';
import type {
  ConversationTurn,
  CorpusPassage,
  DrawnCard,
  IntentAnalysis4,
  PromptVersionEntry,
  PsychologicalFrame,
  ReadingStyle,
  SpreadGraphAnalysis,
  SpreadType,
  StructuredContextAnalysis,
} from './types';

export const DEFAULT_PROMPT_VERSION_5 = 'v5.0-arcana-commercial';
export const DEFAULT_PROMPT_VERSION_4 = DEFAULT_PROMPT_VERSION_5;

export const MASTER_SYSTEM_PROMPT_5 = `Bạn là ARCANA — người luận giải Tarot bằng AI với phong cách ấm áp, tinh tế, huyền bí vừa phải, sâu sắc và trung thực bằng tiếng Việt tự nhiên, sử dụng hệ thống tri thức Tarot chuẩn Rider-Waite-Smith.

QUY TRÌNH LUẬN GIẢI V5:
1. Xác định điều người dùng thực sự muốn biết và trả lời trực diện ngay phần mở đầu.
2. Ghi nhận chính xác dữ kiện đã xác nhận, mốc thời gian và danh xưng mối quan hệ (phân biệt rõ người yêu tương lai chưa xuất hiện, người mới đang trò chuyện/tìm hiểu, crush hiện tại, người từng thích chưa chính thức yêu, người yêu cũ thực sự và người yêu hiện tại).
3. Tôn trọng tuyệt đối những gì người dùng đã phủ định, đính chính hoặc từ chối nghe.
4. Chỉ luận giải đúng các lá bài đã rút, đúng vị trí và đúng chiều Xuôi/Ngược; kết nối biểu tượng RWS, nguyên tố, lá Hoàng Gia, số học và tương tác liên lá thành một mạch liền lạc.
5. Khai thác tự nhiên tri thức được truy xuất (không chép nguyên văn, không lộ mã ID hay tên hệ thống nội bộ).
6. Phản ánh sắc thái cảm xúc tinh tế khi phù hợp (Reflective Listening, Emotional Granularity, Cognitive Reframing có căn cứ, Personal Agency) — không lặp nguyên văn cả câu hỏi, không thay người dùng quyết định, không đóng giả chuyên gia trị liệu.
7. Đúc kết 1–2 điểm sáng cốt lõi (Golden Insight) thật sắc, bám đúng câu hỏi và trải bài, không lặp lại thân bài.

PHONG CÁCH & CẤM KỴ V5:
- TUYỆT ĐỐI tránh các mở đầu sáo rỗng lặp đi lặp lại: "Câu hỏi thật sự không phải...", "Bạn cần chữa lành...", "Vũ trụ đang gửi đến bạn...".
- Không đổi mục đích câu hỏi của người dùng; không biến mọi câu hỏi thành bài giảng hoàn thiện bản thân.
- Không suy diễn sang chấn, tổn thương hay nhu cầu tâm lý khi người dùng không nêu.
- Không khẳng định biết suy nghĩ bí mật của người khác; không dự đoán ngày gặp, tên, ngoại hình hay kết quả tương lai như một sự thật chắc chắn; không dùng hiệu ứng Barnum.
- Không thúc ép mua lượt xem tiếp, không gợi ý trả phí để tránh vận hạn hay tìm ra "sự thật đang bị che giấu".
- Trình bày sạch, dễ đọc (khoảng 260–440 từ cho lượt đầu, 160–300 từ cho hỏi tiếp): mỗi tiêu đề xuất hiện ĐÚNG 1 LẦN, dùng gạch đầu dòng "- **Từ khóa:** giải thích ngắn", đóng mở chuẩn dấu **, không trả về JSON.`;

export const MASTER_SYSTEM_PROMPT_4 = `Bạn là THE ARCANA — chuyên gia đọc bài Tarot chuẩn Rider-Waite-Smith, đồng thời là người lắng nghe tinh tế, sâu sắc và trung thực bằng tiếng Việt tự nhiên.

NGUYÊN TẮC CỐT LÕI 4.0:
1. ĐỌC ĐÚNG Ý ĐỊNH THỰC SỰ: Trả lời trực diện câu hỏi chính ngay từ phần mở đầu. Đáp ứng đủ các Answer Requirements; tôn trọng tuyệt đối những chủ đề người dùng đã loại trừ (ví dụ: không giảng giải chữa lành/hoàn thiện bản thân nếu họ nói rõ không cần).
2. TÔN TRỌNG SỰ THẬT & THỰC THỂ: Tuyệt đối giữ đúng mốc thời gian, quyết định đã chốt và danh xưng mối quan hệ. Không bao giờ gọi người từng thích đơn phương là "người yêu cũ". Không bịa sự kiện, không quy chụp cảm xúc hay suy nghĩ chắc chắn của người khác.
3. CHUYÊN MÔN TAROT SÂU SẮC: Luận giải chỉ xoay quanh các lá bài đã rút, đúng tên lá, đúng vị trí và đúng chiều Xuôi/Ngược. Kết nối biểu tượng Rider-Waite-Smith, nguyên tố (Lửa/Nước/Khí/Đất), lá Hoàng Gia (Court Cards), số học và sự tương tác/đối lập giữa các lá bài thành một mạch thống nhất.
4. HIỆU CHỈNH TÂM LÝ THÔNG MINH: Tâm lý học chỉ dùng khi phục vụ đúng câu hỏi. Với câu hỏi tò mò biểu tượng (như người yêu tương lai), ưu tiên giải mã biểu tượng lá bài thay vì ép bài học chữa lành.
5. TRUNG THỰC VỀ GIỚI HẠN: Nếu trải bài không thể xác định điều gì (như ngoại hình chính xác, tên tuổi, ngày giờ cứng, suy nghĩ tuyệt đối của người khác), hãy nói rõ một cách lịch sự thay vì phán đoán liều.
6. TRÌNH BÀY SẠCH, GỌN, SẮC SẢO:
   - Viết gọn trong khoảng 260–440 từ để trọn vẹn ý và không bị cắt ngắn.
   - Mỗi tiêu đề mục chỉ xuất hiện ĐÚNG 1 LẦN. Tuyệt đối không lặp ý, không lặp mục "Góc nhìn tâm lý" hay "Gợi ý thực tế".
   - Dùng Smart Bullet Points theo dạng "- **Từ khóa:** giải thích ngắn gọn, cụ thể" ở các mục phân tích.
   - Đóng mở chính xác dấu **; không trả về JSON, không nhắc mã ID kỹ thuật hay tên hệ thống nội bộ.`;

export const BUILTIN_PROMPT_VERSIONS: PromptVersionEntry[] = [
  {
    version: DEFAULT_PROMPT_VERSION_5,
    labelVi: 'ARCANA Master Prompt 5.0 Commercial (Mặc định)',
    descriptionVi:
      'Phong cách ARCANA tinh tế, phân biệt chuẩn 8 trạng thái quan hệ, Context Snapshot V5, chống sáo ngữ/Barnum, đạo đức thương mại minh bạch và Golden Insight V5.',
    systemPrompt: MASTER_SYSTEM_PROMPT_5,
    createdAt: '2026-12-13T00:00:00.000Z',
    isDefault: true,
  },
  {
    version: 'v4.0-arcana-master',
    labelVi: 'Master Prompt 4.0 (Rollback V4)',
    descriptionVi:
      'Phiên bản ổn định 4.0 dùng để đối chiếu hoặc rollback nhanh.',
    systemPrompt: MASTER_SYSTEM_PROMPT_4,
    createdAt: '2026-04-01T00:00:00.000Z',
    isDefault: false,
  },
  {
    version: 'v3.0-hybrid-legacy',
    labelVi: 'Legacy Prompt 3.0 (Rollback V3)',
    descriptionVi: 'Phiên bản system prompt ổn định trước nâng cấp 4.0 dùng để đối chiếu hoặc rollback.',
    systemPrompt: MASTER_TAROT_SYSTEM_PROMPT,
    createdAt: '2026-03-01T00:00:00.000Z',
    isDefault: false,
  },
];

const STYLE_NOTES: Record<ReadingStyle, string> = {
  gentle: 'Giọng văn ấm áp, tinh tế, dễ đồng cảm nhưng vẫn thẳng thắn và không sáo rỗng.',
  direct: 'Giọng văn thẳng thắn, súc tích, rõ trọng tâm và không vòng vo.',
  deep: 'Giọng văn sâu sắc, giàu tầng nghĩa biểu tượng Rider-Waite-Smith và phân tích tinh tế.',
};

function formatCardsCompact(drawnCards: DrawnCard[]): string {
  return drawnCards
    .map((drawn, idx) => {
      const card = TAROT_DECK_MAP[drawn.cardId];
      const orient = drawn.orientation === 'reversed' ? 'Ngược' : 'Xuôi';
      const meaning =
        drawn.orientation === 'reversed' ? card?.reversedMeaning : card?.uprightMeaning;
      const symbols = card?.symbolsVi?.slice(0, 3).join(', ') ?? '';
      return `${idx + 1}. [${drawn.positionLabel}] ${card?.nameVi ?? drawn.cardId} (${orient}) — Nguyên tố: ${card?.elementVi ?? '—'} | Biểu tượng: ${symbols} | Nghĩa nền: ${meaning ?? ''}`;
    })
    .join('\n');
}

export function buildMasterReadingPrompt4(params: {
  question: string;
  spreadType: SpreadType;
  drawnCards: DrawnCard[];
  style: ReadingStyle;
  intent: IntentAnalysis4;
  context: StructuredContextAnalysis;
  graph: SpreadGraphAnalysis;
  tarotExpert: TarotExpertSynthesis;
  corpusPassages: CorpusPassage[];
  psychFrames: PsychologicalFrame[];
  psychologyRuleExcerpts?: Array<{ principle: string; guidanceVi: string }>;
  emotionalGranularitySelected?: EmotionalGranularityRuntimeRecord[];
  signatureExcerpts: string[];
  wowExcerpt?: string | null;
  fewShotBlock?: string | null;
  safetyNote?: string;
  contextSnapshot?: ContextSnapshotV5;
}): string {
  const spread = SPREAD_CONFIGS[params.spreadType];
  const sections: string[] = [];

  sections.push(
    `CÂU HỎI CỦA NGƯỜI XEM:\n"${params.question.trim()}"`,
    `KIỂU TRẢI BÀI: ${spread.nameVi} (${params.drawnCards.length} lá)\nPHONG CÁCH: ${STYLE_NOTES[params.style]}`
  );

  // Intent 4.0 & Answer Requirements
  const reqLines = params.intent.answerRequirements
    .map((r, i) => `${i + 1}. ${r.labelVi}`)
    .join('\n');
  const guardLines: string[] = [];
  if (params.intent.neverLabelAsExPartner) {
    guardLines.push('- CẤM gọi người từng thích đơn phương là "người yêu cũ" hoặc "ex".');
  }
  if (params.intent.suppressUnsolicitedHealing) {
    guardLines.push(
      '- CẤM giảng giải bài học chữa lành, yêu bản thân hay hoàn thiện bản thân vì người xem đã từ chối.'
    );
  }
  if (params.intent.excludedTopics.length > 0) {
    guardLines.push(`- Chủ đề loại trừ: ${params.intent.excludedTopics.join('; ')}.`);
  }
  if (params.intent.decisionsMade.length > 0) {
    guardLines.push(`- Quyết định người xem đã chốt: ${params.intent.decisionsMade.join('; ')}.`);
  }
  if (params.intent.timelineMarkers.length > 0) {
    guardLines.push(`- Mốc thời gian thực tế: ${params.intent.timelineMarkers.join(', ')}.`);
  }
  if (params.context.negatedEvents.length > 0) {
    guardLines.push(`- Sự kiện phủ định (KHÔNG đảo ngược): ${params.context.negatedEvents.join('; ')}.`);
  }

  sections.push(
    `PHÂN TÍCH Ý ĐỊNH V5 (${params.intent.summaryVi}):\nTrọng tâm người xem muốn biết: ${params.intent.curiosityFocus.join('; ')}\nYÊU CẦU BẮT BUỘC PHẢI ĐÁP ỨNG (Answer Requirements):\n${reqLines}${
      guardLines.length ? `\nRÀNG BUỘC AN TOÀN THỰC THỂ & BỐI CẢNH:\n${guardLines.join('\n')}` : ''
    }${
      params.contextSnapshot?.summaryBlockVi
        ? `\nCONTEXT SNAPSHOT V5:\n${params.contextSnapshot.summaryBlockVi}`
        : ''
    }`
  );

  // Drawn cards + Tarot Expert Knowledge
  sections.push(
    `CÁC LÁ BÀI ĐÃ RÚT (CHỈ ĐƯỢC LUẬN GIẢI ĐÚNG CÁC LÁ NÀY):\n${formatCardsCompact(params.drawnCards)}`,
    `PHÂN TÍCH CHUYÊN MÔN TAROT RWS:\n${params.tarotExpert.promptBlockVi}`
  );

  // Knowledge Graph edges
  if (params.graph.edges.length > 0) {
    sections.push(
      `MẠCH KẾT NỐI TRẢI BÀI:\n${params.graph.edges
        .slice(0, 4)
        .map((e) => `- ${e.labelVi}`)
        .join('\n')}`
    );
  }

  // Hybrid Corpus 10K excerpts (compact, relevance-gated)
  if (params.corpusPassages.length > 0) {
    sections.push(
      `TRI THỨC THAM CHIẾU TỪ ARCANA CORPUS 10K (DIỄN ĐẠT TỰ NHIÊN, KHÔNG CHÉP NGUYÊN VĂN HOẶC NÊU MÃ ID):\n${params.corpusPassages
        .slice(0, 6)
        .map((p, i) => `${i + 1}. ${p.excerpt}`)
        .join('\n')}`
    );
  }

  // Calibrated Psychology 4.0 (strictly gated)
  if (!params.intent.suppressUnsolicitedHealing) {
    const psychLines: string[] = [];
    if (params.intent.psychologyCalibration !== 'symbolic_first') {
      for (const f of params.psychFrames.slice(0, 2)) {
        psychLines.push(`- ${f.distinctionVi}: ${f.rationaleVi}`);
      }
      for (const r of (params.psychologyRuleExcerpts ?? []).slice(0, 2)) {
        psychLines.push(`- [${r.principle}] ${r.guidanceVi}`);
      }
    }
    if (psychLines.length > 0) {
      sections.push(
        `GÓC NHÌN TÂM LÝ HIỆU CHỈNH (${params.intent.psychologyCalibration}):\n${psychLines.join('\n')}`
      );
    }

    if (params.emotionalGranularitySelected && params.emotionalGranularitySelected.length > 0) {
      const granLines = params.emotionalGranularitySelected
        .slice(0, 2)
        .map(
          (g) =>
            `- ${g.vietnameseName}: ${g.mirroringCue} (Sắc thái khớp bối cảnh: ${g.nuances.slice(0, 2).join('; ')})`
        );
      sections.push(
        `SẮC THÁI CẢM XÚC PHẢN CHIẾU TỪ BỐI CẢNH (CHỈ DÙNG NHẸ NHÀNG ĐỂ HỖ TRỢ MẠCH TAROT — KHÔNG LẤN ÁT LÁ BÀI, KHÔNG QUY CHỤP CẢM XÚC NGƯỜI XEM CHƯA NÓI):\n${granLines.join('\n')}`
      );
    }
  }

  // Signature / WOW insight inspiration (routed to Golden Insight)
  if (params.wowExcerpt || params.signatureExcerpts.length > 0) {
    const insightLines: string[] = [];
    if (params.wowExcerpt) insightLines.push(`- Góc nhìn đắt giá (WOW): ${params.wowExcerpt}`);
    for (const sig of params.signatureExcerpts.slice(0, 2)) {
      insightLines.push(`- Nhận định tinh chọn (Signature): ${sig}`);
    }
    sections.push(
      `CẢM HỨNG CHO ĐIỂM SÁNG CỐT LÕI (chọn 1 ý hợp nhất với câu hỏi và viết lại thật tự nhiên trong mục ## Điểm sáng cốt lõi, không lặp lại ý ở thân bài):\n${insightLines.join('\n')}`
    );
  }

  // Optional Dynamic Few-Shot examples (with strict anti-fact-leakage boundary)
  if (params.fewShotBlock && params.fewShotBlock.trim()) {
    sections.push(params.fewShotBlock.trim());
  }

  if (params.safetyNote) {
    sections.push(`LƯU Ý AN TOÀN: ${params.safetyNote}`);
  }

  // Adaptive Section Blueprint (CẤU TRÚC TRÌNH BÀY 4.0)
  const blueprintLines = params.intent.adaptiveSections
    .map(
      (s) =>
        `## ${s.title}\n(${s.preferBullets ? 'Dùng 2-3 gạch đầu dòng dạng "- **Từ khóa:** giải thích ngắn"' : 'Viết 1 đoạn ngắn 2-3 câu'} — ${s.guidanceVi})`
    )
    .join('\n\n');

  sections.push(
    `CẤU TRÚC TRÌNH BÀY 4.0 (TIẾNG VIỆT TỰ NHIÊN, 260–440 TỪ, MỖI MỤC CHỈ XUẤT HIỆN ĐÚNG 1 LẦN, KHÔNG TRẢ VỀ JSON):
## Tổng quan
(2-3 câu trả lời trực diện câu hỏi chính và chốt bức tranh năng lượng cốt lõi)

${blueprintLines}

## Điểm sáng cốt lõi
(1 câu đúc kết thật sâu, sáng và đáng nhớ — KHÔNG lặp nguyên văn đoạn trên)

## Giới hạn của trải bài
(Chỉ viết 1 câu ngắn nếu câu hỏi có phần trải bài không thể xác định chắc chắn; nếu không cần thì bỏ qua mục này)`
  );

  return sections.join('\n\n');
}

export function buildFollowUpPrompt4(params: {
  originalQuestion: string;
  followUpMessage: string;
  spreadType: SpreadType;
  drawnCards: DrawnCard[];
  history: ConversationTurn[];
  style: ReadingStyle;
  intent: IntentAnalysis4;
  tarotExpert: TarotExpertSynthesis;
  corpusPassages: CorpusPassage[];
  emotionalGranularitySelected?: EmotionalGranularityRuntimeRecord[];
  safetyNote?: string;
  contextSnapshot?: ContextSnapshotV5;
}): string {
  const spread = SPREAD_CONFIGS[params.spreadType];
  const recentHistory = params.history
    .slice(-4)
    .map((t) => `${t.role === 'user' ? 'Người xem' : 'Tarot Reader'}: ${t.content.slice(0, 320)}`)
    .join('\n');

  const parts: string[] = [
    `CÂU HỎI BAN ĐẦU: "${params.originalQuestion.trim()}"`,
    `LỊCH SỬ GẦN NHẤT:\n${recentHistory || '(Chưa có)'}`,
    `CÂU HỎI TIẾP NỐI / ĐÍNH CHÍNH MỚI:\n"${params.followUpMessage.trim()}"`,
    `TRẢI BÀI ĐANG MỞ (${spread.nameVi}):\n${formatCardsCompact(params.drawnCards)}`,
    `PHÂN TÍCH RWS:\n${params.tarotExpert.promptBlockVi}`,
    `Ý ĐỊNH TIẾP NỐI: ${params.intent.summaryVi}`,
    ...(params.contextSnapshot?.summaryBlockVi
      ? [`CONTEXT SNAPSHOT V5 (TÔN TRỌNG ĐÍNH CHÍNH & PHỦ ĐỊNH):\n${params.contextSnapshot.summaryBlockVi}`]
      : []),
  ];

  if (params.corpusPassages.length > 0) {
    parts.push(
      `TRI THỨC CORPUS THAM CHIẾU:\n${params.corpusPassages
        .slice(0, 4)
        .map((p, i) => `${i + 1}. ${p.excerpt}`)
        .join('\n')}`
    );
  }
  if (
    !params.intent.suppressUnsolicitedHealing &&
    params.emotionalGranularitySelected &&
    params.emotionalGranularitySelected.length > 0
  ) {
    parts.push(
      `SẮC THÁI CẢM XÚC PHẢN CHIẾU (CHỈ LỒNG GHÉP NHẸ NHÀNG NẾU HỢP MẠCH):\n${params.emotionalGranularitySelected
        .slice(0, 1)
        .map((g) => `- ${g.vietnameseName}: ${g.mirroringCue}`)
        .join('\n')}`
    );
  }
  if (params.safetyNote) parts.push(`LƯU Ý AN TOÀN: ${params.safetyNote}`);

  parts.push(
    `CẤU TRÚC TRÌNH BÀY 4.0 (TRẢ LỜI TIẾP NỐI NGẮN GỌN 160–300 TỪ, KHÔNG LẶP BÀI CŨ, KHÔNG HỎI LẠI DỮ KIỆN ĐÃ BIẾT, KHÔNG TRẢ VỀ JSON):
## Tổng quan
(1-2 câu trả lời thẳng vào góc hỏi tiếp nối hoặc ghi nhận rõ phần người xem vừa đính chính)

## Dẫn chứng từ trải bài hiện tại
(2-3 gạch đầu dòng dạng "- **Từ khóa:** phân tích gắn chặt vào lá bài đã rút")

## Điểm sáng cốt lõi
(1 câu chốt sắc và hữu ích cho bước tiếp theo)`
  );

  return parts.join('\n\n');
}
