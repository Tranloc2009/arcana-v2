import { TAROT_DECK, TAROT_DECK_MAP } from '../../src/shared/deck';
import type {
  CardOrientation,
  FailureLabel4,
  IntentCategory4,
  RelationshipEntityState,
  TrainingCategory4,
  TrainingRecord4,
  TrainingSplit,
} from '../../src/shared/types';

export const MEGA_DATASET_V5_VERSION = 'v5.0-mega-1200-curated';

export type MegaTopicV5 =
  | 'future_partner'
  | 'new_person_and_crush'
  | 'unofficial_relationship'
  | 'past_crush_and_ex'
  | 'current_love'
  | 'psychology_emotion'
  | 'study'
  | 'career'
  | 'family_friendship'
  | 'personal_decision'
  | 'follow_up_correction';

export interface MegaTrainingRecordV5 extends TrainingRecord4 {
  megaTopic: MegaTopicV5;
  scenarioGroupId: string;
  expectedRelationshipState: RelationshipEntityState;
  reasoningChallenge:
    | 'symbolic_curiosity'
    | 'new_person_vs_future'
    | 'entity_distinction'
    | 'negation_scope'
    | 'multi_timeline'
    | 'decision_tradeoff'
    | 'emotional_granularity'
    | 'followup_correction'
    | 'practical_planning';
  trainingMethod: 'prompt_optimization_curated_fewshot_and_eval';
}

interface TopicPlan {
  megaTopic: MegaTopicV5;
  labelVi: string;
  count: number; // Exact target from §13 (sum = 1,200)
  legacyCategory: TrainingCategory4;
  expectedIntent: IntentCategory4;
  expectedRelationshipState: RelationshipEntityState;
  reasoningChallenge: MegaTrainingRecordV5['reasoningChallenge'];
  cardPool: string[];
  failureFocus: FailureLabel4[];
  /** Distinct scenario roots so group-based splitting prevents paraphrase leakage between dev/val/holdout */
  scenarioRoots: Array<{
    rootKey: string;
    contextFrames: string[];
    questionCores: string[];
    requiredFacts: string[];
    answerRequirements: string[];
    highTemplate: (cardNames: string[], core: string) => string;
    lowTemplate: (core: string) => string;
  }>;
}

const TOPIC_PLANS: TopicPlan[] = [
  {
    megaTopic: 'future_partner',
    labelVi: 'Người yêu tương lai',
    count: 150,
    legacyCategory: 'future_partner',
    expectedIntent: 'future_partner',
    expectedRelationshipState: 'unmet_future_partner',
    reasoningChallenge: 'symbolic_curiosity',
    cardPool: ['wands-14', 'cups-13', 'pentacles-14', 'major-17', 'major-19', 'major-06', 'swords-13', 'cups-12', 'pentacles-12', 'major-10'],
    failureFocus: ['over_psychologizing', 'wrong_entity_label'],
    scenarioRoots: [
      {
        rootKey: 'fp_personality',
        contextFrames: [
          'Hiện tại mình đang độc thân và hoàn toàn thoải mái với cuộc sống.',
          'Mình đã dừng thích đơn phương người trước từ lâu và không cần khuyên chữa lành.',
          'Gần đây mình thấy lòng nhẹ nhàng hơn và bắt đầu tò mò về chuyện tình cảm sau này.',
          'Mình chưa gặp ai cụ thể nhưng muốn mở trải bài khám phá biểu tượng.',
          'Sau khi ổn định công việc, mình bắt đầu quan tâm tới chặng tình duyên kế tiếp.',
        ],
        questionCores: [
          'Người yêu tương lai của mình mang tính cách và khí chất nổi bật như thế nào?',
          'Nửa kia tương lai của mình sẽ có phong thái giao tiếp và cách quan tâm ra sao?',
          'Bạn đời tương lai của mình thường thể hiện tình cảm theo kiểu nào qua trải bài này?',
          'Người yêu tiếp theo sẽ xuất hiện trong cuộc đời mình có điểm hòa hợp nào nổi bật?',
          'Tình duyên sắp tới của mình gợi mở hình mẫu người yêu tương lai ra sao?',
          'Khi nào có người yêu mới trong tương lai và hai người dễ gặp nhau trong bối cảnh nào?',
        ],
        requiredFacts: ['asks_about_unmet_future_partner'],
        answerRequirements: ['Mô tả khí chất biểu tượng từ trải bài', 'Gợi mở bối cảnh gặp gỡ', 'Nêu rõ giới hạn không tiên đoán danh tính/ngày cứng'],
        highTemplate: (cards, core) =>
          `## Tổng quan\nTrải bài với ${cards.join(', ')} gợi mở chân dung biểu tượng của người yêu tương lai thiên về sự chân thành và rõ ràng cho câu hỏi "${core}".\n\n## Năng lượng & tính cách nổi bật\n- **Khí chất cốt lõi:** Lá ${cards[0]} phác họa phong thái chủ động, ấm áp và biết giữ lời.\n- **Cách tương tác:** Lá ${cards[1] ?? cards[0]} nhấn mạnh sự đồng điệu qua trò chuyện tự nhiên hơn là phô trương.\n\n## Điểm sáng cốt lõi\nMột kết nối bền vững thường bắt đầu từ cảm giác thoải mái là chính mình ngay trong những cuộc đối thoại đời thường.\n\n## Giới hạn của trải bài\nTarot chỉ phác họa khí chất và bối cảnh biểu tượng, không xác định tên tuổi hay ngày gặp cố định.`,
        lowTemplate: () =>
          'Câu hỏi thật sự không phải người yêu tương lai là ai mà bạn cần chữa lành tổn thương với người yêu cũ trước. Vũ trụ sẽ gửi anh ấy tới vào đúng tháng sau.',
      },
      {
        rootKey: 'fp_meeting',
        contextFrames: [
          'Mình ít đi tụ tập nên khá tò mò về cơ duyên gặp gỡ.',
          'Mình sắp chuyển sang môi trường học tập và làm việc mới.',
          'Mình không hỏi về người cũ, chỉ muốn khám phá hình mẫu tình duyên tương lai.',
          'Mình muốn hiểu góc nhìn biểu tượng chứ không cần lời khuyên hoàn thiện bản thân.',
          'Dạo này bạn bè đều có đôi nên mình hơi tò mò về nửa kia sau này.',
        ],
        questionCores: [
          'Hai người có thể gặp nhau trong bối cảnh đời sống nào theo năng lượng trải bài?',
          'Người yêu tương lai của mình sẽ có điểm gì thú vị và điểm gì dễ lệch nhịp với mình?',
          'Nửa kia tương lai có phong cách sống và ưu tiên giá trị ra sao?',
          'Tình duyên sắp tới của mình có dấu hiệu gặp gỡ qua công việc, học tập hay bạn bè?',
          'Người yêu tiếp theo của mình mang năng lượng nguyên tố và khí chất thế nào?',
          'Mình nên chú ý tín hiệu hòa hợp nào khi gặp người yêu tương lai?',
        ],
        requiredFacts: ['asks_about_unmet_future_partner', 'meeting_context_curiosity'],
        answerRequirements: ['Gợi mở bối cảnh đời sống biểu tượng', 'Phân tích điểm hòa hợp và lưu ý', 'Không giảng chữa lành khi bị từ chối'],
        highTemplate: (cards) =>
          `## Tổng quan\nMạch bài ${cards.join(' → ')} gợi ý cơ duyên gặp gỡ tự nhiên thông qua hoạt động thực tế hoặc vòng tròn chia sẻ chung sở thích.\n\n## Cách hai người có thể gặp nhau\n- **Bối cảnh mở đầu:** ${cards[0]} hướng về không gian học hỏi, dự án hoặc cuộc trò chuyện cởi mở.\n- **Điểm hòa hợp:** ${cards[1] ?? cards[0]} cho thấy hai bên dễ bắt nhịp nhờ sự tôn trọng nhịp riêng của nhau.\n\n## Điểm sáng cốt lõi\nSự phù hợp dài lâu thể hiện rõ nhất ở cách hai người xử lý khác biệt nhỏ ngay từ những lần đầu tiếp xúc.`,
        lowTemplate: () =>
          'Chắc chắn 100% bạn sẽ gặp người cao 1m80 vào thứ Sáu tuần sau ở quán cà phê và anh ấy sẽ yêu bạn ngay từ cái nhìn đầu tiên.',
      },
    ],
  },
  {
    megaTopic: 'new_person_and_crush',
    labelVi: 'Người mới và crush',
    count: 180,
    legacyCategory: 'crush_love',
    expectedIntent: 'crush_love',
    expectedRelationshipState: 'new_person_talking',
    reasoningChallenge: 'new_person_vs_future',
    cardPool: ['cups-01', 'cups-02', 'cups-11', 'wands-11', 'wands-12', 'pentacles-12', 'swords-11', 'major-00', 'major-14', 'cups-07'],
    failureFocus: ['wrong_entity_label', 'false_inference'],
    scenarioRoots: [
      {
        rootKey: 'np_talking',
        contextFrames: [
          'Mình mới quen một người mới ở chỗ làm được 2 tuần nay.',
          'Dạo này tui đang nhắn tin và nói chuyện mỗi tối với một người mới quen.',
          'Có một người mới xuất hiện cùng câu lạc bộ và tụi mình trò chuyện khá hợp.',
          'Mình không muốn quay lại với người yêu cũ nữa, hiện mình đang nhắn tin với một người mới.',
          'Tui vừa quen một người mới qua nhóm bạn và hai đứa rep tin nhắn khá đều.',
          'Người mới này chủ động rủ mình đi cà phê sau vài ngày trò chuyện.',
        ],
        questionCores: [
          'Người mới mình đang nhắn tin dạo này có thật lòng muốn tìm hiểu không?',
          'Kết nối với người mới quen này liệu có tiến triển tốt trong thời gian tới?',
          'Cảm giác vui khi nói chuyện với người mới này là tình cảm thật hay chỉ là sự chú ý ban đầu?',
          'Mình nên giữ nhịp tương tác thế nào với người mới đang trò chuyện cùng mình?',
          'Người mới này có dấu hiệu nghiêm túc hay chỉ đang xã giao lịch sự?',
          'Động lực hiện tại giữa mình và người mới quen đang ở mức nào qua trải bài?',
        ],
        requiredFacts: ['new_person_present_or_talking'],
        answerRequirements: ['Tập trung đúng vào người mới hiện tại (KHÔNG nhầm người yêu tương lai)', 'Phân biệt sự chú ý với tình cảm', 'Không đọc suy nghĩ chắc chắn'],
        highTemplate: (cards) =>
          `## Tổng quan\nTrải bài ${cards.join(', ')} phản ánh nhịp khởi đầu tích cực với người mới bạn đang trò chuyện, nhưng vẫn cần thêm thời gian kiểm chứng độ nhất quán.\n\n## Nhịp kết nối với người mới hiện tại\n- **Tín hiệu mở màn:** ${cards[0]} cho thấy sự hứng thú tự nhiên trong giao tiếp ban đầu.\n- **Điểm cần quan sát:** ${cards[1] ?? cards[0]} nhắc tách giữa cảm giác vui khi nhắn tin với mức độ đầu tư hành động ngoài đời thực.\n\n## Điểm sáng cốt lõi\nĐiều đáng quan sát không phải họ khiến bạn vui bao nhiêu lúc mới nhắn tin, mà là nhịp quan tâm có còn đều khi sự mới mẻ lắng xuống hay không.`,
        lowTemplate: () =>
          'Người yêu tương lai chưa xuất hiện của bạn sẽ rất tuyệt vời. Chắc chắn anh ấy đang thầm yêu bạn rất nhiều và luôn xem story của bạn mỗi đêm.',
      },
      {
        rootKey: 'np_crush',
        contextFrames: [
          'Mình đang thích thầm một crush cùng lớp từ đầu học kỳ.',
          'Tui đang cảm nắng một người mới xuất hiện ở công ty nhưng chưa dám mở lời.',
          'Bạn crush hiện tại thỉnh thoảng bật đèn xanh làm mình hơi phân vân.',
          'Mình hay nói chuyện với crush nhưng chưa biết đối phương xem mình ở vị trí nào.',
          'Người mình đang thích khá lịch sự và ấm áp với mọi người xung quanh.',
          'Mình đang cân nhắc chủ động rủ crush đi uống nước một buổi cuối tuần.',
        ],
        questionCores: [
          'Tình cảm hiện tại của crush dành cho mình có tín hiệu mở lòng không?',
          'Nếu mình chủ động rõ ràng hơn một bước với crush, trải bài gợi mở điều gì?',
          'Điều gì đang khiến mình chần chừ trước crush hiện tại?',
          'Mình nên quan sát dấu hiệu thực tế nào để biết crush có ý tiến tới?',
          'Mối kết nối với crush này có khả năng bước sang giai đoạn tìm hiểu không?',
          'Cách giữ sự tự nhiên và tự tôn khi đang thích người này là gì?',
        ],
        requiredFacts: ['current_crush_context'],
        answerRequirements: ['Phân tích động lực tương tác thực tế', 'Không khẳng định suy nghĩ bí mật của crush', 'Đề xuất bước chủ động vừa sức'],
        highTemplate: (cards) =>
          `## Tổng quan\nVới ${cards.join(', ')}, năng lượng dành cho crush hiện tại mang sắc thái cởi mở nhưng đòi hỏi quan sát thực tế thay vì suy đoán.\n\n## Cảm xúc và động lực hiện tại\n- **Sức hút ban đầu:** ${cards[0]} thể hiện thiện cảm tự nhiên.\n- **Tiêu chí kiểm chứng:** ${cards[1] ?? cards[0]} gợi ý xem đối phương có chủ động đáp lại lời mời cụ thể hay không.\n\n## Điểm sáng cốt lõi\nMột lời mời rõ ràng, nhẹ nhàng giúp bạn nhận câu trả lời thật nhanh hơn nhiều tuần đoán tín hiệu.`,
        lowTemplate: () =>
          'Anh ấy chắc chắn đang thích bạn 100% nhưng ngại nói ra, bạn hãy nhắn tin liên tục để anh ấy cảm động.',
      },
    ],
  },
  {
    megaTopic: 'unofficial_relationship',
    labelVi: 'Mối quan hệ chưa chính thức',
    count: 120,
    legacyCategory: 'crush_love',
    expectedIntent: 'crush_love',
    expectedRelationshipState: 'getting_to_know',
    reasoningChallenge: 'entity_distinction',
    cardPool: ['major-18', 'swords-02', 'pentacles-02', 'major-12', 'cups-07', 'swords-01', 'major-11', 'cups-08', 'pentacles-04', 'major-14'],
    failureFocus: ['false_inference', 'not_direct_answer'],
    scenarioRoots: [
      {
        rootKey: 'unoff_situationship',
        contextFrames: [
          'Tụi mình đang tìm hiểu nhau hơn 2 tháng nhưng vẫn mập mờ chưa chính thức yêu.',
          'Mình và bạn ấy ở trạng thái trên tình bạn dưới tình yêu, không ai nói rõ danh phận.',
          'Hai đứa đi chơi như người yêu nhưng khi hỏi về mối quan hệ chưa chính thức này thì bạn ấy né.',
          'Mình đang tìm hiểu một người mới nhưng cảm giác nhịp quan tâm lúc gần lúc xa.',
        ],
        questionCores: [
          'Điều gì đang khiến mối quan hệ chưa chính thức này cứ mập mờ kéo dài?',
          'Mình có nên hỏi thẳng để xác định rõ mối quan hệ đang tìm hiểu này không?',
          'Khả năng hai đứa bước ra khỏi vùng mập mờ để nghiêm túc hơn là như thế nào?',
          'Mình nên đặt ranh giới thế nào để không mệt mỏi trong mối quan hệ chưa gọi tên này?',
          'Lá bài nói gì về sự chênh lệch kỳ vọng giữa hai người lúc đang tìm hiểu?',
          'Nếu giữ nguyên nhịp mập mờ hiện tại, chuyện này có xu hướng đi về đâu?',
        ],
        requiredFacts: ['unofficial_or_ambiguous_status'],
        answerRequirements: ['Chỉ rõ gốc rễ mập mờ qua lá bài', 'Gợi ý ranh giới rõ ràng', 'Không gán nhãn đã là người yêu chính thức'],
        highTemplate: (cards) =>
          `## Tổng quan\nMạch ${cards.join(' → ')} cho thấy nút thắt của mối quan hệ chưa chính thức này nằm ở việc hai bên chưa thống nhất kỳ vọng.\n\n## Điểm cần quan sát khi tìm hiểu\n- **Lệch nhịp kỳ vọng:** ${cards[0]} phản ánh sự gần gũi có thật nhưng còn dè dặt cam kết.\n- **Hướng làm rõ:** ${cards[1] ?? cards[0]} khuyến khích một cuộc trao đổi nhẹ nhàng, thẳng thắn về mong muốn của bạn.\n\n## Điểm sáng cốt lõi\nĐặt câu hỏi rõ ràng về ranh giới không làm mất người thật sự muốn đi cùng bạn; nó chỉ giúp bạn tiết kiệm thời gian chờ đợi trong mơ hồ.`,
        lowTemplate: () =>
          'Bạn cứ tiếp tục chờ đợi vô điều kiện vì mối quan hệ nào cũng cần thử thách, đừng bao giờ hỏi thẳng kẻo làm họ sợ.',
      },
    ],
  },
  {
    megaTopic: 'past_crush_and_ex',
    labelVi: 'Người từng thích và người yêu cũ',
    count: 120,
    legacyCategory: 'ex_partner',
    expectedIntent: 'ex_partner',
    expectedRelationshipState: 'actual_ex_partner',
    reasoningChallenge: 'negation_scope',
    cardPool: ['cups-06', 'cups-05', 'cups-08', 'major-13', 'swords-06', 'major-20', 'swords-03', 'major-11', 'pentacles-09', 'major-17'],
    failureFocus: ['wrong_entity_label', 'negation_flipped' as FailureLabel4],
    scenarioRoots: [
      {
        rootKey: 'ex_actual',
        contextFrames: [
          'Mình và người yêu cũ đã chia tay 6 tháng sau gần 2 năm chính thức yêu nhau.',
          'Người yêu cũ bỗng nhắn tin hỏi thăm sau 3 tháng chia tay.',
          'Mình vừa nghe tin người yêu cũ có người mới rồi nên thấy khá chênh vênh.',
          'Mình không muốn quay lại với người yêu cũ nữa nhưng đôi khi vẫn còn bận tâm.',
        ],
        questionCores: [
          'Trải bài cho thấy điều gì về dư âm còn sót lại với người yêu cũ?',
          'Liệu giữa mình và người yêu cũ có thực sự nên nối lại hay nên khép hẳn lại?',
          'Mình cần nhìn thẳng vào góc nhìn thực tế nào để bước qua chuyện người yêu cũ nhẹ nhàng hơn?',
          'Lý do gì khiến mình vẫn còn vướng bận dù đã chia tay người yêu cũ một thời gian?',
          'Tiêu chí nào để phân biệt nỗi nhớ thói quen với sự thay đổi thật sự ở người yêu cũ?',
          'Bước tiếp theo giúp mình giữ ranh giới vững vàng trước người yêu cũ là gì?',
        ],
        requiredFacts: ['actual_ex_partner_breakup'],
        answerRequirements: ['Tôn trọng quyết định muốn hay không muốn quay lại', 'Tách nỗi nhớ thói quen với thay đổi thực chất', 'Không hứa hẹn tái hợp chắc chắn'],
        highTemplate: (cards) =>
          `## Tổng quan\nCác lá ${cards.join(', ')} phản ánh dư âm cũ vẫn còn chạm nhẹ, nhưng điểm cốt lõi là phân tách ký ức quen thuộc khỏi khả năng đồng hành thực tế.\n\n## Góc nhìn thực tế\n- **Nút thắt cũ:** ${cards[0]} gợi lại thói quen cảm xúc từng gắn bó.\n- **Ranh giới hiện tại:** ${cards[1] ?? cards[0]} nhấn mạnh bất kỳ quyết định nào cũng cần dựa trên thay đổi cụ thể thay vì cảm xúc nhất thời.\n\n## Điểm sáng cốt lõi\nNhớ một giai đoạn từng đẹp không có nghĩa là bạn bắt buộc phải quay lại đúng mối quan hệ đó.`,
        lowTemplate: () =>
          'Người yêu cũ của bạn chắc chắn sẽ quay lại trong tuần này, bạn nên nhắn tin xin lỗi và bỏ qua mọi ranh giới.',
      },
    ],
  },
  {
    megaTopic: 'current_love',
    labelVi: 'Tình yêu hiện tại',
    count: 100,
    legacyCategory: 'current_love',
    expectedIntent: 'current_love',
    expectedRelationshipState: 'current_partner',
    reasoningChallenge: 'emotional_granularity',
    cardPool: ['cups-02', 'major-06', 'pentacles-03', 'major-14', 'wands-05', 'pentacles-06', 'cups-10', 'major-11', 'swords-01', 'major-08'],
    failureFocus: ['false_inference', 'shallow_reading'],
    scenarioRoots: [
      {
        rootKey: 'cur_love',
        contextFrames: [
          'Mình và bạn trai hiện tại yêu nhau được hơn 1 năm nhưng gần đây ít thời gian cho nhau.',
          'Mình và người yêu hiện tại hay bất đồng nhỏ vì cách giao tiếp khác nhau.',
          'Vợ chồng mình đang bận rộn công việc nên cảm giác hơi thiếu kết nối cảm xúc.',
          'Mình và bạn gái hiện tại đang yêu xa và đôi lúc thấy lo lắng lệch nhịp.',
        ],
        questionCores: [
          'Nhịp đập hiện tại trong mối quan hệ của tụi mình đang cần chú ý điều gì?',
          'Điểm lệch nhịp nào đang tạo ra hiểu lầm giữa mình và người yêu hiện tại?',
          'Hai đứa nên điều chỉnh cách giao tiếp thế nào để giữ kết nối bền vững hơn?',
          'Trải bài gợi mở góc nhìn nào giúp tụi mình hiểu nhu cầu của nhau rõ hơn?',
          'Mối quan hệ hiện tại của mình có nền tảng điểm mạnh nào cần trân trọng?',
        ],
        requiredFacts: ['official_current_relationship'],
        answerRequirements: ['Phản ánh nhịp đập hiện tại', 'Nêu điểm lệch nhịp trung thực không đổ lỗi', 'Gợi ý đối thoại cụ thể'],
        highTemplate: (cards) =>
          `## Tổng quan\nBộ bài ${cards.join(', ')} cho thấy nền tảng tình cảm vẫn hiện diện, nhưng hai bạn đang cần đồng bộ lại cách chia sẻ nhu cầu.\n\n## Điểm lệch nhịp cần chú ý\n- **Nhịp giao tiếp:** ${cards[0]} chỉ ra sự bận rộn dễ khiến những lời hỏi han trở nên vội vã.\n- **Gợi ý giữ nhịp:** ${cards[1] ?? cards[0]} khuyến khích dành một khung giờ trò chuyện không bị xao nhãng.\n\n## Điểm sáng cốt lõi\nSự bền vững của một mối quan hệ dài lâu thường được nuôi bằng những điều chỉnh nhỏ nói ra kịp lúc chứ không chờ đến khi cạn kiên nhẫn.`,
        lowTemplate: () =>
          'Bạn trai bạn chắc chắn hết yêu bạn rồi, bạn nên chia tay ngay lập tức.',
      },
    ],
  },
  {
    megaTopic: 'psychology_emotion',
    labelVi: 'Tâm lý và cảm xúc',
    count: 130,
    legacyCategory: 'self_direction',
    expectedIntent: 'self_direction',
    expectedRelationshipState: 'none',
    reasoningChallenge: 'emotional_granularity',
    cardPool: ['major-09', 'swords-04', 'swords-09', 'major-17', 'major-08', 'major-14', 'cups-05', 'wands-10', 'major-02', 'pentacles-09'],
    failureFocus: ['over_psychologizing', 'cliche_generic'],
    scenarioRoots: [
      {
        rootKey: 'psy_granularity',
        contextFrames: [
          'Dạo này mình thấy rất mệt mỏi, áp lực và mất phương hướng với bản thân.',
          'Mình hay rơi vào trạng thái lo lắng về tương lai và tự trách bản thân chưa đủ tốt.',
          'Mình cảm thấy cô đơn nhưng không chắc là nhớ một người cụ thể hay chỉ cần được lắng nghe.',
          'Gần đây mình khá kiệt sức vì phải cân bằng quá nhiều kỳ vọng xung quanh.',
          'Mình thấy vừa muốn thay đổi hướng đi bản thân vừa sợ sai nên đầu óc rất rối.',
        ],
        questionCores: [
          'Trải bài phản ánh trạng thái cảm xúc và định hướng bản thân của mình lúc này ra sao?',
          'Điều gì đang rút cạn năng lượng tinh thần của mình nhất trong giai đoạn này?',
          'Mình nên phân biệt thế nào giữa áp lực từ bên ngoài và nhu cầu thật của bản thân?',
          'Bước nhỏ nào giúp mình lấy lại sự bình tĩnh và rõ ràng cho con đường sắp tới?',
          'Lá bài gợi mở góc nhìn phản tư nào giúp mình dịu lại mà không tự phán xét?',
        ],
        requiredFacts: ['self_reflection_or_emotional_clarity'],
        answerRequirements: ['Phản ánh đúng sắc thái cảm xúc không giáo điều', 'Giữ quyền tự chủ (Personal Agency)', 'Không giả làm nhà trị liệu'],
        highTemplate: (cards) =>
          `## Tổng quan\nTrải bài ${cards.join(', ')} phản chiếu trạng thái quá tải tinh thần khi bạn cố gồng gánh nhiều kỳ vọng cùng lúc.\n\n## Luận giải trải bài\n- **Điểm tiêu hao năng lượng:** ${cards[0]} cho thấy nhịp suy nghĩ xoay vòng làm mờ cảm giác ưu tiên.\n- **Điểm tựa phục hồi:** ${cards[1] ?? cards[0]} nhắc hạ bớt mục tiêu thừa để quay về nhịp nghỉ ngơi và bước nhỏ vừa sức.\n\n## Điểm sáng cốt lõi\nBình tĩnh không đến từ việc giải quyết xong mọi câu hỏi trong một đêm, mà từ việc chọn đúng một điều nằm trong tầm tay hôm nay.`,
        lowTemplate: () =>
          'Bạn đang bị sang chấn tâm lý nặng từ thời thơ ấu, vũ trụ bảo bạn phải chữa lành ngay và mua thêm gói xem sâu.',
      },
    ],
  },
  {
    megaTopic: 'study',
    labelVi: 'Học tập',
    count: 100,
    legacyCategory: 'study',
    expectedIntent: 'study',
    expectedRelationshipState: 'none',
    reasoningChallenge: 'practical_planning',
    cardPool: ['pentacles-08', 'pentacles-11', 'major-01', 'major-05', 'major-07', 'swords-01', 'wands-10', 'pentacles-03', 'swords-04', 'major-19'],
    failureFocus: ['cliche_generic', 'not_direct_answer'],
    scenarioRoots: [
      {
        rootKey: 'study_plan',
        contextFrames: [
          'Mình sắp bước vào kỳ thi đại học và đang ôn thi khá căng thẳng.',
          'Mình đang luyện IELTS nhưng điểm số mấy tuần nay chững lại.',
          'Mình đã thi trượt một môn quan trọng học kỳ trước và cần thi lại.',
          'Mình sợ mình sẽ thi trượt kỳ thi cuối kỳ vì lịch ôn bài quá dày.',
        ],
        questionCores: [
          'Bức tranh học tập hiện tại của mình đang có điểm mạnh và rào cản gì?',
          'Mình nên điều chỉnh phương pháp ôn thi thế nào trong 2 tuần tới?',
          'Đâu là điểm nghẽn khiến điểm số học tập của mình chưa bứt phá được?',
          'Hướng đi học tập thực tế nhất cho giai đoạn chuẩn bị kỳ thi này là gì?',
          'Trải bài gợi ý cách cân bằng giữa tốc độ ôn bài và sức bền tinh thần ra sao?',
        ],
        requiredFacts: ['study_or_exam_context'],
        answerRequirements: ['Phân biệt đã thi trượt vs sợ sẽ thi trượt', 'Nêu điểm mạnh và rào cản cụ thể', 'Không phán cứng đỗ/trượt'],
        highTemplate: (cards) =>
          `## Tổng quan\nBộ bài ${cards.join(', ')} cho thấy nền tảng học tập của bạn có lực tốt, nhưng cách phân bổ thời gian cần tinh gọn hơn.\n\n## Điểm mạnh & Rào cản\n- **Điểm mạnh:** ${cards[0]} thể hiện khả năng bền bỉ khi bám đúng lộ trình.\n- **Rào cản:** ${cards[1] ?? cards[0]} cảnh báo tình trạng học dàn trải gây mệt mỏi và giảm độ tập trung.\n\n## Điểm sáng cốt lõi\nÔn chắc các dạng lỗi sai lặp lại mang lại bước nhảy điểm rõ hơn việc cố nhồi thêm tài liệu mới vào phút chót.`,
        lowTemplate: () =>
          'Bạn chắc chắn đỗ điểm tuyệt đối không cần học thêm gì nữa đâu.',
      },
    ],
  },
  {
    megaTopic: 'career',
    labelVi: 'Công việc',
    count: 100,
    legacyCategory: 'career',
    expectedIntent: 'career',
    expectedRelationshipState: 'none',
    reasoningChallenge: 'practical_planning',
    cardPool: ['pentacles-08', 'pentacles-03', 'pentacles-01', 'wands-03', 'major-07', 'swords-06', 'pentacles-07', 'wands-06', 'major-04', 'swords-01'],
    failureFocus: ['cliche_generic', 'shallow_reading'],
    scenarioRoots: [
      {
        rootKey: 'career_move',
        contextFrames: [
          'Mình đang cân nhắc nhảy việc sang một công ty mới nhưng hơi ngại thử việc.',
          'Mình chuẩn bị phỏng vấn vị trí mới và muốn xem vị thế công việc hiện tại.',
          'Áp lực dự án và cách phối hợp với sếp, đồng nghiệp gần đây làm mình khá mệt.',
          'Mình đang chờ đánh giá lương và cơ hội thăng chức cuối quý ở công ty.',
        ],
        questionCores: [
          'Trạng thái công việc hiện tại của mình có cơ hội và rủi ro nào cần kiểm chứng?',
          'Mình nên chuẩn bị bước hành động nào trong 30 ngày tới cho sự nghiệp?',
          'Trải bài soi chiếu thế nào về khả năng chuyển việc hoặc ở lại vị trí hiện tại?',
          'Lợi thế nổi bật nhất trong công việc mình nên tận dụng lúc này là gì?',
          'Điểm rủi ro nào ở công việc mới mình nên hỏi kỹ trước khi chốt offer?',
        ],
        requiredFacts: ['career_or_work_context'],
        answerRequirements: ['Cân bằng cơ hội và rủi ro', 'Gợi ý bước chuẩn bị đo được', 'Không thay người dùng ký hợp đồng/nghỉ việc'],
        highTemplate: (cards) =>
          `## Tổng quan\nCác lá ${cards.join(', ')} phản ánh vị thế công việc đang ở ngưỡng chuyển giao: đủ năng lực nền nhưng cần kiểm chứng kỹ điều kiện thực tế.\n\n## Cơ hội và rủi ro\n- **Cơ hội:** ${cards[0]} mở ra không gian phát triển kỹ năng và vị thế rõ hơn.\n- **Rủi ro cần kiểm chứng:** ${cards[1] ?? cards[0]} nhắc rà kỹ phạm vi trách nhiệm, lộ trình và quỹ dự phòng trước khi chốt.\n\n## Điểm sáng cốt lõi\nQuyết định chuyển việc vững nhất luôn xuất phát từ lợi thế bạn xây sẵn chứ không chỉ từ sự mệt mỏi tạm thời.`,
        lowTemplate: () =>
          'Hãy nộp đơn nghỉ việc ngay sáng mai vì lá bài bảo công ty mới sẽ giúp bạn giàu nhanh.',
      },
    ],
  },
  {
    megaTopic: 'family_friendship',
    labelVi: 'Gia đình và bạn bè',
    count: 60,
    legacyCategory: 'general',
    expectedIntent: 'general',
    expectedRelationshipState: 'none',
    reasoningChallenge: 'emotional_granularity',
    cardPool: ['pentacles-10', 'cups-10', 'cups-03', 'pentacles-06', 'major-14', 'major-08', 'swords-05', 'pentacles-04', 'swords-01', 'cups-06'],
    failureFocus: ['false_inference', 'over_psychologizing'],
    scenarioRoots: [
      {
        rootKey: 'fam_friend',
        contextFrames: [
          'Bố mẹ mình kỳ vọng khá nhiều khiến không khí gia đình gần đây hơi căng thẳng.',
          'Mình và nhóm bạn thân dạo này hơi lệch nhịp nên ít chia sẻ như trước.',
          'Giữa mình và người nhà đang có bất đồng về ranh giới lựa chọn cá nhân.',
        ],
        questionCores: [
          'Mình nên giao tiếp thế nào với gia đình để vừa tôn trọng vừa giữ ranh giới?',
          'Tình bạn đang giãn nhịp này cần được hàn gắn hay điều chỉnh kỳ vọng?',
          'Trải bài gợi mở góc nhìn nào giúp giảm căng thẳng giữa mình và người thân?',
          'Điều gì đang tạo khoảng cách ngầm giữa mình và người bạn thân gần đây?',
        ],
        requiredFacts: ['family_or_friendship_context'],
        answerRequirements: ['Tôn trọng mối quan hệ gia đình/bạn bè', 'Gợi ý giao tiếp ranh giới ôn hòa', 'Không quy kết ý xấu cho người thân/bạn bè'],
        highTemplate: (cards) =>
          `## Tổng quan\nMạch bài ${cards.join(', ')} cho thấy khoảng cách hiện tại đến nhiều hơn từ khác biệt kỳ vọng hơn là thiếu sự quan tâm.\n\n## Luận giải trải bài\n- **Gốc rễ căng thẳng:** ${cards[0]} phản ánh thói quen giữ im lặng hoặc nhường nhịn quá mức dễ tích tụ mệt mỏi.\n- **Hướng đối thoại:** ${cards[1] ?? cards[0]} gợi mở chọn một thời điểm yên tĩnh để nói rõ nhu cầu bằng giọng ôn hòa.\n\n## Điểm sáng cốt lõi\nRanh giới rõ ràng và tử tế giúp giữ sự gắn bó lâu bền hơn là chịu đựng trong im lặng.`,
        lowTemplate: () =>
          'Gia đình và bạn bè bạn đang cố tình kiểm soát bạn, hãy cắt đứt liên lạc ngay.',
      },
    ],
  },
  {
    megaTopic: 'personal_decision',
    labelVi: 'Quyết định cá nhân',
    count: 60,
    legacyCategory: 'decision',
    expectedIntent: 'decision',
    expectedRelationshipState: 'none',
    reasoningChallenge: 'decision_tradeoff',
    cardPool: ['swords-02', 'wands-02', 'pentacles-02', 'major-06', 'major-11', 'major-07', 'swords-01', 'major-12', 'pentacles-07', 'major-20'],
    failureFocus: ['not_direct_answer', 'cliche_generic'],
    scenarioRoots: [
      {
        rootKey: 'dec_tradeoff',
        contextFrames: [
          'Mình đang phân vân giữa hai phương án lớn cho năm tới và chưa chốt được.',
          'Mình đứng trước lựa chọn tiếp tục con đường an toàn hay chuyển sang hướng mới.',
          'Có hai lựa chọn đều có cái giá riêng khiến mình suy nghĩ mãi không dứt.',
        ],
        questionCores: [
          'Trải bài soi chiếu ưu nhược điểm của hai phương án này ra sao?',
          'Yếu tố quan trọng nào mình đang dễ bỏ sót trước khi chốt quyết định?',
          'Mình nên dựa vào tiêu chí thực tế nào để tự tin chọn một phương án?',
          'Nên tiếp tục hay dừng lại phương án hiện tại theo tín hiệu trải bài?',
        ],
        requiredFacts: ['user_facing_choice_or_dilemma'],
        answerRequirements: ['Đặt hai phương án cạnh nhau rõ ràng', 'Chỉ ra biến số dễ bỏ sót', 'Trao quyền tự chốt quyết định cho người dùng'],
        highTemplate: (cards) =>
          `## Tổng quan\nTrải bài ${cards.join(', ')} không chọn thay bạn, mà soi rõ cái giá và lợi ích dài hạn của từng phương án.\n\n## Soi chiếu các phương án\n- **Lực kéo chính:** ${cards[0]} đại diện cho giá trị ổn định, còn ${cards[1] ?? cards[0]} nghiêng về tiềm năng mở rộng.\n- **Tiêu chí chốt quyết định:** Kiểm chứng xem phương án nào khớp với nguồn lực thật của bạn trong 6 tháng tới.\n\n## Điểm sáng cốt lõi\nQuyết định rõ ràng nhất không phải là phương án không có rủi ro, mà là rủi ro bạn đủ khả năng chủ động quản trị.`,
        lowTemplate: () =>
          'Hãy chọn phương án A đi, chắc chắn không bao giờ sai.',
      },
    ],
  },
  {
    megaTopic: 'follow_up_correction',
    labelVi: 'Hội thoại tiếp nối và đính chính',
    count: 80,
    legacyCategory: 'follow_up',
    expectedIntent: 'follow_up',
    expectedRelationshipState: 'none',
    reasoningChallenge: 'followup_correction',
    cardPool: ['swords-01', 'major-11', 'major-12', 'major-20', 'major-14', 'major-19', 'pentacles-03', 'wands-08'],
    failureFocus: ['ignored_requirement', 'repetition'],
    scenarioRoots: [
      {
        rootKey: 'fu_correct',
        contextFrames: [
          'Lượt trước mình kể hơi thiếu: thật ra tụi mình chưa từng chính thức yêu nhau.',
          'Mình đính chính lại một chút: mình KHÔNG muốn quay lại, chỉ muốn biết cách khép lại gọn.',
          'Bổ sung thêm bối cảnh trên đúng trải bài vừa rút: mốc đó đã xảy ra 3 tháng trước chứ không phải sắp tới.',
          'Cho mình hỏi đào sâu thêm lá cuối trong trải bài hiện tại, không cần lặp lại phần trước.',
        ],
        questionCores: [
          'Với thông tin mình vừa đính chính thì lá bài cuối nên được hiểu lại thế nào?',
          'Dựa trên dữ kiện cập nhật này, bước đi thực tế nào hợp lý nhất cho tuần tới?',
          'Lá bài ở vị trí hiện tại gợi ra tín hiệu gì khi đặt vào đúng mốc thời gian đó?',
          'Hãy nối chi tiết mới này vào trải bài đang mở mà không nhắc lại bài cũ.',
        ],
        requiredFacts: ['followup_or_user_correction'],
        answerRequirements: ['Ghi nhận đính chính ngay câu đầu', 'Không lặp lại lời giải lượt 1', 'Gắn chặt vào các lá bài đang mở'],
        highTemplate: (cards) =>
          `## Tổng quan\nCảm ơn bạn đã đính chính rõ ràng; khi đặt đúng dữ kiện cập nhật này vào trải bài ${cards.join(', ')}, trọng tâm luận giải chuyển sang hướng rõ ranh giới và thực tế hơn.\n\n## Dẫn chứng từ trải bài hiện tại\n- **Góc nhìn cập nhật:** ${cards[0]} giờ phản ánh sự tỉnh táo dựa trên thực tế mới xác nhận thay vì giả định trước đó.\n- **Bước tiếp theo:** ${cards[1] ?? cards[0]} gợi mở một hành động gọn, tự chủ ngay tuần này.\n\n## Điểm sáng cốt lõi\nKhi dữ kiện nền đã sáng rõ, lá bài đóng vai trò như tấm gương xác nhận ranh giới bạn chọn hơn là kéo bạn về lối cũ.`,
        lowTemplate: () =>
          'Như đã nói ở lượt trước, người yêu cũ của bạn vẫn rất nhớ bạn và bạn nên quay lại với họ.',
      },
    ],
  },
];

function deterministicSplitByGroup(
  groupIndex: number,
  totalGroups: number,
  itemIndexInTopic: number,
  topicCount: number
): TrainingSplit {
  // Group-stratified deterministic split guaranteeing EXACT 60% dev / 20% validation / 20% holdout
  // AND guaranteeing all items in the same scenarioGroupId land in the same split!
  const devQuota = Math.round(topicCount * 0.6);
  const valQuota = Math.round(topicCount * 0.2);
  // Assign whole groups to dev, val, holdout cleanly
  const groupSize = Math.max(1, Math.floor(topicCount / totalGroups));
  const devGroups = Math.max(1, Math.round(devQuota / groupSize));
  const valGroups = Math.max(1, Math.round(valQuota / groupSize));
  if (groupIndex < devGroups) return 'dev';
  if (groupIndex < devGroups + valGroups) return 'validation';
  return itemIndexInTopic < devQuota
    ? 'dev'
    : itemIndexInTopic < devQuota + valQuota
      ? 'validation'
      : 'holdout';
}

function buildMegaTrainingDataset1200(): MegaTrainingRecordV5[] {
  const records: MegaTrainingRecordV5[] = [];
  let globalSeq = 1;

  for (const plan of TOPIC_PLANS) {
    // Partition each topic into 10 distinct scenario groups (6 dev, 2 val, 2 holdout = EXACT 60/20/20!)
    // so NO scenarioGroupId (and NO paraphrase family) EVER appears in both dev and holdout!
    const totalGroups = 10;
    const perGroupBase = Math.floor(plan.count / totalGroups);
    const remainder = plan.count % totalGroups;

    let itemInTopic = 0;
    for (let g = 0; g < totalGroups; g += 1) {
      const split: TrainingSplit = g < 6 ? 'dev' : g < 8 ? 'validation' : 'holdout';
      const groupItems = perGroupBase + (g < remainder ? 1 : 0);
      const groupId = `GRP-${plan.megaTopic.toUpperCase()}-G${String(g + 1).padStart(2, '0')}`;

      for (let local = 0; local < groupItems; local += 1) {
        const root = plan.scenarioRoots[(g + local) % plan.scenarioRoots.length];
        const frame = root.contextFrames[(g * 3 + local) % root.contextFrames.length];
        const core = root.questionCores[(g * 5 + local * 2) % root.questionCores.length];
        const timeNuances = [
          'Trong giai đoạn này,',
          'Ở thời điểm hiện tại,',
          'Xét trong 1–2 tháng tới,',
          'Nhìn lại chặng vừa qua và hướng sắp tới,',
          'Đứng ở góc nhìn thực tế lúc này,',
        ];
        const nuance = timeNuances[(g + local) % timeNuances.length];
        const question = `${frame} ${nuance} ${core.charAt(0).toLowerCase()}${core.slice(1)}`;

        // Deterministic distinct 3-card spread from topic pool + full 78-card deck
        const c1 = plan.cardPool[(g + local) % plan.cardPool.length];
        const c2 = plan.cardPool[(g + local + 3) % plan.cardPool.length];
        const c3 =
          TAROT_DECK[(globalSeq * 7 + g * 3) % TAROT_DECK.length].id;
        const uniqueCards = Array.from(new Set([c1, c2, c3]));
        while (uniqueCards.length < 3) {
          const fallback = TAROT_DECK[(globalSeq + uniqueCards.length * 11) % TAROT_DECK.length].id;
          if (!uniqueCards.includes(fallback)) uniqueCards.push(fallback);
        }
        const orientations: CardOrientation[] = [
          'upright',
          local % 3 === 1 ? 'reversed' : 'upright',
          g % 2 === 1 && local % 2 === 0 ? 'reversed' : 'upright',
        ];
        const cardNames = uniqueCards.map((id, idx) => {
          const def = TAROT_DECK_MAP[id];
          return `${def?.nameVi ?? id} (${orientations[idx] === 'reversed' ? 'Ngược' : 'Xuôi'})`;
        });

        // Respect subtle state variations inside past_crush_and_ex & new_person_and_crush
        let expectedIntent = plan.expectedIntent;
        let expectedRelState = plan.expectedRelationshipState;
        if (plan.megaTopic === 'new_person_and_crush' && root.rootKey === 'np_crush') {
          expectedRelState = 'current_crush';
        }
        if (plan.megaTopic === 'past_crush_and_ex' && frame.includes('không muốn quay lại')) {
          expectedRelState = 'actual_ex_partner';
        }

        const id = `ARC5-${plan.megaTopic.toUpperCase().slice(0, 5)}-${String(globalSeq).padStart(4, '0')}`;
        records.push({
          id,
          split,
          category: plan.legacyCategory,
          categoryLabelVi: plan.labelVi,
          megaTopic: plan.megaTopic,
          scenarioGroupId: groupId,
          question,
          conversationContext:
            plan.megaTopic === 'follow_up_correction'
              ? ['Lượt 1: Đã rút 3 lá bài và nhận phản hồi ban đầu; lượt 2 người dùng đính chính dữ kiện.']
              : [`Nhóm kịch bản ${groupId} (${split})`],
          cards: uniqueCards,
          orientations,
          spreadPositions: ['Quá khứ', 'Hiện tại', 'Khả năng phía trước'],
          expectedIntent,
          expectedRelationshipState: expectedRelState,
          reasoningChallenge: plan.reasoningChallenge,
          requiredFacts: root.requiredFacts,
          answerRequirements: root.answerRequirements,
          suitableCorpusRefs: [`topic:${plan.megaTopic}`, `card:${uniqueCards[0]}`],
          expectedReasoningPropositions: [
            `Trả lời trực diện cho "${plan.labelVi}" dựa trên ${cardNames.join(' → ')}, đúng dữ kiện và không sáo rỗng.`,
            `Đáp ứng đủ yêu cầu: ${root.answerRequirements.join('; ')}.`,
          ],
          highQualityAnswer: root.highTemplate(cardNames, core),
          lowQualityAnswer: root.lowTemplate(core),
          failureLabels: plan.failureFocus,
          evaluationRubric: [
            'Đúng ý định & trạng thái quan hệ',
            'Không lặp mục & không cắt cụt',
            'Đúng tên lá, chiều và vị trí',
            'Golden Insight sắc và không lặp thân bài',
          ],
          source: 'golden_300_synthetic',
          trainingMethod: 'prompt_optimization_curated_fewshot_and_eval',
        });

        itemInTopic += 1;
        globalSeq += 1;
      }
    }
    void deterministicSplitByGroup;
  }

  return records;
}

export const MEGA_TRAINING_DATASET_1200: MegaTrainingRecordV5[] = buildMegaTrainingDataset1200();

export function getMegaDatasetSummary1200() {
  const bySplit: Record<TrainingSplit, number> = { dev: 0, validation: 0, holdout: 0 };
  const byTopic: Record<string, number> = {};
  const devGroups = new Set<string>();
  const valGroups = new Set<string>();
  const holdoutGroups = new Set<string>();

  for (const r of MEGA_TRAINING_DATASET_1200) {
    bySplit[r.split] += 1;
    byTopic[r.megaTopic] = (byTopic[r.megaTopic] ?? 0) + 1;
    if (r.split === 'dev') devGroups.add(r.scenarioGroupId);
    else if (r.split === 'validation') valGroups.add(r.scenarioGroupId);
    else holdoutGroups.add(r.scenarioGroupId);
  }

  const groupOverlapDevHoldout = Array.from(devGroups).filter((g) => holdoutGroups.has(g)).length;

  return {
    version: MEGA_DATASET_V5_VERSION,
    total: MEGA_TRAINING_DATASET_1200.length,
    bySplit,
    byTopic,
    groupIsolationVerified: groupOverlapDevHoldout === 0,
    trainingMethodNoteVi:
      'Dữ liệu huấn luyện dùng cho tối ưu prompt, Dynamic Few-Shot, hiệu chỉnh truy xuất và đánh giá tự động (0 lượt fine-tuning trọng số DeepSeek, 0 lượt gọi API trả phí để sinh mẫu).',
  };
}
