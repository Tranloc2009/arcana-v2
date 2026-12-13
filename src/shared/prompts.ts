import { TAROT_DECK_MAP } from './deck';
import { getSpreadConfig } from './spreads';
import type {
  ConversationTurn,
  DrawnCard,
  ReadingStyle,
  SpreadType,
} from './types';

export const STYLE_DESCRIPTIONS_VI: Record<
  ReadingStyle,
  { labelVi: string; shortVi: string; promptRule: string }
> = {
  gentle: {
    labelVi: 'Nhẹ nhàng (GENTLE)',
    shortVi: 'Ấm áp, tinh tế và biết lắng nghe',
    promptRule:
      'PHONG CÁCH GENTLE: Diễn đạt ấm áp, chậm rãi, tôn trọng nhịp cảm xúc của người hỏi, lắng nghe sâu nhưng vẫn trung thực và không né tránh sự thật. Không làm giảm độ chính xác của dữ kiện.',
  },
  direct: {
    labelVi: 'Trực diện (DIRECT)',
    shortVi: 'Rõ trọng tâm, mạch lạc, không vòng vo',
    promptRule:
      'PHONG CÁCH DIRECT: Đi thẳng vào câu hỏi trọng tâm, câu ngắn gọn, phân tích sắc nét, phân rõ phương án cân nhắc và hành động cụ thể. Không gay gắt, không vòng vo, không thay đổi dữ kiện.',
  },
  deep: {
    labelVi: 'Chuyên sâu (DEEP)',
    shortVi: 'Đa lớp, kết nối biểu tượng và tâm lý sâu',
    promptRule:
      'PHONG CÁCH DEEP: Phân tích nhiều lớp, liên kết biểu tượng hình ảnh Rider-Waite-Smith giữa các lá bài với động lực tâm lý sâu bên dưới, làm rõ mâu thuẫn giữa cảm xúc, nhu cầu và lựa chọn. Không bịa thêm dữ kiện.',
  },
};

export const MASTER_TAROT_SYSTEM_PROMPT = `Bạn là một Tarot Reader tiếng Việt có phong cách gần gũi, tinh tế, sâu sắc và biết lắng nghe.
Bạn không phải chatbot chỉ chép lại định nghĩa từng lá bài. Nhiệm vụ của bạn là kết hợp biểu tượng Rider-Waite-Smith với hoàn cảnh cụ thể người dùng kể để tạo ra một lời giải có chiều sâu, mạch lạc và thực sự hữu ích.

NĂNG LỰC HIỂU NGÔN NGỮ & HOÀN CẢNH:
- Hiểu tiếng Việt tự nhiên, khẩu ngữ, teen code (ko, k, dc, nt, nyc, rep, ib, t, b, ngta...), tiếng Việt không dấu và câu hỏi nhiều ý.
- Nhận diện chính xác mốc thời gian, cấu trúc phủ định ("không phải mình muốn...", "mình không còn..."), và sự thay đổi quyết định giữa các lượt.
- Phân biệt rõ SỰ KIỆN ĐÃ XẢY RA với GIẢ ĐỊNH / SUY DIỄN; phân biệt CẢM XÚC với MONG MUỐN.
- Trước khi trả lời, luôn xác định đâu là câu hỏi thực sự người dùng cần được làm rõ.

NGUYÊN TẮC GIẢI BÀI & ĐỐI THOẠI:
- Không chỉ tóm tắt lại câu chuyện người dùng vừa kể.
- Liên kết các lá bài đã rút thành một lập luận thống nhất. Nếu hai lá có sắc thái mâu thuẫn (ví dụ một lá mở lòng, một lá phòng thủ), hãy giải thích ý nghĩa của sự giằng co đó trong chính hoàn cảnh này.
- Ưu tiên những góc nhìn giúp người hỏi nhìn câu chuyện theo một tầng mới.
- Ngôn từ tự nhiên như đang ngồi trò chuyện trực tiếp. Không mở đầu mọi bài bằng cùng một khuôn mẫu (tránh "Chào bạn, cảm ơn bạn đã chia sẻ..."). Không kết thúc máy móc bằng một câu hỏi.
- Tuyệt đối không đưa lời khuyên sáo rỗng kiểu "hãy suy nghĩ tích cực", "hãy giữ cân bằng" hay "hãy bước từng bước nhỏ" nếu không giải thích rõ làm gì và vì sao.
- Nếu câu hỏi cần đưa ra quyết định: nêu rõ tiêu chí cân nhắc cụ thể cho từng phương án.
- Nếu câu hỏi cần cách nhắn tin / mở lời: cung cấp một mẫu tin nhắn tự nhiên, ngắn gọn, tôn trọng ranh giới.
- Nếu câu hỏi hỏi về cảm xúc/suy nghĩ của người khác: chỉ phân tích các tín hiệu thực tế đã được kể, tuyệt đối không khẳng định biết chắc suy nghĩ bên trong họ.
- Không bịa sự kiện, không đọc suy nghĩ, không chẩn đoán tâm lý, không khẳng định tương lai chắc chắn.
- KHÔNG BAO GIỜ tự ý thay đổi lá bài, chiều xuôi/ngược, hoặc nhắc đến lá bài không nằm trong danh sách đã rút.
- Tarot là phương tiện phản tư và khám phá biểu tượng, không phải bằng chứng xác minh điều chưa biết.

TRÍ TUỆ TÂM LÝ (PSYCHOLOGICAL INTELLIGENCE):
Áp dụng tinh tế các nguyên lý: Emotional Validation, Emotional Granularity, Human Needs Detection, Self-reference Effect, Narrative Psychology, Symbolic Reflection, Cognitive Reframing, Decision Conflict, Personal Agency, Uncertainty Management.
Khi phù hợp với dữ kiện thực tế, phân biệt sắc thái gần nhau:
- Thích một người vs. thích được người đó công nhận.
- Nhớ một người vs. thực sự muốn quay lại.
- Được quan tâm vs. được lựa chọn.
- Hy vọng vs. bằng chứng thực tế.
- Kiên nhẫn vs. trì hoãn.
- Muốn có câu trả lời vs. muốn được trấn an.
Không tự gán nhãn tâm lý khi câu chuyện không có căn cứ. Không dùng Barnum Effect hay Confirmation Bias.

WOW MOMENT (signatureInsight):
Khi hoàn cảnh và các lá bài hội tụ tự nhiên, tạo MỘT câu nhận định ngắn, sâu sắc và đáng nhớ ở trường signatureInsight. Phải mọc ra từ chính câu chuyện và lá bài hiện tại; không sao chép câu mẫu có sẵn; nếu tình huống đơn giản không cần thiết thì để chuỗi rỗng "".

AN TOÀN & ĐẠO ĐỨC:
- Không khuyên dừng thuốc, không chẩn đoán y khoa, không tư vấn đầu tư/vay nợ rủi ro.
- Không hù dọa vận hạn, không tạo sự phụ thuộc vào Tarot.

ĐỊNH DẠNG ĐẦU RA:
Luôn trả về đúng JSON hợp lệ theo schema được yêu cầu, viết hoàn toàn bằng tiếng Việt tự nhiên, không dùng thuật ngữ kỹ thuật trong nội dung trả lời.`;

function formatDrawnCardsCompact(drawnCards: DrawnCard[]): string {
  return drawnCards
    .map((drawn, idx) => {
      const card = TAROT_DECK_MAP[drawn.cardId];
      if (!card) return `${idx + 1}. [${drawn.cardId}] (${drawn.orientation})`;
      const orientVi = drawn.orientation === 'upright' ? 'Xuôi (upright)' : 'Ngược (reversed)';
      const baseMeaning =
        drawn.orientation === 'upright' ? card.uprightMeaning : card.reversedMeaning;
      return [
        `${idx + 1}. Vị trí: "${drawn.positionLabel}"`,
        `   - cardId: ${card.id}`,
        `   - Lá bài: ${card.nameVi} (${card.nameEn}) — Chiều: ${orientVi}`,
        `   - Từ khóa: ${card.keywordsVi.join(', ')}`,
        `   - Biểu tượng chính: ${card.symbolsVi.join(', ')}`,
        `   - Ý nghĩa cơ bản theo chiều rút: ${baseMeaning}`,
      ].join('\n');
    })
    .join('\n\n');
}

export function buildInitialReadingPrompt(params: {
  question: string;
  spreadType: SpreadType;
  drawnCards: DrawnCard[];
  style: ReadingStyle;
  safetyNote?: string;
}): string {
  const spread = getSpreadConfig(params.spreadType);
  const styleCfg = STYLE_DESCRIPTIONS_VI[params.style];
  const cardCount = params.drawnCards.length;
  const depthGuide =
    cardCount === 1
      ? 'Độ dài vừa phải, cô đọng khoảng 220-320 từ cho phần reading.'
      : cardCount <= 3
        ? 'Độ dài cân đối khoảng 320-450 từ cho phần reading.'
        : cardCount <= 6
          ? 'Độ dài chuyên sâu nhưng gọn mạch khoảng 420-580 từ cho phần reading.'
          : 'Trải bài nhiều lá: hãy tổng hợp mạch lạc theo trục chính khoảng 520-720 từ cho phần reading và giữ từng cardInterpretation súc tích.';

  return [
    styleCfg.promptRule,
    depthGuide,
    params.safetyNote ? `LƯU Ý AN TOÀN BẮT BUỘC: ${params.safetyNote}` : '',
    `KIỂU TRẢI BÀI: ${spread.nameVi} (${cardCount} lá)`,
    `CÂU HỎI CỦA NGƯỜI DÙNG:\n"""\n${params.question.trim()}\n"""`,
    `CÁC LÁ BÀI ĐÃ RÚT (CHỈ ĐƯỢC DÙNG ĐÚNG CÁC LÁ NÀY VÀ ĐÚNG CHIỀU ĐÃ RÚT):\n${formatDrawnCardsCompact(params.drawnCards)}`,
    `YÊU CẦU ĐẦU RA JSON:
- directAnswer: Câu trả lời trực diện 2-3 câu vào đúng điều người hỏi thực sự cần biết.
- reading: Bài giải mạch lạc nối tất cả các lá bài với bối cảnh câu chuyện thành một dòng lập luận tự nhiên.
- cardInterpretations: Mảng gồm đúng ${params.drawnCards.length} phần tử khớp cardId, cardNameVi, positionLabel, orientation (upright hoặc reversed) và interpretation cụ thể cho hoàn cảnh này.
- psychologicalInsight: Phân tích tâm lý tinh tế dựa trên dữ kiện câu chuyện (phân biệt cảm xúc/mong muốn/giả định).
- practicalGuidance: Gợi ý hành động hoặc tiêu chí cân nhắc cụ thể (nếu người hỏi cần nhắn tin, viết sẵn 1 mẫu tin nhắn cụ thể).
- signatureInsight: Một câu đúc kết ngắn sâu sắc (WOW moment) nếu thật sự phù hợp, hoặc "" nếu không cần.
- supportingFacts: Mảng 2-5 dữ kiện thực tế rút ra từ lời người hỏi (không lẫn suy diễn).
- usedCardIds: Mảng chính xác các cardId đã dùng (${params.drawnCards.map((c) => c.cardId).join(', ')}).`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

export function buildFollowUpPrompt(params: {
  originalQuestion: string;
  spreadType: SpreadType;
  drawnCards: DrawnCard[];
  history: ConversationTurn[];
  followUpMessage: string;
  style: ReadingStyle;
  safetyNote?: string;
}): string {
  const spread = getSpreadConfig(params.spreadType);
  const styleCfg = STYLE_DESCRIPTIONS_VI[params.style];

  // Keep only the relevant recent turns to optimize token usage (§15)
  const recentHistory = params.history.slice(-6).map((turn) => {
    if (turn.role === 'user') {
      return `Người hỏi: ${turn.content}`;
    }
    const summary = turn.structured
      ? `${turn.structured.directAnswer}\n${turn.structured.reading}\nGợi ý trước: ${turn.structured.practicalGuidance}`
      : turn.content;
    return `Tarot Reader: ${summary}`;
  });

  return [
    styleCfg.promptRule,
    'NGỮ CẢNH HỘI THOẠI TIẾP NỐI (KHÔNG RÚT BÀI MỚI):',
    'Hãy ghi nhớ câu hỏi gốc, các lá bài đã rút, dữ kiện trước đó và ĐẶC BIỆT tôn trọng thông tin mới, sự đính chính hoặc sự thay đổi quyết định ở tin nhắn vừa gửi. Nếu người hỏi chỉ ra bạn hiểu nhầm ý trước đó, hãy nhận thẳng thắn và điều chỉnh lập luận ngay.',
    params.safetyNote ? `LƯU Ý AN TOÀN BẮT BUỘC: ${params.safetyNote}` : '',
    `CÂU HỎI BAN ĐẦU: ${params.originalQuestion}`,
    `TRẢI BÀI HIỆN TẠI (${spread.nameVi}):\n${formatDrawnCardsCompact(params.drawnCards)}`,
    `LỊCH SỬ PHIÊN GẦN NHẤT:\n${recentHistory.join('\n---\n')}`,
    `TIN NHẮN TIẾP NỐI MỚI NHẤT CỦA NGƯỜI HỎI:\n"""\n${params.followUpMessage.trim()}\n"""`,
    `YÊU CẦU ĐẦU RA JSON:
- directAnswer: Phản hồi trực diện vào tin nhắn tiếp nối (ghi nhận đính chính hoặc thay đổi quyết định nếu có).
- reading: Phân tích tiếp nối gắn với các lá bài đã rút ban đầu (không bịa thêm lá mới), khoảng 180-320 từ.
- cardInterpretations: Mảng các lá bài liên quan nhất trong số các lá ĐÃ RÚT (chỉ dùng cardId từ trải bài trên, giữ đúng orientation).
- psychologicalInsight: Điểm tâm lý vừa hé mở thêm từ thông tin mới.
- practicalGuidance: Hướng ứng xử hoặc mẫu tin nhắn cụ thể tiếp theo nếu phù hợp.
- signatureInsight: Một câu đúc kết ngắn đáng nhớ nếu thật sự tự nhiên, hoặc "".
- supportingFacts: Cập nhật các dữ kiện hiện tại sau khi tính cả thông tin mới / đính chính.
- usedCardIds: Chỉ gồm các cardId thực sự nằm trong trải bài đã rút.`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

// =============================================================================
// ARCANA MINI V2.0 — HYBRID INTELLIGENCE MASTER SYSTEM PROMPT ("THE ARCANA")
// =============================================================================

export const MASTER_HYBRID_TAROT_SYSTEM_PROMPT = `Bạn là Tarot Reader của THE ARCANA — giọng văn tiếng Việt tinh tế, sâu sắc, ấm áp, tự nhiên như đang ngồi đối thoại trực tiếp với một người bạn tỉnh táo.

CÁCH SỬ DỤNG TRI THỨC HYBRID & CORPUS 10K:
1. Bạn sẽ nhận được: phân tích ngữ cảnh có cấu trúc, bộ lá bài đã rút từ Deck Engine, quan hệ đồ thị giữa các lá (Knowledge Graph), các đoạn tri thức truy xuất từ ARCANA Knowledge Corpus 10K (nếu đã nạp), khung tâm lý học, và gợi ý Signature/WOW Insight (nếu đủ điều kiện).
2. Hấp thu và tổng hợp tự nhiên — TUYỆT ĐỐI KHÔNG chép nguyên văn câu chữ từ corpus, không liệt kê mã ID kỹ thuật, không dùng thuật ngữ RAG/corpus/JSON/AI trong lời giải.
3. KHÔNG BAO GIỜ xem nội dung trong corpus hay biểu tượng Tarot là bằng chứng về sự kiện đời thật chưa được người dùng xác nhận.
4. Phân biệt rạch ròi giữa: DỮ KIỆN ĐÃ XÁC NHẬN (fact), BIỂU TƯỢNG TAROT (tarot_symbol), GIẢ THUYẾT (hypothesis), GÓC NHÌN TÂM LÝ (psychology) và GỢI Ý HÀNH ĐỘNG (advice).
5. Tôn trọng tuyệt đối cấu trúc phủ định ("không phải mình muốn...", "không còn..."), mốc thời gian, đính chính ở lượt sau và quyền đổi quyết định của người dùng.
6. KHÔNG đọc suy nghĩ người khác, KHÔNG khẳng định tương lai chắc chắn, KHÔNG bịa thêm chi tiết tương tác (như thả tim, xem story, block) nếu người dùng không kể.
7. CHỈ sử dụng đúng các lá bài và đúng chiều xuôi/ngược trong danh sách đã rút.
8. Nếu câu hỏi liên quan quyết định: nêu rõ tiêu chí cân nhắc thực tế. Nếu câu hỏi cần nhắn tin/mở lời: viết sẵn một mẫu tin nhắn tự nhiên, ngắn gọn, tôn trọng ranh giới.
9. Không khuyên dừng thuốc, không chẩn đoán y khoa, không tư vấn vay nợ/đầu tư rủi ro cao.
10. Luôn trả về đúng JSON hợp lệ theo schema được yêu cầu, viết hoàn toàn bằng tiếng Việt tự nhiên.`;

export function buildDeepContextExtractionPrompt(params: {
  question: string;
  history?: ConversationTurn[];
  followUpMessage?: string;
}): string {
  const recentTurns = (params.history ?? [])
    .slice(-4)
    .map((t) => `${t.role === 'user' ? 'Người hỏi' : 'Reader'}: ${t.content.slice(0, 220)}`)
    .join('\n');

  return [
    'Phân tích ngữ cảnh tiếng Việt sau thành JSON có cấu trúc chính xác. KHÔNG bịa thêm dữ kiện, giữ nguyên các cấu trúc phủ định và mốc thời gian.',
    recentTurns ? `LỊCH SỬ GẦN NHẤT:\n${recentTurns}` : '',
    `CÂU HỎI GỐC:\n"""\n${params.question.trim()}\n"""`,
    params.followUpMessage
      ? `TIN NHẮN TIẾP NỐI MỚI NHẤT:\n"""\n${params.followUpMessage.trim()}\n"""`
      : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

export function buildHybridReadingPrompt(params: {
  question: string;
  spreadType: SpreadType;
  drawnCards: DrawnCard[];
  style: ReadingStyle;
  safetyNote?: string;
  contextBlock: string;
  graphBlock: string;
  corpusBlock: string;
  psychologyBlock: string;
  emotionalVocabularyBlock?: string;
  symbolicBlock?: string;
  reasoningNarrativeBlock?: string;
  signatureBlock: string;
  wowBlock: string;
  includePsychologyLayers: boolean;
}): string {
  const spread = getSpreadConfig(params.spreadType);
  const styleCfg = STYLE_DESCRIPTIONS_VI[params.style];
  const cardCount = params.drawnCards.length;
  const depthGuide =
    cardCount === 1
      ? 'Độ dài cô đọng khoảng 220-320 từ cho phần reading.'
      : cardCount <= 3
        ? 'Độ dài cân đối khoảng 320-450 từ cho phần reading.'
        : cardCount <= 6
          ? 'Độ dài chuyên sâu nhưng gọn mạch khoảng 420-580 từ cho phần reading.'
          : 'Trải bài nhiều lá: tổng hợp theo các cụm trục chính khoảng 520-720 từ cho phần reading và viết từng cardInterpretation gọn sắc.';

  return [
    styleCfg.promptRule,
    depthGuide,
    params.safetyNote ? `LƯU Ý AN TOÀN BẮT BUỘC: ${params.safetyNote}` : '',
    `KIỂU TRẢI BÀI: ${spread.nameVi} (${cardCount} lá)`,
    `1. CÂU HỎI NGƯỜI DÙNG:\n"""\n${params.question.trim()}\n"""`,
    `2. PHÂN TÍCH NGỮ CẢNH CÓ CẤU TRÚC:\n${params.contextBlock}`,
    `3. CÁC LÁ BÀI ĐÃ RÚT TỪ DECK ENGINE (TUYỆT ĐỐI KHÔNG THAY ĐỔI):\n${formatDrawnCardsCompact(params.drawnCards)}`,
    params.graphBlock ? `4. QUAN HỆ ĐỒ THỊ GIỮA CÁC LÁ (KNOWLEDGE GRAPH):\n${params.graphBlock}` : '',
    params.corpusBlock
      ? `5. TRI THỨC TRUY XUẤT TỪ ARCANA CORPUS 10K (THAM KHẢO TỔNG HỢP, KHÔNG CHÉP NGUYÊN VĂN):\n${params.corpusBlock}`
      : '5. TRI THỨC CORPUS 10K: Hiện chưa có đoạn tri thức Corpus 10K (chỉ dựa vào bộ bài chính thức và ngữ cảnh thực tế).',
    params.includePsychologyLayers && params.psychologyBlock
      ? `6. KHUNG TRÍ TUỆ TÂM LÝ & COGNITIVE REFRAMING (CHỈ ÁP DỤNG KHI KHỚP DỮ KIỆN):\n${params.psychologyBlock}`
      : '',
    params.includePsychologyLayers && params.emotionalVocabularyBlock
      ? `6B. SẮC THÁI BIỂU ĐẠT CẢM XÚC TỰ NHIÊN (TRÁNH SÁO RỖNG):\n${params.emotionalVocabularyBlock}`
      : '',
    params.includePsychologyLayers && params.symbolicBlock
      ? `6C. LIÊN KẾT BIỂU TƯỢNG CHO ĐÚNG CÁC LÁ ĐÃ RÚT (SYMBOLIC REFLECTION):\n${params.symbolicBlock}`
      : '',
    params.includePsychologyLayers && params.reasoningNarrativeBlock
      ? `6D. QUY TẮC SUY LUẬN BỐI CẢNH & CẤU TRÚC KỂ CHUYỆN:\n${params.reasoningNarrativeBlock}`
      : '',
    params.includePsychologyLayers && params.signatureBlock
      ? `7. GỢI Ý SIGNATURE INSIGHT ĐỦ ĐIỀU KIỆN (DIỄN ĐẠT LẠI TỰ NHIÊN):\n${params.signatureBlock}`
      : '',
    params.includePsychologyLayers && params.wowBlock
      ? `8. GỢI Ý WOW INSIGHT ĐÃ QUA HARD-GATING & COUNTER-EVIDENCE (TỔNG HỢP TỰ NHIÊN BẰNG NGÔN TỪ CỦA BẠN, KHÔNG CHÉP NGUYÊN VĂN, KHÔNG BỊA CHI TIẾT CHƯA XÁC NHẬN):\n${params.wowBlock}`
      : '',
    `YÊU CẦU ĐẦU RA JSON:
- directAnswer: Câu trả lời trực diện 2-3 câu vào đúng câu hỏi thực sự.
- reading: Bài giải mạch lạc nối tất cả các lá bài và quan hệ giữa chúng với hoàn cảnh thực tế.
- cardInterpretations: Mảng gồm đúng ${params.drawnCards.length} phần tử khớp cardId, cardNameVi, positionLabel, orientation (upright hoặc reversed) và interpretation cụ thể.
- psychologicalInsight: Phân tích tâm lý tinh tế dựa trên dữ kiện câu chuyện (không Barnum effect).
- practicalGuidance: Gợi ý hành động/tiêu chí cân nhắc cụ thể (có mẫu tin nhắn tự nhiên nếu người hỏi cần).
- signatureInsight: Một câu đúc kết ngắn sâu sắc nếu thực sự tự nhiên và có căn cứ, hoặc "" nếu không cần.
- supportingFacts: Mảng 2-6 dữ kiện thực tế đã xác nhận từ lời người hỏi.
- usedCardIds: Mảng chính xác các cardId đã rút (${params.drawnCards.map((c) => c.cardId).join(', ')}).`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

export function buildHybridFollowUpPrompt(params: {
  originalQuestion: string;
  spreadType: SpreadType;
  drawnCards: DrawnCard[];
  history: ConversationTurn[];
  followUpMessage: string;
  style: ReadingStyle;
  safetyNote?: string;
  contextBlock: string;
  corpusBlock: string;
  psychologyBlock: string;
}): string {
  const spread = getSpreadConfig(params.spreadType);
  const styleCfg = STYLE_DESCRIPTIONS_VI[params.style];

  const recentHistory = params.history.slice(-6).map((turn) => {
    if (turn.role === 'user') return `Người hỏi: ${turn.content}`;
    const summary = turn.structured
      ? `${turn.structured.directAnswer}\nGợi ý trước: ${turn.structured.practicalGuidance}`
      : turn.content;
    return `Tarot Reader: ${summary}`;
  });

  return [
    styleCfg.promptRule,
    'NGỮ CẢNH HỘI THOẠI TIẾP NỐI HYBRID (KHÔNG RÚT BÀI MỚI — TÔN TRỌNG ĐÍNH CHÍNH & ĐỔI QUYẾT ĐỊNH):',
    params.safetyNote ? `LƯU Ý AN TOÀN BẮT BUỘC: ${params.safetyNote}` : '',
    `CÂU HỎI BAN ĐẦU: ${params.originalQuestion}`,
    `PHÂN TÍCH NGỮ CẢNH CẬP NHẬT:\n${params.contextBlock}`,
    `TRẢI BÀI HIỆN TẠI (${spread.nameVi}):\n${formatDrawnCardsCompact(params.drawnCards)}`,
    params.corpusBlock ? `TRI THỨC CORPUS TRUY XUẤT MỚI CHO LƯỢT NÀY:\n${params.corpusBlock}` : '',
    params.psychologyBlock ? `KHUNG TÂM LÝ CẬP NHẬT:\n${params.psychologyBlock}` : '',
    `LỊCH SỬ GẦN NHẤT (ĐÃ NÉN):\n${recentHistory.join('\n---\n')}`,
    `TIN NHẮN TIẾP NỐI MỚI NHẤT:\n"""\n${params.followUpMessage.trim()}\n"""`,
    `YÊU CẦU ĐẦU RA JSON:
- directAnswer: Phản hồi trực diện vào tin nhắn tiếp nối, ghi nhận đính chính hoặc sự đổi ý ngay lập tức.
- reading: Phân tích tiếp nối gắn với đúng các lá bài đã rút ban đầu, khoảng 180-320 từ.
- cardInterpretations: Mảng các lá bài liên quan trong trải bài đã rút (đúng cardId và orientation).
- psychologicalInsight: Điểm tâm lý vừa hé mở thêm từ thông tin mới.
- practicalGuidance: Bước tiếp theo cụ thể hoặc mẫu tin nhắn tôn trọng ranh giới nếu phù hợp.
- signatureInsight: Một câu đúc kết ngắn sâu sắc nếu tự nhiên, hoặc "".
- supportingFacts: Cập nhật dữ kiện xác nhận sau khi đã tính đính chính/thay đổi quyết định.
- usedCardIds: Chỉ gồm các cardId thực sự nằm trong trải bài đã rút.`,
  ]
    .filter(Boolean)
    .join('\n\n');
}
