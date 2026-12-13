import { TAROT_DECK, TAROT_DECK_MAP } from '../../src/shared/deck';
import type {
  CardOrientation,
  IntentCategory4,
  RelationshipEntityState,
  SpreadType,
} from '../../src/shared/types';

export type DerivedKnowledgeCategoryV5 =
  | 'new_person_getting_to_know'
  | 'unofficial_relationship'
  | 'unrequited_love'
  | 'future_partner'
  | 'affection_vs_attention'
  | 'decision_conflict'
  | 'study'
  | 'family'
  | 'friendship'
  | 'career'
  | 'personal_direction'
  | 'self_awareness'
  | 'multi_entity_queries'
  | 'conversation_corrections'
  | 'multi_timeline_queries'
  | 'negation_and_counterfactual';

export interface DerivedKnowledgeRecordV5 {
  id: string;
  sourceType: 'derived_v5_gap_fill' | 'derived_v5_cross_card' | 'derived_v5_vietnamese_context';
  category: DerivedKnowledgeCategoryV5;
  cardIds: string[];
  orientation: CardOrientation | 'mixed';
  spreadCompatibility: SpreadType[];
  intent: IntentCategory4;
  relationshipState: RelationshipEntityState;
  coreProposition: string;
  requiredFacts: string[];
  excludedContexts: string[];
  counterEvidence: string[];
  epistemicLimitations: string;
  recommendedExpression: string;
  provenance: {
    layer: 'derived-v5';
    sourceVersion: '5.0.0';
    baseCorpusRef: 'ARCANA-KNOWLEDGE-CORPUS-10K-V3.1-RC2-HOTFIX';
    cardAnchors: string[];
    authoredReason: string;
  };
}

export const DERIVED_V5_MAX_RECORDS = 1500;
export const DERIVED_V5_VERSION = '5.0.0';

interface CategoryBlueprint {
  category: DerivedKnowledgeCategoryV5;
  labelVi: string;
  intent: IntentCategory4;
  relationshipState: RelationshipEntityState;
  spreadCompatibility: SpreadType[];
  requiredFacts: string[];
  excludedContexts: string[];
  counterEvidence: string[];
  epistemicLimitations: string;
  authoredReason: string;
  /** Curated card IDs + cross-card pairings specifically high-signal for this Vietnamese gap */
  singleCardIds: string[];
  crossCardPairs: Array<[string, string, string]>;
  buildProposition: (cardId: string, orientation: CardOrientation) => {
    coreProposition: string;
    recommendedExpression: string;
  };
  buildCrossProposition: (cardAId: string, cardBId: string, dynamicNoteVi: string) => {
    coreProposition: string;
    recommendedExpression: string;
  };
}

function getCardInfo(cardId: string) {
  const c = TAROT_DECK_MAP[cardId];
  if (!c) throw new Error(`Unknown cardId in Derived V5 blueprint: ${cardId}`);
  return c;
}

function cardSignalPhrase(cardId: string, orientation: CardOrientation): string {
  const c = getCardInfo(cardId);
  const symbol = c.symbolsVi[0] ?? c.keywordsVi[0] ?? c.elementVi;
  const meaning = orientation === 'upright' ? c.uprightMeaning : c.reversedMeaning;
  return `${c.nameVi} (${orientation === 'upright' ? 'Xuôi' : 'Ngược'} — biểu tượng ${symbol}, nguyên tố ${c.elementVi}): ${meaning}`;
}

const CATEGORY_BLUEPRINTS: CategoryBlueprint[] = [
  {
    category: 'new_person_getting_to_know',
    labelVi: 'Người mới đang tìm hiểu',
    intent: 'crush_love',
    relationshipState: 'new_person_talking',
    spreadCompatibility: ['one', 'three', 'four_love', 'five_deep', 'custom'],
    requiredFacts: ['new_person_present_or_talking', 'getting_to_know_stage'],
    excludedContexts: ['unmet_future_partner_only', 'long_term_committed_couple'],
    counterEvidence: ['no_contact_with_new_person', 'explicit_ask_only_unmet_future'],
    epistemicLimitations:
      'Lá bài phản ánh nhịp tương tác và sắc thái khởi đầu giữa hai người, không thay thế việc quan sát sự nhất quán thực tế qua thời gian tìm hiểu.',
    authoredReason:
      'Khắc phục khoảng trống phân biệt "người mới đã xuất hiện / đang trò chuyện" với "người yêu tương lai chưa gặp".',
    singleCardIds: [
      'cups-01', 'cups-02', 'cups-11', 'cups-12', 'wands-01', 'wands-11', 'wands-12',
      'pentacles-01', 'pentacles-11', 'pentacles-12', 'swords-11', 'major-00',
      'major-06', 'major-14', 'major-17', 'major-19', 'cups-03', 'pentacles-03',
      'wands-03', 'swords-02', 'cups-07', 'major-02',
    ],
    crossCardPairs: [
      ['wands-12', 'pentacles-12', 'Tốc độ tiếp cận ban đầu nhanh nhưng cần kiểm chứng nhịp đầu tư bền vững'],
      ['cups-02', 'swords-02', 'Có thiện cảm hai chiều nhưng còn do dự mở lòng hoàn toàn'],
      ['major-00', 'major-14', 'Cởi mở đón trải nghiệm mới nhưng nên giữ tiết tấu chậm rãi, vừa sức'],
      ['cups-11', 'pentacles-03', 'Lời nhắn ngọt ngào cần đi kèm hành động hợp tác thực tế trong đời sống'],
      ['wands-11', 'major-02', 'Tò mò hào hứng với người mới nhưng nhiều lớp tính cách vẫn cần thời gian bộc lộ'],
      ['cups-07', 'swords-01', 'Tách kỳ vọng tưởng tượng lúc mới quen khỏi các dữ kiện tương tác cụ thể'],
      ['major-06', 'pentacles-07', 'Thấy hợp nhịp nhưng cần kiên nhẫn xem hạt giống kết nối có lớn đều không'],
      ['cups-01', 'major-17', 'Cảm xúc tươi mới, trong sáng; thích hợp xây dựng niềm tin từng bước nhỏ'],
      ['wands-08', 'pentacles-04', 'Tin nhắn qua lại nhanh nhưng vẫn có nhu cầu giữ vùng an toàn cá nhân'],
      ['major-19', 'cups-03', 'Không khí trò chuyện ấm áp, thoải mái như bạn đồng hành trước khi nâng cấp cam kết'],
      ['swords-11', 'cups-12', 'Một bên quan sát thận trọng trong khi nhịp cảm xúc đang muốn tiến nhanh hơn'],
      ['pentacles-08', 'cups-02', 'Mối kết nối mới phát triển tốt nhất khi cả hai đều đều đặn dành thời gian'],
      ['major-01', 'cups-11', 'Chủ động tạo điểm chạm tinh tế thay vì chờ đối phương đoán ý'],
      ['wands-02', 'major-14', 'Đứng trước ngưỡng quyết định có bước sâu hơn với người mới hay giữ ở mức bạn bè'],
      ['cups-09', 'pentacles-09', 'Giữ sự độc lập dễ chịu giúp quá trình tìm hiểu nhẹ nhàng và tự tôn hơn'],
      ['major-08', 'cups-02', 'Sự dịu dàng kiên nhẫn giúp hai bên thoải mái bộc lộ con người thật'],
    ],
    buildProposition: (cardId, orientation) => {
      const c = getCardInfo(cardId);
      return {
        coreProposition: `Trong giai đoạn tìm hiểu người mới đã xuất hiện, ${cardSignalPhrase(cardId, orientation)} Nhịp kết nối hiện tại nên được đọc đúng như tương tác đang diễn ra chứ không quy chụp thành định mệnh tương lai.`,
        recommendedExpression: `Đặt trọng tâm vào cách ${c.nameVi} phản chiếu tiết tấu trò chuyện và mức độ sẵn sàng mở lòng của hai bên ở giai đoạn mới quen.`,
      };
    },
    buildCrossProposition: (a, b, note) => {
      const ca = getCardInfo(a);
      const cb = getCardInfo(b);
      return {
        coreProposition: `Cặp ${ca.nameVi} ↔ ${cb.nameVi} khi tìm hiểu người mới cho thấy: ${note}. Nguyên tố ${ca.elementVi} kết hợp ${cb.elementVi} nhấn mạnh cần đối chiếu cảm giác hợp chuyện với tính nhất quán trong hành động.`,
        recommendedExpression: `Nối ${ca.nameVi} với ${cb.nameVi} để gợi ra 1 tiêu chí quan sát thực tế trong 2–3 tuần tìm hiểu tiếp theo.`,
      };
    },
  },
  {
    category: 'unofficial_relationship',
    labelVi: 'Mối quan hệ chưa chính thức',
    intent: 'crush_love',
    relationshipState: 'getting_to_know',
    spreadCompatibility: ['three', 'four_love', 'five_deep', 'custom'],
    requiredFacts: ['unofficial_or_ambiguous_status'],
    excludedContexts: ['official_committed_marriage', 'unmet_future_partner_only'],
    counterEvidence: ['confirmed_official_relationship'],
    epistemicLimitations:
      'Trải bài không thay thế cuộc trò chuyện thẳng thắn giữa hai người về ranh giới và định nghĩa mối quan hệ.',
    authoredReason:
      'Bổ sung chiều sâu cho bối cảnh situationship / trên tình bạn dưới tình yêu rất phổ biến tại Việt Nam.',
    singleCardIds: [
      'major-18', 'swords-02', 'cups-07', 'pentacles-02', 'major-12', 'major-02',
      'wands-07', 'swords-08', 'cups-05', 'cups-08', 'pentacles-04', 'major-06',
      'swords-01', 'major-11', 'wands-02', 'cups-04', 'major-14', 'swords-09',
      'pentacles-07', 'cups-02', 'wands-05', 'major-07',
    ],
    crossCardPairs: [
      ['major-18', 'swords-01', 'Đang có lớp sương mờ về danh phận; chỉ một cuộc trao đổi rõ ràng mới làm tan sự phỏng đoán'],
      ['pentacles-02', 'major-11', 'Trạng thái cân bằng tạm thời nhưng thiếu sự công bằng về mức độ đầu tư tình cảm'],
      ['major-12', 'wands-02', 'Tạm dừng chờ đợi trong mập mờ không tự biến thành cam kết nếu không có bước chủ động'],
      ['cups-07', 'pentacles-04', 'Nhiều kịch bản trong đầu nhưng thực tế hai bên vẫn giữ ranh giới phòng thủ'],
      ['swords-08', 'major-07', 'Cảm giác bị kẹt trong mập mờ thường dịu đi ngay khi bạn xác định rõ tiêu chuẩn của mình'],
      ['cups-02', 'major-12', 'Có cảm xúc gần gũi nhưng tiến độ bị treo lơ lửng vì ngại đặt câu hỏi định nghĩa'],
      ['wands-05', 'major-14', 'Kỳ vọng lệch nhịp tạo va chạm ngầm; cần đối thoại ôn hòa thay vì thử lòng nhau'],
      ['cups-04', 'cups-08', 'Nếu sự chần chừ kéo dài khiến bạn hụt hẫng, rời khỏi vùng chờ đợi là quyền chủ động lành mạnh'],
      ['major-02', 'swords-02', 'Cả hai đều giấu cảm xúc thật sau sự im lặng nên càng dễ hiểu sai ý nhau'],
      ['pentacles-07', 'major-11', 'Đánh giá lại xem sự kiên nhẫn của bạn đang được đáp lại tương xứng hay chỉ một chiều'],
      ['major-06', 'swords-01', 'Sự gắn bó thật đòi hỏi lựa chọn có ý thức thay vì duy trì trạng thái nửa vời'],
      ['swords-09', 'major-17', 'Tự suy đoán quá mức vào ban đêm khiến mập mờ nặng nề hơn thực tế; hãy dựa vào dữ kiện rõ ràng'],
      ['pentacles-04', 'wands-03', 'Một bên muốn giữ nguyên vùng an toàn trong khi bên kia muốn nhìn thấy hướng tiến rõ hơn'],
      ['major-14', 'pentacles-03', 'Biến sự gần gũi mơ hồ thành những hẹn gặp cụ thể, minh bạch để kiểm chứng độ đồng điệu'],
      ['cups-05', 'major-19', 'Nhìn thẳng điểm chưa rõ ràng giúp bạn giải phóng kỳ vọng ảo và sáng lòng hơn'],
      ['wands-07', 'cups-02', 'Giữ ranh giới tự tôn không làm hỏng kết nối tốt; nó chỉ lọc ra người thực sự nghiêm túc'],
    ],
    buildProposition: (cardId, orientation) => {
      const c = getCardInfo(cardId);
      return {
        coreProposition: `Trong mối quan hệ chưa chính thức, ${cardSignalPhrase(cardId, orientation)} Điểm mấu chốt là nhận diện ranh giới giữa gần gũi tự nhiên và sự lơ lửng thiếu cam kết.`,
        recommendedExpression: `Dùng hình ảnh từ ${c.nameVi} để giúp người xem đặt tiêu chuẩn rõ ràng thay vì tự ép mình đoán ẩn ý đối phương.`,
      };
    },
    buildCrossProposition: (a, b, note) => {
      const ca = getCardInfo(a);
      const cb = getCardInfo(b);
      return {
        coreProposition: `Tương tác ${ca.nameVi} ↔ ${cb.nameVi} trong quan hệ mập mờ chỉ ra: ${note}. Sự giao thoa ${ca.elementVi}–${cb.elementVi} cho thấy sự rõ ràng về kỳ vọng quan trọng hơn tín hiệu rời rạc.`,
        recommendedExpression: `Soi chiếu ${ca.nameVi} cạnh ${cb.nameVi} bằng giọng tôn trọng ranh giới, không đổ lỗi cho bên nào.`,
      };
    },
  },
  {
    category: 'unrequited_love',
    labelVi: 'Tình yêu đơn phương & người từng thích',
    intent: 'crush_love',
    relationshipState: 'past_unrequited_crush',
    spreadCompatibility: ['one', 'three', 'four_love', 'custom'],
    requiredFacts: ['unrequited_or_past_crush_context'],
    excludedContexts: ['official_ex_partner_breakup', 'committed_couple'],
    counterEvidence: ['mutual_committed_relationship_confirmed'],
    epistemicLimitations:
      'Tarot không thể xác nhận người kia có đang thầm thích bạn hay không; tuyệt đối không gọi người từng thích đơn phương là "người yêu cũ".',
    authoredReason:
      'Khắc phục lỗi đánh đồng người từng thích đơn phương với người yêu cũ và hỗ trợ góc nhìn tự tôn.',
    singleCardIds: [
      'cups-08', 'cups-05', 'cups-11', 'cups-04', 'major-09', 'major-12',
      'major-17', 'pentacles-09', 'swords-03', 'swords-06', 'wands-01', 'cups-07',
      'major-00', 'major-13', 'major-19', 'swords-04', 'pentacles-06', 'cups-09',
      'wands-09', 'major-08', 'swords-01', 'cups-06',
    ],
    crossCardPairs: [
      ['cups-08', 'pentacles-09', 'Ngừng theo đuổi một người không đồng nghĩa với thất bại; đó là bước thu hồi năng lượng về lại chính mình'],
      ['cups-06', 'major-13', 'Dư âm đẹp về một người từng thích có thể được cất gọn lại để nhường chỗ cho chương mới'],
      ['cups-07', 'swords-01', 'Tình cảm đơn phương dễ nuôi lớn hình ảnh lý tưởng hóa; sự tỉnh táo giúp thấy rõ thực tế tương tác'],
      ['pentacles-06', 'cups-04', 'Khi sự chủ động chỉ đi một chiều kéo dài, cảm giác hụt hẫng là tín hiệu cần cân bằng lại'],
      ['swords-06', 'major-17', 'Rời khỏi sự chờ đợi đơn phương giúp tâm trí nhẹ nhõm và mở lại niềm tin tự nhiên'],
      ['major-09', 'cups-09', 'Khoảng lặng sau khi dừng thích một người giúp bạn nhìn rõ điều mình thực sự cần ở một kết nối hai chiều'],
      ['swords-03', 'swords-04', 'Thừa nhận nỗi hụt hẫng mà không tự trách giúp bạn nghỉ ngơi cảm xúc gọn gàng hơn'],
      ['wands-09', 'major-08', 'Không cần gồng cứng để tỏ ra hết thích; sự bình tĩnh chấp nhận ranh giới mới là bản lĩnh'],
      ['cups-11', 'major-00', 'Nếu quyết định mở lời một lần rõ ràng, hãy làm để bản thân thanh thản chứ không đặt hết giá trị vào câu trả lời'],
      ['cups-05', 'major-19', 'Thay vì chỉ nhìn phần chưa được đáp lại, hãy nhận ra bạn vẫn còn khả năng rung động chân thành'],
      ['major-12', 'swords-06', 'Thay đổi góc nhìn giúp bạn không còn bị mắc kẹt trong câu hỏi "giá như mình cố thêm chút nữa"'],
      ['pentacles-09', 'wands-03', 'Đứng vững trên nhịp sống riêng tạo ra sự hấp dẫn tự nhiên cho những kết nối về sau'],
      ['cups-06', 'swords-01', 'Phân biệt giữa việc còn thương hình ảnh cũ với việc thực sự muốn bước lại vào quỹ đạo một chiều'],
      ['major-13', 'major-00', 'Khép lại một cảm nắng cũ không xóa đi kỷ niệm, mà giải phóng bạn khỏi kỳ vọng chưa có hồi đáp'],
      ['swords-04', 'pentacles-09', 'Cho mình thời gian lắng xuống trước khi quyết định có giữ liên lạc bạn bè hay không'],
      ['major-17', 'cups-08', 'Bước đi trong sự tử tế và thanh thản để lòng không nặng oán trách'],
    ],
    buildProposition: (cardId, orientation) => {
      const c = getCardInfo(cardId);
      return {
        coreProposition: `Với bối cảnh tình cảm đơn phương hoặc người từng thích chưa chính thức yêu, ${cardSignalPhrase(cardId, orientation)} Giữ đúng danh xưng mối quan hệ và tôn trọng quyền tự chủ cảm xúc của người hỏi.`,
        recommendedExpression: `Diễn giải ${c.nameVi} với sự ấm áp, không gán nhãn "người yêu cũ" và không hạ thấp cảm xúc chân thành của người hỏi.`,
      };
    },
    buildCrossProposition: (a, b, note) => {
      const ca = getCardInfo(a);
      const cb = getCardInfo(b);
      return {
        coreProposition: `Mạch ${ca.nameVi} → ${cb.nameVi} trong câu chuyện đơn phương cho thấy: ${note}. Sự chuyển dịch ${ca.elementVi} sang ${cb.elementVi} phản ánh hành trình lấy lại cân bằng.`,
        recommendedExpression: `Đặt ${ca.nameVi} và ${cb.nameVi} thành hai chặng rõ ràng: ghi nhận cảm xúc thật và định hướng ranh giới lành mạnh.`,
      };
    },
  },
  {
    category: 'future_partner',
    labelVi: 'Người yêu tương lai',
    intent: 'future_partner',
    relationshipState: 'unmet_future_partner',
    spreadCompatibility: ['one', 'three', 'four_love', 'five_deep', 'custom'],
    requiredFacts: ['asks_about_unmet_future_partner'],
    excludedContexts: ['existing_new_person_talking', 'current_partner_conflict'],
    counterEvidence: ['specific_existing_person_named'],
    epistemicLimitations:
      'Tarot chỉ gợi mở khí chất, giá trị sống và bối cảnh gặp gỡ mang tính biểu tượng; không xác định được tên tuổi, ngoại hình chính xác hay ngày gặp cố định.',
    authoredReason:
      'Tăng chiều sâu biểu tượng Rider-Waite-Smith cho câu hỏi người yêu tương lai mà không giảng đạo chữa lành thừa.',
    singleCardIds: [
      'wands-14', 'wands-13', 'wands-12', 'cups-14', 'cups-13', 'cups-12',
      'swords-14', 'swords-13', 'pentacles-14', 'pentacles-13', 'pentacles-12',
      'major-03', 'major-04', 'major-06', 'major-10', 'major-14', 'major-17',
      'major-19', 'major-21', 'cups-02', 'pentacles-03', 'wands-04',
    ],
    crossCardPairs: [
      ['wands-14', 'cups-13', 'Một bên mang khí chất dẫn dắt, ấm áp và quyết đoán; bên kia tạo chiều sâu lắng nghe và tinh tế'],
      ['pentacles-14', 'major-17', 'Khí chất điềm đạm, đáng tin cậy kết hợp cảm giác bình yên, dễ chia sẻ ước mơ dài hạn'],
      ['swords-13', 'cups-14', 'Tư duy sắc sảo, rạch ròi đi cùng sự trưởng thành về cảm xúc — giao tiếp thẳng thắn nhưng tôn trọng'],
      ['wands-12', 'pentacles-12', 'Tương phản thú vị giữa sức hút năng động lúc khởi đầu và nhu cầu xây dựng nền tảng bền bỉ về sau'],
      ['major-03', 'major-04', 'Sự kết hợp giữa chăm sóc ấm áp và khả năng giữ chữ tín, tạo cảm giác an toàn rõ rệt'],
      ['major-10', 'pentacles-03', 'Dễ nảy sinh kết nối qua một dịp chuyển giao công việc, dự án chung hoặc vòng tròn học tập mở rộng'],
      ['major-19', 'wands-04', 'Năng lượng cởi mở, vui tươi; dễ gặp trong không gian lễ hội, hoạt động cộng đồng hoặc tụ họp bạn bè'],
      ['major-14', 'cups-02', 'Hòa hợp tự nhiên theo kiểu chậm rãi mà sâu, không cần kịch tính để cảm thấy gắn bó'],
      ['major-21', 'wands-03', 'Có thể gặp trong giai đoạn bạn mở rộng tầm nhìn, du lịch, học tập môi trường mới hoặc hợp tác quốc tế'],
      ['pentacles-13', 'wands-14', 'Thực tế trong chăm lo đời sống nhưng vẫn giữ được ngọn lửa cảm hứng và chí tiến thủ'],
      ['cups-12', 'major-06', 'Khí chất lãng mạn, trân trọng những cử chỉ tinh tế và đề cao sự đồng điệu giá trị sống'],
      ['swords-14', 'major-11', 'Người coi trọng sự công bằng, minh bạch trong lời nói và rành mạch giữa công việc với tình cảm'],
      ['major-00', 'major-17', 'Cuộc gặp gỡ có thể đến bất ngờ khi bạn đang sống đúng nhịp tự do của mình, không gượng ép tìm kiếm'],
      ['pentacles-03', 'cups-03', 'Bối cảnh gặp gỡ gắn với hợp tác chuyên môn, câu lạc bộ sở thích hoặc nhóm bạn thân thiết'],
      ['major-08', 'cups-14', 'Phong thái điềm tĩnh, biết kiểm soát cảm xúc và giải quyết bất đồng bằng đối thoại mềm mỏng'],
      ['wands-13', 'pentacles-14', 'Cân bằng giữa sự tự tin rạng rỡ và độ vững vàng lâu dài trong cam kết'],
    ],
    buildProposition: (cardId, orientation) => {
      const c = getCardInfo(cardId);
      return {
        coreProposition: `Ở góc độ biểu tượng về người yêu tương lai, ${cardSignalPhrase(cardId, orientation)} Tập trung mô tả khí chất, phong cách giao tiếp và kiểu bối cảnh đời sống tương ứng với nguyên tố ${c.elementVi}.`,
        recommendedExpression: `Vẽ chân dung biểu tượng sinh động từ ${c.nameVi} kết hợp ghi chú ngắn gọn về giới hạn không tiên đoán danh tính/ngày gặp cứng.`,
      };
    },
    buildCrossProposition: (a, b, note) => {
      const ca = getCardInfo(a);
      const cb = getCardInfo(b);
      return {
        coreProposition: `Kết hợp ${ca.nameVi} + ${cb.nameVi} cho chân dung người yêu tương lai: ${note}. Hai trục ${ca.elementVi} và ${cb.elementVi} cho thấy cả sức hút ban đầu lẫn điểm cần giữ nhịp khi ở cạnh nhau.`,
        recommendedExpression: `Tập trung hoàn toàn vào hình mẫu tương tác và khí chất biểu tượng; không lái câu trả lời sang bài giảng chữa lành.`,
      };
    },
  },
  {
    category: 'affection_vs_attention',
    labelVi: 'Phân biệt tình cảm và sự chú ý',
    intent: 'crush_love',
    relationshipState: 'new_person_talking',
    spreadCompatibility: ['one', 'three', 'four_love', 'custom'],
    requiredFacts: ['ambiguous_attention_signals'],
    excludedContexts: ['pure_career_or_study'],
    counterEvidence: ['explicit_committed_partnership_confirmed'],
    epistemicLimitations:
      'Những cử chỉ nhỏ như nhắn tin nhanh, khen ngợi hay tương tác mạng xã hội không đủ để khẳng định tình yêu; cần đối chiếu qua hành động nhất quán.',
    authoredReason:
      'Giải quyết khoảng trống tâm lý quan trọng: tách giữa cảm giác được chú ý / được công nhận với tình cảm sâu sắc thật sự.',
    singleCardIds: [
      'cups-07', 'wands-06', 'wands-12', 'cups-11', 'major-15', 'major-18',
      'pentacles-08', 'pentacles-12', 'swords-01', 'cups-02', 'major-01', 'major-11',
      'pentacles-01', 'cups-09', 'wands-01', 'swords-11', 'major-02', 'major-14',
      'pentacles-03', 'wands-08', 'cups-03', 'major-19',
    ],
    crossCardPairs: [
      ['wands-06', 'cups-02', 'Tách biệt cảm giác vui vì được khen/chú ý với sự đồng điệu thật sự khi cả hai ở trạng thái bình thường nhất'],
      ['wands-08', 'pentacles-08', 'Tin nhắn dồn dập trong vài ngày chưa nói lên cam kết bằng sự đều đặn bền bỉ qua nhiều tuần'],
      ['cups-07', 'pentacles-01', 'Sự chú ý dễ đánh thức nhiều kỳ vọng lung linh, nhưng tình cảm thực chất luôn có dấu hiệu hữu hình'],
      ['major-15', 'swords-01', 'Cẩn trọng với hiệu ứng cuốn hút bởi sự nóng-lạnh thất thường thay vì cảm giác an toàn thật'],
      ['cups-11', 'pentacles-12', 'Lời nói ngọt ngào là tín hiệu mở màn, còn sự có mặt đúng lúc mới là thước đo độ nghiêm túc'],
      ['major-01', 'major-11', 'Đánh giá sự tương xứng giữa nỗ lực bạn bỏ ra và mức độ chủ động đối phương thực sự thể hiện'],
      ['wands-12', 'major-14', 'Khi sự mới mẻ giảm xuống, điều giữ hai người ở lại mới cho thấy đó là tình cảm hay chỉ là hứng thú nhất thời'],
      ['swords-11', 'pentacles-03', 'Thay vì phân tích từng câu chat nhỏ, hãy xem hai người có chủ động tạo cuộc gặp đời thực rõ ràng không'],
      ['cups-09', 'cups-02', 'Hỏi bản thân xem bạn thích chính con người họ hay thích cảm giác họ khiến bạn thấy mình đặc biệt'],
      ['major-18', 'major-19', 'Đừng để những tín hiệu nửa sáng nửa tối giữ bạn trong trạng thái chờ đợi; sự chân thành luôn có xu hướng rõ dần'],
      ['wands-01', 'pentacles-07', 'Tia lửa ban đầu rất đẹp nhưng cần thời gian chăm sóc để biết có bền thành mối quan hệ hay không'],
      ['cups-03', 'major-02', 'Sự thân thiện xã giao với nhiều người khác hẳn với sự ưu tiên dành riêng cho bạn'],
      ['swords-01', 'major-14', 'Giữ nhịp quan sát bình tĩnh giúp bạn không bị cuốn theo dopamine của những tin nhắn bất chợt'],
      ['pentacles-01', 'major-19', 'Tình cảm vững thường mang lại cảm giác sáng rõ và nhẹ lòng hơn là hồi hộp lo mất từng giờ'],
      ['wands-06', 'pentacles-09', 'Khi bạn tự công nhận giá trị của mình, bạn sẽ dễ dàng phân biệt sự quan tâm thật với lời xã giao'],
      ['cups-07', 'major-11', 'Đặt những dấu hiệu thực tế lên bàn cân công tâm thay vì tự điền vào chỗ trống cho đối phương'],
    ],
    buildProposition: (cardId, orientation) => {
      const c = getCardInfo(cardId);
      return {
        coreProposition: `Để phân biệt tình cảm thực chất với sự chú ý nhất thời, ${cardSignalPhrase(cardId, orientation)} Quan sát độ nhất quán khi sự hào hứng ban đầu lắng xuống.`,
        recommendedExpression: `Đặt câu hỏi phản tư sắc nét gắn với ${c.nameVi} giúp người xem tự nhìn thấy sự khác biệt giữa được chú ý và được trân trọng lâu dài.`,
      };
    },
    buildCrossProposition: (a, b, note) => {
      const ca = getCardInfo(a);
      const cb = getCardInfo(b);
      return {
        coreProposition: `Đặt ${ca.nameVi} cạnh ${cb.nameVi} để phân biệt tình cảm và sự chú ý: ${note}.`,
        recommendedExpression: `Nêu rõ ranh giới giữa cảm giác hứng thú khi nhắn tin và dấu hiệu đầu tư nghiêm túc trong đời sống thực.`,
      };
    },
  },
  {
    category: 'decision_conflict',
    labelVi: 'Mâu thuẫn trong quyết định',
    intent: 'decision',
    relationshipState: 'none',
    spreadCompatibility: ['three', 'five_deep', 'custom'],
    requiredFacts: ['user_facing_choice_or_dilemma'],
    excludedContexts: ['medical_emergency', 'crisis_self_harm'],
    counterEvidence: ['decision_already_finalized_no_doubt'],
    epistemicLimitations:
      'Tarot giúp soi rõ ưu tiên, rủi ro và cái giá của từng lựa chọn, nhưng quyết định cuối cùng và trách nhiệm luôn thuộc về người hỏi.',
    authoredReason:
      'Hỗ trợ người Việt ra quyết định có tiêu chí kiểm chứng thay vì để Tarot "chốt thay".',
    singleCardIds: [
      'swords-02', 'wands-02', 'pentacles-02', 'major-06', 'major-11', 'major-07',
      'cups-07', 'swords-01', 'major-12', 'major-09', 'pentacles-07', 'wands-03',
      'swords-08', 'major-20', 'pentacles-04', 'wands-07', 'major-14', 'swords-06',
      'major-04', 'pentacles-08', 'major-16', 'major-10',
    ],
    crossCardPairs: [
      ['swords-02', 'swords-01', 'Sự phân vân kéo dài vì bạn đang thiếu một dữ kiện thực tế cốt lõi hơn là thiếu trực giác'],
      ['wands-02', 'pentacles-04', 'Giằng co kinh điển giữa muốn bứt phá mở rộng và nỗi ngại rời vùng an toàn quen thuộc'],
      ['major-06', 'major-11', 'Quyết định đúng không phải quyết định không có cái giá, mà là cái giá bạn sẵn sàng chấp nhận lâu dài'],
      ['cups-07', 'major-04', 'Quá nhiều phương án hấp dẫn trên giấy; hãy thu gọn về 2 lựa chọn khả thi nhất dựa trên nguồn lực thật'],
      ['major-12', 'major-07', 'Nếu chưa đủ thông tin, trì hoãn có thời hạn rõ ràng tốt hơn quyết định vội vã vì áp lực'],
      ['pentacles-02', 'major-14', 'Cân nhắc xem liệu bạn có thể thử nghiệm quy mô nhỏ trước khi dồn toàn bộ nguồn lực hay không'],
      ['swords-08', 'wands-03', 'Phần lớn sự bế tắc đến từ nỗi sợ sai lầm tuyệt đối; thực tế nhiều lựa chọn đều có điểm điều chỉnh về sau'],
      ['major-09', 'major-20', 'Tách tiếng ồn kỳ vọng từ người xung quanh để nghe rõ điều gì khớp với giá trị cốt lõi của bạn'],
      ['pentacles-07', 'swords-06', 'So sánh giữa tiếp tục đầu tư vào phương án cũ hay chuyển hướng sang môi trường phù hợp hơn'],
      ['major-16', 'major-17', 'Nếu phương án cũ đã rạn nứt nền tảng, cố giữ lại thường tốn sức hơn xây mới từng bước'],
      ['wands-07', 'major-11', 'Giữ vững tiêu chí đánh giá khách quan khi có nhiều ý kiến trái chiều tác động vào quyết định'],
      ['major-10', 'pentacles-08', 'Không kiểm soát được hết biến số bên ngoài, nhưng hoàn toàn kiểm soát được mức độ chuẩn bị của mình'],
      ['swords-02', 'pentacles-07', 'Đặt hạn chót cụ thể cho giai đoạn cân nhắc để tránh kiệt sức vì suy nghĩ lặp lại'],
      ['wands-02', 'major-07', 'Khi đã rõ mục tiêu ưu tiên số một, hãy cam kết bước đi đầu tiên đủ cụ thể để đo kết quả'],
      ['major-04', 'major-14', 'Kết hợp kỷ luật thực tế với sự linh hoạt điều chỉnh giúp giảm rủi ro khi chọn hướng mới'],
      ['cups-07', 'major-20', 'Loại bỏ những lựa chọn chỉ nhằm làm hài lòng người khác để lộ ra phương án thật sự có ý nghĩa'],
    ],
    buildProposition: (cardId, orientation) => {
      const c = getCardInfo(cardId);
      return {
        coreProposition: `Trước mâu thuẫn trong quyết định, ${cardSignalPhrase(cardId, orientation)} Lá bài soi sáng yếu tố đang kéo bạn chần chừ và tiêu chí giúp bạn tự chốt phương án.`,
        recommendedExpression: `Đặt ${c.nameVi} thành lăng kính đánh giá ưu–nhược và đề xuất 2 tiêu chí kiểm chứng cụ thể, không ra lệnh chọn A hay B.`,
      };
    },
    buildCrossProposition: (a, b, note) => {
      const ca = getCardInfo(a);
      const cb = getCardInfo(b);
      return {
        coreProposition: `Trục đối chiếu ${ca.nameVi} ↔ ${cb.nameVi} trong quyết định: ${note}.`,
        recommendedExpression: `Giúp người dùng thấy rõ quyền tự quyết của mình qua hai lực kéo ${ca.elementVi} và ${cb.elementVi}.`,
      };
    },
  },
  {
    category: 'study',
    labelVi: 'Học tập',
    intent: 'study',
    relationshipState: 'none',
    spreadCompatibility: ['one', 'three', 'five_deep', 'custom'],
    requiredFacts: ['study_or_exam_context'],
    excludedContexts: ['pure_romance_only'],
    counterEvidence: ['not_studying_or_exams'],
    epistemicLimitations:
      'Tarot không dự đoán điểm số hay kết quả đỗ/trượt thay cho quá trình ôn luyện và phương pháp học thực tế.',
    authoredReason:
      'Nâng chất lượng luận giải học tập, thi cử, IELTS, đại học và phân biệt "đã thi trượt" với "sợ sẽ thi trượt".',
    singleCardIds: [
      'pentacles-08', 'pentacles-11', 'major-01', 'major-05', 'major-09', 'swords-01',
      'swords-09', 'wands-10', 'major-07', 'pentacles-03', 'pentacles-07', 'swords-04',
      'wands-03', 'major-19', 'major-14', 'swords-08', 'pentacles-02', 'wands-08',
      'major-08', 'major-17', 'swords-11', 'major-21',
    ],
    crossCardPairs: [
      ['pentacles-08', 'wands-10', 'Nỗ lực rất nhiều nhưng dễ quá tải vì ôm dàn trải; cần tinh gọn trọng tâm ôn luyện'],
      ['swords-09', 'swords-01', 'Lo âu trước kỳ thi đang làm nhiễu khả năng đánh giá năng lực thật; hãy chia nhỏ theo từng chuyên đề'],
      ['major-05', 'pentacles-03', 'Học theo phương pháp chuẩn hóa, hỏi thầy cô hoặc học nhóm nghiêm túc sẽ gỡ nút thắt nhanh hơn tự mò'],
      ['major-01', 'pentacles-11', 'Đủ năng lực nền tảng; điều tạo đột phá là biến kiến thức thành thói quen luyện đề đều đặn'],
      ['swords-04', 'major-07', 'Nghỉ ngơi phục hồi não bộ đúng lúc giúp giai đoạn tăng tốc nước rút hiệu quả hơn học thức khuya triền miên'],
      ['pentacles-07', 'major-19', 'Điểm số tiến bộ theo độ trễ tích lũy; đừng bỏ cuộc ngay trước giai đoạn kiến thức bắt đầu ngấm'],
      ['swords-08', 'major-08', 'Thoát khỏi nỗi sợ một môn yếu bằng cách xử lý từng dạng bài cơ bản lấy lại tự tin'],
      ['pentacles-02', 'major-14', 'Cân bằng lịch học giữa nhiều môn đòi hỏi khung giờ cố định thay vì học theo cảm hứng'],
      ['wands-08', 'pentacles-08', 'Giai đoạn nước rút cần tốc độ nhưng vẫn phải rà lỗi sai lặp lại để tránh mất điểm đáng tiếc'],
      ['major-09', 'swords-11', 'Đào sâu hiểu bản chất câu hỏi thay vì học tủ giúp giữ vững phong độ khi đề biến tấu'],
      ['major-17', 'major-21', 'Sau một kết quả chưa như ý, nhìn rõ lỗ hổng phương pháp sẽ biến lần thử tiếp theo thành bước tiến vững'],
      ['pentacles-03', 'wands-03', 'Đặt mốc kiểm tra định kỳ theo tuần giúp nhìn thấy tiến độ thật thay vì ôn trong mơ hồ'],
      ['wands-10', 'swords-04', 'Dấu hiệu học kiệt sức cần giảm tải lịch thừa trước khi hiệu suất tiếp thu tụt mạnh'],
      ['major-01', 'major-07', 'Khi mục tiêu đã rõ ràng, kỷ luật bám lịch hàng ngày quyết định kết quả nhiều hơn cảm xúc nhất thời'],
      ['swords-09', 'major-17', 'Phân tách giữa lo sợ trượt trong tưởng tượng với các hạng mục thực tế bạn vẫn còn thời gian cải thiện'],
      ['pentacles-11', 'major-05', 'Xây lại gốc kiến thức từ cơ bản sẽ mở khóa các phần nâng cao đang bị tắc'],
    ],
    buildProposition: (cardId, orientation) => {
      const c = getCardInfo(cardId);
      return {
        coreProposition: `Trong bức tranh học tập và thi cử, ${cardSignalPhrase(cardId, orientation)} Chỉ ra rõ điểm mạnh năng lực, điểm nghẽn phương pháp và cách điều chỉnh nhịp học thực tế.`,
        recommendedExpression: `Chuyển biểu tượng ${c.nameVi} thành gợi ý học tập cụ thể có thể áp dụng ngay tuần này, tuyệt đối không phán đỗ/trượt cứng.`,
      };
    },
    buildCrossProposition: (a, b, note) => {
      const ca = getCardInfo(a);
      const cb = getCardInfo(b);
      return {
        coreProposition: `Liên kết học tập ${ca.nameVi} + ${cb.nameVi}: ${note}.`,
        recommendedExpression: `Kết nối trực tiếp với mục tiêu học tập và trạng thái hiện tại người xem đã nêu.`,
      };
    },
  },
  {
    category: 'family',
    labelVi: 'Gia đình',
    intent: 'general',
    relationshipState: 'none',
    spreadCompatibility: ['one', 'three', 'five_deep', 'custom'],
    requiredFacts: ['family_context'],
    excludedContexts: ['pure_romantic_crush'],
    counterEvidence: ['no_family_mention'],
    epistemicLimitations:
      'Tarot chỉ gợi mở góc nhìn giao tiếp và ranh giới trong gia đình, không thay thế đối thoại thực tế hay hỗ trợ chuyên môn khi có mâu thuẫn nghiêm trọng.',
    authoredReason:
      'Bổ sung chiều sâu văn hóa gia đình Việt Nam: kỳ vọng cha mẹ, khoảng cách thế hệ, trách nhiệm và ranh giới lành mạnh.',
    singleCardIds: [
      'pentacles-10', 'cups-10', 'major-04', 'major-05', 'wands-10', 'swords-05',
      'pentacles-04', 'major-14', 'major-08', 'cups-06', 'swords-02', 'pentacles-06',
      'wands-05', 'major-11', 'cups-09', 'swords-06', 'pentacles-03', 'major-03',
      'swords-04', 'pentacles-09', 'wands-07', 'major-17',
    ],
    crossCardPairs: [
      ['major-04', 'major-14', 'Áp lực từ kỳ vọng gia đình cần được xử lý bằng đối thoại bình tĩnh, rõ ràng thay vì đối đầu gay gắt'],
      ['pentacles-10', 'pentacles-09', 'Cân bằng giữa trách nhiệm chung với gia đình và không gian tự chủ cho cuộc sống riêng'],
      ['wands-10', 'pentacles-06', 'Gánh vác tài chính hay việc nhà một mình dễ sinh ấm ức; cần chia sẻ rõ trách nhiệm giữa các thành viên'],
      ['swords-05', 'major-08', 'Tranh luận thắng–thua trong nhà thường để lại tổn thương lâu; giữ sự mềm mỏng có ranh giới hiệu quả hơn'],
      ['cups-06', 'major-05', 'Khoảng cách thế hệ đến từ việc mỗi thế hệ định nghĩa sự an toàn khác nhau chứ không hẳn thiếu thương yêu'],
      ['pentacles-04', 'wands-07', 'Đặt ranh giới cá nhân một cách tôn trọng là cần thiết để vừa giữ hòa khí vừa không đánh mất mình'],
      ['cups-10', 'pentacles-03', 'Hòa khí gia đình bền vững khi mọi người cùng thống nhất kỳ vọng thực tế thay vì ngầm đoán ý nhau'],
      ['swords-02', 'major-11', 'Né tránh nói thẳng điều khó chịu chỉ làm căng thẳng âm ỉ; hãy chọn thời điểm yên tĩnh để bày tỏ'],
      ['major-03', 'swords-04', 'Chăm lo cho người thân cần đi kèm việc tự giữ sức khỏe tinh thần để không rơi vào kiệt sức'],
      ['wands-05', 'major-14', 'Nhiều ý kiến trái chiều trong nhà cần một người đứng ra tóm gọn mục tiêu chung thay vì tranh cãi tiểu tiết'],
      ['swords-06', 'major-17', 'Tạo một khoảng cách lành mạnh về không gian hoặc nhịp liên lạc đôi khi lại giúp tình thân dịu lại'],
      ['pentacles-06', 'major-11', 'Hỗ trợ gia đình trong khả năng minh bạch sẽ bền lâu hơn gồng mình vượt quá sức chịu đựng'],
      ['cups-06', 'cups-10', 'Nhìn nhận những điểm đã từng ấm áp mà vẫn trung thực với nhu cầu thay đổi ở hiện tại'],
      ['major-04', 'pentacles-09', 'Chứng minh sự trưởng thành bằng kế hoạch cụ thể giúp cha mẹ yên tâm và tôn trọng lựa chọn của bạn hơn'],
      ['swords-04', 'major-08', 'Tạm dừng cuộc tranh cãi khi cảm xúc đang nóng là cách bảo vệ mối quan hệ gia đình'],
      ['pentacles-03', 'cups-10', 'Bắt đầu từ một thỏa thuận nhỏ rõ ràng trong sinh hoạt giúp giảm va chạm lặp lại'],
    ],
    buildProposition: (cardId, orientation) => {
      const c = getCardInfo(cardId);
      return {
        coreProposition: `Trong ngữ cảnh gia đình, ${cardSignalPhrase(cardId, orientation)} Cân bằng giữa sự tôn trọng tình thân và ranh giới cá nhân lành mạnh.`,
        recommendedExpression: `Diễn đạt ${c.nameVi} tinh tế, thấu hiểu áp lực kỳ vọng gia đình tại Việt Nam mà không kích động xung đột.`,
      };
    },
    buildCrossProposition: (a, b, note) => {
      const ca = getCardInfo(a);
      const cb = getCardInfo(b);
      return {
        coreProposition: `Động lực gia đình qua ${ca.nameVi} ↔ ${cb.nameVi}: ${note}.`,
        recommendedExpression: `Gợi ý cách giao tiếp rõ ràng, tôn trọng giữa các thế hệ mà vẫn giữ quyền tự chủ của người hỏi.`,
      };
    },
  },
  {
    category: 'friendship',
    labelVi: 'Bạn bè',
    intent: 'general',
    relationshipState: 'none',
    spreadCompatibility: ['one', 'three', 'custom'],
    requiredFacts: ['friendship_context'],
    excludedContexts: ['pure_romantic_partner'],
    counterEvidence: ['no_friendship_mention'],
    epistemicLimitations:
      'Lá bài phản ánh động lực tương tác bạn bè chứ không kết tội ý đồ của người bạn kia.',
    authoredReason:
      'Mở rộng kiến thức cho tình bạn rạn nứt, lệch nhịp, hiểu lầm và ranh giới bạn thân.',
    singleCardIds: [
      'cups-03', 'pentacles-06', 'swords-05', 'swords-07', 'cups-05', 'cups-06',
      'major-11', 'major-14', 'wands-05', 'swords-01', 'cups-04', 'pentacles-03',
      'swords-06', 'major-19', 'pentacles-04', 'cups-08', 'major-08', 'wands-07',
      'swords-03', 'major-09', 'major-17', 'pentacles-09',
    ],
    crossCardPairs: [
      ['cups-03', 'pentacles-06', 'Tình bạn bền vững cần sự lắng nghe và tôn trọng hai chiều thay vì một người luôn nhường nhịn'],
      ['swords-07', 'swords-01', 'Khi có dấu hiệu thiếu thẳng thắn hoặc hiểu lầm sau lưng, hỏi trực diện một cách bình tĩnh tốt hơn suy đoán'],
      ['cups-06', 'cups-08', 'Một số tình bạn rất đẹp ở giai đoạn cũ nhưng tự nhiên giãn nhịp khi mỗi người đổi hướng sống'],
      ['wands-05', 'major-14', 'Bất đồng quan điểm không nhất thiết làm hỏng tình bạn nếu hai bên tôn trọng ranh giới khác biệt'],
      ['swords-05', 'swords-06', 'Nếu cuộc trò chuyện liên tục rơi vào công kích hoặc so bì, chủ động lùi bước giữ bình yên là lựa chọn chín chắn'],
      ['pentacles-03', 'major-19', 'Gắn kết bạn bè mạnh lên khi có hoạt động chung rõ ràng và giao tiếp minh bạch'],
      ['cups-05', 'major-17', 'Nhìn thẳng nỗi hụt hẫng khi bạn thân đổi khác giúp bạn quyết định nên hàn gắn hay điều chỉnh kỳ vọng'],
      ['pentacles-04', 'major-11', 'Bạn bè vẫn cần ranh giới về thời gian, tiền bạc và sự riêng tư để tránh tổn thương ngầm'],
      ['swords-03', 'major-08', 'Đừng vội cắt đứt khi cảm xúc đang đau; phân biệt giữa sơ suất vô ý và sự thiếu tôn trọng lặp lại'],
      ['major-09', 'pentacles-09', 'Giảm số lượng kết nối xã giao hời hợt để dành năng lượng cho những người bạn thực sự tin cậy'],
      ['cups-04', 'swords-01', 'Nếu bạn thấy mình luôn mệt sau mỗi lần gặp, hãy thành thật xem lại mức độ phù hợp hiện tại'],
      ['major-11', 'cups-03', 'Sòng phẳng và rõ ràng trong những chuyện chung (tiền nong, công việc) giúp bảo vệ tình bạn lâu dài'],
      ['wands-07', 'major-14', 'Giữ chính kiến riêng mà không cần làm hài lòng cả nhóm bạn bằng mọi giá'],
      ['cups-06', 'major-17', 'Một lời hỏi thăm giản dị, không trách móc có thể mở lại cánh cửa kết nối nếu cả hai còn trân trọng nhau'],
      ['swords-06', 'pentacles-09', 'Chấp nhận khoảng cách mới một cách nhẹ nhàng mà không biến kỷ niệm cũ thành cay đắng'],
      ['major-19', 'pentacles-06', 'Tình bạn lành mạnh cho cảm giác thoải mái là chính mình và vui thật lòng trước thành công của nhau'],
    ],
    buildProposition: (cardId, orientation) => {
      const c = getCardInfo(cardId);
      return {
        coreProposition: `Trong mối quan hệ bạn bè, ${cardSignalPhrase(cardId, orientation)} Soi chiếu sự cân bằng qua lại, độ thẳng thắn và mức độ tôn trọng ranh giới.`,
        recommendedExpression: `Gợi ý cách ứng xử văn minh, rõ ranh giới từ ${c.nameVi} mà không quy kết động cơ xấu cho đối phương.`,
      };
    },
    buildCrossProposition: (a, b, note) => {
      const ca = getCardInfo(a);
      const cb = getCardInfo(b);
      return {
        coreProposition: `Tương tác tình bạn qua ${ca.nameVi} ↔ ${cb.nameVi}: ${note}.`,
        recommendedExpression: `Nhấn mạnh sự cân bằng hai chiều và quyền điều chỉnh mức độ thân thiết một cách tự nhiên.`,
      };
    },
  },
  {
    category: 'career',
    labelVi: 'Công việc',
    intent: 'career',
    relationshipState: 'none',
    spreadCompatibility: ['one', 'three', 'five_deep', 'custom'],
    requiredFacts: ['career_or_work_context'],
    excludedContexts: ['pure_romance_only'],
    counterEvidence: ['no_work_or_career_mention'],
    epistemicLimitations:
      'Tarot giúp phân tích vị thế, cơ hội và rủi ro cần kiểm chứng; không thay thế phân tích hợp đồng, tài chính hay dữ liệu thị trường lao động.',
    authoredReason:
      'Mở rộng chiều sâu cho bối cảnh nhảy việc, phỏng vấn, thăng chức, sếp/đồng nghiệp và burnout công sở Việt Nam.',
    singleCardIds: [
      'pentacles-08', 'pentacles-03', 'pentacles-01', 'pentacles-10', 'wands-03', 'wands-10',
      'major-07', 'major-01', 'major-04', 'swords-01', 'swords-06', 'pentacles-07',
      'wands-06', 'wands-08', 'pentacles-14', 'swords-14', 'major-10', 'pentacles-02',
      'major-16', 'wands-05', 'swords-04', 'major-21',
    ],
    crossCardPairs: [
      ['pentacles-08', 'wands-06', 'Năng lực chuyên môn tích lũy bền bỉ đang đến lúc cần được thể hiện rõ thành kết quả đo được'],
      ['wands-10', 'swords-04', 'Quá tải công việc không đồng nghĩa với thiếu năng lực; cần rà soát ranh giới đầu việc và phục hồi sức'],
      ['pentacles-01', 'pentacles-07', 'Cơ hội mới có nền tảng thực tế nhưng đòi hỏi thời gian xây dựng thay vì kỳ vọng kết quả tức thì'],
      ['swords-06', 'wands-03', 'Nhảy việc hiệu quả nhất khi bạn đi về phía cơ hội rõ ràng chứ không chỉ chạy trốn sự mệt mỏi nhất thời'],
      ['pentacles-03', 'major-04', 'Hợp tác đội nhóm và làm rõ kỳ vọng với quản lý trực tiếp giúp tháo gỡ điểm nghẽn thăng tiến'],
      ['major-01', 'swords-01', 'Chuẩn bị kỹ lập luận, số liệu thành tích và câu hỏi ngược sẽ tạo lợi thế lớn khi phỏng vấn hoặc đàm phán lương'],
      ['pentacles-02', 'major-07', 'Ôm song song nhiều dự án đòi hỏi ưu tiên hóa sắc bén để không phân tán nguồn lực'],
      ['wands-05', 'swords-14', 'Cạnh tranh nơi công sở nên xử lý bằng tiêu chuẩn chuyên nghiệp và minh bạch thông tin thay vì cảm tính'],
      ['major-16', 'pentacles-01', 'Biến động cơ cấu dù gây xáo trộn ban đầu nhưng có thể mở ra vị trí phù hợp với năng lực thật của bạn hơn'],
      ['pentacles-14', 'major-10', 'Kết hợp sự chắc chắn tài chính với độ nhạy thời điểm trước khi quyết định chuyển hướng sự nghiệp'],
      ['wands-08', 'pentacles-03', 'Tiến độ dự án tăng nhanh đòi hỏi đồng bộ thông tin chặt chẽ với đồng nghiệp để tránh sai sót'],
      ['major-04', 'pentacles-08', 'Hệ thống hóa quy trình làm việc giúp bạn tăng giá trị cá nhân mà không phải làm thêm giờ triền miên'],
      ['pentacles-07', 'major-21', 'Đánh giá lại lộ trình 6–12 tháng gần đây để quyết định nên đào sâu vị trí hiện tại hay khép lại sang chặng mới'],
      ['swords-01', 'pentacles-10', 'Kiểm tra kỹ phúc lợi, phạm vi công việc và lộ trình dài hạn trước khi nhận offer mới'],
      ['wands-06', 'major-01', 'Chủ động trình bày giải pháp trong các đầu việc quan trọng giúp nâng độ nhận diện năng lực'],
      ['swords-04', 'wands-03', 'Một khoảng nghỉ ngắn có kế hoạch sẽ giúp bạn nhìn lại hướng đi sự nghiệp sáng suốt hơn quyết định lúc kiệt sức'],
    ],
    buildProposition: (cardId, orientation) => {
      const c = getCardInfo(cardId);
      return {
        coreProposition: `Trong bối cảnh công việc và sự nghiệp, ${cardSignalPhrase(cardId, orientation)} Cân bằng rõ giữa lợi thế đang có, biến số rủi ro cần kiểm chứng và bước chuẩn bị cụ thể.`,
        recommendedExpression: `Dùng ${c.nameVi} để đưa ra tiêu chí hành động đo được trong 30 ngày tới, tránh lời khuyên chung chung.`,
      };
    },
    buildCrossProposition: (a, b, note) => {
      const ca = getCardInfo(a);
      const cb = getCardInfo(b);
      return {
        coreProposition: `Phân tích công việc ${ca.nameVi} ↔ ${cb.nameVi}: ${note}.`,
        recommendedExpression: `Nêu rõ 1 cơ hội cần nắm và 1 rủi ro cần kiểm chứng trước khi chốt quyết định sự nghiệp.`,
      };
    },
  },
  {
    category: 'personal_direction',
    labelVi: 'Định hướng cá nhân',
    intent: 'self_direction',
    relationshipState: 'none',
    spreadCompatibility: ['one', 'three', 'five_deep', 'custom'],
    requiredFacts: ['personal_direction_or_future_path'],
    excludedContexts: ['pure_ex_reconcile'],
    counterEvidence: ['explicit_no_self_development_advice'],
    epistemicLimitations:
      'Định hướng cá nhân là quá trình thử nghiệm và điều chỉnh thực tế; lá bài chỉ gợi mở góc nhìn ưu tiên chứ không ấn định con đường duy nhất.',
    authoredReason:
      'Hỗ trợ người trẻ Việt Nam đang mất phương hướng hoặc chuyển giai đoạn xây lộ trình rõ ràng, thực tế.',
    singleCardIds: [
      'major-00', 'major-09', 'major-17', 'major-07', 'major-20', 'major-21',
      'wands-02', 'wands-03', 'pentacles-08', 'major-01', 'major-14', 'swords-01',
      'major-13', 'cups-08', 'pentacles-09', 'major-10', 'wands-01', 'swords-06',
      'major-04', 'pentacles-07', 'major-08', 'major-19',
    ],
    crossCardPairs: [
      ['major-09', 'major-17', 'Giai đoạn chững lại không phải tụt hậu mà là lúc lắng xuống để tìm lại la bàn giá trị của riêng mình'],
      ['major-00', 'pentacles-08', 'Khởi đầu mới cần vừa đủ dũng cảm thử nghiệm vừa đủ kỷ luật rèn một kỹ năng cốt lõi'],
      ['wands-02', 'major-07', 'Thu hẹp từ năm dự định mơ hồ xuống một mục tiêu ưu tiên trong 90 ngày tới sẽ phá vỡ cảm giác mông lung'],
      ['major-13', 'major-20', 'Khép lại những mục tiêu cũ đã không còn phù hợp để lắng nghe tiếng gọi rõ ràng hơn cho chặng mới'],
      ['cups-08', 'wands-03', 'Rời khỏi một lối mòn an toàn nhưng trống rỗng để mở rộng chân trời học hỏi thực tế'],
      ['major-01', 'pentacles-09', 'Tận dụng ngay kỹ năng và nguồn lực sẵn có thay vì chờ đến khi mọi điều kiện hoàn hảo'],
      ['major-14', 'pentacles-07', 'Xây định hướng cá nhân theo nhịp thử–đo–điều chỉnh bền vững thay vì thay đổi cực đoan'],
      ['swords-01', 'major-04', 'Viết rõ 3 tiêu chí sống không thỏa hiệp giúp loại bỏ nhanh các lựa chọn gây phân tâm'],
      ['major-10', 'major-08', 'Khi hoàn cảnh bên ngoài biến chuyển, giữ nhịp ổn định nội tại giúp bạn đón cơ hội đúng lúc'],
      ['wands-01', 'pentacles-08', 'Biến cảm hứng chợt đến thành dự án nhỏ có đầu ra cụ thể trong 2 tuần để kiểm chứng độ hợp'],
      ['swords-06', 'major-19', 'Dịch chuyển dần khỏi giai đoạn mệt mỏi sẽ mang lại sự sáng tỏ thực tế hơn là ngồi suy nghĩ mãi một chỗ'],
      ['major-21', 'major-00', 'Tổng kết bài học đã hoàn thành trước khi bước vào chu kỳ mới với tâm thế nhẹ nhàng'],
      ['major-09', 'wands-02', 'Tách kỳ vọng xã hội khỏi điều bạn thật sự muốn dành 2 năm tới để xây dựng'],
      ['pentacles-09', 'major-17', 'Tự chủ từng mảng nhỏ trong đời sống hàng ngày là nền tảng vững nhất cho niềm tin tương lai'],
      ['major-07', 'major-14', 'Tiến nhanh đúng hướng quan trọng hơn chạy vội trong áp lực đồng trang lứa'],
      ['major-20', 'major-01', 'Đánh thức một năng lực bạn từng bỏ quên và kiểm chứng nó qua hành động nhỏ ngay tuần này'],
    ],
    buildProposition: (cardId, orientation) => {
      const c = getCardInfo(cardId);
      return {
        coreProposition: `Về định hướng cá nhân, ${cardSignalPhrase(cardId, orientation)} Tập trung vào bước thử nghiệm nhỏ có thể kiểm chứng thay vì tạo áp lực phải thấy rõ cả 10 năm tới.`,
        recommendedExpression: `Diễn giải ${c.nameVi} ấm áp, thực tế, tránh sáo ngữ "vũ trụ đang sắp đặt".`,
      };
    },
    buildCrossProposition: (a, b, note) => {
      const ca = getCardInfo(a);
      const cb = getCardInfo(b);
      return {
        coreProposition: `Mạch định hướng ${ca.nameVi} → ${cb.nameVi}: ${note}.`,
        recommendedExpression: `Kết nối hành trình từ suy ngẫm sang 1 bước hành động nhỏ rõ ràng trong tuần tới.`,
      };
    },
  },
  {
    category: 'self_awareness',
    labelVi: 'Tự nhận thức',
    intent: 'self_direction',
    relationshipState: 'none',
    spreadCompatibility: ['one', 'three', 'five_deep', 'custom'],
    requiredFacts: ['self_reflection_or_emotional_clarity'],
    excludedContexts: ['explicit_no_psychology_opt_out', 'pure_symbolic_future_partner'],
    counterEvidence: ['user_refused_self_improvement_or_healing'],
    epistemicLimitations:
      'Tự nhận thức qua Tarot mang tính phản tư nhẹ nhàng, không thay thế tham vấn tâm lý hay chẩn đoán sức khỏe tinh thần.',
    authoredReason:
      'Tăng độ tinh tế về emotional granularity và phản tư có trách nhiệm mà không giả làm nhà trị liệu.',
    singleCardIds: [
      'major-02', 'major-09', 'major-08', 'major-14', 'major-18', 'major-15',
      'swords-08', 'swords-09', 'cups-04', 'cups-05', 'cups-09', 'pentacles-09',
      'major-12', 'major-17', 'major-19', 'major-20', 'swords-04', 'cups-13',
      'swords-13', 'wands-09', 'major-11', 'swords-01',
    ],
    crossCardPairs: [
      ['major-02', 'swords-01', 'Gọi đúng tên cảm xúc bên trong giúp giảm áp lực hơn nhiều so với cố gạt nó sang một bên'],
      ['major-18', 'major-19', 'Phân biệt giữa nỗi sợ do tưởng tượng phóng đại và dữ kiện thật đang diễn ra trước mắt'],
      ['swords-08', 'major-12', 'Đôi khi cảm giác bế tắc đến từ một quy tắc khắt khe bạn tự đặt cho mình hơn là rào cản bên ngoài'],
      ['cups-05', 'major-17', 'Cho phép mình thừa nhận điều đáng tiếc mà không tự quy kết rằng bản thân kém cỏi'],
      ['major-15', 'major-08', 'Nhận diện thói quen tìm sự công nhận bên ngoài để dịu bất an, rồi dần xây sự vững vàng từ bên trong'],
      ['swords-04', 'cups-09', 'Học cách nghỉ ngơi mà không thấy tội lỗi là nền tảng để cảm xúc quay về trạng thái sáng rõ'],
      ['cups-04', 'major-20', 'Cảm giác chán nản đôi khi là tín hiệu bạn đã vượt qua giai đoạn cũ và cần một thử thách có ý nghĩa hơn'],
      ['wands-09', 'major-14', 'Phòng vệ quá mức sau những lần hụt hẫng khiến bạn mệt; ranh giới mềm mà rõ giúp bạn vừa an toàn vừa nhẹ lòng'],
      ['swords-09', 'swords-04', 'Khi đầu óc xoay vòng quá nhiều kịch bản xấu, dừng suy nghĩ và quay về nhịp sinh hoạt cơ bản là ưu tiên'],
      ['cups-13', 'swords-13', 'Cân bằng giữa sự nhạy cảm thấu hiểu bản thân và khả năng giữ ranh giới tỉnh táo'],
      ['major-11', 'major-09', 'Tự nhìn nhận trung thực cả điểm mạnh lẫn điểm mình còn né tránh mà không phán xét khắc nghiệt'],
      ['pentacles-09', 'major-19', 'Ghi nhận những bước tiến nhỏ mỗi ngày thay vì chỉ đo giá trị bản thân bằng cột mốc lớn'],
      ['major-12', 'swords-01', 'Đổi góc nhìn từ "tại sao chuyện này xảy ra với mình" sang "điều gì đang nằm trong tầm kiểm soát của mình"'],
      ['major-08', 'cups-13', 'Sự kiên nhẫn tử tế với chính mình giúp tháo gỡ áp lực tự trách hiệu quả hơn ép bản thân mạnh mẽ'],
      ['major-18', 'major-02', 'Chấp nhận rằng có những điều tạm thời chưa rõ ràng cũng là một dạng bình tĩnh trưởng thành'],
      ['major-17', 'pentacles-09', 'Sự thanh thản bền vững đến từ sống khớp với nhịp thật của mình hơn là chạy theo hình mẫu bên ngoài'],
    ],
    buildProposition: (cardId, orientation) => {
      const c = getCardInfo(cardId);
      return {
        coreProposition: `Ở tầng tự nhận thức, ${cardSignalPhrase(cardId, orientation)} Hỗ trợ gọi đúng sắc thái cảm xúc và nhìn rõ lựa chọn cá nhân mà không tự suy diễn sang chấn.`,
        recommendedExpression: `Chỉ kích hoạt góc nhìn tự nhận thức từ ${c.nameVi} khi người xem không từ chối tâm lý học; giữ giọng ấm áp, không giáo điều.`,
      };
    },
    buildCrossProposition: (a, b, note) => {
      const ca = getCardInfo(a);
      const cb = getCardInfo(b);
      return {
        coreProposition: `Phản tư tự nhận thức ${ca.nameVi} ↔ ${cb.nameVi}: ${note}.`,
        recommendedExpression: `Phản chiếu chính xác sắc thái cảm xúc người xem kể, không dùng hiệu ứng Barnum.`,
      };
    },
  },
  {
    category: 'multi_entity_queries',
    labelVi: 'Câu hỏi nhiều đối tượng',
    intent: 'decision',
    relationshipState: 'new_person_present',
    spreadCompatibility: ['three', 'four_love', 'five_deep', 'custom'],
    requiredFacts: ['multiple_distinct_entities_mentioned'],
    excludedContexts: ['single_entity_simple_lookup'],
    counterEvidence: ['only_one_entity_present'],
    epistemicLimitations:
      'Khi câu hỏi nhắc tới từ hai người trở lên (ví dụ: người cũ và người mới, hoặc hai phương án), cần tách rõ từng đối tượng và không gộp dữ kiện của người này sang người kia.',
    authoredReason:
      'Ngăn triệt để lỗi trộn thực thể giữa người yêu cũ, người từng thích, người mới đang nhắn tin và bạn bè/đồng nghiệp.',
    singleCardIds: [
      'major-06', 'swords-02', 'pentacles-02', 'cups-07', 'major-11', 'wands-02',
      'cups-06', 'cups-01', 'cups-08', 'swords-01', 'major-14', 'major-13',
      'major-07', 'pentacles-07', 'wands-05', 'cups-02', 'major-09', 'major-17',
      'swords-06', 'pentacles-03', 'major-19', 'major-20',
    ],
    crossCardPairs: [
      ['cups-06', 'cups-01', 'Tách rõ ký ức quen thuộc của người cũ khỏi sức sống mới mẻ của người mới hiện tại; không so sánh khập khiễng'],
      ['major-13', 'major-00', 'Đóng lại dư âm với đối tượng trước là điều kiện công bằng để bước vào kết nối với đối tượng mới'],
      ['swords-02', 'major-06', 'Khi đứng giữa hai người hoặc hai mối quan hệ, tiêu chí quan trọng là sự nhất quán hành động chứ không phải cảm xúc chớp nhoáng'],
      ['pentacles-02', 'major-11', 'Tránh giữ hai kết nối song song trong mập mờ; minh bạch sớm giúp giảm tổn thương cho tất cả'],
      ['cups-08', 'cups-02', 'Dứt khoát khép lại mối dây một chiều để dành trọn sự hiện diện cho người đang thực sự bước về phía bạn'],
      ['cups-07', 'swords-01', 'Đặt dữ kiện thực tế của từng đối tượng thành hai cột riêng để tránh chiếu bóng người cũ lên người mới'],
      ['wands-05', 'major-14', 'Khi ý kiến gia đình/bạn bè xung đột với lựa chọn tình cảm của bạn, tách rõ vai trò từng bên trước khi phản hồi'],
      ['swords-06', 'major-17', 'Nếu người yêu cũ đã có người mới, trọng tâm lành mạnh là hành trình bước tiếp của bạn chứ không phải dõi theo họ'],
      ['major-07', 'pentacles-07', 'Phân biệt đối tượng mang lại cảm giác kịch tính nhanh với đối tượng có nhịp xây dựng ổn định'],
      ['major-09', 'swords-01', 'Tách cảm giác cô đơn muốn có người bù đắp khỏi mong muốn thực sự gắn bó với một cá nhân cụ thể'],
      ['major-20', 'cups-01', 'Khi người cũ quay lại đúng lúc người mới xuất hiện, kiểm tra xem điều cũ đã thật sự đổi chưa trước khi so sánh'],
      ['wands-02', 'major-11', 'Đặt câu hỏi công tâm: ở cạnh đối tượng nào bạn cảm thấy bình tĩnh, được tôn trọng và là chính mình nhất?'],
      ['pentacles-03', 'cups-02', 'Phân biệt đồng nghiệp/đối tác hợp tác ăn ý với tín hiệu tình cảm lãng mạn rõ ràng'],
      ['cups-06', 'swords-06', 'Ghi nhận điều từng có ở quá khứ nhưng giữ ranh giới để nó không chi phối quyết định ở hiện tại'],
      ['major-14', 'major-19', 'Sự rõ ràng với từng đối tượng theo đúng vị trí của họ giúp năng lượng của bạn không bị phân mảnh'],
      ['swords-02', 'pentacles-03', 'Nếu đang phân vân giữa hai nhóm/hai công ty/hai người, hãy kiểm chứng bằng một cuộc trao đổi thực tế ở từng phía'],
    ],
    buildProposition: (cardId, orientation) => {
      const c = getCardInfo(cardId);
      return {
        coreProposition: `Trong câu hỏi có nhiều đối tượng, ${cardSignalPhrase(cardId, orientation)} Giữ ranh giới danh tính rạch ròi cho từng đối tượng (người cũ / người từng thích / người mới / người thứ ba) và chỉ tập trung vào đối tượng người hỏi đặt câu hỏi chính.`,
        recommendedExpression: `Nhắc đích danh đúng vai trò từng đối tượng khi luận giải ${c.nameVi} để tuyệt đối không trộn bối cảnh.`,
      };
    },
    buildCrossProposition: (a, b, note) => {
      const ca = getCardInfo(a);
      const cb = getCardInfo(b);
      return {
        coreProposition: `Phân tách đa đối tượng qua ${ca.nameVi} ↔ ${cb.nameVi}: ${note}.`,
        recommendedExpression: `Đặt hai trục đối chiếu rõ ràng theo đúng vị trí lá bài, không gán cảm xúc của nhân vật A sang nhân vật B.`,
      };
    },
  },
  {
    category: 'conversation_corrections',
    labelVi: 'Hội thoại có thông tin đính chính',
    intent: 'follow_up',
    relationshipState: 'none',
    spreadCompatibility: ['one', 'three', 'four_love', 'five_deep', 'custom'],
    requiredFacts: ['user_corrected_previous_fact'],
    excludedContexts: ['first_turn_no_correction'],
    counterEvidence: ['no_correction_present'],
    epistemicLimitations:
      'Khi người dùng đính chính dữ kiện ở lượt hỏi tiếp nối, dữ kiện mới lập tức thay thế giả định cũ (superseded fact) và bắt buộc cập nhật luận điểm trên đúng trải bài đang mở.',
    authoredReason:
      'Đảm bảo hội thoại nhiều lượt biết cập nhật Context Snapshot, không lặp bài cũ và không giữ giả định đã bị người dùng bác bỏ.',
    singleCardIds: [
      'swords-01', 'major-11', 'major-12', 'major-20', 'major-14', 'major-19',
      'pentacles-03', 'wands-08', 'swords-06', 'major-02', 'cups-02', 'pentacles-07',
      'major-01', 'major-07', 'wands-02', 'cups-08', 'pentacles-08', 'major-08',
      'major-09', 'swords-11', 'major-17', 'pentacles-01',
    ],
    crossCardPairs: [
      ['swords-01', 'major-12', 'Thông tin đính chính vừa nêu xoay lại hoàn toàn góc nhìn trên cùng trải bài; bỏ ngay giả định cũ'],
      ['major-11', 'major-19', 'Cập nhật lại cán cân luận giải dựa trên dữ kiện mới xác nhận, giữ sự trung thực và ngắn gọn'],
      ['major-20', 'swords-06', 'Khi người xem làm rõ mục tiêu thật, kết luận phải đổi hướng tương ứng thay vì lặp lại lời giải lượt 1'],
      ['major-14', 'pentacles-03', 'Nối mượt dữ kiện đính chính vào đúng các lá bài đã rút mà không yêu cầu rút lại bộ bài mới'],
      ['wands-08', 'swords-01', 'Đi thẳng vào điểm vừa đính chính ngay câu đầu tiên để người xem biết câu chuyện của họ được lắng nghe trọn vẹn'],
      ['major-02', 'major-19', 'Chi tiết mới làm lộ phần ẩn của lá bài trước đó — diễn giải lại đúng lớp nghĩa tương ứng'],
      ['cups-02', 'major-11', 'Khi người xem đính chính danh xưng mối quan hệ (vd: chưa từng yêu nhau), sửa lập tức cách gọi và điều chỉnh gợi ý'],
      ['pentacles-07', 'wands-02', 'Nếu mốc thời gian thay đổi (vd: đã xảy ra chứ không phải sắp xảy ra), chuyển trọng tâm sang ứng xử hiện tại'],
      ['major-01', 'pentacles-08', 'Chuyển từ phân tích chung sang giải pháp sát hoàn cảnh cụ thể vừa được bổ sung'],
      ['cups-08', 'major-08', 'Khi người xem đính chính rằng họ KHÔNG muốn quay lại, dừng mọi gợi ý hàn gắn và chuyển sang củng cố ranh giới'],
      ['swords-11', 'major-17', 'Không hỏi lại thông tin người xem đã cung cấp; chỉ tập trung làm rõ điểm mới họ vừa nhấn mạnh'],
      ['major-07', 'pentacles-01', 'Định hình lại bước đi thực tế theo giới hạn mới người xem vừa xác nhận'],
      ['major-09', 'swords-01', 'Ghi nhận ngắn gọn 1 câu về điều vừa được đính chính rồi giải mã trực diện bằng lá bài đã có'],
      ['major-14', 'cups-02', 'Giữ giọng tự nhiên, cầu thị khi cập nhật hiểu biết về câu chuyện của người xem'],
      ['swords-06', 'major-20', 'Đánh dấu dữ kiện cũ là đã thay thế (superseded) để các lượt tiếp theo không lặp lại sai sót'],
      ['major-19', 'pentacles-03', 'Đảm bảo Golden Insight của lượt hỏi tiếp nối hoàn toàn mới mẻ và bám sát thông tin vừa đính chính'],
    ],
    buildProposition: (cardId, orientation) => {
      const c = getCardInfo(cardId);
      return {
        coreProposition: `Khi người xem đính chính thông tin ở lượt tiếp nối, tái đọc ${cardSignalPhrase(cardId, orientation)} theo đúng dữ kiện mới nhất (superseded facts bị loại bỏ hoàn toàn).`,
        recommendedExpression: `Mở đầu trực tiếp bằng việc ghi nhận điểm người xem vừa làm rõ, rồi nối gọn vào ${c.nameVi} mà không lặp lại đoạn luận giải cũ.`,
      };
    },
    buildCrossProposition: (a, b, note) => {
      const ca = getCardInfo(a);
      const cb = getCardInfo(b);
      return {
        coreProposition: `Cập nhật mạch tiếp nối ${ca.nameVi} ↔ ${cb.nameVi} sau đính chính: ${note}.`,
        recommendedExpression: `Trả lời sắc gọn 160–280 từ, tuyệt đối tôn trọng dữ kiện vừa sửa đổi.`,
      };
    },
  },
  {
    category: 'multi_timeline_queries',
    labelVi: 'Câu hỏi nhiều mốc thời gian',
    intent: 'general',
    relationshipState: 'none',
    spreadCompatibility: ['three', 'five_deep', 'custom'],
    requiredFacts: ['multiple_timeline_markers'],
    excludedContexts: ['single_instant_only'],
    counterEvidence: ['no_timeline_distinction'],
    epistemicLimitations:
      'Tarot mô tả dòng chuyển dịch xu hướng giữa quá khứ – hiện tại – tương lai gần, không ấn định ngày giờ chính xác cho sự kiện tương lai.',
    authoredReason:
      'Xử lý chuẩn các câu hỏi có nhiều mốc thời gian (trước đây / hiện tại / sắp tới) để không đảo ngược trật tự nhân quả.',
    singleCardIds: [
      'major-10', 'major-13', 'major-14', 'major-20', 'major-21', 'cups-06',
      'swords-06', 'wands-03', 'pentacles-07', 'wands-08', 'major-00', 'major-07',
      'pentacles-08', 'major-17', 'major-19', 'major-12', 'cups-08', 'wands-02',
      'pentacles-01', 'swords-01', 'major-09', 'major-16',
    ],
    crossCardPairs: [
      ['cups-06', 'wands-03', 'Gắn đúng sự kiện quá khứ ở vị trí đầu và hướng mở phía trước ở vị trí cuối, không kéo chuyện cũ thành hiện tại'],
      ['major-13', 'major-00', 'Mốc chuyển giao rõ ràng: một giai đoạn đã khép lại hoàn toàn để mở ra chu kỳ mới chưa viết sẵn'],
      ['pentacles-07', 'wands-08', 'Giai đoạn tích lũy chậm ở hiện tại là tiền đề cho bước tăng tốc ở mốc thời gian kế tiếp'],
      ['swords-06', 'major-17', 'Quá trình chuyển từ giai đoạn căng thẳng cũ sang giai đoạn hồi phục đang diễn ra theo từng nấc'],
      ['major-12', 'major-07', 'Nhịp chững lại hiện tại mang tính chuẩn bị chiến lược cho bước tiến chủ động ở chặng sau'],
      ['major-16', 'pentacles-01', 'Biến cố đã qua làm rõ những gì không bền, từ đó mở ra nền tảng thực tế hơn ở hiện tại'],
      ['major-10', 'major-14', 'Chu kỳ thời vận đang xoay chuyển dần; kiên nhẫn điều chỉnh theo nhịp thực tế hiệu quả hơn đốt cháy giai đoạn'],
      ['cups-08', 'major-21', 'Hoàn tất một chương cũ rồi mới bước tiếp giúp tránh mang theo dang dở sang mốc thời gian mới'],
      ['pentacles-08', 'major-19', 'Những gì bạn duy trì đều đặn trong 1–3 tháng này sẽ định hình rõ kết quả ở giai đoạn tiếp theo'],
      ['major-09', 'wands-02', 'Từ giai đoạn tự nhìn lại quá khứ chuyển sang giai đoạn lập kế hoạch chủ động cho thời gian tới'],
      ['swords-01', 'pentacles-07', 'Phân biệt sự kiện đã xảy ra (quá khứ) với nỗi lo dự phòng (tương lai) để không xử lý nhầm thì'],
      ['major-20', 'major-21', 'Bước ngoặt nhận thức ở hiện tại giúp khép lại vòng lặp cũ kéo dài nhiều tháng qua'],
      ['wands-02', 'wands-03', 'Từ lúc mới lên ý tưởng sang lúc bắt đầu triển khai và quan sát tín hiệu phản hồi đầu tiên'],
      ['major-14', 'major-17', 'Tiến độ phục hồi hoặc phát triển cần nhịp đều đặn thay vì kỳ vọng thay đổi chỉ sau một đêm'],
      ['cups-06', 'major-13', 'Tôn trọng giá trị của mốc quá khứ nhưng xác nhận rõ hoàn cảnh hiện tại đã bước sang trang khác'],
      ['pentacles-01', 'wands-03', 'Hạt giống mới vừa xuất hiện ở hiện tại cần theo dõi qua vài mốc ngắn hạn thay vì vội kết luận kết quả cuối'],
    ],
    buildProposition: (cardId, orientation) => {
      const c = getCardInfo(cardId);
      return {
        coreProposition: `Trên trục nhiều mốc thời gian, ${cardSignalPhrase(cardId, orientation)} Neo chặt từng sự kiện vào đúng mốc quá khứ – hiện tại – tương lai mà người xem đã kể.`,
        recommendedExpression: `Đặt ${c.nameVi} vào đúng vị trí trải bài để tạo mạch câu chuyện liền lạc theo thời gian, không tiên tri ngày cứng.`,
      };
    },
    buildCrossProposition: (a, b, note) => {
      const ca = getCardInfo(a);
      const cb = getCardInfo(b);
      return {
        coreProposition: `Chuyển dịch theo thời gian ${ca.nameVi} → ${cb.nameVi}: ${note}.`,
        recommendedExpression: `Giữ rõ đâu là sự kiện đã xong, đâu là trạng thái đang diễn ra và đâu chỉ là xu hướng có thể điều chỉnh.`,
      };
    },
  },
  {
    category: 'negation_and_counterfactual',
    labelVi: 'Câu hỏi phủ định và phản thực tế',
    intent: 'decision',
    relationshipState: 'none',
    spreadCompatibility: ['one', 'three', 'four_love', 'five_deep', 'custom'],
    requiredFacts: ['negation_or_counterfactual_clause'],
    excludedContexts: ['simple_positive_affirmation_only'],
    counterEvidence: ['polarity_flipped_to_opposite'],
    epistemicLimitations:
      'Với câu hỏi phản thực tế ("giá như lúc đó...", "nếu không làm..."), Tarot không thể chứng minh kịch bản chưa từng xảy ra mà chỉ soi sáng bài học cho lựa chọn hiện tại.',
    authoredReason:
      'Đảm bảo tuyệt đối không đảo nghĩa phủ định ("không muốn quay lại" ≠ "muốn quay lại") và xử lý tỉnh táo câu hỏi phản thực tế.',
    singleCardIds: [
      'swords-01', 'major-11', 'cups-05', 'cups-08', 'major-13', 'swords-06',
      'major-12', 'major-08', 'major-09', 'swords-02', 'wands-07', 'pentacles-04',
      'major-20', 'major-17', 'swords-04', 'swords-09', 'major-14', 'pentacles-09',
      'major-19', 'wands-02', 'major-04', 'major-00',
    ],
    crossCardPairs: [
      ['cups-05', 'swords-01', 'Câu hỏi "giá như lúc đó chọn khác" thường xuất phát từ tiếc nuối; tách bài học thực tế khỏi việc tự trách bản thân'],
      ['cups-08', 'wands-07', 'Khi người xem khẳng định KHÔNG muốn quay lại, tôn trọng tuyệt đối ranh giới đó và tập trung vào sự bình an phía trước'],
      ['major-12', 'major-19', 'Không thể quay ngược quyết định cũ, nhưng có thể dùng góc nhìn mới để không lặp lại khuôn mẫu tương tự'],
      ['swords-09', 'swords-04', 'Vòng lặp tự hỏi "nếu không làm vậy thì sao" dễ gây mệt mỏi; đưa tâm trí trở về bước nhỏ làm được hôm nay'],
      ['major-13', 'major-17', 'Chấp nhận điều đã không xảy ra giúp giải phóng năng lượng cho các khả năng thực sự còn mở'],
      ['swords-02', 'major-11', 'Khi người xem nói rõ KHÔNG cần lời khuyên chữa lành hoặc KHÔNG muốn một phương án, loại trừ hoàn toàn phương án đó'],
      ['major-20', 'major-00', 'Nhìn lại quyết định cũ bằng con mắt công bằng: ở thời điểm đó bạn đã chọn dựa trên những gì bạn biết lúc ấy'],
      ['pentacles-04', 'swords-06', 'Phân biệt giữa không muốn thay đổi vì sợ rủi ro với chủ động từ chối vì thực sự không phù hợp'],
      ['major-08', 'pentacles-09', 'Giữ sự bình tĩnh tự tôn khi nói "không" với những điều đi ngược lại giá trị của bạn'],
      ['major-09', 'major-14', 'Biến câu hỏi phản thực tế thành một nguyên tắc rõ ràng áp dụng cho lần đứng trước ngã rẽ tiếp theo'],
      ['swords-01', 'wands-02', 'Dữ kiện phủ định ("chưa từng yêu", "không muốn quay lại", "không phải lỗi của...") là neo cứng không được phép đảo ngược'],
      ['cups-05', 'major-20', 'Tiếc nuối cho thấy điều đó từng quan trọng với bạn, không có nghĩa con đường hiện tại đã hết cơ hội'],
      ['swords-06', 'major-00', 'Bước tiếp từ điểm đang đứng thực tế hơn mãi chạy lại kịch bản giả định trong quá khứ'],
      ['major-11', 'major-04', 'Xác định rõ phạm vi điều bạn từ chối giúp quyết định hiện tại sắc nét và đỡ tốn năng lượng hơn'],
      ['major-17', 'major-19', 'Thay vì cố chứng minh kịch bản "giá như" có tốt hơn không, hãy tập trung xây chất lượng cho lựa chọn hiện hữu'],
      ['wands-07', 'swords-01', 'Bảo vệ ranh giới phủ định của người xem một cách dứt khoát và tôn trọng'],
    ],
    buildProposition: (cardId, orientation) => {
      const c = getCardInfo(cardId);
      return {
        coreProposition: `Với mệnh đề phủ định hoặc phản thực tế, ${cardSignalPhrase(cardId, orientation)} Giữ nguyên cực tính (polarity) của mọi điều người xem đã phủ định và chuyển câu hỏi "giá như" thành góc nhìn hữu ích cho hiện tại.`,
        recommendedExpression: `Xác nhận trực diện điều người xem đã phủ định trước khi diễn giải ${c.nameVi}; tuyệt đối không khuyên ngược lại ranh giới họ đặt ra.`,
      };
    },
    buildCrossProposition: (a, b, note) => {
      const ca = getCardInfo(a);
      const cb = getCardInfo(b);
      return {
        coreProposition: `Xử lý phủ định & phản thực tế qua ${ca.nameVi} ↔ ${cb.nameVi}: ${note}.`,
        recommendedExpression: `Tôn trọng 100% sự thật đã phủ định và không giả vờ biết kết quả của kịch bản chưa từng xảy ra.`,
      };
    },
  },
];

/**
 * Generates the curated, strictly non-paraphrase V5 Derived Knowledge Layer.
 * - 16 priority categories x (22 single-card upright + 22 single-card reversed + 16 cross-card pairs) = 960 unique records
 *   (well within the 1,500-record quality cap, zero mass-paraphrased bloat, 100% anchored in real RWS cards).
 */
export function buildDerivedKnowledgeV5Records(): DerivedKnowledgeRecordV5[] {
  const records: DerivedKnowledgeRecordV5[] = [];
  let seq = 1;

  for (const bp of CATEGORY_BLUEPRINTS) {
    const catTag = bp.category.toUpperCase().replace(/[^A-Z0-9]+/g, '_');

    // 1. Single-card upright & reversed records (22 x 2 = 44 per category)
    for (const cardId of bp.singleCardIds) {
      for (const orientation of ['upright', 'reversed'] as const) {
        const built = bp.buildProposition(cardId, orientation);
        records.push({
          id: `ARCANA-V5-${catTag}-${String(seq).padStart(4, '0')}`,
          sourceType:
            bp.category === 'multi_entity_queries' ||
            bp.category === 'conversation_corrections' ||
            bp.category === 'multi_timeline_queries' ||
            bp.category === 'negation_and_counterfactual'
              ? 'derived_v5_vietnamese_context'
              : 'derived_v5_gap_fill',
          category: bp.category,
          cardIds: [cardId],
          orientation,
          spreadCompatibility: bp.spreadCompatibility,
          intent: bp.intent,
          relationshipState: bp.relationshipState,
          coreProposition: built.coreProposition,
          requiredFacts: bp.requiredFacts,
          excludedContexts: bp.excludedContexts,
          counterEvidence: bp.counterEvidence,
          epistemicLimitations: bp.epistemicLimitations,
          recommendedExpression: built.recommendedExpression,
          provenance: {
            layer: 'derived-v5',
            sourceVersion: '5.0.0',
            baseCorpusRef: 'ARCANA-KNOWLEDGE-CORPUS-10K-V3.1-RC2-HOTFIX',
            cardAnchors: [`${cardId}:${orientation}`],
            authoredReason: bp.authoredReason,
          },
        });
        seq += 1;
      }
    }

    // 2. Curated cross-card reasoning pairs (16 per category)
    for (const [cardA, cardB, dynamicNote] of bp.crossCardPairs) {
      const built = bp.buildCrossProposition(cardA, cardB, dynamicNote);
      records.push({
        id: `ARCANA-V5-${catTag}-PAIR-${String(seq).padStart(4, '0')}`,
        sourceType: 'derived_v5_cross_card',
        category: bp.category,
        cardIds: [cardA, cardB],
        orientation: 'mixed',
        spreadCompatibility: bp.spreadCompatibility.filter((s) => s !== 'one'),
        intent: bp.intent,
        relationshipState: bp.relationshipState,
        coreProposition: built.coreProposition,
        requiredFacts: bp.requiredFacts,
        excludedContexts: bp.excludedContexts,
        counterEvidence: bp.counterEvidence,
        epistemicLimitations: bp.epistemicLimitations,
        recommendedExpression: built.recommendedExpression,
        provenance: {
          layer: 'derived-v5',
          sourceVersion: '5.0.0',
          baseCorpusRef: 'ARCANA-KNOWLEDGE-CORPUS-10K-V3.1-RC2-HOTFIX',
          cardAnchors: [cardA, cardB],
          authoredReason: `${bp.authoredReason} (Cross-card pair: ${cardA} + ${cardB})`,
        },
      });
      seq += 1;
    }
  }

  return records;
}

export interface DerivedValidationResult {
  valid: boolean;
  totalRecords: number;
  categoryCounts: Record<string, number>;
  uniqueCardsCovered: number;
  errors: string[];
}

export function validateDerivedKnowledgeV5(
  records: DerivedKnowledgeRecordV5[],
  sourceEntryIds?: Set<string>
): DerivedValidationResult {
  const errors: string[] = [];
  const seenIds = new Set<string>();
  const seenSignatures = new Set<string>();
  const categoryCounts: Record<string, number> = {};
  const cardsCovered = new Set<string>();

  if (records.length === 0) {
    errors.push('Derived V5 record set is empty.');
  }
  if (records.length > DERIVED_V5_MAX_RECORDS) {
    errors.push(`Derived V5 record count (${records.length}) exceeds cap (${DERIVED_V5_MAX_RECORDS}).`);
  }

  for (const r of records) {
    if (!r.id || seenIds.has(r.id)) {
      errors.push(`Duplicate or empty derived ID: ${r.id}`);
    }
    seenIds.add(r.id);

    if (sourceEntryIds && sourceEntryIds.has(r.id)) {
      errors.push(`Derived ID collides with immutable source corpus ID: ${r.id}`);
    }

    if (!Array.isArray(r.cardIds) || r.cardIds.length === 0) {
      errors.push(`Record ${r.id} missing cardIds`);
    } else {
      for (const cid of r.cardIds) {
        if (!TAROT_DECK_MAP[cid]) {
          errors.push(`Record ${r.id} references invalid cardId: ${cid}`);
        } else {
          cardsCovered.add(cid);
        }
      }
    }

    const sig = `${r.category}|${r.cardIds.join('+')}|${r.orientation}`;
    if (seenSignatures.has(sig)) {
      errors.push(`Duplicate category+card+orientation signature in ${r.id}: ${sig}`);
    }
    seenSignatures.add(sig);

    if (!r.coreProposition || r.coreProposition.trim().length < 30) {
      errors.push(`Record ${r.id} has empty or too-short coreProposition`);
    }
    if (!r.epistemicLimitations || r.epistemicLimitations.trim().length < 20) {
      errors.push(`Record ${r.id} missing epistemicLimitations`);
    }
    if (!r.recommendedExpression || r.recommendedExpression.trim().length < 20) {
      errors.push(`Record ${r.id} missing recommendedExpression`);
    }
    if (!Array.isArray(r.requiredFacts) || r.requiredFacts.length === 0) {
      errors.push(`Record ${r.id} missing requiredFacts`);
    }
    if (!Array.isArray(r.excludedContexts) || r.excludedContexts.length === 0) {
      errors.push(`Record ${r.id} missing excludedContexts`);
    }
    if (!Array.isArray(r.counterEvidence) || r.counterEvidence.length === 0) {
      errors.push(`Record ${r.id} missing counterEvidence`);
    }
    if (!r.provenance?.layer || !r.provenance?.baseCorpusRef) {
      errors.push(`Record ${r.id} missing provenance metadata`);
    }

    categoryCounts[r.category] = (categoryCounts[r.category] ?? 0) + 1;
  }

  // Verify deck coverage sanity
  if (cardsCovered.size < Math.min(40, TAROT_DECK.length)) {
    errors.push(`Derived V5 covers too few distinct Tarot cards (${cardsCovered.size}).`);
  }

  return {
    valid: errors.length === 0,
    totalRecords: records.length,
    categoryCounts,
    uniqueCardsCovered: cardsCovered.size,
    errors,
  };
}
