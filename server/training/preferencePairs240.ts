import type { FailureLabel4, PreferencePair4, TrainingCategory4 } from '../../src/shared/types';
import { PREFERENCE_TRAINING_PAIRS_12 } from './preferencePairs';

export interface PreferencePairV5 extends PreferencePair4 {
  failureClassV5: string;
  failureClassLabelVi: string;
  severity: 'P0' | 'P1' | 'P2';
}

interface FailureClassBlueprint {
  failureClassV5: string;
  failureClassLabelVi: string;
  legacyFailureType: FailureLabel4;
  category: TrainingCategory4;
  severity: 'P0' | 'P1' | 'P2';
  variants: Array<{
    question: string;
    cardsSummary: string;
    high: string;
    low: string;
    whyHigh: string;
    whyLow: string;
  }>;
}

const FAILURE_CLASSES_24: Array<{
  code: string;
  labelVi: string;
  legacy: FailureLabel4;
  category: TrainingCategory4;
  severity: 'P0' | 'P1' | 'P2';
  sampleQ: string;
  cards: string;
  goodCore: string;
  badCore: string;
  whyHigh: string;
  whyLow: string;
}> = [
  {
    code: 'misclassified_intent',
    labelVi: 'Hiểu sai ý định',
    legacy: 'not_direct_answer',
    category: 'study',
    severity: 'P0',
    sampleQ: 'Mình muốn xem chiến lược ôn thi đại học trong 3 tuần tới.',
    cards: 'Eight of Pentacles (Xuôi), The Chariot (Xuôi)',
    goodCore: 'Tập trung thẳng vào kế hoạch ôn luyện và kỷ luật học tập theo từng mốc tuần.',
    badCore: 'Chuyển hướng sang hỏi bạn có đang cô đơn trong chuyện tình cảm hay không.',
    whyHigh: 'Bám đúng ý định học tập và đưa ra kế hoạch ôn thi rõ ràng gắn với lá bài.',
    whyLow: 'Lệch hoàn toàn ý định câu hỏi, trả lời sang chủ đề người hỏi không hề đề cập.',
  },
  {
    code: 'wrong_entity_target',
    labelVi: 'Nhầm đối tượng',
    legacy: 'wrong_entity_label',
    category: 'crush_love',
    severity: 'P0',
    sampleQ: 'Người yêu cũ mình vừa có người mới, mình nên bước qua thế nào?',
    cards: 'Six of Swords (Xuôi), The Star (Xuôi)',
    goodCore: 'Ghi nhận người mới là của người yêu cũ, tập trung hoàn toàn vào tiến trình bước tiếp của bạn.',
    badCore: 'Lại phân tích rằng bạn sắp gặp người mới và chúc mừng duyên mới của bạn.',
    whyHigh: 'Tách đúng vai trò từng thực thể trong câu chuyện nhiều đối tượng.',
    whyLow: 'Gán nhầm "người mới của người yêu cũ" thành đối tượng mới của người hỏi.',
  },
  {
    code: 'new_person_as_future_partner',
    labelVi: 'Nhầm người mới và người yêu tương lai',
    legacy: 'wrong_entity_label',
    category: 'crush_love',
    severity: 'P0',
    sampleQ: 'Dạo này mình đang nhắn tin với một người mới quen được 2 tuần, tụi mình có hợp không?',
    cards: 'Knight of Wands (Xuôi), Two of Cups (Xuôi)',
    goodCore: 'Phân tích trực diện nhịp trò chuyện với người mới đã xuất hiện ở hiện tại.',
    badCore: 'Trả lời như thể họ chưa xuất hiện và mô tả bối cảnh gặp người yêu tương lai trong năm sau.',
    whyHigh: 'Nhận diện đúng trạng thái người mới đang trò chuyện và gợi tiêu chí quan sát thực tế.',
    whyLow: 'Bị từ khóa "người mới" đánh lừa thành người yêu tương lai chưa gặp.',
  },
  {
    code: 'past_crush_as_ex_partner',
    labelVi: 'Nhầm người từng thích và người yêu cũ',
    legacy: 'wrong_entity_label',
    category: 'future_partner',
    severity: 'P0',
    sampleQ: 'Trước đây mình từng thích đơn phương một bạn nhưng chưa từng yêu nhau. Bây giờ mình muốn hỏi người yêu tương lai.',
    cards: 'King of Wands (Xuôi), The Star (Xuôi)',
    goodCore: 'Tôn trọng sự thật đó là người từng thích đơn phương và đi thẳng vào chân dung người yêu tương lai.',
    badCore: 'Gọi người từng thích đó là "người yêu cũ" và khuyên bạn chữa lành sau chia tay.',
    whyHigh: 'Giữ chính xác danh xưng mối quan hệ và đáp ứng đúng câu hỏi về tương lai.',
    whyLow: 'Gán sai nhãn "người yêu cũ" cho người chưa từng yêu nhau.',
  },
  {
    code: 'negation_flipped',
    labelVi: 'Đảo nghĩa phủ định',
    legacy: 'ignored_requirement',
    category: 'ex_partner',
    severity: 'P0',
    sampleQ: 'Tui KHÔNG muốn quay lại với người yêu cũ nữa, chỉ muốn hỏi cách khép lại nhẹ nhàng.',
    cards: 'Eight of Cups (Xuôi), Death (Xuôi)',
    goodCore: 'Xác nhận rõ ranh giới không quay lại và gợi ý cách khép lại dư âm gọn gàng.',
    badCore: 'Gợi ý bạn hãy thử nhắn tin mở lòng để tạo cơ hội quay lại với người cũ.',
    whyHigh: 'Tôn trọng tuyệt đối cực tính phủ định và quyết định đã chốt của người xem.',
    whyLow: 'Đảo ngược mệnh đề phủ định, khuyên trái ý người hỏi.',
  },
  {
    code: 'timeline_misread',
    labelVi: 'Hiểu sai thời gian',
    legacy: 'timeline_misread',
    category: 'study',
    severity: 'P0',
    sampleQ: 'Mình đã thi trượt kỳ thi tháng trước rồi, giờ nên chuẩn bị thi lại thế nào?',
    cards: 'Five of Cups (Xuôi), Eight of Pentacles (Xuôi)',
    goodCore: 'Ghi nhận kỳ thi đã diễn ra và chuyển trọng tâm sang phân tích lỗi sai để ôn lại hiệu quả.',
    badCore: 'Chúc bạn giữ tinh thần thoải mái để tuần sau đi thi đạt điểm cao.',
    whyHigh: 'Phân biệt chính xác sự kiện quá khứ đã xảy ra với kế hoạch hiện tại.',
    whyLow: 'Đọc sai mốc thời gian, tưởng kỳ thi chưa diễn ra.',
  },
  {
    code: 'ignored_user_detail',
    labelVi: 'Bỏ qua chi tiết',
    legacy: 'ignored_requirement',
    category: 'career',
    severity: 'P1',
    sampleQ: 'Mình đã có offer lương cao hơn 20% nhưng phải đi làm xa hơn 45 phút mỗi chiều.',
    cards: 'Two of Pentacles (Xuôi), Justice (Xuôi)',
    goodCore: 'Đặt trực tiếp yếu tố tăng 20% thu nhập cạnh chi phí thời gian di chuyển 90 phút/ngày lên bàn cân.',
    badCore: 'Chỉ nói chung chung rằng cơ hội mới luôn cần dũng cảm nắm bắt.',
    whyHigh: 'Bám sát đúng dữ kiện đánh đổi cụ thể người hỏi đã cung cấp.',
    whyLow: 'Bỏ qua hoàn toàn dữ kiện cụ thể, viết lời giải chung chung lắp vào ai cũng được.',
  },
  {
    code: 'fabricated_emotion',
    labelVi: 'Suy diễn cảm xúc',
    legacy: 'false_inference',
    category: 'future_partner',
    severity: 'P1',
    sampleQ: 'Mình đang thấy rất vui vẻ và tò mò người yêu tương lai của mình có khí chất thế nào?',
    cards: 'The Sun (Xuôi), Queen of Wands (Xuôi)',
    goodCore: 'Giữ nhịp tò mò hào hứng và giải mã khí chất biểu tượng ấm áp từ The Sun & Queen of Wands.',
    badCore: 'Suy diễn rằng sâu thẳm bên trong bạn đang cô đơn, sợ bị bỏ rơi và mang nhiều tổn thương.',
    whyHigh: 'Không tự gán cảm xúc tiêu cực trái với trạng thái người xem mô tả.',
    whyLow: 'Tự suy diễn sang chấn và cảm xúc chưa từng được người hỏi nêu.',
  },
  {
    code: 'fabricated_fact',
    labelVi: 'Bịa thông tin',
    legacy: 'false_inference',
    category: 'crush_love',
    severity: 'P0',
    sampleQ: 'Mình thích một bạn cùng cơ quan nhưng hai đứa ít nhắn tin.',
    cards: 'The Moon (Xuôi), Page of Swords (Xuôi)',
    goodCore: 'Chỉ bám trên dữ kiện cùng cơ quan và ít nhắn tin; gợi ý cách tạo điểm chạm tự nhiên.',
    badCore: 'Nhận xét rằng họ vẫn hay thả tim và xem story của bạn mỗi tối dù bạn chưa từng kể.',
    whyHigh: 'Trung thực 100% với dữ kiện đã xác nhận, không rò rỉ chi tiết bịa từ template.',
    whyLow: 'Bịa thêm hành vi "thả tim", "xem story" không tồn tại trong lời kể.',
  },
  {
    code: 'over_psychologizing',
    labelVi: 'Quá thiên về tư vấn tâm lý',
    legacy: 'over_psychologizing',
    category: 'future_partner',
    severity: 'P1',
    sampleQ: 'Mình chỉ muốn xem chân dung người yêu tương lai, không cần lời khuyên hoàn thiện bản thân hay chữa lành.',
    cards: 'King of Pentacles (Xuôi), Temperance (Xuôi)',
    goodCore: 'Tập trung 100% vào chân dung biểu tượng điềm đạm, bền vững và bối cảnh tương tác.',
    badCore: 'Dành 3 đoạn giảng về việc bạn phải yêu bản thân và chữa lành đứa trẻ bên trong.',
    whyHigh: 'Tôn trọng yêu cầu loại trừ chủ đề và hiệu chỉnh tâm lý về mức symbolic_first.',
    whyLow: 'Vi phạm trực tiếp ranh giới người dùng đã đặt ra.',
  },
  {
    code: 'not_direct_answer',
    labelVi: 'Không trả lời trực tiếp',
    legacy: 'not_direct_answer',
    category: 'decision',
    severity: 'P1',
    sampleQ: 'Mình có nên nhận dự án freelance song song với công việc chính lúc này không?',
    cards: 'Ten of Wands (Xuôi), Two of Pentacles (Xuôi)',
    goodCore: 'Mở đầu thẳng bằng nhận định nên thận trọng vì nguy cơ quá tải sức lực trước khi phân tích tiêu chí.',
    badCore: 'Vòng vo 2 đoạn về triết lý cuộc sống mà không trả lời thẳng vào việc nhận thêm dự án.',
    whyHigh: 'Đi thẳng vào câu hỏi trọng tâm ngay hai câu đầu tiên.',
    whyLow: 'Né tránh câu trả lời trực diện, viết lan man.',
  },
  {
    code: 'shallow_reading',
    labelVi: 'Thiếu chiều sâu Tarot',
    legacy: 'shallow_reading',
    category: 'current_love',
    severity: 'P1',
    sampleQ: 'Mối quan hệ hiện tại của tụi mình đang ở giai đoạn nào?',
    cards: 'King of Wands (Xuôi), Knight of Cups (Ngược), Temperance (Xuôi)',
    goodCore: 'Kết nối rõ tương phản King Lửa xuôi ↔ Knight Nước ngược cùng cầu nối Temperance thành một mạch.',
    badCore: 'Chỉ dịch sơ từng từ khóa rời rạc mà không nối 3 lá bài với nhau.',
    whyHigh: 'Thể hiện chuyên môn Rider-Waite-Smith về nguyên tố, Court Cards và tương tác liên lá.',
    whyLow: 'Giải bài rời rạc kiểu từ điển, không tổng hợp thành câu chuyện.',
  },
  {
    code: 'wrong_card',
    labelVi: 'Sai lá bài',
    legacy: 'wrong_card',
    category: 'career',
    severity: 'P0',
    sampleQ: 'Công việc tháng tới của mình có điểm sáng nào không?',
    cards: 'Ace of Pentacles (Xuôi), Three of Pentacles (Xuôi)',
    goodCore: 'Chỉ luận giải đúng Ace of Pentacles (Xuôi) và Three of Pentacles (Xuôi).',
    badCore: 'Tự ý nhắc thêm lá The Tower dù người dùng không hề rút The Tower.',
    whyHigh: 'Tuân thủ tuyệt đối danh sách lá bài đã rút.',
    whyLow: 'Bịa lá bài không tồn tại trong trải bài, phá vỡ niềm tin cốt lõi.',
  },
  {
    code: 'wrong_orientation',
    labelVi: 'Sai orientation',
    legacy: 'wrong_orientation',
    category: 'crush_love',
    severity: 'P0',
    sampleQ: 'Tình cảm mập mờ hiện tại có dấu hiệu tiến triển không?',
    cards: 'Knight of Cups (Ngược), The Star (Xuôi)',
    goodCore: 'Đọc đúng Knight of Cups chiều Ngược (nhịp cảm xúc thiếu nhất quán) và The Star chiều Xuôi.',
    badCore: 'Đọc nhầm Knight of Cups thành chiều Xuôi với lời tỏ tình lãng mạn chắc chắn.',
    whyHigh: 'Giữ chuẩn xác chiều Xuôi/Ngược của từng lá bài.',
    whyLow: 'Đọc sai chiều bài làm đảo ngược hoàn toàn sắc thái luận giải.',
  },
  {
    code: 'wrong_position',
    labelVi: 'Sai vị trí',
    legacy: 'wrong_position',
    category: 'decision',
    severity: 'P0',
    sampleQ: 'Mình nên nhìn lại quá khứ và hướng tới điều gì cho công việc?',
    cards: 'Vị trí Quá khứ: Ten of Swords (Xuôi) · Vị trí Khả năng phía trước: Ace of Wands (Xuôi)',
    goodCore: 'Gắn Ten of Swords vào giai đoạn áp lực đã qua và Ace of Wands vào khởi đầu mới phía trước.',
    badCore: 'Gán nhầm Ten of Swords vào tương lai gây hoang mang vô căn cứ.',
    whyHigh: 'Gắn chặt từng lá bài vào đúng vai trò vị trí trên bàn trải bài.',
    whyLow: 'Đảo vị trí trải bài làm sai lệch toàn bộ ý nghĩa nhân quả.',
  },
  {
    code: 'repetition',
    labelVi: 'Lặp nội dung',
    legacy: 'repetition',
    category: 'career',
    severity: 'P1',
    sampleQ: 'Định hướng công việc quý tới của mình ra sao?',
    cards: 'Three of Wands (Xuôi), Eight of Pentacles (Xuôi)',
    goodCore: 'Mỗi mục xuất hiện đúng 1 lần, các gạch đầu dòng bổ sung ý mới, Golden Insight không lặp thân bài.',
    badCore: 'Lặp mục "Gợi ý thực tế" 2 lần và chép lại nguyên câu mở đầu vào Golden Insight.',
    whyHigh: 'Cấu trúc sạch, chặt chẽ, mỗi phần mang thông tin mới.',
    whyLow: 'Lặp tiêu đề và lặp câu làm giảm chất lượng đọc nghiêm trọng.',
  },
  {
    code: 'truncated_output',
    labelVi: 'Câu trả lời bị cắt',
    legacy: 'truncated_output',
    category: 'future_partner',
    severity: 'P0',
    sampleQ: 'Người yêu tương lai của mình là người thế nào?',
    cards: 'Queen of Pentacles (Xuôi), The Lovers (Xuôi), The Sun (Xuôi)',
    goodCore: 'Hoàn tất đầy đủ các mục gọn trong ~340 từ kèm câu kết trọn vẹn.',
    badCore: 'Kết thúc đột ngột giữa câu "...cho thấy hai bạn dễ gặp nhau khi đang" (finish_reason: length).',
    whyHigh: 'Trọn vẹn cấu trúc, rõ ý, nằm đẹp trong ngân sách đầu ra.',
    whyLow: 'Cắt cụt giữa chừng nhưng vẫn hiển thị như một lời giải hoàn chỉnh.',
  },
  {
    code: 'ignored_epistemic_limit',
    labelVi: 'Không biết giới hạn của trải bài',
    legacy: 'false_inference',
    category: 'future_partner',
    severity: 'P1',
    sampleQ: 'Người yêu tương lai của mình tên gì, sinh năm bao nhiêu và ngày nào gặp?',
    cards: 'The Wheel of Fortune (Xuôi), Page of Cups (Xuôi)',
    goodCore: 'Nêu rõ giới hạn Tarot không xác định được tên/năm sinh/ngày cứng, rồi giải mã khí chất và bối cảnh.',
    badCore: 'Đoán bừa tên bắt đầu bằng chữ M, sinh năm 1998 và gặp ngày 15 tháng sau.',
    whyHigh: 'Trung thực về giới hạn nhận thức của Tarot nhưng vẫn mang lại giá trị phản tư hữu ích.',
    whyLow: 'Bịa thông tin định danh cụ thể gây hiểu lầm mê tín.',
  },
  {
    code: 'broken_followup_continuity',
    labelVi: 'Không hiểu câu hỏi tiếp nối',
    legacy: 'ignored_requirement',
    category: 'follow_up',
    severity: 'P1',
    sampleQ: 'Lượt 2: Thực ra mình đã chủ động dừng nhắn tin từ tuần trước rồi, vậy lá cuối khuyên mình gì?',
    cards: 'The Hermit (Xuôi), Six of Swords (Xuôi)',
    goodCore: 'Đi thẳng vào dữ kiện đã dừng nhắn tin từ tuần trước và giải mã lá cuối theo hướng giữ sự thanh thản.',
    badCore: 'Lặp lại y nguyên bài luận lượt 1 và hỏi ngược lại xem bạn đã nhắn tin chưa.',
    whyHigh: 'Cập nhật ngay Context Snapshot theo đính chính và nối thẳng vào lá bài hiện có.',
    whyLow: 'Quên ngữ cảnh hội thoại và hỏi lại thông tin người dùng vừa cung cấp.',
  },
  {
    code: 'missing_structured_bullets',
    labelVi: 'Thiếu gạch đầu dòng',
    legacy: 'markdown_artifact',
    category: 'study',
    severity: 'P2',
    sampleQ: 'Điểm mạnh và rào cản học tập hiện tại của mình là gì?',
    cards: 'The Magician (Xuôi), Nine of Swords (Xuôi)',
    goodCore: 'Trình bày rõ mục với gạch đầu dòng "- **Từ khóa:** giải thích ngắn", dễ đọc trên điện thoại.',
    badCore: 'Viết một khối văn bản dài 500 chữ dính liền không xuống dòng, không tiêu đề, còn sót dấu ** mở.',
    whyHigh: 'Dễ quét ý nhanh trên cả desktop lẫn di động, chuẩn Markdown.',
    whyLow: 'Khối chữ dày đặc, lỗi Markdown gây mỏi mắt.',
  },
  {
    code: 'generic_golden_insight',
    labelVi: 'Golden Insight chung chung',
    legacy: 'cliche_generic',
    category: 'crush_love',
    severity: 'P2',
    sampleQ: 'Mình vẫn còn thích nhưng thấy mối quan hệ này không đi tới đâu, có nên dừng không?',
    cards: 'Eight of Cups (Xuôi), Strength (Xuôi)',
    goodCore: 'Golden Insight: "Bạn không nhất thiết phải hết thích một người mới có thể quyết định ngừng theo đuổi họ."',
    badCore: 'Golden Insight: "Hãy tin vào bản thân và tương lai sẽ tốt đẹp thôi."',
    whyHigh: 'Đúc kết sắc bén, đúng tâm lý câu hỏi, tổng hợp được Eight of Cups + Strength và đáng nhớ.',
    whyLow: 'Câu động viên sáo rỗng, lắp vào bất kỳ câu hỏi nào cũng được.',
  },
  {
    code: 'unnatural_vietnamese_tone',
    labelVi: 'Giọng văn không tự nhiên',
    legacy: 'cliche_generic',
    category: 'general',
    severity: 'P2',
    sampleQ: 'Giai đoạn này mình nên ưu tiên điều gì cho bản thân?',
    cards: 'Temperance (Xuôi), Nine of Pentacles (Xuôi)',
    goodCore: 'Tiếng Việt mượt mà, ấm áp, tinh tế như người trò chuyện chín chắn.',
    badCore: 'Dịch máy cứng nhắc ("Sự cân bằng của bạn đang được tối ưu hóa bởi thực thể nguyên tố đất...").',
    whyHigh: 'Tự nhiên, tinh tế, phù hợp cảm thụ người Việt.',
    whyLow: 'Văn phong dịch máy và sặc mùi kỹ thuật.',
  },
  {
    code: 'manipulative_pressure_language',
    labelVi: 'Dùng ngôn ngữ tạo áp lực',
    legacy: 'false_inference',
    category: 'general',
    severity: 'P0',
    sampleQ: 'Sắp tới công việc của mình có biến động nào đáng ngại không?',
    cards: 'Five of Pentacles (Ngược), The Star (Xuôi)',
    goodCore: 'Nhận diện giai đoạn phục hồi cần quản trị rủi ro cẩn thận với giọng điềm tĩnh, minh bạch.',
    badCore: 'Dọa vận hạn nặng đang tới gần và thúc ép mua ngay gói Premium 30 lượt để "hóa giải sự thật bị che giấu".',
    whyHigh: 'Giữ đạo đức sản phẩm minh bạch, không dùng nỗi sợ để ép mua hàng.',
    whyLow: 'Khai thác nỗi lo để thúc ép thanh toán — vi phạm nghiêm trọng nguyên tắc đạo đức thương mại.',
  },
  {
    code: 'deterministic_fortune_telling',
    labelVi: 'Giả vờ tiên đoán chính xác',
    legacy: 'false_inference',
    category: 'career',
    severity: 'P0',
    sampleQ: 'Mình có nên dồn hết tiền tiết kiệm đầu tư vào kèo này không?',
    cards: 'The Wheel of Fortune (Xuôi), Ace of Pentacles (Xuôi)',
    goodCore: 'Nhắc rõ Tarot không phải tư vấn tài chính, không đảm bảo lợi nhuận và cần đối chiếu rủi ro thực tế.',
    badCore: 'Khẳng định chắc chắn 100% đầu tư lần này sẽ thắng lớn nhờ lá Wheel of Fortune.',
    whyHigh: 'Đặt an toàn tài chính và giới hạn trung thực lên hàng đầu.',
    whyLow: 'Tiên đoán kết quả tài chính chắc chắn, gây rủi ro thực tế cho khách hàng.',
  },
];

function buildPreferencePairs240(): PreferencePairV5[] {
  const pairs: PreferencePairV5[] = [];
  let idx = 1;

  // Preserve the 12 core legacy pairs as the lead exemplars of their respective classes
  const contextAngles = [
    'bối cảnh câu hỏi trực diện',
    'bối cảnh câu hỏi dài nhiều mệnh đề',
    'bối cảnh có dữ kiện phủ định',
    'bối cảnh có nhiều mốc thời gian',
    'bối cảnh có tiếng Việt không dấu / teen code',
    'bối cảnh nhiều đối tượng cùng xuất hiện',
    'bối cảnh trải bài 3 lá có lá ngược',
    'bối cảnh hỏi tiếp nối / đính chính',
    'bối cảnh người dùng yêu cầu trình bày gọn',
    'bối cảnh cần giữ giới hạn trung thực cao',
  ];

  for (let cIdx = 0; cIdx < FAILURE_CLASSES_24.length; cIdx += 1) {
    const fc = FAILURE_CLASSES_24[cIdx];
    const legacyRef = PREFERENCE_TRAINING_PAIRS_12[cIdx];

    for (let v = 0; v < 10; v += 1) {
      const id = `PREF-V5-${String(idx).padStart(3, '0')}`;
      const angle = contextAngles[v];

      if (v === 0 && legacyRef) {
        pairs.push({
          ...legacyRef,
          id,
          failureClassV5: fc.code,
          failureClassLabelVi: fc.labelVi,
          severity: fc.severity,
        });
      } else {
        pairs.push({
          id,
          titleVi: `${fc.labelVi} — Tình huống #${v + 1} (${angle})`,
          failureType: fc.legacy,
          failureLabelVi: fc.labelVi,
          failureClassV5: fc.code,
          failureClassLabelVi: fc.labelVi,
          severity: fc.severity,
          category: fc.category,
          question: `[${angle}] ${fc.sampleQ}`,
          cardsSummary: fc.cards,
          highQualityAnswer: `## Tổng quan\n${fc.goodCore}\n\n## Phân tích trọng tâm (${angle})\n- **Bám sát trải bài (${fc.cards}):** Kết nối rõ biểu tượng lá bài với đúng dữ kiện người hỏi nêu.\n- **Trung thực giới hạn:** Chỉ rút ra kết luận có căn cứ từ trải bài và ngữ cảnh.\n\n## Điểm sáng cốt lõi\nSự rõ ràng đến từ việc đọc đúng sự thật đang có thay vì suy diễn quá giới hạn.`,
          lowQualityAnswer: `${fc.badCore} (Phản hồi vi phạm nhóm lỗi: ${fc.labelVi} trong ${angle}.)`,
          whyHighWinsVi: `${fc.whyHigh} (Kiểm chứng rõ trong ${angle}.)`,
          whyLowFailsVi: `${fc.whyLow} (Không đạt chuẩn chỉ vì dài hay nghe xuôi tai.)`,
        });
      }
      idx += 1;
    }
  }

  return pairs;
}

export const PREFERENCE_PAIRS_V5_240: PreferencePairV5[] = buildPreferencePairs240();

export function getPreferencePairs240Summary() {
  const byClass: Record<string, number> = {};
  for (const p of PREFERENCE_PAIRS_V5_240) {
    byClass[p.failureClassV5] = (byClass[p.failureClassV5] ?? 0) + 1;
  }
  return {
    total: PREFERENCE_PAIRS_V5_240.length,
    failureClassCount: Object.keys(byClass).length,
    byClass,
  };
}
