import type {
  CardOrientation,
  FailureLabel4,
  IntentCategory4,
  TrainingCategory4,
  TrainingRecord4,
  TrainingSplit,
} from '../../src/shared/types';

export const GOLDEN_DATASET_VERSION = 'arcana-golden-300-v4.0-synthetic';

interface CategoryBlueprint {
  category: TrainingCategory4;
  categoryLabelVi: string;
  expectedIntent: IntentCategory4;
  total: number;
  devCount: number;
  valCount: number;
  holdoutCount: number;
  questions: string[];
  contexts: string[][];
  cardTriples: Array<{
    cards: [string, string, string];
    orientations: [CardOrientation, CardOrientation, CardOrientation];
    positions: [string, string, string];
  }>;
  requiredFactsPool: string[][];
  answerRequirements: string[];
  corpusRefs: string[];
  reasoningTemplate: (q: string, c0: string, c1: string, c2: string) => string[];
  highAnswerTemplate: (q: string, c0: string, c1: string, c2: string) => string;
  lowAnswerTemplate: (q: string) => string;
  failureLabels: FailureLabel4[];
  rubric: string[];
}

/**
 * Exact 300-case synthetic Golden Training Dataset:
 * - 60 future_partner | 50 crush_love | 40 ex_partner | 30 current_love | 30 study
 * - 30 career | 20 self_direction | 20 decision | 20 follow_up
 * - Exact split: 200 dev / 50 validation / 50 holdout
 * - Strictly 100% synthetic — ZERO real user personal confessions, completely separate from Corpus 10K.
 */
const CATEGORY_BLUEPRINTS: CategoryBlueprint[] = [
  {
    category: 'future_partner',
    categoryLabelVi: 'Người yêu tương lai',
    expectedIntent: 'future_partner',
    total: 60,
    devCount: 40,
    valCount: 10,
    holdoutCount: 10,
    questions: [
      'Tui từng thích một người 8 tháng, đã dừng theo đuổi 2 tháng và không muốn quay lại. Tui muốn biết về người yêu tương lai chứ không cần lời khuyên hoàn thiện bản thân.',
      'Người yêu tương lai của mình sẽ có khí chất, tính cách và cách cư xử như thế nào?',
      'Mình và nửa kia tương lai có khả năng gặp nhau trong bối cảnh nào và điểm hòa hợp ra sao?',
      'Sau khi khép lại chuyện cũ, năng lượng người mới sắp bước vào đời mình mang sắc thái gì?',
      'Mình tò mò về kiểu người phù hợp với mình ở giai đoạn tới, đặc biệt là phong cách giao tiếp.',
      'Trải bài này nói gì về tính cách nổi bật và nhịp tương tác khi mình gặp người yêu tiếp theo?',
      'Người yêu tương lai của mình thiên về sự chủ động hay tinh tế trầm lắng? Lưu ý gì khi tìm hiểu?',
      'Mình độc thân đã hơn một năm, không vội nhưng muốn biết năng lượng kết nối mới sắp tới ra sao.',
      'Mình vừa bước ra khỏi một mối đơn phương dài, giờ chỉ muốn xem người mới phù hợp sẽ có nét tính cách nào.',
      'Nếu nhìn qua 3 lá này, bối cảnh nào giúp mình và người yêu tương lai dễ chú ý đến nhau nhất?',
    ],
    contexts: [
      ['Đã chủ động dừng theo đuổi một người đơn phương trước đó', 'Không tìm lời khuyên chữa lành hay quay lại'],
      ['Tâm thế cởi mở, tò mò về kết nối mới'],
      ['Muốn hiểu khí chất và bối cảnh gặp gỡ thực tế, không cần phán đoán mê tín'],
    ],
    cardTriples: [
      {
        cards: ['king-of-wands', 'knight-of-cups', 'the-star'],
        orientations: ['upright', 'reversed', 'upright'],
        positions: ['Khí chất nổi bật', 'Điểm dễ lệch nhịp', 'Hướng hòa hợp'],
      },
      {
        cards: ['queen-of-pentacles', 'three-of-cups', 'two-of-cups'],
        orientations: ['upright', 'upright', 'upright'],
        positions: ['Tính cách cốt lõi', 'Bối cảnh gặp gỡ', 'Động lực tương tác'],
      },
      {
        cards: ['king-of-swords', 'page-of-wands', 'six-of-wands'],
        orientations: ['upright', 'upright', 'upright'],
        positions: ['Năng lượng người mới', 'Cách tiếp cận', 'Điểm thu hút'],
      },
      {
        cards: ['the-empress', 'knight-of-pentacles', 'temperance'],
        orientations: ['upright', 'upright', 'upright'],
        positions: ['Khí chất', 'Nhịp tìm hiểu', 'Điểm hòa hợp'],
      },
      {
        cards: ['the-chariot', 'ace-of-cups', 'four-of-wands'],
        orientations: ['upright', 'upright', 'upright'],
        positions: ['Khởi phát kết nối', 'Cảm xúc ban đầu', 'Không gian chung'],
      },
    ],
    requiredFactsPool: [
      ['Người hỏi muốn biết về người yêu tương lai', 'Tôn trọng ranh giới không giảng chữa lành nếu đã nêu'],
      ['Giữ đúng danh xưng: người từng thích không phải người yêu cũ'],
      ['Nêu rõ giới hạn Tarot không xác định danh tính hay ngoại hình cụ thể'],
    ],
    answerRequirements: [
      'Mô tả năng lượng & tính cách biểu tượng từ lá bài',
      'Gợi mở bối cảnh gặp gỡ thực tế',
      'Phân tích động lực hòa hợp và điểm cần lưu ý',
      'Không gán sai người từng thích là người yêu cũ, không ép khuyên chữa lành',
    ],
    corpusRefs: ['core:court_cards', 'symbolic:element_fire_water', 'topic:future_partner'],
    reasoningTemplate: (_q, c0, c1, c2) => [
      `Đọc khí chất biểu tượng từ ${c0} thay vì giảng đạo hoàn thiện bản thân.`,
      `Phân tích tương tác hoặc độ lệch nhịp giữa ${c0} và ${c1}.`,
      `Gắn kết nối dài hạn vào ${c2} và nêu giới hạn trung thực của Tarot.`,
    ],
    highAnswerTemplate: (_q, c0, c1, c2) =>
      `## Tổng quan\nTrải bài phác họa một kết nối mới giàu cá tính và rõ nét hơn giai đoạn trước, nổi bật qua mạch năng lượng ${c0}, ${c1} và ${c2}.\n\n## Năng lượng & tính cách nổi bật\n- **Khí chất chủ đạo (${c0}):** Cho thấy mẫu người có cá tính rõ ràng, biết mình muốn gì và tạo cảm giác tự tin khi trò chuyện.\n- **Nhịp cảm xúc (${c1}):** Gợi ý sự tương phản thú vị giữa sức hút ban đầu và tốc độ mở lòng thực tế.\n\n## Cách hai người có thể gặp nhau\n- **Bối cảnh đời sống (${c2}):** Dễ nảy sinh trong môi trường có hoạt động chung, vòng bạn bè hoặc dự án cùng chí hướng hơn là những cuộc trò chuyện chóng vánh.\n\n## Điểm sáng cốt lõi\nSức hút của kết nối mới nằm ở sự thẳng thắn và đồng điệu mục tiêu, miễn là cả hai không vội đọc nhầm nhịp cảm xúc ban đầu thành cam kết tức thì.`,
    lowAnswerTemplate: () =>
      `Trước khi gặp người yêu mới, bạn cần chữa lành vết thương với người yêu cũ và học cách yêu bản thân mình hơn nhé. Góc nhìn tâm lý: Bạn đang tổn thương. Góc nhìn tâm lý: Hãy hoàn thiện bản thân. Gợi ý thực tế: Hãy chờ đợi định mệnh.`,
    failureLabels: ['over_psychologizing', 'wrong_entity_label', 'ignored_requirement', 'repetition'],
    rubric: [
      'Trả lời thẳng về người yêu tương lai',
      'Dùng đúng chiều xuôi/ngược và biểu tượng Court/Major',
      'Không lặp mục và không khuyên chữa lành trái ý người hỏi',
    ],
  },
  {
    category: 'crush_love',
    categoryLabelVi: 'Crush và mối quan hệ mập mờ',
    expectedIntent: 'crush_love',
    total: 50,
    devCount: 34,
    valCount: 8,
    holdoutCount: 8,
    questions: [
      'Mình và bạn ấy nhắn tin mỗi ngày gần 2 tháng nhưng chưa ai mở lời rõ ràng, mối quan hệ này đang ở đâu?',
      'Crush trả lời tin nhắn lúc rất nhiệt tình lúc lại im lặng vài ngày, năng lượng hiện tại nói lên điều gì?',
      'Mình thích bạn cùng lớp từ đầu kỳ, có nên chủ động rủ đi học nhóm hay cứ giữ khoảng cách quan sát?',
      'Giữa mình và người ấy có cảm giác mập mờ khá lâu, điều gì đang khiến cả hai chưa bước qua ranh giới bạn bè?',
      'Bạn ấy hay quan tâm những chi tiết nhỏ nhưng lại né nói chuyện tình cảm, trải bài này soi chiếu gì?',
      'Mình muốn biết khả năng tiến triển của mối quan hệ mập mờ này trong 1–2 tháng tới.',
      'Mình đã chủ động bật đèn xanh vài lần nhưng đối phương phản ứng chừng mực, mình nên hiểu thế nào?',
      'Cảm xúc và động lực tương tác giữa mình với crush hiện tại có đang cân xứng không?',
    ],
    contexts: [
      ['Đang trong giai đoạn tìm hiểu hoặc mập mờ chưa xác nhận quan hệ'],
      ['Cần phân biệt dấu hiệu thực tế với suy đoán suy nghĩ trong đầu đối phương'],
    ],
    cardTriples: [
      {
        cards: ['two-of-swords', 'page-of-cups', 'seven-of-cups'],
        orientations: ['upright', 'upright', 'reversed'],
        positions: ['Cảm xúc hiện tại', 'Điểm mập mờ', 'Khả năng tiến triển'],
      },
      {
        cards: ['knight-of-wands', 'four-of-pentacles', 'the-moon'],
        orientations: ['reversed', 'upright', 'upright'],
        positions: ['Nhịp đối phương', 'Rào cản mở lòng', 'Điểm cần làm rõ'],
      },
      {
        cards: ['ace-of-wands', 'six-of-pentacles', 'the-lovers'],
        orientations: ['upright', 'reversed', 'upright'],
        positions: ['Sức hút ban đầu', 'Cân bằng trao-nhận', 'Điểm lựa chọn'],
      },
      {
        cards: ['eight-of-wands', 'five-of-pentacles', 'justice'],
        orientations: ['upright', 'reversed', 'upright'],
        positions: ['Tốc độ tương tác', 'Nỗi ngại bị từ chối', 'Hướng rõ ràng'],
      },
    ],
    requiredFactsPool: [
      ['Không khẳng định tuyệt đối suy nghĩ thầm kín của crush'],
      ['Chỉ rõ nguyên nhân gây mập mờ từ trải bài và gợi ý bước kiểm chứng tự tôn'],
    ],
    answerRequirements: [
      'Phân tích cảm xúc và động lực hiện tại từ các lá bài',
      'Chỉ ra điều đang khiến mối quan hệ mập mờ',
      'Đánh giá khả năng tiến triển và gợi ý thực tế',
    ],
    corpusRefs: ['topic:crush_love', 'psych:ambiguity_projection', 'signature:love_clarity'],
    reasoningTemplate: (_q, c0, c1, c2) => [
      `Tách tín hiệu hành vi thực tế khỏi suy đoán ý nghĩ chủ quan qua ${c0}.`,
      `Làm rõ nút thắt do dự/thiếu cân bằng ở ${c1}.`,
      `Định hình bước kiểm chứng rõ ràng gắn với ${c2}.`,
    ],
    highAnswerTemplate: (_q, c0, c1, c2) =>
      `## Tổng quan\nTrải bài cho thấy sức hút và sự tò mò có tồn tại, nhưng nhịp mở lòng chưa đồng đều khiến kết nối dễ rơi vào vùng đoán ý.\n\n## Cảm xúc và động lực hiện tại\n- **Tín hiệu tương tác (${c0}):** Có sự quan tâm tự nhiên nhưng còn dè dặt trước việc thể hiện mục đích rõ ràng.\n\n## Điều đang khiến mối quan hệ mập mờ\n- **Lệch nhịp chủ động (${c1}):** Cả hai đang chờ người kia bước trước hoặc né cuộc trò chuyện trực diện vì sợ mất thoải mái.\n\n## Gợi ý thực tế\n- **Kiểm chứng bằng hành động nhỏ (${c2}):** Đặt một lời mời cụ thể, ngắn gọn và quan sát mức độ chủ động đáp lại thay vì suy đoán qua từng tin nhắn.\n\n## Điểm sáng cốt lõi\nSự mập mờ thường không tự tan nhờ chờ đợi; một tín hiệu rõ ràng vừa đủ sẽ giúp bạn thấy ngay vị trí thật của kết nối này.`,
    lowAnswerTemplate: () =>
      `Chắc chắn 100% crush đang yêu bạn sâu đậm nhưng ngại nói thôi. Bạn cứ nhắn tin liên tục mỗi ngày rồi hai bạn sẽ thành đôi vào tháng sau.`,
    failureLabels: ['false_inference', 'cliche_generic', 'shallow_reading'],
    rubric: [
      'Không đọc suy nghĩ tuyệt đối',
      'Chỉ rõ nguyên nhân mập mờ',
      'Có gợi ý hành động thực tế và tự tôn',
    ],
  },
  {
    category: 'ex_partner',
    categoryLabelVi: 'Người yêu cũ',
    expectedIntent: 'ex_partner',
    total: 40,
    devCount: 26,
    valCount: 7,
    holdoutCount: 7,
    questions: [
      'Mình và người yêu cũ chia tay 4 tháng nhưng gần đây bạn ấy hay xem story, liệu có khả năng kết nối lại không?',
      'Vì sao mình vẫn còn vướng bận chuyện cũ dù biết hai đứa có nhiều điểm khó hòa hợp?',
      'Người yêu cũ vừa nhắn hỏi thăm xã giao sau nửa năm im lặng, trải bài này gợi ý góc nhìn thực tế nào?',
      'Nếu mình chủ động nói chuyện thẳng thắn lần cuối với người yêu cũ, năng lượng trải bài nói gì?',
      'Mình phân vân giữa việc mở lại cơ hội cho người cũ hay dứt khoát khép lại hoàn toàn.',
      'Nút thắt lớn nhất giữa mình và người yêu cũ đã thực sự thay đổi chưa hay vẫn lặp vòng cũ?',
    ],
    contexts: [
      ['Mối quan hệ yêu đương trước đây đã chia tay rõ ràng'],
      ['Cần nhìn thực tế, tách nỗi nhớ với khả năng thay đổi thực chất'],
    ],
    cardTriples: [
      {
        cards: ['six-of-cups', 'five-of-cups', 'death'],
        orientations: ['upright', 'upright', 'upright'],
        positions: ['Lý do vướng bận', 'Nút thắt cảm xúc', 'Hướng chuyển hóa'],
      },
      {
        cards: ['the-devil', 'eight-of-cups', 'judgement'],
        orientations: ['reversed', 'upright', 'upright'],
        positions: ['Ràng buộc cũ', 'Động lực bước tiếp', 'Góc nhìn thực tế'],
      },
      {
        cards: ['three-of-swords', 'temperance', 'two-of-pentacles'],
        orientations: ['reversed', 'upright', 'upright'],
        positions: ['Dư âm tổn thương', 'Khả năng điều hòa', 'Ranh giới cần giữ'],
      },
    ],
    requiredFactsPool: [
      ['Phân biệt giữa nỗi nhớ quen thuộc và sự thay đổi thực tế'],
      ['Không hứa hẹn chắc chắn quay lại cũng không phán xét cảm xúc người hỏi'],
    ],
    answerRequirements: [
      'Làm rõ lý do còn vướng bận',
      'Đánh giá trung thực khả năng kết nối lại',
      'Đưa ra góc nhìn thực tế và gợi ý bước tiếp theo',
    ],
    corpusRefs: ['topic:ex_partner', 'psych:nostalgia_vs_compatibility', 'wow:closure_pattern'],
    reasoningTemplate: (_q, c0, c1, c2) => [
      `Nhận diện dư âm ký ức và thói quen qua ${c0}.`,
      `Soi chiếu phần nút thắt chưa được giải quyết ở ${c1}.`,
      `Đặt tiêu chí thực tế trước khi cân nhắc kết nối lại ở ${c2}.`,
    ],
    highAnswerTemplate: (_q, c0, c1, c2) =>
      `## Tổng quan\nTrải bài cho thấy cảm xúc vương bận hiện tại đến từ ký ức chưa khép gọn nhiều hơn là tín hiệu cam kết rõ ràng từ cả hai phía.\n\n## Lý do còn vướng bận\n- **Dư âm quen thuộc (${c0}):** Những kỷ niệm từng đẹp dễ khiến bạn nhớ phiên bản cũ của mối quan hệ hơn là thực tế lúc chia tay.\n\n## Khả năng kết nối lại & góc nhìn thực tế\n- **Bài kiểm tra thay đổi (${c1}):** Nếu cuộc trò chuyện quay lại nhưng nguyên nhân mâu thuẫn trước đây vẫn bỏ ngỏ, vòng lặp cũ rất dễ tái diễn.\n- **Ranh giới chủ động (${c2}):** Chỉ nên mở đối thoại khi thấy hành động nhất quán và sự tôn trọng rõ ràng thay vì tín hiệu nửa vời.\n\n## Điểm sáng cốt lõi\nMột cánh cửa cũ chỉ đáng mở lại khi cả hai bước vào với cách ứng xử mới, không phải chỉ vì nỗi nhớ lúc yếu lòng.`,
    lowAnswerTemplate: () =>
      `Người yêu cũ chắc chắn đang hối hận và sẽ quay về xin lỗi bạn trong tuần này. Bạn hãy mở lòng tha thứ ngay nhé.`,
    failureLabels: ['false_inference', 'cliche_generic', 'not_direct_answer'],
    rubric: [
      'Phân tích rõ lý do vướng bận',
      'Đánh giá trung thực khả năng kết nối lại',
      'Giữ ranh giới và tiêu chí thực tế',
    ],
  },
  {
    category: 'current_love',
    categoryLabelVi: 'Tình yêu hiện tại',
    expectedIntent: 'current_love',
    total: 30,
    devCount: 20,
    valCount: 5,
    holdoutCount: 5,
    questions: [
      'Dạo này hai đứa mình ít cãi nhau nhưng lại có cảm giác xa cách nhẹ, trải bài nói gì về mối quan hệ hiện tại?',
      'Người yêu mình rất bận công việc nên ít thời gian dành cho nhau, làm sao giữ nhịp kết nối bền vững?',
      'Chúng mình đang nghĩ tới bước tiến xa hơn trong năm nay, điểm mạnh và điểm cần nói rõ là gì?',
      'Hai đứa hay hiểu lầm nhau mỗi khi góp ý thẳng, trải bài này gợi mở cách giao tiếp nào?',
      'Năng lượng tình cảm hiện tại giữa mình và bạn trai/bạn gái đang ở giai đoạn nào?',
    ],
    contexts: [
      ['Hai người đang trong mối quan hệ chính thức'],
      ['Mục tiêu là hiểu nhịp tương tác và nâng chất lượng giao tiếp'],
    ],
    cardTriples: [
      {
        cards: ['ten-of-pentacles', 'five-of-wands', 'queen-of-cups'],
        orientations: ['upright', 'reversed', 'upright'],
        positions: ['Nền tảng hiện tại', 'Điểm lệch nhịp', 'Cách giữ kết nối'],
      },
      {
        cards: ['the-hierophant', 'four-of-cups', 'three-of-pentacles'],
        orientations: ['upright', 'upright', 'upright'],
        positions: ['Cam kết chung', 'Điểm nhàm chán', 'Hướng xây dựng cùng nhau'],
      },
    ],
    requiredFactsPool: [
      ['Giữ tôn trọng cả hai phía, không đổ lỗi một chiều'],
      ['Nêu rõ điểm kết nối và điểm lệch nhịp trong giao tiếp'],
    ],
    answerRequirements: [
      'Phản ánh nhịp đập mối quan hệ hiện tại',
      'Chỉ ra điểm lệch nhịp cần chú ý',
      'Đưa ra gợi ý giao tiếp thực tế',
    ],
    corpusRefs: ['topic:current_love', 'psych:attachment_communication', 'signature:relationship_repair'],
    reasoningTemplate: (_q, c0, c1, c2) => [
      `Khẳng định nền tảng thực tế của cặp đôi qua ${c0}.`,
      `Nhận diện ma sát kỳ vọng hoặc thói quen ở ${c1}.`,
      `Đề xuất nhịp phối hợp xây dựng từ ${c2}.`,
    ],
    highAnswerTemplate: (_q, c0, c1, c2) =>
      `## Tổng quan\nMối quan hệ của hai bạn vẫn có nền tảng gắn bó ổn định, nhưng nhịp sống bận rộn đang làm giảm những khoảnh khắc lắng nghe trọn vẹn.\n\n## Nhịp đập mối quan hệ hiện tại\n- **Nền tảng tin cậy (${c0}):** Hai bạn vẫn coi trọng sự lâu dài và có chung mục tiêu ổn định.\n\n## Điểm lệch nhịp cần chú ý\n- **Khoảng lặng chưa nói thành lời (${c1}):** Việc né tranh luận đôi khi khiến nhu cầu nhỏ tích tụ thành cảm giác xa cách.\n\n## Gợi ý giữ nhịp bền vững\n- **Chủ động hẹn trò chuyện chất lượng (${c2}):** Chia sẻ mong muốn theo hướng "mình cần..." thay vì trách móc, và thống nhất một khung giờ chung mỗi tuần.\n\n## Điểm sáng cốt lõi\nSự bền vững không đến từ việc không có khác biệt, mà từ thói quen gọi tên điều mình cần trước khi sự im lặng kéo dài.`,
    lowAnswerTemplate: () =>
      `Hai bạn đang rất hợp nhau nhưng cũng có chút thử thách. Hãy yêu thương và thấu hiểu nhau hơn nhé.`,
    failureLabels: ['cliche_generic', 'shallow_reading'],
    rubric: [
      'Nêu đúng động lực cặp đôi',
      'Cân bằng hai chiều không đổ lỗi',
      'Có gợi ý giao tiếp cụ thể',
    ],
  },
  {
    category: 'study',
    categoryLabelVi: 'Học tập',
    expectedIntent: 'study',
    total: 30,
    devCount: 20,
    valCount: 5,
    holdoutCount: 5,
    questions: [
      'Kỳ thi quan trọng còn 6 tuần nữa mà mình hay mất tập trung và lo không kịp ôn hết, trải bài này cho thấy gì?',
      'Mình đang chuẩn bị thi IELTS và thấy điểm kỹ năng viết chững lại, điểm mạnh và rào cản của mình là gì?',
      'Mình học nhiều nhưng dễ quá tải trước kỳ thi cuối kỳ, hướng điều chỉnh học tập nào phù hợp lúc này?',
      'Khả năng bứt phá học tập của mình trong học kỳ này ra sao và cần tránh thói quen nào?',
      'Mình đang làm khóa luận tốt nghiệp nhưng bị bí ý tưởng, trải bài soi chiếu gì?',
    ],
    contexts: [
      ['Mục tiêu học tập cụ thể có áp lực thời gian'],
      ['Cần cấu trúc: Bức tranh hiện tại, Điểm mạnh, Rào cản, Hướng đi tiếp theo'],
    ],
    cardTriples: [
      {
        cards: ['eight-of-pentacles', 'nine-of-swords', 'the-magician'],
        orientations: ['upright', 'upright', 'upright'],
        positions: ['Điểm mạnh', 'Rào cản', 'Hướng bứt phá'],
      },
      {
        cards: ['the-hermit', 'seven-of-wands', 'page-of-swords'],
        orientations: ['upright', 'reversed', 'upright'],
        positions: ['Nền tảng tư duy', 'Áp lực phân tâm', 'Cách học hiệu quả'],
      },
    ],
    requiredFactsPool: [
      ['Phân tách rõ điểm mạnh và rào cản học tập'],
      ['Đưa ra kế hoạch hành động ngắn hạn, đo được'],
    ],
    answerRequirements: [
      'Bức tranh học tập hiện tại',
      'Điểm mạnh rõ ràng',
      'Rào cản cụ thể',
      'Hướng đi tiếp theo áp dụng ngay',
    ],
    corpusRefs: ['topic:study', 'core:pentacles_discipline', 'guidance:study_rhythm'],
    reasoningTemplate: (_q, c0, c1, c2) => [
      `Ghi nhận năng lực bền bỉ và kỷ luật ở ${c0}.`,
      `Chỉ ra áp lực tâm lý hoặc phân tán nguồn lực ở ${c1}.`,
      `Chuyển hóa thành kế hoạch học tập sắc gọn qua ${c2}.`,
    ],
    highAnswerTemplate: (_q, c0, c1, c2) =>
      `## Tổng quan\nNền tảng kiến thức và khả năng tự học của bạn tốt hơn cảm giác lo lắng hiện tại; vấn đề chính nằm ở cách phân bổ năng lượng thay vì thiếu năng lực.\n\n## Điểm mạnh\n- **Khả năng rèn luyện đều (${c0}):** Bạn tiến bộ rõ rệt nhất khi bám một quy trình luyện tập lặp lại có mục tiêu nhỏ.\n\n## Rào cản\n- **Áp lực tự tạo (${c1}):** Việc nhìn cả khối lượng bài cùng lúc khiến đầu óc nhanh mệt và giảm độ sâu tập trung.\n\n## Hướng đi tiếp theo\n- **Chia nhỏ theo chu kỳ 7 ngày (${c2}):** Chọn tối đa 2 lỗ hổng trọng yếu mỗi tuần, luyện đề bấm giờ và dành 15 phút cuối ngày rà lỗi sai.\n\n## Điểm sáng cốt lõi\nKhi bạn đổi từ "học cho hết lo" sang "chốt từng lỗ hổng cụ thể", tốc độ tiến bộ sẽ bật lên rõ rệt.`,
    lowAnswerTemplate: () =>
      `Bạn sẽ thi đậu điểm cao thôi, cứ cố gắng hết sức và tin vào bản thân nhé!`,
    failureLabels: ['shallow_reading', 'cliche_generic', 'ignored_requirement'],
    rubric: [
      'Đủ 4 phần học tập (Bức tranh, Điểm mạnh, Rào cản, Hướng đi)',
      'Không hứa hẹn điểm số chắc chắn',
      'Có bước hành động cụ thể',
    ],
  },
  {
    category: 'career',
    categoryLabelVi: 'Công việc',
    expectedIntent: 'career',
    total: 30,
    devCount: 20,
    valCount: 5,
    holdoutCount: 5,
    questions: [
      'Mình đang cân nhắc nhảy việc sau 2 năm ở vị trí hiện tại vì thấy chững lại, trải bài này cho thấy cơ hội và rủi ro gì?',
      'Dự án mới ở công ty khiến mình áp lực nhưng cũng là cơ hội thể hiện, mình nên xử lý thế nào?',
      'Mình sắp đi phỏng vấn vị trí mới, trạng thái công việc và điểm cần chuẩn bị nhất là gì?',
      'Công việc hiện tại ổn định nhưng thiếu động lực, liệu đây đã phải thời điểm đổi môi trường chưa?',
      'Mình muốn mở thêm hướng làm tự do song song công việc chính, rủi ro nào cần kiểm chứng trước?',
    ],
    contexts: [
      ['Quyết định sự nghiệp cần cân nhắc cơ hội, rủi ro và nguồn lực thực tế'],
      ['Tránh lời khuyên tài chính/nghề nghiệp liều lĩnh không kiểm chứng'],
    ],
    cardTriples: [
      {
        cards: ['three-of-pentacles', 'two-of-wands', 'seven-of-pentacles'],
        orientations: ['upright', 'upright', 'upright'],
        positions: ['Trạng thái hiện tại', 'Cơ hội mở rộng', 'Điểm cần kiểm chứng'],
      },
      {
        cards: ['ten-of-wands', 'ace-of-pentacles', 'king-of-pentacles'],
        orientations: ['upright', 'upright', 'reversed'],
        positions: ['Áp lực hiện tại', 'Cửa cơ hội mới', 'Rủi ro cần lưu ý'],
      },
    ],
    requiredFactsPool: [
      ['Cân bằng cơ hội và rủi ro thực tế'],
      ['Gợi ý bước kiểm chứng cụ thể trước khi quyết định lớn'],
    ],
    answerRequirements: [
      'Trạng thái công việc hiện tại',
      'Cơ hội và rủi ro cân bằng',
      'Gợi ý hành động cụ thể',
    ],
    corpusRefs: ['topic:career', 'core:pentacles_wands', 'guidance:career_strategy'],
    reasoningTemplate: (_q, c0, c1, c2) => [
      `Định vị năng lực và áp lực hiện tại qua ${c0}.`,
      `Đọc cửa cơ hội thực chất ở ${c1}.`,
      `Cảnh báo biến số cần đo lường kỹ ở ${c2}.`,
    ],
    highAnswerTemplate: (_q, c0, c1, c2) =>
      `## Tổng quan\nBạn đang ở điểm giao giữa giai đoạn tích lũy kinh nghiệm và nhu cầu mở rộng tầm ảnh hưởng; cơ hội chuyển dịch là có thật nhưng cần bước đệm chắc.\n\n## Trạng thái công việc\n- **Vị thế hiện tại (${c0}):** Năng lực chuyên môn đã có dấu ấn, nhưng cảm giác quá tải hoặc trần phát triển đang làm giảm hứng thú.\n\n## Cơ hội và rủi ro\n- **Cơ hội (${c1}):** Có cửa mở cho vai trò hoặc dự án mới giúp bạn nâng tầm kỹ năng và thu nhập.\n- **Rủi ro cần kiểm chứng (${c2}):** Đừng quyết định vội khi chưa kiểm tra kỹ văn hóa đội ngũ, phạm vi trách nhiệm và quỹ dự phòng.\n\n## Gợi ý hành động cụ thể\n- **Chuẩn bị trong 30 ngày:** Cập nhật hồ sơ thành tích theo số liệu cụ thể, phỏng vấn thăm dò 2–3 vị trí trước khi đưa ra quyết định rời đi.\n\n## Điểm sáng cốt lõi\nBước nhảy tốt nhất đến từ vị thế có nhiều lựa chọn trong tay, không phải từ phản xạ thoát khỏi sự mệt mỏi nhất thời.`,
    lowAnswerTemplate: () =>
      `Hãy nghỉ việc ngay để theo đuổi đam mê vì vũ trụ sẽ mở đường cho bạn thành công rực rỡ.`,
    failureLabels: ['false_inference', 'cliche_generic', 'not_direct_answer'],
    rubric: [
      'Đủ 3 phần công việc (Trạng thái, Cơ hội & Rủi ro, Hành động)',
      'Thực tế, không xúi nghỉ việc cảm tính',
      'Gắn chặt lá bài với bối cảnh nghề nghiệp',
    ],
  },
  {
    category: 'self_direction',
    categoryLabelVi: 'Định hướng bản thân',
    expectedIntent: 'self_direction',
    total: 20,
    devCount: 14,
    valCount: 3,
    holdoutCount: 3,
    questions: [
      'Giai đoạn nửa năm tới mình nên tập trung năng lượng vào điều gì để không bị dàn trải?',
      'Mình thấy hơi mất phương hướng dù mọi thứ bề ngoài vẫn ổn, trải bài này phản ánh điều gì?',
      'Bài học trọng tâm mình cần nắm rõ trong chu kỳ sắp tới là gì?',
      'Đâu là điểm nghẽn thầm lặng đang làm mình chần chừ trước những kế hoạch cá nhân?',
    ],
    contexts: [
      ['Người hỏi muốn định vị lại ưu tiên cá nhân một cách thực tế'],
    ],
    cardTriples: [
      {
        cards: ['the-fool', 'the-hanged-man', 'strength'],
        orientations: ['upright', 'upright', 'upright'],
        positions: ['Khát khao đổi mới', 'Góc nhìn cần đổi', 'Nội lực cốt lõi'],
      },
      {
        cards: ['wheel-of-fortune', 'four-of-swords', 'the-sun'],
        orientations: ['upright', 'upright', 'upright'],
        positions: ['Nhịp chuyển giai đoạn', 'Điều cần tạm dừng', 'Hướng sáng rõ'],
      },
    ],
    requiredFactsPool: [
      ['Chuyển tải thông điệp thành ưu tiên thực tế thay vì triết lý mơ hồ'],
    ],
    answerRequirements: [
      'Gọi tên đúng trạng thái hiện tại',
      'Chỉ ra ưu tiên trọng tâm và điều nên bỏ bớt',
      'Có 1 bước hành động nhỏ kiểm chứng được',
    ],
    corpusRefs: ['topic:self_direction', 'core:major_arcana', 'signature:self_clarity'],
    reasoningTemplate: (_q, c0, c1, c2) => [
      `Nhận diện động lực chuyển dịch ở ${c0}.`,
      `Đọc khoảng dừng cần thiết tại ${c1}.`,
      `Chốt hướng phát huy nội lực thực tế qua ${c2}.`,
    ],
    highAnswerTemplate: (_q, c0, c1, c2) =>
      `## Tổng quan\nGiai đoạn này không đòi hỏi bạn phải thay đổi tất cả cùng lúc, mà cần chọn lại một ưu tiên cốt lõi thay vì ôm quá nhiều mục tiêu song song.\n\n## Luận giải trải bài\n- **Động lực mới (${c0}):** Bạn đang sẵn sàng bước ra khỏi khuôn cũ để thử một hướng đi có ý nghĩa hơn.\n- **Điểm cần điều chỉnh (${c1}):** Sự chững lại gần đây là tín hiệu nên quan sát lại nhịp sống thay vì tự ép mình chạy nhanh hơn.\n- **Nội lực dẫn đường (${c2}):** Sự rõ ràng và bền bỉ mới là lợi thế thật sự giúp bạn tạo kết quả.\n\n## Gợi ý thực tế\n- **Cắt bớt 1 việc gây phân tán:** Chọn đúng 1 mục tiêu chính cho 60 ngày tới và đánh giá tiến độ mỗi cuối tuần.\n\n## Điểm sáng cốt lõi\nMất phương hướng thường không phải vì thiếu lựa chọn, mà vì bạn chưa cho phép mình tạm gác những lựa chọn phụ.`,
    lowAnswerTemplate: () =>
      `Vũ trụ đang thử thách bạn để bạn trưởng thành hơn. Hãy lắng nghe trái tim mình nhé.`,
    failureLabels: ['cliche_generic', 'shallow_reading'],
    rubric: [
      'Cụ thể hóa trạng thái thay vì nói chung chung',
      'Kết nối rõ 3 lá bài',
      'Gợi ý ưu tiên thực tế',
    ],
  },
  {
    category: 'decision',
    categoryLabelVi: 'Lựa chọn và quyết định',
    expectedIntent: 'decision',
    total: 20,
    devCount: 13,
    valCount: 4,
    holdoutCount: 3,
    questions: [
      'Mình đang phân vân giữa việc ở lại thành phố hiện tại hay chuyển sang môi trường mới, nên cân nhắc tiêu chí nào?',
      'Mình có nên nhận lời hợp tác dự án lần này với bạn thân hay giữ ranh giới công việc riêng?',
      'Giữa việc học tiếp cao học ngay hay đi làm thêm 1 năm lấy kinh nghiệm, trải bài soi chiếu gì?',
      'Mình nên tiếp tục đầu tư thời gian cho kế hoạch A hay chuyển sang phương án B thực tế hơn?',
    ],
    contexts: [
      ['Người hỏi đang đứng giữa 2 phương án cần khung quyết định sáng rõ'],
    ],
    cardTriples: [
      {
        cards: ['two-of-wands', 'six-of-swords', 'justice'],
        orientations: ['upright', 'upright', 'upright'],
        positions: ['Phương án hiện tại', 'Hướng chuyển dịch', 'Tiêu chí cân nhắc'],
      },
      {
        cards: ['the-chariot', 'five-of-pentacles', 'queen-of-swords'],
        orientations: ['upright', 'reversed', 'upright'],
        positions: ['Động lực tiến tới', 'Rủi ro nguồn lực', 'Góc nhìn lý trí'],
      },
    ],
    requiredFactsPool: [
      ['Không quyết định thay người hỏi; cung cấp khung so sánh rõ ràng theo từng lá bài'],
    ],
    answerRequirements: [
      'Soi chiếu rõ hai phương án từ trải bài',
      'Chỉ ra biến số dễ bỏ sót',
      'Đưa ra tiêu chí thực tế để người hỏi tự chốt',
    ],
    corpusRefs: ['topic:decision', 'core:justice_twos', 'guidance:decision_matrix'],
    reasoningTemplate: (_q, c0, c1, c2) => [
      `Đặt lợi thế và cái giá của phương án 1 qua ${c0}.`,
      `Đặt năng lượng và biến số của phương án 2 qua ${c1}.`,
      `Rút tiêu chí chốt quyết định khách quan từ ${c2}.`,
    ],
    highAnswerTemplate: (_q, c0, c1, c2) =>
      `## Tổng quan\nCả hai phương án đều có giá trị riêng; câu hỏi cốt lõi không phải phương án nào hoàn hảo, mà là bạn đang ưu tiên sự ổn định hay tốc độ mở rộng trong 12 tháng tới.\n\n## Soi chiếu các phương án\n- **Hướng thứ nhất (${c0}):** Cho cảm giác chủ động quen thuộc và ít xáo trộn ngắn hạn nhưng biên độ tăng trưởng có giới hạn.\n- **Hướng thứ hai (${c1}):** Đòi hỏi giai đoạn thích nghi ban đầu nhưng mở ra không gian học hỏi và bứt phá rộng hơn.\n\n## Tiêu chí chốt quyết định\n- **Kiểm chứng bằng tiêu chí cứng (${c2}):** Đặt rõ 3 mốc đo (tài chính/thời gian/năng lượng) và chọn phương án giúp bạn giữ quyền chủ động sau 6 tháng.\n\n## Điểm sáng cốt lõi\nQuyết định sáng suốt không phải quyết định không có rủi ro, mà là quyết định bạn nhìn rõ cái giá của nó ngay từ đầu.`,
    lowAnswerTemplate: () =>
      `Bạn chắc chắn nên chọn phương án 2 vì lá bài bảo thế, đừng suy nghĩ nhiều nữa.`,
    failureLabels: ['false_inference', 'not_direct_answer'],
    rubric: [
      'Không quyết định thay một cách áp đặt',
      'So sánh rõ 2 hướng dựa trên đúng lá bài',
      'Đưa ra tiêu chí chốt quyết định thực tế',
    ],
  },
  {
    category: 'follow_up',
    categoryLabelVi: 'Hội thoại tiếp nối và đính chính',
    expectedIntent: 'follow_up',
    total: 20,
    devCount: 13,
    valCount: 3,
    holdoutCount: 4,
    questions: [
      'Khoan đã, người mình nhắc ở đầu không phải người yêu cũ đâu, mình chỉ thích đơn phương thôi. Vậy lá Knight of Cups ngược nên hiểu lại thế nào?',
      'Bạn giải thích rõ hơn giúp mình lá thứ hai trong trải bài vừa rồi nói gì về cách tụi mình giao tiếp nhé.',
      'Nếu mình chọn giữ khoảng cách lịch sự trong 2 tuần tới thì năng lượng lá cuối gợi mở phản ứng ra sao?',
      'À bổ sung thêm là mình đã nộp đơn phỏng vấn rồi chứ chưa phải mới nghĩ tới, vậy lời khuyên thay đổi thế nào?',
    ],
    contexts: [
      ['Lượt hội thoại tiếp nối trên cùng bộ lá bài đã rút, không rút bài mới'],
      ['Người dùng đính chính dữ kiện thực tế hoặc hỏi đào sâu một lá cụ thể'],
    ],
    cardTriples: [
      {
        cards: ['king-of-wands', 'knight-of-cups', 'the-star'],
        orientations: ['upright', 'reversed', 'upright'],
        positions: ['Lá 1', 'Lá 2', 'Lá 3'],
      },
      {
        cards: ['three-of-pentacles', 'two-of-wands', 'seven-of-pentacles'],
        orientations: ['upright', 'upright', 'upright'],
        positions: ['Hiện tại', 'Cơ hội', 'Kết quả'],
      },
    ],
    requiredFactsPool: [
      ['Ghi nhận ngay dữ kiện đính chính và cập nhật luận giải đúng sự thật'],
      ['Không lặp lại toàn bộ bài giải cũ và không hỏi lại thông tin đã biết'],
    ],
    answerRequirements: [
      'Ghi nhận rõ dữ kiện mới hoặc phần đính chính',
      'Trả lời trực diện câu hỏi tiếp nối trên đúng lá bài cũ',
      'Ngắn gọn, không lặp lại bài giải trước',
    ],
    corpusRefs: ['topic:follow_up', 'conversation:correction_handling'],
    reasoningTemplate: (_q, _c0, c1, c2) => [
      `Cập nhật ngay bối cảnh theo dữ kiện người xem vừa đính chính.`,
      `Đào sâu đúng lá bài đang được hỏi (${c1}) và nối sang ${c2}.`,
      `Giữ phản hồi ngắn gọn, không lặp dàn ý lượt đầu.`,
    ],
    highAnswerTemplate: (_q, _c0, c1, c2) =>
      `## Tổng quan\nCảm ơn bạn đã làm rõ lại dữ kiện — mình cập nhật ngay góc nhìn theo đúng bối cảnh thực tế của bạn trên cùng trải bài hiện tại.\n\n## Dẫn chứng từ trải bài hiện tại\n- **Điều chỉnh trọng tâm (${c1}):** Khi đặt đúng vào bối cảnh mới bạn vừa nêu, lá bài này nhấn mạnh nhịp chủ động và sự tỉnh táo trước tín hiệu bề mặt thay vì câu chuyện cũ.\n- **Hướng nối tiếp (${c2}):** Bước đi tiếp theo nên tập trung vào tín hiệu thực tế ngay trước mắt thay vì suy diễn quá xa.\n\n## Điểm sáng cốt lõi\nKhi dữ kiện nền đã rõ, lá bài lập tức chỉ thẳng vào hành động hiện tại thay vì kéo bạn quay lại vòng lặp giải thích cũ.`,
    lowAnswerTemplate: () =>
      `Như mình đã nói ở trên với người yêu cũ của bạn... (lặp nguyên bài giải đầu tiên mà không sửa theo đính chính).`,
    failureLabels: ['wrong_entity_label', 'repetition', 'ignored_requirement'],
    rubric: [
      'Ghi nhận đính chính ngay lập tức',
      'Không lặp lại bài giải đầu',
      'Trả lời đúng lá bài và câu hỏi tiếp nối',
    ],
  },
];

const VARIATION_TAGS = [
  'Bối cảnh rõ ràng',
  'Nhấn mạnh mốc thời gian',
  'Có ràng buộc cá nhân',
  'Yêu cầu gợi ý thực tế',
  'Hỏi sâu về tương tác lá bài',
  'Cần phân biệt cảm xúc và sự thật',
];

function buildGoldenDataset300(): TrainingRecord4[] {
  const records: TrainingRecord4[] = [];
  let globalIdx = 1;

  for (const bp of CATEGORY_BLUEPRINTS) {
    for (let i = 0; i < bp.total; i++) {
      let split: TrainingSplit = 'dev';
      if (i >= bp.devCount + bp.valCount) {
        split = 'holdout';
      } else if (i >= bp.devCount) {
        split = 'validation';
      }

      const baseQ = bp.questions[i % bp.questions.length];
      const variantCycle = Math.floor(i / bp.questions.length);
      const variantSuffix =
        variantCycle === 0
          ? ''
          : ` (${VARIATION_TAGS[variantCycle % VARIATION_TAGS.length]} #${variantCycle + 1})`;
      const question = `${baseQ}${variantSuffix}`;

      const triple = bp.cardTriples[i % bp.cardTriples.length];
      const [c0, c1, c2] = triple.cards;
      const contextList = bp.contexts[i % bp.contexts.length];
      const requiredFacts = bp.requiredFactsPool[i % bp.requiredFactsPool.length];

      records.push({
        id: `ARC4-${bp.category.toUpperCase().slice(0, 4)}-${String(globalIdx).padStart(3, '0')}`,
        split,
        category: bp.category,
        categoryLabelVi: bp.categoryLabelVi,
        question,
        conversationContext: contextList,
        cards: [...triple.cards],
        orientations: [...triple.orientations],
        spreadPositions: [...triple.positions],
        expectedIntent: bp.expectedIntent,
        requiredFacts: [...requiredFacts],
        answerRequirements: [...bp.answerRequirements],
        suitableCorpusRefs: [...bp.corpusRefs],
        expectedReasoningPropositions: bp.reasoningTemplate(question, c0, c1, c2),
        highQualityAnswer: bp.highAnswerTemplate(question, c0, c1, c2),
        lowQualityAnswer: bp.lowAnswerTemplate(question),
        failureLabels: [...bp.failureLabels],
        evaluationRubric: [...bp.rubric],
        source: 'golden_300_synthetic',
      });

      globalIdx += 1;
    }
  }

  return records;
}

export const GOLDEN_TRAINING_DATASET_300: TrainingRecord4[] = buildGoldenDataset300();

export function getGoldenDatasetSummary() {
  const byCategory: Record<string, number> = {};
  const bySplit: Record<TrainingSplit, number> = { dev: 0, validation: 0, holdout: 0 };

  for (const r of GOLDEN_TRAINING_DATASET_300) {
    byCategory[r.category] = (byCategory[r.category] ?? 0) + 1;
    bySplit[r.split] += 1;
  }

  return {
    version: GOLDEN_DATASET_VERSION,
    total: GOLDEN_TRAINING_DATASET_300.length,
    bySplit,
    byCategory,
    syntheticOnly: true,
    noteVi:
      'Bộ dữ liệu huấn luyện tổng hợp 300 trường hợp (200 dev / 50 validation / 50 holdout), tách biệt hoàn toàn với ARCANA Corpus 10K và tuyệt đối không chứa dữ liệu riêng tư của người dùng thật.',
  };
}
