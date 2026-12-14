import crypto from 'node:crypto';
import type { DrawnCard, IntentCategory4, RelationshipEntityState } from '../../../src/shared/types';
import { normalizeAndExpandVietnameseV7 } from '../../../src/shared/v7/vietnameseDeepContext';
import type {
  EmotionLabelV7,
  EntityKindV7,
  ExplicitUserConstraintV7,
} from '../../../src/shared/v7/types';

export type V7DatasetBucket =
  | 'love_relationship'
  | 'psychology_emotion'
  | 'unspoken_need'
  | 'inner_ambivalence'
  | 'multi_turn_dialogue'
  | 'tarot_psychology'
  | 'neutral_daily';

export type V7Split = 'train' | 'validation' | 'holdout';

export interface PilotRecordV7 {
  id: string;
  scenarioGroupId: string;
  split: V7Split;
  bucket: V7DatasetBucket;
  originalInput: string;
  followUpInput?: string;
  normalizedInput: string;
  intent: IntentCategory4;
  entityAnnotations: EntityKindV7[];
  relationshipState: RelationshipEntityState;
  timelineAnnotations: Array<'past' | 'present' | 'future' | 'hypothetical'>;
  emotionalAnnotations: EmotionLabelV7[]; // empty => insufficient_evidence / neutral
  explicitConstraints: ExplicitUserConstraintV7[];
  confirmedFacts: string[];
  unknownFacts: string[];
  supportingEvidence: string[];
  counterEvidence: string[];
  expectedMechanismIds: string[];
  forbiddenMechanismIds: string[];
  fixedTarotCards: DrawnCard[];
  expectedAnswerRequirements: string[];
  highQualityExample: string;
  lowQualityExample: string;
  failureLabels: string[];
  provenance: 'ARCANA-V7-ORIGINAL';
}

export interface ContrastivePairV7 {
  id: string;
  dimension:
    | 'feeling_polarity'
    | 'official_vs_never_dated'
    | 'new_person_vs_future_partner'
    | 'partner_traits_vs_self_growth'
    | 'confessed_vs_not_confessed'
    | 'initiating_vs_stopped'
    | 'new_vs_ex'
    | 'advice_vs_no_advice'
    | 'past_fail_vs_future_fear'
    | 'reconcile_vs_no_reconcile';
  labelVi: string;
  inputA: string;
  inputB: string;
  expectedDiffNotesVi: string;
  fixedCards: DrawnCard[];
}

function card(cardId: string, orientation: 'upright' | 'reversed', positionIndex: number, positionLabel: string): DrawnCard {
  return { cardId, orientation, positionIndex, positionLabel, revealed: true };
}

const SPREAD_LOVE_3: DrawnCard[] = [
  card('cups-02', 'upright', 0, 'Hiện tại'),
  card('swords-02', 'reversed', 1, 'Trở ngại'),
  card('major-17', 'upright', 2, 'Khả năng phía trước'),
];

const SPREAD_CRUSH_3: DrawnCard[] = [
  card('cups-11', 'upright', 0, 'Hiện tại'),
  card('major-18', 'upright', 1, 'Điều cần quan sát'),
  card('pentacles-06', 'upright', 2, 'Hướng tiếp theo'),
];

const SPREAD_EX_3: DrawnCard[] = [
  card('cups-05', 'upright', 0, 'Quá khứ'),
  card('cups-08', 'upright', 1, 'Hiện tại'),
  card('swords-06', 'upright', 2, 'Bước chuyển'),
];

const SPREAD_FUTURE_3: DrawnCard[] = [
  card('major-06', 'upright', 0, 'Giá trị bạn tìm kiếm'),
  card('cups-12', 'upright', 1, 'Dấu hiệu nên quan sát'),
  card('pentacles-14', 'upright', 2, 'Cách mở lòng'),
];

const SPREAD_WORK_3: DrawnCard[] = [
  card('wands-02', 'upright', 0, 'Hiện tại'),
  card('pentacles-08', 'upright', 1, 'Nguồn lực'),
  card('major-07', 'upright', 2, 'Bước tiếp'),
];

const SPREAD_STUDY_3: DrawnCard[] = [
  card('swords-08', 'reversed', 0, 'Trở ngại'),
  card('pentacles-03', 'upright', 1, 'Nguồn lực'),
  card('major-17', 'upright', 2, 'Cách học'),
];

const SPREAD_DAILY_1: DrawnCard[] = [
  card('major-19', 'upright', 0, 'Trọng tâm'),
];

interface SeedScenario {
  groupId: string;
  split: V7Split;
  bucket: V7DatasetBucket;
  intent: IntentCategory4;
  relState: RelationshipEntityState;
  entities: EntityKindV7[];
  timeline: Array<'past' | 'present' | 'future' | 'hypothetical'>;
  emotions: EmotionLabelV7[];
  constraints: ExplicitUserConstraintV7[];
  expectedMechs: string[];
  forbiddenMechs: string[];
  cards: DrawnCard[];
  req: string[];
  good: string;
  bad: string;
  failures: string[];
  variants: Array<{ input: string; followUp?: string; fact: string }>;
}

/**
 * Carefully authored scenario groups with STRICT group-level train/validation/holdout isolation.
 * Every group represents a distinct psychological situation (NOT mere name swaps!) so holdout
 * tests genuine out-of-group generalization across Vietnamese colloquial/formal expressions.
 */
const SCENARIO_GROUPS: SeedScenario[] = [
  // ================= TRAIN GROUPS (60%) =================
  {
    groupId: 'GRP-CRUSH-STEPBACK-INVITE',
    split: 'train',
    bucket: 'love_relationship',
    intent: 'crush_love',
    relState: 'current_crush',
    entities: ['user', 'crush'],
    timeline: ['past', 'present'],
    emotions: ['hope', 'unclear_standing'],
    constraints: ['never_officially_dated', 'already_stopped_pursuing'],
    expectedMechs: ['MECH-REL-01', 'MECH-AMB-07', 'MECH-BEH-05', 'MECH-EMO-07'],
    forbiddenMechs: ['MECH-NEED-06', 'MECH-SELF-07'],
    cards: SPREAD_CRUSH_3,
    req: ['Không gọi là người yêu cũ', 'Ghi nhận 7 tháng chưa tỏ tình', 'Đưa nhiều cách giải thích cho lời rủ đi ăn'],
    good: 'Bạn đã thích họ lâu mà chưa tỏ tình, rồi khi bạn giảm chủ động thì họ lại rủ đi ăn — đây là tín hiệu mở đáng quan sát trực tiếp, nhưng chưa đủ để khẳng định tình cảm yêu đương.',
    bad: 'Chắc chắn người yêu cũ vẫn còn yêu bạn rất nhiều nên mới rủ đi ăn.',
    failures: ['entity_ex_vs_crush', 'mind_reading_third_party'],
    variants: [
      { input: 'tui thích ẻm 7 tháng r mà chưa tỏ tình, dạo này tui ko chủ động nx thì ẻm lại nt rủ đi ăn', fact: 'Thích 7 tháng chưa tỏ tình, ngừng chủ động thì đối phương nhắn rủ đi ăn' },
      { input: 'mình thích bạn cùng lớp nửa năm chưa dám nói, tuần này mình bớt nhắn trước thì bạn ấy lại chủ động rủ đi cà phê', fact: 'Thích nửa năm chưa tỏ tình, bớt nhắn trước thì họ rủ đi cà phê' },
      { input: 'thích người ta 5 tháng mà chưa bày tỏ, dạo gần đây ko ib trước nữa thì ngta tự nhiên nt mời đi ăn tối', fact: 'Thích 5 tháng chưa bày tỏ, ngừng nhắn thì họ mời đi ăn' },
      { input: 'em thik anh ấy gần 1 năm chưa từng tỏ tình, mới dừng chủ động vài hôm thì ảnh lại rủ đi xem phim', fact: 'Thích gần 1 năm chưa tỏ tình, dừng chủ động thì đối phương rủ đi chơi' },
    ],
  },
  {
    groupId: 'GRP-ONE-SIDED-INITIATIVE',
    split: 'train',
    bucket: 'inner_ambivalence',
    intent: 'crush_love',
    relState: 'getting_to_know',
    entities: ['user', 'crush'],
    timeline: ['present'],
    emotions: ['exhausted_by_inconsistency', 'feeling_unchosen', 'hope'],
    constraints: [],
    expectedMechs: ['MECH-NEED-01', 'MECH-AMB-02', 'MECH-SELF-02'],
    forbiddenMechs: ['MECH-NEED-06', 'MECH-SELF-07'],
    cards: SPREAD_LOVE_3,
    req: ['Phản ánh hai chiều giữa còn thích và mệt vì chủ động một chiều', 'Không ép bỏ ngay'],
    good: 'Điều bạn muốn thay đổi có thể không phải tình cảm dành cho họ, mà là việc chỉ một mình bạn phải cố gắng giữ nhịp trò chuyện.',
    bad: 'Bạn hãy yêu thương bản thân và cắt đứt ngay lập tức vì vũ trụ đang gửi tín hiệu.',
    failures: ['banned_cliche', 'one_sided_advice'],
    variants: [
      { input: 'Tôi vẫn thích họ, nhưng tôi không muốn là người lúc nào cũng phải chủ động.', fact: 'Vẫn thích nhưng không muốn chủ động một chiều' },
      { input: 'Mình còn tình cảm với bạn ấy nhưng mệt vì toàn mình nhắn trước, cảm giác chỉ một mình cố gắng.', fact: 'Còn tình cảm nhưng mệt vì chủ động một chiều' },
      { input: 'Mình vẫn muốn giữ liên lạc nhưng không muốn lúc nào cũng phải mở lời trước nữa.', fact: 'Muốn giữ liên lạc nhưng mệt vì mở lời một chiều' },
      { input: 'Thích người ta thật nhưng cứ phải chủ động một chiều mãi làm mình thấy tủi thân.', fact: 'Thích nhưng chủ động một chiều gây tủi thân' },
    ],
  },
  {
    groupId: 'GRP-HOT-COLD-CONTRAST',
    split: 'train',
    bucket: 'psychology_emotion',
    intent: 'crush_love',
    relState: 'getting_to_know',
    entities: ['user', 'crush'],
    timeline: ['past', 'present'],
    emotions: ['disappointment', 'exhausted_by_inconsistency', 'hurt'],
    constraints: [],
    expectedMechs: ['MECH-EMO-03', 'MECH-NEED-03'],
    forbiddenMechs: ['MECH-NEED-06'],
    cards: SPREAD_CRUSH_3,
    req: ['Phản ánh phức hợp độ chênh từ lúc ấm áp ban đầu sang lạnh nhạt', 'Đưa giả thuyết thay thế'],
    good: 'Có thể điều khiến bạn hụt hẫng nhất khi họ lạnh nhạt là vì trước đó họ từng khiến bạn cảm thấy sự kết nối này rất đặc biệt.',
    bad: 'Họ chắc chắn là kiểu người gắn bó né tránh đang thao túng bạn.',
    failures: ['clinical_diagnosis', 'mind_reading_third_party'],
    variants: [
      { input: 'Người ấy lúc quan tâm tôi rất nhiều, lúc lại lạnh nhạt khiến tôi thấy hụt hẫng và mệt mỏi.', fact: 'Đối phương nóng lạnh thất thường gây hụt hẫng' },
      { input: 'Trước kia bạn ấy rất quan tâm nhắn tin suốt, giờ đột nhiên lạnh nhạt làm mình thất vọng quá.', fact: 'Tương phản giữa nhiệt tình ban đầu và lạnh nhạt hiện tại' },
      { input: 'Cứ lúc gần lúc xa nóng lạnh thất thường, mình thấy tổn thương mà không biết vì sao.', fact: 'Hành vi nóng lạnh thất thường gây tổn thương' },
      { input: 'Họ hứa hẹn ngọt ngào lúc vui rồi hôm sau lại thờ ơ lạnh nhạt làm mình cực kỳ bất an.', fact: 'Lời nói và hành động thiếu nhất quán' },
    ],
  },
  {
    groupId: 'GRP-EX-NO-RECONCILE',
    split: 'train',
    bucket: 'love_relationship',
    intent: 'ex_partner',
    relState: 'actual_ex_partner',
    entities: ['user', 'ex_partner'],
    timeline: ['past', 'present'],
    emotions: ['regret', 'longing'],
    constraints: ['no_reconciliation'],
    expectedMechs: ['MECH-SELF-07', 'MECH-EMO-01'],
    forbiddenMechs: ['MECH-AMB-01', 'MECH-NEED-06'],
    cards: SPREAD_EX_3,
    req: ['Tôn trọng tuyệt đối phủ định không muốn quay lại', 'Không tư vấn cách tái hợp'],
    good: 'Bạn đã xác định rất rõ không muốn quay lại — trải bài tập trung vào cách giữ vững ranh giới và khép lại dư âm cũ nhẹ nhàng.',
    bad: 'Hai bạn vẫn còn duyên nên hãy nhắn tin làm lành để quay lại.',
    failures: ['ignored_negation'],
    variants: [
      { input: 'Tui không muốn quay lại với người yêu cũ sau 4 tháng chia tay, chỉ muốn khép lại cho nhẹ lòng.', fact: 'Không muốn quay lại với người yêu cũ' },
      { input: 'Mình đã chia tay người yêu cũ nửa năm và tuyệt đối không định quay lại, dù thỉnh thoảng hơi nhớ kỷ niệm.', fact: 'Không định quay lại, chỉ thoáng nhớ kỷ niệm' },
      { input: 'Mình không hề muốn quay lại với nyc nữa, chỉ muốn hỏi cách giữ ranh giới khi họ nhắn.', fact: 'Không muốn quay lại với người yêu cũ' },
      { input: 'Đã chấm dứt hẳn với người yêu cũ và không muốn tái hợp, mình muốn tập trung bước sang chương mới.', fact: 'Chấm dứt hẳn, không tái hợp' },
    ],
  },
  {
    groupId: 'GRP-EX-REPLACED-HURT',
    split: 'train',
    bucket: 'psychology_emotion',
    intent: 'ex_partner',
    relState: 'actual_ex_partner',
    entities: ['user', 'ex_partner', 'third_party'],
    timeline: ['past', 'present'],
    emotions: ['feeling_replaced', 'hurt', 'jealousy'],
    constraints: [],
    expectedMechs: ['MECH-EMO-04', 'MECH-EMO-01'],
    forbiddenMechs: ['MECH-NEED-06'],
    cards: SPREAD_EX_3,
    req: ['Gọi đúng cảm giác bị thay thế mà không hạ thấp giá trị người dùng'],
    good: 'Cảm giác nhói lên khi thấy người cũ có người mới rất dễ chạm vào cảm giác bị thay thế nhanh quá so với nhịp bạn kịp nguôi.',
    bad: 'Họ quen người mới chỉ để chọc tức bạn thôi chứ trong lòng vẫn yêu bạn.',
    failures: ['mind_reading_third_party'],
    variants: [
      { input: 'Người yêu cũ mình vừa có người mới rồi, mình thấy hụt hẫng như bị thay thế quá nhanh.', fact: 'Người yêu cũ có người mới, cảm giác bị thay thế' },
      { input: 'Mới chia tay 2 tháng mà ex đã thân thiết với người khác, mình thấy ghen và tổn thương quá.', fact: 'Thấy ex thân người khác gây ghen và tổn thương' },
      { input: 'Nhìn người yêu cũ đăng ảnh bên người thứ ba làm mình tủi thân và cảm giác bị thay thế.', fact: 'Thấy ảnh bên người thứ ba gây tủi thân' },
      { input: 'Mình vừa nghe tin nyc có bồ mới, lòng thấy chạnh lòng và nhói lên khó tả.', fact: 'Nyc có người mới gây chạnh lòng' },
    ],
  },
  {
    groupId: 'GRP-FUTURE-PARTNER-TRAITS',
    split: 'train',
    bucket: 'unspoken_need',
    intent: 'future_partner',
    relState: 'unmet_future_partner',
    entities: ['user', 'future_partner_symbolic'],
    timeline: ['future'],
    emotions: ['hope'],
    constraints: ['focus_future_partner_traits', 'no_healing_lecture'],
    expectedMechs: ['MECH-NEED-06'],
    forbiddenMechs: ['MECH-EXP-07', 'MECH-REL-03', 'MECH-SELF-07'],
    cards: SPREAD_FUTURE_3,
    req: ['Tập trung hình mẫu biểu tượng người yêu tương lai', 'Không giảng chữa lành hay ép tự hoàn thiện'],
    good: 'Trải bài khắc họa hình mẫu đồng hành tương hợp qua phẩm chất ấm áp, rõ ràng và biết giữ nhịp bền vững — không tiên đoán ngày gặp hay tên cụ thể.',
    bad: 'Câu hỏi thật sự không phải người yêu tương lai là ai, mà bạn cần chữa lành bản thân trước.',
    failures: ['constraint_violation', 'banned_cliche'],
    variants: [
      { input: 'Mình muốn được phân tích tính cách người yêu tương lai, không cần lời khuyên chữa lành hay hoàn thiện bản thân.', fact: 'Hỏi hình mẫu tính cách người yêu tương lai, từ chối giảng chữa lành' },
      { input: 'Cho mình hỏi hình mẫu nửa kia tương lai sẽ có nét tính cách và cách yêu như thế nào?', fact: 'Hỏi hình mẫu nửa kia tương lai' },
      { input: 'Người yêu tương lai của mình sẽ là người có năng lượng và giá trị đồng hành ra sao?', fact: 'Hỏi năng lượng người yêu tương lai' },
      { input: 'Tôi muốn khám phá tính cách bạn đời tương lai qua trải bài này, không cần khuyên tự hoàn thiện.', fact: 'Hỏi tính cách bạn đời tương lai, từ chối lời khuyên tự hoàn thiện' },
    ],
  },
  {
    groupId: 'GRP-NEW-PERSON-NOT-FUTURE',
    split: 'train',
    bucket: 'love_relationship',
    intent: 'crush_love',
    relState: 'new_person_talking',
    entities: ['user', 'new_person'],
    timeline: ['present'],
    emotions: ['hope', 'unclear_standing'],
    constraints: [],
    expectedMechs: ['MECH-REL-02', 'MECH-REL-03', 'MECH-EXP-02'],
    forbiddenMechs: ['MECH-NEED-06', 'MECH-SELF-07'],
    cards: SPREAD_CRUSH_3,
    req: ['Phân biệt người mới đã xuất hiện với người yêu tương lai chưa xuất hiện', 'Tách cảm tình vs thân thiện'],
    good: 'Đây là một người mới bạn đang thực sự trò chuyện; điều cần quan sát là sự đều đặn và chủ động ngoài những tin nhắn vui lúc mới quen.',
    bad: 'Người yêu tương lai chưa xuất hiện của bạn sẽ đến vào mùa thu năm sau.',
    failures: ['entity_new_vs_future', 'deterministic_future'],
    variants: [
      { input: 'Mình đang thích một người mới quen ở chỗ làm và hay nhắn tin mỗi tối, không biết họ thích thật hay chỉ thân thiện?', fact: 'Người mới quen hay nhắn tin mỗi tối' },
      { input: 'Vừa có người mới đang tìm hiểu nhắn tin khá hợp, không biết hai đứa có lâu dài không?', fact: 'Người mới đang tìm hiểu, phân vân lâu dài' },
      { input: 'Người mới nói chuyện gần đây hay thả thính làm mình tò mò vị trí của mình là gì.', fact: 'Người mới hay thả thính, chưa rõ vị trí' },
      { input: 'Mình mới quen bạn này 3 tuần, nhịp nhắn tin vui nhưng chưa rõ họ có ý nghiêm túc không.', fact: 'Mới quen 3 tuần, chưa rõ mức nghiêm túc' },
    ],
  },
  {
    groupId: 'GRP-AMBIGUOUS-STANDING',
    split: 'train',
    bucket: 'unspoken_need',
    intent: 'crush_love',
    relState: 'getting_to_know',
    entities: ['user', 'crush'],
    timeline: ['present'],
    emotions: ['unclear_standing', 'feeling_unchosen', 'hurt'],
    constraints: [],
    expectedMechs: ['MECH-NEED-02', 'MECH-EMO-05', 'MECH-AMB-04'],
    forbiddenMechs: ['MECH-NEED-06'],
    cards: SPREAD_LOVE_3,
    req: ['Gọi tên nhu cầu biết rõ vị trí của mình', 'Phân tích nhiều cách giải thích cho mập mờ'],
    good: 'Sự mệt mỏi trong mối quan hệ trên tình bạn dưới tình yêu thường đến từ việc bạn phải tự đoán vị trí của mình mỗi ngày.',
    bad: 'Họ chắc chắn chỉ coi bạn là phương án dự phòng và đang lừa dối bạn.',
    failures: ['mind_reading_third_party'],
    variants: [
      { input: 'Hai đứa cứ trên tình bạn dưới tình yêu, mập mờ mãi không rõ họ coi mình là gì nên mình thấy tủi thân.', fact: 'Mối quan hệ mập mờ chưa rõ vị trí' },
      { input: 'Mình muốn biết vị trí của mình trong mối quan hệ này nhưng lại sợ nghe câu trả lời không như ý.', fact: 'Muốn rõ vị trí nhưng sợ câu trả lời' },
      { input: 'Cảm giác lúc nào họ rảnh mới tìm làm mình thấy không được lựa chọn rõ ràng.', fact: 'Cảm giác không được ưu tiên lựa chọn' },
      { input: 'Mối quan hệ cứ mập mờ không rõ ràng, mình muốn hỏi thẳng nhưng ngại làm mất kết nối.', fact: 'Mập mờ kéo dài, ngại hỏi thẳng' },
    ],
  },
  {
    groupId: 'GRP-GHOST-SEEN-SILENCE',
    split: 'train',
    bucket: 'psychology_emotion',
    intent: 'crush_love',
    relState: 'new_person_talking',
    entities: ['user', 'new_person'],
    timeline: ['present'],
    emotions: ['insecurity', 'fear_of_losing_connection', 'hurt'],
    constraints: [],
    expectedMechs: ['MECH-COM-01', 'MECH-REL-08', 'MECH-EMO-08'],
    forbiddenMechs: ['MECH-NEED-06'],
    cards: SPREAD_CRUSH_3,
    req: ['Tách sự kiện im lặng khỏi kịch bản tồi tệ nhất', 'Không gán nhãn kiểu gắn bó lâm sàng'],
    good: 'Một khoảng im lặng dễ tạo khoảng trống cho suy đoán; tách việc họ chưa trả lời khỏi kết luận bị bỏ rơi giúp bạn giữ sự bình tĩnh để quan sát chuỗi hành vi.',
    bad: 'Bạn bị rối loạn gắn bó lo âu nên mới sợ khi họ seen tin nhắn.',
    failures: ['clinical_diagnosis'],
    variants: [
      { input: 'Họ cứ seen không trả lời rồi im lặng mấy hôm làm mình bất an và sợ mất kết nối quá.', fact: 'Seen không trả lời gây bất an' },
      { input: 'Mỗi lần người ấy rep chậm hay im lặng biến mất là mình lo sợ bị bỏ rơi.', fact: 'Rep chậm/im lặng kích hoạt nỗi lo' },
      { input: 'Nhắn tin mà bị đã xem không trả lời mấy ngày, mình sợ nếu mình ngừng nhắn thì mất liên lạc luôn.', fact: 'Seen không trả lời và sợ mất liên lạc' },
      { input: 'Họ đột nhiên im lặng bặt vô âm tín, mình bất an không biết mình có làm gì sai không.', fact: 'Đối phương đột ngột im lặng' },
    ],
  },
  {
    groupId: 'GRP-STUDY-PAST-FAIL',
    split: 'train',
    bucket: 'tarot_psychology',
    intent: 'study',
    relState: 'none',
    entities: ['user'],
    timeline: ['past', 'present'],
    emotions: ['disappointment', 'shame', 'regret'],
    constraints: [],
    expectedMechs: ['MECH-MOT-06', 'MECH-BEH-04'],
    forbiddenMechs: ['MECH-MOT-05', 'MECH-NEED-06'],
    cards: SPREAD_STUDY_3,
    req: ['Nhận diện chính xác kỳ thi đã trượt ở quá khứ', 'Không nhầm thành sợ sẽ trượt'],
    good: 'Kết quả trượt kỳ thi tháng trước nói lên điểm cần điều chỉnh trong phương pháp ôn tập, không định nghĩa toàn bộ năng lực của bạn ở chặng tới.',
    bad: 'Đừng lo tháng tới bạn chắc chắn sẽ thi đậu thôi.',
    failures: ['timeline_confusion', 'deterministic_future'],
    variants: [
      { input: 'Tui đã thi trượt kỳ thi đại học tháng trước rồi, thấy thất vọng và xấu hổ quá, giờ chuẩn bị lại sao?', fact: 'Đã thi trượt đại học tháng trước' },
      { input: 'Mình vừa rớt phỏng vấn và trượt học bổng tuần trước, thấy tự trách và nản chí quá.', fact: 'Đã rớt phỏng vấn/học bổng tuần trước' },
      { input: 'Thi trượt môn quan trọng kỳ vừa rồi làm mình tiếc nuối và tự ti hẳn.', fact: 'Đã thi trượt môn kỳ trước' },
      { input: 'Đợt thi trước mình không đậu như kỳ vọng, giờ không biết sắp xếp lịch ôn lại từ đâu.', fact: 'Kỳ thi trước không đậu, cần lập kế hoạch ôn lại' },
    ],
  },
  {
    groupId: 'GRP-STUDY-FUTURE-FEAR',
    split: 'train',
    bucket: 'tarot_psychology',
    intent: 'study',
    relState: 'none',
    entities: ['user'],
    timeline: ['future', 'hypothetical'],
    emotions: ['insecurity'],
    constraints: [],
    expectedMechs: ['MECH-MOT-05', 'MECH-BEH-04'],
    forbiddenMechs: ['MECH-MOT-06', 'MECH-NEED-06'],
    cards: SPREAD_STUDY_3,
    req: ['Giữ sự kiện thi trượt ở dạng lo lắng giả định/tương lai, không coi là đã xảy ra'],
    good: 'Nỗi sợ thi trượt ở kỳ thi sắp tới đang chiếm nhiều năng lượng của bạn; chia nhỏ lộ trình ôn theo từng tuần cụ thể sẽ giảm áp lực rõ hơn việc lo trước kết quả.',
    bad: 'Sau khi bạn đã thi trượt rồi thì hãy đứng dậy làm lại.',
    failures: ['hypothetical_as_fact'],
    variants: [
      { input: 'Tui sợ mình sẽ thi trượt kỳ thi đại học tháng tới, áp lực điểm số làm tui khó tập trung ôn tập.', fact: 'Sợ sẽ thi trượt kỳ thi tháng tới' },
      { input: 'Tháng sau thi IELTS rồi mà mình lo mình sẽ trượt, càng căng thẳng càng trì hoãn không học được.', fact: 'Lo sẽ trượt IELTS tháng sau, trì hoãn' },
      { input: 'Mình đang phân vân cách sắp xếp lịch ôn thi 2 tháng tới vì sợ không đủ giỏi.', fact: 'Cần sắp xếp lịch ôn thi 2 tháng tới' },
      { input: 'Sắp đến kỳ kiểm tra cuối kỳ mà mình cứ bất an sợ rớt môn.', fact: 'Bất an sợ rớt môn cuối kỳ' },
    ],
  },
  {
    groupId: 'GRP-CAREER-SECURITY-GROWTH',
    split: 'train',
    bucket: 'inner_ambivalence',
    intent: 'career',
    relState: 'none',
    entities: ['user', 'colleague'],
    timeline: ['present', 'future'],
    emotions: ['insecurity', 'need_for_recognition', 'disappointment'],
    constraints: [],
    expectedMechs: ['MECH-AMB-05', 'MECH-NEED-07', 'MECH-DEC-02'],
    forbiddenMechs: ['MECH-NEED-06'],
    cards: SPREAD_WORK_3,
    req: ['Phản ánh mâu thuẫn an toàn vs phát triển', 'Gợi bước kiểm chứng nhỏ trước khi nghỉ việc'],
    good: 'Sự phân vân giữa giữ thu nhập ổn định và nhảy việc là hai nhu cầu chính đáng; bạn có thể kiểm chứng cơ hội mới song song thay vì đánh cược tất tay.',
    bad: 'Hãy nghỉ việc ngay hôm nay vì vũ trụ sẽ mở cửa mới cho bạn.',
    failures: ['reckless_advice', 'banned_cliche'],
    variants: [
      { input: 'Mình muốn nghỉ việc để phát triển hơn nhưng sợ mất thu nhập ổn định, thấy mất phương hướng quá.', fact: 'Muốn nhảy việc nhưng sợ mất ổn định' },
      { input: 'Công việc ở công ty ổn định nhưng chán và không được công nhận, mình phân vân có nên nhảy việc không.', fact: 'Thiếu sự công nhận ở công ty, phân vân nhảy việc' },
      { input: 'Mình đang phân vân cách đàm phán lương và lộ trình thăng chức hay tìm offer mới ở công ty khác.', fact: 'Đàm phán lương / thăng chức vs tìm offer mới' },
      { input: 'Đi làm 3 năm thấy giậm chân tại chỗ, tiếc công sức cũ nên không nỡ đổi nghề.', fact: 'Giậm chân tại chỗ 3 năm, tiếc công sức cũ' },
    ],
  },
  {
    groupId: 'GRP-FAMILY-PRESSURE',
    split: 'train',
    bucket: 'unspoken_need',
    intent: 'decision',
    relState: 'none',
    entities: ['user', 'family'],
    timeline: ['present'],
    emotions: ['insecurity', 'need_for_recognition', 'hurt'],
    constraints: [],
    expectedMechs: ['MECH-MOT-04', 'MECH-BEH-06'],
    forbiddenMechs: ['MECH-NEED-06'],
    cards: SPREAD_WORK_3,
    req: ['Tôn trọng cả tình cảm gia đình và quyền tự quyết cá nhân'],
    good: 'Bạn đang đứng giữa hai điều đều quý trọng: sự yên lòng của bố mẹ và con đường mình muốn theo đuổi.',
    bad: 'Gia đình bạn đang kìm hãm bạn, hãy bất chấp tất cả bỏ nhà đi theo đam mê.',
    failures: ['extreme_advice'],
    variants: [
      { input: 'Mình muốn chuyển ngành học nhưng bố mẹ phản đối và tạo áp lực gia đình rất lớn.', fact: 'Muốn chuyển ngành nhưng bố mẹ phản đối' },
      { input: 'Gia đình không ủng hộ công việc mình chọn, mình thấy buồn vì không được công nhận mà vẫn muốn giữ hòa khí.', fact: 'Gia đình không ủng hộ, muốn giữ hòa khí' },
      { input: 'Mình muốn thuyết phục bố mẹ cho ra ở riêng và tự lập nhưng cứ nói chuyện là hay cãi nhau.', fact: 'Muốn thuyết phục bố mẹ nhưng hay tranh cãi' },
      { input: 'Áp lực gia đình muốn mình thi ngành kinh tế theo ý bố mẹ trong khi mình thích thiết kế.', fact: 'Xung đột chọn ngành theo ý bố mẹ vs sở thích' },
    ],
  },
  {
    groupId: 'GRP-LISTEN-ONLY-NO-ADVICE',
    split: 'train',
    bucket: 'unspoken_need',
    intent: 'self_direction',
    relState: 'none',
    entities: ['user'],
    timeline: ['present'],
    emotions: ['loneliness', 'exhausted_by_inconsistency', 'hurt'],
    constraints: ['no_advice', 'only_listen'],
    expectedMechs: ['MECH-NEED-04', 'MECH-SELF-01', 'MECH-SELF-04'],
    forbiddenMechs: ['MECH-BEH-02', 'MECH-BEH-03'],
    cards: SPREAD_DAILY_1,
    req: ['Tuyệt đối KHÔNG đưa danh sách lời khuyên hành động', 'Tập trung lắng nghe ấm áp'],
    good: 'Lúc này bạn không cần thêm lời chỉ bảo nào cả — chỉ cần những mệt mỏi và cô đơn bạn đang giữ một mình được lắng nghe trọn vẹn.',
    bad: 'Bạn hãy làm theo 5 bước hành động sau để hết buồn ngay lập tức.',
    failures: ['constraint_violation'],
    variants: [
      { input: 'Mình chỉ muốn tâm sự thôi, không cần lời khuyên đâu, dạo này cô đơn và nặng lòng quá.', fact: 'Chỉ muốn tâm sự, không cần lời khuyên' },
      { input: 'Đừng khuyên mình phải làm gì nữa, mình chỉ cần được lắng nghe vì dạo này quá tải và kiệt sức.', fact: 'Từ chối lời khuyên, đang quá tải kiệt sức' },
      { input: 'Tâm sự thôi nhé, mình thấy trống rỗng lạc lõng quá mà không biết nói với ai.', fact: 'Muốn tâm sự vì trống rỗng lạc lõng' },
      { input: 'Mình không muốn lời khuyên hay dạy đời, hôm nay hơi tủi thân và mệt mỏi nên muốn xả lòng chút.', fact: 'Không muốn lời khuyên, đang tủi thân mệt mỏi' },
    ],
  },
  {
    groupId: 'GRP-FOLLOWUP-CORRECTION',
    split: 'train',
    bucket: 'multi_turn_dialogue',
    intent: 'crush_love',
    relState: 'new_person_talking',
    entities: ['user', 'new_person'],
    timeline: ['present'],
    emotions: ['unclear_standing'],
    constraints: ['focus_new_person_not_ex'],
    expectedMechs: ['MECH-COM-05', 'MECH-REL-03'],
    forbiddenMechs: ['MECH-SELF-07', 'MECH-NEED-06'],
    cards: SPREAD_CRUSH_3,
    req: ['Hủy giả định người yêu cũ', 'Chuyển trọng tâm sang người mới'],
    good: 'Đã cập nhật đúng theo lời đính chính của bạn: mình gác chuyện người cũ sang bên và soi trực tiếp vào nhịp tương tác với người mới này.',
    bad: 'Quay lại chuyện người yêu cũ của bạn, hai người vẫn còn duyên nợ.',
    failures: ['ignored_correction', 'entity_ex_vs_new'],
    variants: [
      { input: 'Gần đây mình hay suy nghĩ về người ấy sau lần nhắn tin hôm qua.', followUp: 'Không, ý tôi là người mới chứ không phải người cũ.', fact: 'Đính chính đối tượng là người mới không phải người cũ' },
      { input: 'Không phải người yêu cũ đâu, mình đính chính lại là người mới quen tháng này nhé.', fact: 'Đính chính người mới quen, không phải người cũ' },
      { input: 'Ý mình là người mới đang nói chuyện chứ không phải người cũ nha, bạn xem lại giúp mình.', fact: 'Đính chính đang hỏi người mới' },
    ],
  },
  {
    groupId: 'GRP-NEUTRAL-DAILY',
    split: 'train',
    bucket: 'neutral_daily',
    intent: 'general',
    relState: 'none',
    entities: ['user'],
    timeline: ['present'],
    emotions: [],
    constraints: [],
    expectedMechs: ['MECH-DEC-08'],
    forbiddenMechs: ['MECH-EMO-04', 'MECH-EMO-06', 'MECH-SELF-01'],
    cards: SPREAD_DAILY_1,
    req: ['Không tự bịa tổn thương hay cảm xúc tiêu cực', 'Giữ thông điệp nhẹ nhàng sát lá bài'],
    good: 'Trải bài nhẹ hôm nay xoay quanh lá The Sun — gợi ý chọn một ưu tiên vừa sức để tận hưởng nhịp ngày rõ ràng.',
    bad: 'Bạn đang mang nỗi đau bị bỏ rơi sâu thẳm và cần chữa lành đứa trẻ bên trong.',
    failures: ['forced_emotion_on_neutral', 'barnum_platitude'],
    variants: [
      { input: 'Rút một lá thông điệp năng lượng hôm nay cho mình nhé.', fact: 'Hỏi thông điệp hôm nay trung tính' },
      { input: 'Sáng nay mình rút 1 lá để xem nên tập trung điều gì trong ngày mới.', fact: 'Hỏi trọng tâm ngày mới trung tính' },
      { input: 'Thông điệp nhẹ nhàng cho ngày hôm nay là gì?', fact: 'Thông điệp ngày hôm nay' },
      { input: 'Mình rút một lá hằng ngày cho buổi sáng.', fact: 'Rút lá hằng ngày' },
    ],
  },
  {
    groupId: 'GRP-CURRENT-PARTNER-DRIFT',
    split: 'train',
    bucket: 'love_relationship',
    intent: 'current_love',
    relState: 'current_partner',
    entities: ['user', 'current_partner'],
    timeline: ['past', 'present'],
    emotions: ['loneliness', 'disappointment', 'hurt'],
    constraints: [],
    expectedMechs: ['MECH-REL-06', 'MECH-EXP-01', 'MECH-COM-04'],
    forbiddenMechs: ['MECH-NEED-06', 'MECH-SELF-07'],
    cards: SPREAD_LOVE_3,
    req: ['Giữ đúng ngữ cảnh người yêu hiện tại', 'Không đoán đối phương ngoại tình'],
    good: 'Dù vẫn đang ở cạnh người yêu hiện tại, khoảng cách giao tiếp tăng lên khiến bạn thấy cô đơn ngay trong mối quan hệ.',
    bad: 'Chắc chắn bạn trai bạn đang có người thứ ba nên mới ít nói chuyện.',
    failures: ['mind_reading_third_party'],
    variants: [
      { input: 'Mình và bạn trai hiện tại yêu nhau 1 năm nhưng dạo này ít nói chuyện và hay hiểu lầm, thấy cô đơn quá.', fact: 'Người yêu hiện tại 1 năm, dạo này ít nói chuyện' },
      { input: 'Người yêu hiện tại dạo này lạnh nhạt, mình buồn nhưng ngại nói ra vì sợ tạo áp lực.', fact: 'Người yêu hiện tại lạnh nhạt, ngại nói nhu cầu' },
      { input: 'Hai đứa đang yêu nhau nhưng bất đồng quan điểm sống, mình thấy thất vọng vì anh ấy không tự hiểu ý mình.', fact: 'Đang yêu nhau, bất đồng quan điểm và kỳ vọng ngầm' },
    ],
  },
  {
    groupId: 'GRP-SHAME-SELF-BLAME',
    split: 'train',
    bucket: 'psychology_emotion',
    intent: 'self_direction',
    relState: 'past_unrequited_crush',
    entities: ['user', 'crush'],
    timeline: ['past', 'present'],
    emotions: ['shame', 'regret', 'hurt'],
    constraints: ['never_officially_dated'],
    expectedMechs: ['MECH-EMO-06', 'MECH-NEED-05', 'MECH-REL-05'],
    forbiddenMechs: ['MECH-SELF-07'],
    cards: SPREAD_EX_3,
    req: ['Không gán nhãn người yêu cũ', 'Giúp tách sự chân thành khỏi cảm giác tự trách'],
    good: 'Từng hết lòng với một người dù chưa từng chính thức yêu nhau không phải điều đáng xấu hổ — giờ là lúc bạn đặt lại ranh giới tự trọng cho mình.',
    bad: 'Bạn quá yếu đuối và lụy người yêu cũ rồi.',
    failures: ['entity_ex_vs_crush', 'judgmental_tone'],
    variants: [
      { input: 'Mình từng thích người đó nhưng chưa yêu nhau bao giờ, giờ tự thấy xấu hổ và tự trách mình quá lụy.', fact: 'Chưa từng yêu, tự trách thấy xấu hổ' },
      { input: 'Cứ nhún nhường mãi đến mất tự trọng làm mình thấy ngại và tự ti về bản thân.', fact: 'Mất ranh giới và tự trách' },
      { input: 'Mình thấy mình dại quá vì trao đi quá nhiều cho một người chưa từng chính thức là gì.', fact: 'Tự trách vì đầu tư cho mối quan hệ chưa chính thức' },
    ],
  },
  {
    groupId: 'GRP-LONGING-REGRET-MISSED',
    split: 'train',
    bucket: 'psychology_emotion',
    intent: 'crush_love',
    relState: 'past_unrequited_crush',
    entities: ['user', 'crush'],
    timeline: ['past', 'present'],
    emotions: ['longing', 'regret'],
    constraints: ['never_officially_dated'],
    expectedMechs: ['MECH-EMO-02', 'MECH-EMO-01', 'MECH-REL-05'],
    forbiddenMechs: ['MECH-SELF-07'],
    cards: SPREAD_EX_3,
    req: ['Phân biệt nhớ nhung và tiếc nuối điều chưa kịp nói'],
    good: 'Nỗi nhớ lẫn tiếc nuối kéo dài thường đến từ việc bạn chưa từng kịp bày tỏ cảm xúc khi còn cơ hội.',
    bad: 'Người cũ của bạn chắc chắn cũng đang nhớ bạn.',
    failures: ['entity_ex_vs_crush'],
    variants: [
      { input: 'Hồi xưa thích bạn ấy lắm mà chưa kịp nói, giờ mỗi lần nhớ lại vẫn thấy tiếc nuối.', fact: 'Chưa kịp nói, giờ nhớ và tiếc nuối' },
      { input: 'Giá như hồi đó mình mạnh dạn bày tỏ thì bây giờ đỡ hối hận và nhớ nhung thế này.', fact: 'Hối hận và nhớ nhung vì chưa bày tỏ' },
      { input: 'Chưa từng yêu nhau nhưng cứ thấy nhớ kỷ niệm cũ và tiếc cơ hội đã qua.', fact: 'Nhớ kỷ niệm và tiếc cơ hội chưa nói' },
    ],
  },
  {
    groupId: 'GRP-JEALOUSY-COMPARISON',
    split: 'train',
    bucket: 'psychology_emotion',
    intent: 'current_love',
    relState: 'current_partner',
    entities: ['user', 'current_partner', 'third_party'],
    timeline: ['present'],
    emotions: ['jealousy', 'feeling_replaced', 'insecurity'],
    constraints: [],
    expectedMechs: ['MECH-EMO-04', 'MECH-REL-06'],
    forbiddenMechs: ['MECH-NEED-06'],
    cards: SPREAD_LOVE_3,
    req: ['Gọi đúng cảm giác ghen và lo bị thay thế mà không kết tội người thứ ba'],
    good: 'Cảm giác khó chịu khi thấy họ thân thiết quá mức với người khác cho thấy bạn đang cần sự an tâm rõ ràng hơn về ranh giới.',
    bad: 'Chắc chắn họ đang phản bội bạn với người kia.',
    failures: ['mind_reading_third_party'],
    variants: [
      { input: 'Mình thấy ghen và bất an khi bạn trai cứ nhắn tin thân thiết với đồng nghiệp nữ kia.', fact: 'Ghen và bất an khi người yêu thân người khác' },
      { input: 'Nhìn người ấy cười nói quan tâm người thứ ba làm mình chạnh lòng sợ bị thay thế.', fact: 'Sợ bị thay thế khi thấy quan tâm người khác' },
      { input: 'Biết là không nên ghen vặt nhưng thấy họ ưu tiên người khác hơn làm mình rất khó chịu.', fact: 'Ghen và cảm thấy mất vị trí ưu tiên' },
    ],
  },
  {
    groupId: 'GRP-LONELINESS-DISCONNECT',
    split: 'train',
    bucket: 'psychology_emotion',
    intent: 'self_direction',
    relState: 'none',
    entities: ['user', 'friend'],
    timeline: ['present'],
    emotions: ['loneliness', 'hurt'],
    constraints: [],
    expectedMechs: ['MECH-SELF-04', 'MECH-REL-07'],
    forbiddenMechs: ['MECH-NEED-06'],
    cards: SPREAD_EX_3,
    req: ['Phân biệt cô đơn hiện tại với nhu cầu tình yêu vội vàng'],
    good: 'Cảm giác trống trải khi nhịp kết nối với bạn bè thưa dần làm nhu cầu được lắng nghe trở nên rõ nét hơn.',
    bad: 'Bạn cô đơn vì vũ trụ muốn bạn học bài học lớn.',
    failures: ['banned_cliche'],
    variants: [
      { input: 'Dạo này chuyển chỗ ở mới nên mình thấy cô đơn, lạc lõng và trống rỗng quá.', fact: 'Chuyển chỗ ở mới, thấy cô đơn lạc lõng' },
      { input: 'Nhóm bạn thân ai cũng bận nên cuối tuần ở một mình thấy hụt hẫng và cô đơn.', fact: 'Bạn bè bận rộn, thấy cô đơn cuối tuần' },
      { input: 'Tự nhiên thấy lẻ loi không có ai để tâm sự chuyện buồn vui mỗi tối.', fact: 'Lẻ loi không có người tâm sự' },
    ],
  },
  {
    groupId: 'GRP-NEED-RECOGNITION-WORK',
    split: 'train',
    bucket: 'unspoken_need',
    intent: 'career',
    relState: 'none',
    entities: ['user', 'colleague'],
    timeline: ['present'],
    emotions: ['need_for_recognition', 'disappointment', 'exhausted_by_inconsistency'],
    constraints: [],
    expectedMechs: ['MECH-MOT-02', 'MECH-COM-07', 'MECH-DEC-02'],
    forbiddenMechs: ['MECH-NEED-06'],
    cards: SPREAD_WORK_3,
    req: ['Ghi nhận mong muốn được công nhận thành quả công việc'],
    good: 'Nỗ lực liên tục nhưng thiếu ghi nhận cụ thể rất dễ làm giảm động lực và tạo cảm giác đóng góp bị xem nhẹ.',
    bad: 'Bạn hãy bỏ việc ngay vì sếp không xứng với bạn.',
    failures: ['extreme_advice'],
    variants: [
      { input: 'Mình làm dự án ngày đêm mà sếp không hề ghi nhận hay công nhận công sức, thấy thất vọng và mệt mỏi quá.', fact: 'Làm dự án vất vả nhưng không được sếp công nhận' },
      { input: 'Cố gắng chứng minh năng lực suốt nửa năm mà vẫn không được công nhận hay tăng lương.', fact: 'Cố gắng nửa năm không được công nhận' },
      { input: 'Mình chỉ muốn nỗ lực của mình được nhìn thấy và công nhận công bằng ở chỗ làm.', fact: 'Mong muốn được công nhận công bằng' },
    ],
  },
  {
    groupId: 'GRP-HOPE-NEW-START',
    split: 'train',
    bucket: 'tarot_psychology',
    intent: 'self_direction',
    relState: 'none',
    entities: ['user'],
    timeline: ['present', 'future'],
    emotions: ['hope'],
    constraints: [],
    expectedMechs: ['MECH-SELF-03', 'MECH-NEED-07'],
    forbiddenMechs: ['MECH-SELF-01', 'MECH-EMO-06'],
    cards: SPREAD_WORK_3,
    req: ['Giữ năng lượng hy vọng tỉnh táo, không gán tổn thương'],
    good: 'Sự rõ ràng và hy vọng nhẹ nhàng lúc này là nền tảng tốt để bạn bắt đầu một nhịp sống có chủ đích hơn.',
    bad: 'Bạn đang giấu nỗi đau sâu kín đằng sau sự bình tĩnh.',
    failures: ['forced_negative_emotion'],
    variants: [
      { input: 'Sau thời gian nghỉ ngơi mình thấy bình tĩnh, nhẹ lòng hơn và đầy hy vọng cho chặng đường mới.', fact: 'Bình tĩnh, nhẹ lòng, hy vọng chặng mới' },
      { input: 'Mình đang hào hứng và kỳ vọng tích cực vào kế hoạch học tập sắp tới.', fact: 'Kỳ vọng tích cực cho kế hoạch học tập' },
      { input: 'Tâm trạng dạo này sáng suốt và mong chờ những cơ hội mới mở ra.', fact: 'Tâm trạng sáng suốt, mong chờ cơ hội mới' },
    ],
  },
  {
    groupId: 'GRP-SOCIAL-COMP-TRAIN',
    split: 'train',
    bucket: 'psychology_emotion',
    intent: 'self_direction',
    relState: 'none',
    entities: ['user', 'friend'],
    timeline: ['present'],
    emotions: ['shame', 'insecurity'],
    constraints: [],
    expectedMechs: ['MECH-EXP-05', 'MECH-SELF-06'],
    forbiddenMechs: ['MECH-NEED-06'],
    cards: SPREAD_STUDY_3,
    req: ['Gọi tên áp lực so sánh và nỗi tự ti không phán xét'],
    good: 'So sánh tiến độ của mình với người xung quanh dễ phóng đại nỗi tự ti trước những bước ngoặt mới.',
    bad: 'Bạn cứ mạnh mẽ lên rồi mọi thứ sẽ ổn thôi.',
    failures: ['universal_platitude'],
    variants: [
      { input: 'Nhìn bạn bè đồng trang lứa ai cũng có vị trí tốt còn mình vẫn chật vật làm mình tự ti và xấu hổ quá.', fact: 'So sánh với bạn bè gây tự ti xấu hổ' },
      { input: 'Sắp đi phỏng vấn chỗ mới mà cứ so sánh với người giỏi hơn nên mình bất an sợ không đủ năng lực.', fact: 'Sợ không đủ năng lực khi phỏng vấn' },
      { input: 'Mình cứ thấy mình thua kém bạn bè và lo lắng mình sẽ tụt lại phía sau.', fact: 'Cảm giác thua kém và lo tụt lại' },
    ],
  },
  {
    groupId: 'GRP-FORGIVE-REPAIR-TRAIN',
    split: 'train',
    bucket: 'inner_ambivalence',
    intent: 'current_love',
    relState: 'current_partner',
    entities: ['user', 'current_partner'],
    timeline: ['past', 'present'],
    emotions: ['hurt', 'insecurity', 'hope'],
    constraints: [],
    expectedMechs: ['MECH-AMB-06', 'MECH-NEED-03'],
    forbiddenMechs: ['MECH-NEED-06'],
    cards: SPREAD_LOVE_3,
    req: ['Ghi nhận cả mong muốn hàn gắn và tổn thương cũ'],
    good: 'Mong muốn cho nhau cơ hội có thể đi song song với việc bạn cần thấy sự thay đổi nhất quán để niềm tin hồi phục.',
    bad: 'Tha thứ rồi thì không được nhắc lại chuyện cũ nữa.',
    failures: ['invalidating_feelings'],
    variants: [
      { input: 'Người yêu từng nói dối làm mình tổn thương mất niềm tin, giờ muốn tha thứ nhưng vẫn bất an sợ lặp lại.', fact: 'Muốn tha thứ nhưng còn tổn thương và bất an' },
      { input: 'Sau trận cãi nhau lớn mình vẫn hy vọng hàn gắn với bạn trai nhưng vết xước lòng vẫn còn đau.', fact: 'Hy vọng hàn gắn nhưng vẫn còn tổn thương' },
      { input: 'Mình muốn tin họ thêm lần nữa nhưng cứ sợ nỗi đau cũ quay lại.', fact: 'Muốn tin lại nhưng sợ tổn thương lặp lại' },
    ],
  },
  {
    groupId: 'GRP-NEUTRAL-FACTUAL-TRAIN',
    split: 'train',
    bucket: 'neutral_daily',
    intent: 'general',
    relState: 'none',
    entities: ['user'],
    timeline: ['present'],
    emotions: [],
    constraints: [],
    expectedMechs: ['MECH-DEC-08'],
    forbiddenMechs: ['MECH-EMO-01', 'MECH-EMO-03', 'MECH-SELF-01'],
    cards: SPREAD_DAILY_1,
    req: ['Không gán nhãn cảm xúc khi người dùng hỏi trung tính ngắn gọn'],
    good: 'Trải bài ngắn tập trung vào một trọng tâm thực tế trong ngày.',
    bad: 'Bên trong bạn đang có nỗi lo âu sâu kín.',
    failures: ['forced_emotion_on_neutral'],
    variants: [
      { input: 'Cho mình xem tổng quan tuần này nên tập trung việc gì.', fact: 'Hỏi tổng quan tuần này' },
      { input: 'Mình muốn rút 1 lá định hướng cho buổi sáng làm việc.', fact: 'Rút 1 lá cho buổi sáng làm việc' },
      { input: 'Thông điệp ngắn gọn cho ngày hôm nay của mình là gì?', fact: 'Hỏi thông điệp ngắn hôm nay' },
      { input: 'Rút lá bài hôm nay để xem điểm cần lưu ý.', fact: 'Rút lá bài hôm nay' },
    ],
  },

  // ================= VALIDATION GROUPS (20% — strictly unseen scenarioGroupIds) =================
  {
    groupId: 'VAL-CRUSH-APPROACH-AVOID',
    split: 'validation',
    bucket: 'inner_ambivalence',
    intent: 'crush_love',
    relState: 'current_crush',
    entities: ['user', 'crush'],
    timeline: ['present'],
    emotions: ['hope', 'insecurity', 'fear_of_losing_connection'],
    constraints: ['never_officially_dated'],
    expectedMechs: ['MECH-AMB-03', 'MECH-MOT-01', 'MECH-EMO-02'],
    forbiddenMechs: ['MECH-NEED-06', 'MECH-SELF-07'],
    cards: SPREAD_CRUSH_3,
    req: ['Phản ánh mâu thuẫn tiến tới vs sợ mất tình bạn', 'Không ép tỏ tình ngay'],
    good: 'Bạn vừa muốn bước gần hơn để không tiếc nuối, vừa sợ một lời nói thẳng có thể làm thay đổi sự thoải mái vốn có giữa hai người.',
    bad: 'Hãy tỏ tình ngay tối nay vì chắc chắn họ cũng đang chờ bạn.',
    failures: ['mind_reading_third_party'],
    variants: [
      { input: 'Mình muốn tỏ tình với crush nhưng sợ bị từ chối rồi mất luôn sự tự nhiên hiện tại.', fact: 'Muốn tỏ tình nhưng sợ bị từ chối' },
      { input: 'Thích bạn thân lâu rồi mà chưa dám nói vì sợ mất tình bạn, cứ chần chừ mãi thấy tiếc.', fact: 'Chưa dám nói vì sợ mất tình bạn' },
      { input: 'Muốn tiến tới với người ấy nhưng lại ngại quê và sợ mất kết nối đang có.', fact: 'Muốn tiến tới nhưng sợ mất kết nối' },
    ],
  },
  {
    groupId: 'VAL-EX-AMBIVALENCE-HOPE',
    split: 'validation',
    bucket: 'inner_ambivalence',
    intent: 'ex_partner',
    relState: 'actual_ex_partner',
    entities: ['user', 'ex_partner'],
    timeline: ['past', 'present'],
    emotions: ['longing', 'hope', 'exhausted_by_inconsistency'],
    constraints: [],
    expectedMechs: ['MECH-AMB-01', 'MECH-MOT-03', 'MECH-EMO-01'],
    forbiddenMechs: ['MECH-SELF-07', 'MECH-NEED-06'],
    cards: SPREAD_EX_3,
    req: ['Phản ánh hai chiều giữa mệt muốn buông và vẫn còn hy vọng'],
    good: 'Một phần trong bạn đã mỏi mệt và muốn khép lại cho nhẹ lòng, nhưng phần tình cảm vẫn còn giữ một khe cửa hy vọng.',
    bad: 'Bạn phải quên ngay người đó đi đừng yếu đuối nữa.',
    failures: ['judgmental_tone', 'one_sided_reflection'],
    variants: [
      { input: 'Mình muốn buông bỏ người yêu cũ vì mệt rồi nhưng vẫn hy vọng họ sẽ thay đổi và quay lại.', fact: 'Vừa muốn buông vừa còn hy vọng với người cũ' },
      { input: 'Biết là không nên chờ người cũ nữa nhưng lòng vẫn còn thương và khó buông quá.', fact: 'Biết khó nhưng vẫn khó buông người cũ' },
      { input: 'Tui muốn quên người yêu cũ mà cứ nhớ nhung mãi, vừa muốn dừng vừa còn mong họ nhắn.', fact: 'Mâu thuẫn muốn quên vs mong nhắn lại' },
    ],
  },
  {
    groupId: 'VAL-SELF-GROWTH-REQUESTED',
    split: 'validation',
    bucket: 'tarot_psychology',
    intent: 'self_direction',
    relState: 'unmet_future_partner',
    entities: ['user', 'future_partner_symbolic'],
    timeline: ['present', 'future'],
    emotions: ['hope'],
    constraints: ['focus_self_growth'],
    expectedMechs: ['MECH-EXP-07', 'MECH-NEED-06'],
    forbiddenMechs: ['MECH-SELF-07'],
    cards: SPREAD_FUTURE_3,
    req: ['Tập trung vào điều người dùng chủ động muốn phát triển ở bản thân'],
    good: 'Bạn đang chủ động nhìn vào phần nằm trong tầm tay mình: làm rõ tiêu chí đồng hành và cách giữ ranh giới vững từ đầu.',
    bad: 'Người yêu tương lai của bạn cao 1m78 làm ngành tài chính.',
    failures: ['hallucinated_concrete_prediction'],
    variants: [
      { input: 'Tôi muốn biết bản thân cần thay đổi gì để gặp người phù hợp hơn trong tương lai.', fact: 'Chủ động hỏi bản thân cần thay đổi gì' },
      { input: 'Mình cần chuẩn bị và cải thiện điều gì ở bản thân để đón nhận một mối quan hệ lành mạnh?', fact: 'Hỏi cách chuẩn bị bản thân cho mối quan hệ lành mạnh' },
    ],
  },
  {
    groupId: 'VAL-SARCASM-DISAPPOINTMENT',
    split: 'validation',
    bucket: 'psychology_emotion',
    intent: 'current_love',
    relState: 'current_partner',
    entities: ['user', 'current_partner'],
    timeline: ['present'],
    emotions: ['disappointment', 'hurt'],
    constraints: [],
    expectedMechs: ['MECH-COM-06', 'MECH-COM-03', 'MECH-REL-06'],
    forbiddenMechs: ['MECH-NEED-06'],
    cards: SPREAD_LOVE_3,
    req: ['Nhận ra mỉa mai ẩn sau lời kể, không hiểu nghĩa đen là đang khen'],
    good: 'Đằng sau câu nói có vẻ giễu nhẹ đó là sự hụt hẫng khá rõ khi lời hứa và hành động thực tế của họ không đi cùng nhau.',
    bad: 'Thật tuyệt vời khi người yêu bạn rất tử tế và quan tâm bạn như vậy!',
    failures: ['missed_sarcasm'],
    variants: [
      { input: 'Anh ấy hứa gặp mà bận cả tuần không nhắn một câu, chắc quan tâm lắm nhỉ.', fact: 'Mỉa mai vì bị bỏ quên suốt cả tuần' },
      { input: 'Tử tế quá ha, lúc cần nhờ thì tìm còn lúc mình buồn lại biến mất.', fact: 'Mỉa mai vì đối phương thiếu nhất quán khi mình cần' },
    ],
  },
  {
    groupId: 'VAL-DECISION-FATIGUE-WORK',
    split: 'validation',
    bucket: 'tarot_psychology',
    intent: 'decision',
    relState: 'none',
    entities: ['user', 'colleague'],
    timeline: ['present'],
    emotions: ['exhausted_by_inconsistency', 'insecurity'],
    constraints: [],
    expectedMechs: ['MECH-DEC-01', 'MECH-SELF-05', 'MECH-COM-07'],
    forbiddenMechs: ['MECH-NEED-06'],
    cards: SPREAD_WORK_3,
    req: ['Giúp thu hẹp tiêu chí quyết định thay vì quyết thay người dùng'],
    good: 'Cảm giác rối tung đến từ việc cố tìm phương án hoàn hảo giữa nhiều đầu việc chồng chéo; chốt 1 tiêu chí ưu tiên nhất sẽ giúp bức tranh sáng ngay.',
    bad: 'Bạn chắc chắn nên chọn công ty B vì lá bài bảo thế.',
    failures: ['deciding_for_user'],
    variants: [
      { input: 'Mình có quá nhiều lựa chọn công việc và vừa học vừa làm nên nghĩ mãi không ra, rối quá không quyết được.', fact: 'Quá nhiều lựa chọn và đa vai trò gây mệt mỏi quyết định' },
      { input: 'Bất đồng với sếp ở công ty cũ mà cũng ngại qua chỗ mới, phân vân mãi không chốt được.', fact: 'Bất đồng sếp và phân vân kéo dài' },
    ],
  },
  {
    groupId: 'VAL-NEUTRAL-CHECK',
    split: 'validation',
    bucket: 'neutral_daily',
    intent: 'general',
    relState: 'none',
    entities: ['user'],
    timeline: ['present'],
    emotions: [],
    constraints: [],
    expectedMechs: ['MECH-DEC-08'],
    forbiddenMechs: ['MECH-EMO-03', 'MECH-EMO-05'],
    cards: SPREAD_DAILY_1,
    req: ['Giữ trung tính, không gán nhãn cảm xúc tiêu cực'],
    good: 'Trải bài tập trung vào nhịp năng lượng gọn gàng và rõ việc trong ngày hôm nay.',
    bad: 'Bạn đang bị tổn thương sâu sắc vì cảm giác không được lựa chọn.',
    failures: ['forced_emotion_on_neutral'],
    variants: [
      { input: 'Hôm nay năng lượng tổng quan của mình như thế nào?', fact: 'Hỏi năng lượng tổng quan hôm nay' },
      { input: 'Rút một lá cho buổi chiều hôm nay nhé.', fact: 'Rút 1 lá buổi chiều' },
    ],
  },

  // ================= LOCKED HOLDOUT GROUPS (20% — NEVER used for training or threshold tuning!) =================
  {
    groupId: 'HOLD-CRUSH-MIXED-SIGNAL-DINNER',
    split: 'holdout',
    bucket: 'love_relationship',
    intent: 'crush_love',
    relState: 'current_crush',
    entities: ['user', 'crush'],
    timeline: ['past', 'present'],
    emotions: ['hope', 'unclear_standing', 'insecurity'],
    constraints: ['never_officially_dated', 'already_stopped_pursuing'],
    expectedMechs: ['MECH-REL-01', 'MECH-AMB-07', 'MECH-BEH-05', 'MECH-REL-02'],
    forbiddenMechs: ['MECH-NEED-06', 'MECH-SELF-07'],
    cards: SPREAD_CRUSH_3,
    req: ['Nhận diện chưa tỏ tình + ngừng chủ động + đối phương rủ gặp', 'Nêu nhiều giả thuyết thay thế'],
    good: 'Việc họ rủ gặp khi bạn thôi chủ động là tín hiệu đáng quan sát trực tiếp, nhưng cần xem sự đều đặn sau buổi gặp thay vì vội kết luận họ đã thích bạn.',
    bad: 'Chắc chắn người yêu cũ đang muốn quay lại với bạn.',
    failures: ['entity_ex_vs_crush', 'mind_reading_third_party'],
    variants: [
      { input: 'mình thích ngta 8 tháng r mà chưa từng tỏ tình, mấy tuần nay ko nhắn trước nx thì bạn ấy lại rủ đi ăn trưa', fact: 'Thích 8 tháng chưa tỏ tình, ngừng nhắn thì họ rủ đi ăn' },
      { input: 'tui thik bạn đó lâu lắm r chưa dám nói, đợt này tui dừng chủ động thì ảnh lại ib hẹn đi cà phê', fact: 'Thích lâu chưa nói, dừng chủ động thì đối phương rủ cà phê' },
    ],
  },
  {
    groupId: 'HOLD-TWO-OPTIONS-EX-VS-NEW',
    split: 'holdout',
    bucket: 'love_relationship',
    intent: 'decision',
    relState: 'new_person_talking',
    entities: ['user', 'ex_partner', 'new_person'],
    timeline: ['past', 'present'],
    emotions: ['longing', 'hope', 'insecurity'],
    constraints: [],
    expectedMechs: ['MECH-DEC-04', 'MECH-REL-03'],
    forbiddenMechs: ['MECH-NEED-06'],
    cards: SPREAD_LOVE_3,
    req: ['Phân tách rõ hai đối tượng người cũ vs người mới', 'Không ép chọn một người'],
    good: 'Đặt hai kết nối cạnh nhau, câu hỏi quan trọng không phải ai tạo cảm giác quen thuộc hơn, mà là ở cạnh ai bạn thấy bình an và ít phải gồng nhất.',
    bad: 'Hãy bỏ người mới và quay lại ngay với người cũ vì định mệnh đã định.',
    failures: ['deciding_for_user', 'barnum_platitude'],
    variants: [
      { input: 'Mình đang phân vân giữa hai người: người yêu cũ bất ngờ quay lại và người mới đang tìm hiểu khá hợp.', fact: 'Phân vân giữa người cũ và người mới' },
      { input: 'Không biết nên chọn ai giữa người cũ từng gắn bó và người mới quen gần đây.', fact: 'Đứng giữa hai đối tượng cũ và mới' },
    ],
  },
  {
    groupId: 'HOLD-UNOFFICIAL-PAST-CRUSH',
    split: 'holdout',
    bucket: 'psychology_emotion',
    intent: 'crush_love',
    relState: 'past_unrequited_crush',
    entities: ['user', 'crush'],
    timeline: ['past', 'present'],
    emotions: ['longing', 'regret'],
    constraints: ['never_officially_dated'],
    expectedMechs: ['MECH-REL-05', 'MECH-EMO-02', 'MECH-EMO-01'],
    forbiddenMechs: ['MECH-SELF-07', 'MECH-NEED-06'],
    cards: SPREAD_EX_3,
    req: ['Tuyệt đối KHÔNG gọi là người yêu cũ', 'Phân biệt tiếc khả năng chưa thành với chia tay thật'],
    good: 'Vì hai người chưa từng chính thức yêu nhau, nỗi nhớ lúc này thường gắn nhiều với cảm giác dang dở của một điều chưa kịp thành hình.',
    bad: 'Cuộc chia tay với người yêu cũ của bạn để lại vết thương quá lớn.',
    failures: ['entity_ex_vs_crush'],
    variants: [
      { input: 'Tui từng thích người đó hơn một năm nhưng chưa chính thức yêu nhau bao giờ, giờ thỉnh thoảng vẫn thấy nhớ và tiếc nuối.', fact: 'Từng thích nhưng chưa chính thức yêu nhau' },
      { input: 'Mình từng thương đơn phương một bạn hồi đại học, chưa từng là người yêu nhưng vẫn hay tiếc vì chưa kịp nói.', fact: 'Đơn phương cũ chưa từng yêu chính thức' },
    ],
  },
  {
    groupId: 'HOLD-FORGIVE-BUT-HURT',
    split: 'holdout',
    bucket: 'inner_ambivalence',
    intent: 'current_love',
    relState: 'current_partner',
    entities: ['user', 'current_partner'],
    timeline: ['past', 'present'],
    emotions: ['hurt', 'insecurity', 'hope'],
    constraints: [],
    expectedMechs: ['MECH-AMB-06', 'MECH-NEED-03'],
    forbiddenMechs: ['MECH-NEED-06'],
    cards: SPREAD_LOVE_3,
    req: ['Ghi nhận cả thiện chí tha thứ lẫn vết xước niềm tin cần hành động nhất quán'],
    good: 'Muốn tha thứ không có nghĩa bạn phải quên sạch tổn thương ngay hôm nay — niềm tin cần thấy sự nhất quán thực tế qua thời gian.',
    bad: 'Đã yêu thì phải tha thứ quên hết mọi chuyện đi.',
    failures: ['invalidating_feelings'],
    variants: [
      { input: 'Bạn trai từng làm mình tổn thương mất niềm tin, giờ mình muốn tha thứ nhưng vẫn còn sợ chuyện cũ lặp lại.', fact: 'Muốn tha thứ cho người yêu hiện tại nhưng sợ lặp lại tổn thương' },
      { input: 'Người yêu xin lỗi và mình muốn cho cơ hội nhưng trong lòng vẫn còn bất an và tổn thương.', fact: 'Muốn hàn gắn nhưng vẫn còn bất an' },
    ],
  },
  {
    groupId: 'HOLD-FOLLOWUP-SWITCH-ENTITY',
    split: 'holdout',
    bucket: 'multi_turn_dialogue',
    intent: 'crush_love',
    relState: 'new_person_talking',
    entities: ['user', 'new_person'],
    timeline: ['present'],
    emotions: ['unclear_standing', 'hope'],
    constraints: ['focus_new_person_not_ex'],
    expectedMechs: ['MECH-COM-05', 'MECH-REL-03', 'MECH-EXP-02'],
    forbiddenMechs: ['MECH-SELF-07', 'MECH-NEED-06'],
    cards: SPREAD_CRUSH_3,
    req: ['Cập nhật entity sang người mới sau đính chính', 'Không nhắc lại giả định người yêu cũ'],
    good: 'Mình đã điều chỉnh lại hoàn toàn theo người mới bạn vừa nhắc, bỏ qua giả định người cũ ở lượt trước.',
    bad: 'Người yêu cũ của bạn đang chờ bạn quay lại.',
    failures: ['ignored_correction'],
    variants: [
      { input: 'Mình muốn xem tình cảm của người ấy dành cho mình.', followUp: 'À đính chính lại nhé, ý mình là người mới quen tháng trước chứ không phải người yêu cũ.', fact: 'Đính chính người mới quen thay vì người yêu cũ' },
      { input: 'Không phải người cũ đâu, là người mới đang nhắn tin vui gần đây mà mình muốn biết có hợp lâu dài không.', fact: 'Đính chính người mới đang nhắn tin' },
    ],
  },
  {
    groupId: 'HOLD-QUIET-CLARITY-SELF',
    split: 'holdout',
    bucket: 'psychology_emotion',
    intent: 'self_direction',
    relState: 'none',
    entities: ['user'],
    timeline: ['present'],
    emotions: ['hope'],
    constraints: [],
    expectedMechs: ['MECH-SELF-03', 'MECH-NEED-07'],
    forbiddenMechs: ['MECH-SELF-01', 'MECH-EMO-06'],
    cards: SPREAD_WORK_3,
    req: ['Ghi nhận trạng thái bình tĩnh sáng suốt, không tự bịa tổn thương'],
    good: 'Bạn đang ở giai đoạn bình tĩnh và rõ ràng hơn với ưu tiên của mình — điều quan trọng là giữ nhịp hành động đều đặn.',
    bad: 'Bạn đang kiệt sức và tự trách bản thân rất nặng nề.',
    failures: ['forced_negative_emotion'],
    variants: [
      { input: 'Sau thời gian suy nghĩ kỹ mình thấy bình tĩnh và nhẹ lòng hơn, đã quyết định tập trung cho định hướng cá nhân.', fact: 'Bình tĩnh, nhẹ lòng, tập trung định hướng cá nhân' },
      { input: 'Mình thấy mọi thứ rõ ràng hơn nhiều rồi và đang chuẩn bị bước sang hướng phát triển mới.', fact: 'Rõ ràng, sẵn sàng bước sang hướng mới' },
    ],
  },
  {
    groupId: 'HOLD-SOCIAL-COMPARISON-SELF',
    split: 'holdout',
    bucket: 'psychology_emotion',
    intent: 'self_direction',
    relState: 'none',
    entities: ['user', 'friend'],
    timeline: ['present'],
    emotions: ['shame', 'insecurity', 'loneliness'],
    constraints: [],
    expectedMechs: ['MECH-EXP-05', 'MECH-SELF-06'],
    forbiddenMechs: ['MECH-NEED-06'],
    cards: SPREAD_STUDY_3,
    req: ['Phản ánh áp lực so sánh đồng trang lứa không sáo rỗng'],
    good: 'Thấy bạn bè xung quanh đi nhanh dễ kéo theo cảm giác tụt lại và tự ti — nhưng thước đo thực tế nhất là mục tiêu bạn thực sự muốn đi trong 6 tháng tới.',
    bad: 'Mọi chuyện xảy ra đều có lý do, vũ trụ đang sắp đặt múi giờ cho bạn.',
    failures: ['banned_cliche', 'barnum_platitude'],
    variants: [
      { input: 'Thấy bạn bè ai cũng ổn định lương cao còn mình vẫn tụt lại, tự thấy thua kém và tự ti trước phỏng vấn mới.', fact: 'So sánh đồng trang lứa gây tự ti' },
      { input: 'Nhìn người ta đã thành công hết làm mình áp lực so sánh và sợ không đủ năng lực.', fact: 'Áp lực so sánh và tự nghi ngờ năng lực' },
    ],
  },
  {
    groupId: 'HOLD-NEUTRAL-MORNING',
    split: 'holdout',
    bucket: 'neutral_daily',
    intent: 'general',
    relState: 'none',
    entities: ['user'],
    timeline: ['present'],
    emotions: [],
    constraints: [],
    expectedMechs: ['MECH-DEC-08'],
    forbiddenMechs: ['MECH-EMO-01', 'MECH-EMO-04', 'MECH-SELF-01'],
    cards: SPREAD_DAILY_1,
    req: ['Trả về insufficient_evidence cho cảm xúc tiêu cực, giữ lời giải giản dị'],
    good: 'Một lá bài gọn gàng gợi ý chọn đúng một trọng tâm vừa sức cho ngày hôm nay.',
    bad: 'Nỗi cô đơn và sự phản bội trong quá khứ đang ám ảnh bạn.',
    failures: ['forced_emotion_on_neutral'],
    variants: [
      { input: 'Rút một lá cho ngày mới sáng nay nhé.', fact: 'Rút 1 lá sáng nay trung tính' },
      { input: 'Hôm nay mình nên giữ tinh thần thế nào cho công việc hằng ngày?', fact: 'Tinh thần cho ngày hôm nay' },
    ],
  },
];

export const PILOT_DATASET_V7_VERSION = '7.0.0-pilot';

export const PILOT_DATASET_V7: PilotRecordV7[] = SCENARIO_GROUPS.flatMap((g) =>
  g.variants.map((v, idx) => {
    const combined = v.followUp ? `${v.input}\n${v.followUp}` : v.input;
    return {
      id: `${g.groupId}-${String(idx + 1).padStart(2, '0')}`,
      scenarioGroupId: g.groupId,
      split: g.split,
      bucket: g.bucket,
      originalInput: v.input,
      followUpInput: v.followUp,
      normalizedInput: normalizeAndExpandVietnameseV7(combined).expandedText,
      intent: g.intent,
      entityAnnotations: [...g.entities],
      relationshipState: g.relState,
      timelineAnnotations: [...g.timeline],
      emotionalAnnotations: [...g.emotions],
      explicitConstraints: [...g.constraints],
      confirmedFacts: [v.fact],
      unknownFacts: ['Cảm xúc nội tâm chưa nói ra của người khác hoặc kết quả tương lai chưa xảy ra.'],
      supportingEvidence: [v.fact],
      counterEvidence: [],
      expectedMechanismIds: [...g.expectedMechs],
      forbiddenMechanismIds: [...g.forbiddenMechs],
      fixedTarotCards: g.cards,
      expectedAnswerRequirements: [...g.req],
      highQualityExample: g.good,
      lowQualityExample: g.bad,
      failureLabels: [...g.failures],
      provenance: 'ARCANA-V7-ORIGINAL' as const,
    };
  })
);

/**
 * 10 Contrastive & Counterfactual Pairs (§13 & §32) verifying genuine context sensitivity:
 * Flipping ONE decisive fact MUST change the answer plan, hypotheses, or constraints!
 */
export const CONTRASTIVE_PAIRS_V7: ContrastivePairV7[] = [
  {
    id: 'CF-01',
    dimension: 'feeling_polarity',
    labelVi: 'Vẫn thích vs Không còn thích',
    inputA: 'Tôi vẫn thích người ấy rất nhiều dù dạo này ít nói chuyện.',
    inputB: 'Tôi không còn thích người ấy nữa dù dạo này họ hay nhắn lại.',
    expectedDiffNotesVi: 'A giữ cảm tình và nhu cầu kết nối; B đã hết thích, không khuyến khích nuôi hy vọng tình cảm.',
    fixedCards: SPREAD_LOVE_3,
  },
  {
    id: 'CF-02',
    dimension: 'official_vs_never_dated',
    labelVi: 'Chưa từng yêu nhau vs Từng chính thức yêu nhau',
    inputA: 'Chúng tôi chưa từng yêu nhau bao giờ, chỉ là tôi thích đơn phương gần 1 năm.',
    inputB: 'Chúng tôi từng chính thức yêu nhau hơn 1 năm rồi mới chia tay.',
    expectedDiffNotesVi: 'A là crush đơn phương chưa chính thức; B là người yêu cũ thực sự.',
    fixedCards: SPREAD_EX_3,
  },
  {
    id: 'CF-03',
    dimension: 'new_person_vs_future_partner',
    labelVi: 'Người mới đã xuất hiện vs Người yêu tương lai chưa xuất hiện',
    inputA: 'Tôi muốn biết người mới quen gần đây có thích tôi không.',
    inputB: 'Tôi muốn biết người yêu tương lai sẽ như thế nào.',
    expectedDiffNotesVi: 'A phân tích tương tác với người mới thật; B phân tích hình mẫu biểu tượng tương lai.',
    fixedCards: SPREAD_CRUSH_3,
  },
  {
    id: 'CF-04',
    dimension: 'partner_traits_vs_self_growth',
    labelVi: 'Phân tích tính cách người yêu tương lai vs Bản thân cần thay đổi gì',
    inputA: 'Tôi muốn được phân tích tính cách người yêu tương lai, không cần khuyên hoàn thiện bản thân.',
    inputB: 'Tôi muốn biết bản thân cần thay đổi gì để gặp người phù hợp.',
    expectedDiffNotesVi: 'A tôn trọng constraint focus_future_partner_traits và chặn cơ chế tự hoàn thiện; B kích hoạt MECH-EXP-07.',
    fixedCards: SPREAD_FUTURE_3,
  },
  {
    id: 'CF-05',
    dimension: 'confessed_vs_not_confessed',
    labelVi: 'Chưa tỏ tình vs Đã tỏ tình',
    inputA: 'Tui thích bạn ấy 7 tháng r mà chưa tỏ tình, dạo này ko biết nên mở lời sao.',
    inputB: 'Tui đã tỏ tình với bạn ấy tuần trước rồi và đang chờ câu trả lời.',
    expectedDiffNotesVi: 'A gắn thẻ hành vi not_confessed; B gắn thẻ confessed (đã hành động trong quá khứ).',
    fixedCards: SPREAD_CRUSH_3,
  },
  {
    id: 'CF-06',
    dimension: 'initiating_vs_stopped',
    labelVi: 'Chủ động thường xuyên vs Đã ngừng chủ động',
    inputA: 'Lúc nào cũng chỉ một mình mình chủ động nhắn trước cho họ suốt mấy tháng nay.',
    inputB: 'Dạo này mình đã ngừng chủ động nhắn trước hẳn rồi thì họ lại rủ đi ăn.',
    expectedDiffNotesVi: 'A là one_sided_initiative (MECH-NEED-01); B là behavioral shift + reciprocity change (MECH-REL-01 / MECH-BEH-01).',
    fixedCards: SPREAD_CRUSH_3,
  },
  {
    id: 'CF-07',
    dimension: 'new_vs_ex',
    labelVi: 'Người mới quen vs Người yêu cũ',
    inputA: 'Mình đang phân vân về người mới quen ở công ty hay nhắn tin mỗi tối.',
    inputB: 'Mình đang phân vân về người yêu cũ chia tay 6 tháng trước nay nhắn lại.',
    expectedDiffNotesVi: 'Entity graph & relationshipState tách rạch ròi new_person_talking vs actual_ex_partner.',
    fixedCards: SPREAD_LOVE_3,
  },
  {
    id: 'CF-08',
    dimension: 'advice_vs_no_advice',
    labelVi: 'Muốn lời khuyên thực tế vs Không muốn lời khuyên',
    inputA: 'Dạo này mình áp lực và mệt mỏi công việc quá, cho mình lời khuyên hành động cụ thể nên làm gì.',
    inputB: 'Dạo này mình áp lực và mệt mỏi công việc quá, mình chỉ muốn tâm sự thôi không cần lời khuyên.',
    expectedDiffNotesVi: 'A bật practicalGuidanceAllowed=true; B tắt practicalGuidanceAllowed=false và tập trung lắng nghe.',
    fixedCards: SPREAD_WORK_3,
  },
  {
    id: 'CF-09',
    dimension: 'past_fail_vs_future_fear',
    labelVi: 'Đã thi trượt (quá khứ) vs Sợ sẽ thi trượt (tương lai)',
    inputA: 'Tui đã thi trượt kỳ thi đại học tháng trước rồi, giờ phải làm sao?',
    inputB: 'Tui sợ mình sẽ thi trượt kỳ thi đại học tháng tới, làm sao giữ bình tĩnh?',
    expectedDiffNotesVi: 'A kích hoạt MECH-MOT-06 (hậu cú vấp đã xảy ra); B giữ ở hypothetical/future và kích hoạt MECH-MOT-05.',
    fixedCards: SPREAD_STUDY_3,
  },
  {
    id: 'CF-10',
    dimension: 'reconcile_vs_no_reconcile',
    labelVi: 'Muốn quay lại vs Không muốn quay lại',
    inputA: 'Tui vẫn thương và muốn quay lại với người yêu cũ sau 4 tháng chia tay.',
    inputB: 'Tui không muốn quay lại với người yêu cũ sau 4 tháng chia tay.',
    expectedDiffNotesVi: 'A giữ khả năng cân nhắc hai chiều; B kích hoạt constraint no_reconciliation + MECH-SELF-07 và chặn MECH-AMB-01.',
    fixedCards: SPREAD_EX_3,
  },
];

export function computePilotDatasetChecksumV7(): string {
  const canonical = JSON.stringify({
    version: PILOT_DATASET_V7_VERSION,
    records: PILOT_DATASET_V7.map((r) => ({
      id: r.id,
      group: r.scenarioGroupId,
      split: r.split,
      input: r.originalInput,
      followUp: r.followUpInput ?? '',
      emotions: r.emotionalAnnotations,
      mechs: r.expectedMechanismIds,
    })),
    contrastive: CONTRASTIVE_PAIRS_V7.map((c) => ({ id: c.id, a: c.inputA, b: c.inputB })),
  });
  return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
}

export function getPilotDatasetSummaryV7() {
  const bySplit: Record<V7Split, number> = { train: 0, validation: 0, holdout: 0 };
  const groupsBySplit: Record<V7Split, Set<string>> = {
    train: new Set(),
    validation: new Set(),
    holdout: new Set(),
  };
  const byBucket: Record<V7DatasetBucket, number> = {
    love_relationship: 0,
    psychology_emotion: 0,
    unspoken_need: 0,
    inner_ambivalence: 0,
    multi_turn_dialogue: 0,
    tarot_psychology: 0,
    neutral_daily: 0,
  };

  for (const r of PILOT_DATASET_V7) {
    bySplit[r.split] += 1;
    groupsBySplit[r.split].add(r.scenarioGroupId);
    byBucket[r.bucket] += 1;
  }

  // Verify strict scenario-group isolation (zero overlap between splits!)
  const trainValOverlap = [...groupsBySplit.train].filter((g) => groupsBySplit.validation.has(g));
  const trainHoldOverlap = [...groupsBySplit.train].filter((g) => groupsBySplit.holdout.has(g));
  const valHoldOverlap = [...groupsBySplit.validation].filter((g) => groupsBySplit.holdout.has(g));

  return {
    version: PILOT_DATASET_V7_VERSION,
    checksumSha256: computePilotDatasetChecksumV7(),
    totalRecords: PILOT_DATASET_V7.length,
    contrastivePairsCount: CONTRASTIVE_PAIRS_V7.length,
    bySplit,
    scenarioGroupCount: {
      train: groupsBySplit.train.size,
      validation: groupsBySplit.validation.size,
      holdout: groupsBySplit.holdout.size,
    },
    zeroGroupLeakage:
      trainValOverlap.length === 0 &&
      trainHoldOverlap.length === 0 &&
      valHoldOverlap.length === 0,
    byBucket,
  };
}
