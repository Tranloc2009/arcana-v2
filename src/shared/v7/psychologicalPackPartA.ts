import type { PsychologicalMechanismV7 } from './types';

/**
 * ARCANA V7 Psychological Knowledge Pack — Part A (36 Mechanisms):
 * Categories: emotion (8), motivation (6), need (7), ambivalence (7), relationship (8).
 * Strictly first-party original content grounded in PSY-001..PSY-005.
 * Never diagnoses clinical disorders or claims mind-reading certainty.
 */
export const PSYCHOLOGICAL_PACK_PART_A: PsychologicalMechanismV7[] = [
  // ===================== 1. EMOTION (8) =====================
  {
    mechanismId: 'MECH-EMO-01',
    category: 'emotion',
    nameVi: 'Phân biệt nhớ một người và nhớ cảm giác được gắn bó',
    nameEn: 'Distinguishing Person-Specific Longing from Attachment Warmth',
    scientificDefinition:
      'Phân hóa sắc thái cảm xúc (PSY-002) giữa nỗi nhớ một cá nhân cụ thể với nỗi nhớ cảm giác quen thuộc, an toàn hoặc có người đồng hành.',
    applicabilityConditions: ['Người dùng nhắc đến cảm giác nhớ nhung sau khoảng cách hoặc chia tay.'],
    supportingEvidencePatterns: ['nho nguoi ay', 'nho nguoi cu', 'thay nho', 'nho nhung', 'co don qua'],
    counterEvidencePatterns: ['khong con nho', 'het nho', 'khong quan tam nua'],
    emotionalIndicators: ['longing', 'loneliness'],
    relationshipIndicators: ['actual_ex_partner', 'past_unrequited_crush', 'current_crush', 'any'],
    alternativeExplanations: [
      'Nỗi nhớ xuất phát từ sự gắn bó thật sự với con người và kỷ niệm cùng họ.',
      'Nỗi nhớ trỗi dậy mạnh hơn vào những lúc nhịp sinh hoạt trống trải hoặc thiếu kết nối xã hội.',
    ],
    commonMisinterpretations: ['Cho rằng cứ thấy nhớ đồng nghĩa với việc nhất định phải quay lại.'],
    contraindications: ['Người dùng khẳng định đã dứt khoát không muốn quay lại hoặc chỉ hỏi chuyện công việc.'],
    relevantTarotSymbols: ['Six of Cups', 'Five of Cups', 'The Hermit'],
    sourceIds: ['PSY-002', 'PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Có thể điều đang làm bạn day dứt là ranh giới giữa việc nhớ chính con người họ và nhớ cảm giác từng có ai đó đồng hành gần gũi.',
      goldenInsightSeedVi:
        'Cảm giác nhớ một người không tự động có nghĩa là mối quan hệ ấy vẫn phù hợp với bạn ở hiện tại — đôi khi bạn đang nhớ sự ấm áp từng có nhiều hơn là thực tế những gì đã xảy ra.',
      openQuestionVi:
        'Khi nỗi nhớ xuất hiện rõ nhất, bạn đang nhớ điều gì cụ thể ở chính họ hay cảm giác được sẻ chia lúc đó?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Dạo này mình hay thấy nhớ người yêu cũ quá dù đã chia tay mấy tháng.', shouldTrigger: true, reason: 'Có dấu hiệu nhớ nhung rõ ràng.' },
      { input: 'Mình không còn nhớ người cũ nữa, chỉ muốn hỏi về công việc mới.', shouldTrigger: false, reason: 'Phủ định trực tiếp nỗi nhớ.' },
    ],
  },
  {
    mechanismId: 'MECH-EMO-02',
    category: 'emotion',
    nameVi: 'Tiếc nuối vì điều chưa từng kịp nói hoặc thử',
    nameEn: 'Unacted-Choice Regret vs Loss of Confirmed Reality',
    scientificDefinition:
      'Tâm lý tiếc nuối tập trung vào kịch bản "giá như" khi một cơ hội hay lời tỏ tình chưa từng được thực hiện (PSY-002).',
    applicabilityConditions: ['Người dùng chưa tỏ tình, bỏ lỡ thời điểm hoặc tiếc vì chưa thử.'],
    supportingEvidencePatterns: ['tiec nuoi', 'gia nhu', 'chua to tinh', 'chua kip noi', 'hoi han'],
    counterEvidencePatterns: ['khong tiec', 'khong hoi han'],
    emotionalIndicators: ['regret', 'longing'],
    relationshipIndicators: ['current_crush', 'past_unrequited_crush', 'any'],
    alternativeExplanations: [
      'Bạn đang tiếc cơ hội biết câu trả lời rõ ràng thay vì mãi tự đoán.',
      'Việc giữ kín cảm xúc trước đó thực ra là cách bạn tự bảo vệ mình khỏi rủi ro bị từ chối.',
    ],
    commonMisinterpretations: ['Tự trách bản thân yếu đuối vì đã không nói sớm hơn.'],
    contraindications: ['Người dùng đã tỏ tình rõ ràng và không nhắc đến nuối tiếc.'],
    relevantTarotSymbols: ['Five of Cups', 'Eight of Cups', 'Two of Wands'],
    sourceIds: ['PSY-002', 'PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Có vẻ nỗi tiếc ở đây không chỉ nằm ở kết quả, mà ở việc bạn vẫn chưa từng cho cảm xúc của mình một câu trả lời rõ ràng.',
      goldenInsightSeedVi:
        'Điều khiến một tình cảm chưa từng nói ra kéo dài rất lâu đôi khi không phải vì nó hoàn hảo, mà vì nó chưa từng có cơ hội va chạm với thực tế để khép lại hoặc bước tiếp.',
      openQuestionVi:
        'Nếu bỏ qua nỗi ngại bị từ chối trong vài phút, điều bạn sợ tiếc nhất sau vài tháng nữa là gì?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Tui thích bạn ấy lâu rồi mà chưa tỏ tình, giờ thấy tiếc nuối.', shouldTrigger: true, reason: 'Chưa tỏ tình kèm tiếc nuối.' },
      { input: 'Mình không tiếc gì chuyện đó nữa.', shouldTrigger: false, reason: 'Phủ định tiếc nuối.' },
    ],
  },
  {
    mechanismId: 'MECH-EMO-03',
    category: 'emotion',
    nameVi: 'Hụt hẫng do tương phản với kỳ vọng ban đầu',
    nameEn: 'Contrast-Driven Disappointment After Warm Baseline',
    scientificDefinition:
      'Theo nghiên cứu responsiveness baseline (Krueger & Forest 2022, PSY-004), sự sụt giảm nhiệt tình sau giai đoạn rất ấm áp tạo cảm giác hụt hẫng mạnh hơn mức lạnh nhạt ổn định từ đầu.',
    applicabilityConditions: ['Đối phương từng quan tâm nhiều nhưng sau đó lạnh nhạt hoặc giảm tương tác.'],
    supportingEvidencePatterns: ['luc quan tam', 'luc lanh nhat', 'truoc kia rat quan tam', 'hut hang', 'that vong', 'nong lanh'],
    counterEvidencePatterns: ['tu dau da lanh', 'khong he that vong', 'khong thay hut hang'],
    emotionalIndicators: ['disappointment', 'exhausted_by_inconsistency', 'hurt'],
    relationshipIndicators: ['current_crush', 'new_person_talking', 'getting_to_know', 'current_partner'],
    alternativeExplanations: [
      'Đối phương đang chịu áp lực công việc, lịch trình hoặc mệt mỏi cá nhân nên giảm năng lượng giao tiếp.',
      'Sự nhiệt tình ban đầu xuất phát từ hào hứng mới quen, còn nhịp hiện tại mới phản ánh mức độ đầu tư thật sự của họ.',
    ],
    commonMisinterpretations: ['Kết luận ngay rằng đối phương cố tình đùa giỡn hoặc hoàn toàn hết cảm tình.'],
    contraindications: ['Câu hỏi về người yêu tương lai chưa xuất hiện.'],
    relevantTarotSymbols: ['Five of Cups', 'Two of Pentacles', 'The Moon'],
    sourceIds: ['PSY-004', 'PSY-001', 'PSY-002'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Có thể điều khiến bạn khó chấp nhận những lúc họ lạnh nhạt là vì trước đó họ từng khiến bạn cảm thấy sự kết nối này rất đặc biệt.',
      goldenInsightSeedVi:
        'Điều làm bạn hụt hẫng có thể không chỉ là khoảng lặng hiện tại, mà là độ chênh quá lớn giữa cách họ từng khiến bạn tin vào sự đặc biệt và cách họ hành xử khi mọi thứ lắng xuống.',
      openQuestionVi:
        'Nếu tạm đặt ký ức lúc họ nhiệt tình nhất sang một bên, nhịp đối xử hiện tại có đủ khiến bạn thấy dễ chịu không?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Người ấy lúc quan tâm tôi rất nhiều, lúc lại lạnh nhạt khiến tôi hụt hẫng.', shouldTrigger: true, reason: 'Tương phản nóng lạnh rõ rệt.' },
      { input: 'Mình muốn hỏi về lộ trình học IELTS trong 3 tháng tới.', shouldTrigger: false, reason: 'Chủ đề học tập không liên quan.' },
    ],
  },
  {
    mechanismId: 'MECH-EMO-04',
    category: 'emotion',
    nameVi: 'Nhạy cảm trước cảm giác bị thay thế',
    nameEn: 'Threat of Displacement & Replacement Sensitivity',
    scientificDefinition:
      'Phản ứng cảm xúc bảo vệ khi nhận thấy vị trí ưu tiên của mình trước một người quan trọng dường như bị chia sẻ hoặc thay thế (PSY-002, PSY-004).',
    applicabilityConditions: ['Nhắc đến người mới của đối phương, người thứ ba, hoặc sợ bị thay thế.'],
    supportingEvidencePatterns: ['bi thay the', 'co nguoi moi', 'than voi nguoi khac', 'nguoi thu ba', 'ghen'],
    counterEvidencePatterns: ['khong ghen', 'khong quan tam ho quen ai'],
    emotionalIndicators: ['feeling_replaced', 'jealousy', 'hurt'],
    relationshipIndicators: ['actual_ex_partner', 'current_partner', 'current_crush', 'getting_to_know'],
    alternativeExplanations: [
      'Cảm giác nhói lên xuất phát từ việc chứng kiến sự chuyển dịch quá nhanh so với tốc độ bạn kịp thích nghi.',
      'Người thứ ba có thể chỉ là mối quan hệ xã giao hoặc bạn bè, chưa chắc mang nghĩa thay thế tình cảm.',
    ],
    commonMisinterpretations: ['Quy chụp đối phương phản bội hoặc khẳng định bản thân kém giá trị hơn người kia.'],
    contraindications: ['Câu hỏi hoàn toàn không nhắc đến người thứ ba hay sự so sánh.'],
    relevantTarotSymbols: ['Three of Swords', 'Five of Pentacles', 'Seven of Swords'],
    sourceIds: ['PSY-002', 'PSY-004'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Khi thấy sự chú ý của họ hướng về nơi khác, cảm giác chạnh lòng dễ chạm vào nỗi lo rằng vị trí của mình đang mờ dần.',
      goldenInsightSeedVi:
        'Cảm giác nhói lên khi thấy họ gần gũi ai khác thường nói về việc bạn vẫn còn coi trọng vị trí của mình trong lòng họ, hơn là chứng minh giá trị của bạn bị thu nhỏ.',
      openQuestionVi:
        'Điều khiến bạn khó chịu nhất lúc này là hành động cụ thể của họ hay cảm giác mình không còn được đặt ở vị trí ưu tiên?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Người yêu cũ mình vừa có người mới, mình thấy như bị thay thế quá nhanh.', shouldTrigger: true, reason: 'Có dấu hiệu bị thay thế.' },
      { input: 'Mình đang chọn trường đại học năm nay.', shouldTrigger: false, reason: 'Chủ đề chọn trường.' },
    ],
  },
  {
    mechanismId: 'MECH-EMO-05',
    category: 'emotion',
    nameVi: 'Tổn thương âm ỉ vì cảm giác không được lựa chọn rõ ràng',
    nameEn: 'Quiet Hurt of Feeling Unchosen or Kept Optional',
    scientificDefinition:
      'Nỗi buồn tinh tế khi một người vẫn nhận được sự tiếp xúc nhưng không thấy dấu hiệu cam kết hay ưu tiên rõ ràng (PSY-002, PSY-004).',
    applicabilityConditions: ['Mập mờ kéo dài, cảm giác như phương án dự phòng hoặc không được ưu tiên.'],
    supportingEvidencePatterns: ['khong duoc chon', 'du phong', 'map mo', 'khong ro rang', 'chi khi ranh', 'tui than'],
    counterEvidencePatterns: ['ho rat ro rang', 'ho luon uu tien'],
    emotionalIndicators: ['feeling_unchosen', 'hurt', 'unclear_standing'],
    relationshipIndicators: ['getting_to_know', 'current_crush', 'new_person_talking'],
    alternativeExplanations: [
      'Đối phương vẫn đang trong giai đoạn tìm hiểu chậm và chưa hình thành quyết định cam kết.',
      'Cả hai chưa từng nói thẳng kỳ vọng về mức độ ưu tiên nên mỗi người đang giữ một chuẩn khác nhau.',
    ],
    commonMisinterpretations: ['Khẳng định đối phương đang lợi dụng tình cảm mà chưa có dữ kiện.'],
    contraindications: ['Mối quan hệ đã xác nhận rõ ràng, ổn định.'],
    relevantTarotSymbols: ['Two of Pentacles', 'Seven of Cups', 'Queen of Swords'],
    sourceIds: ['PSY-002', 'PSY-004'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Có thể cảm giác tủi thân không chỉ đến từ việc họ ít nói, mà từ việc bạn không biết mình đang là một ưu tiên thật sự hay chỉ là sự tiện lợi khi họ rảnh.',
      goldenInsightSeedVi:
        'Sự mệt mỏi của một mối quan hệ mập mờ thường không nằm ở việc thiếu cảm xúc, mà ở việc bạn phải tự đoán vị trí của mình mỗi ngày thay vì được đối xử rõ ràng.',
      openQuestionVi:
        'Hành động cụ thể nào từ phía họ sẽ giúp bạn cảm thấy mình thật sự được tôn trọng và lựa chọn?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Hai đứa cứ mập mờ mãi, lúc nào họ rảnh mới tìm nên mình thấy tủi thân.', shouldTrigger: true, reason: 'Mập mờ và cảm giác không được ưu tiên.' },
      { input: 'Người yêu mình luôn ưu tiên và rất rõ ràng với mình.', shouldTrigger: false, reason: 'Counter-evidence rõ ràng.' },
    ],
  },
  {
    mechanismId: 'MECH-EMO-06',
    category: 'emotion',
    nameVi: 'Tự trách và xấu hổ khi nghĩ mình trao đi quá nhiều',
    nameEn: 'Self-Blame & Shame After Asymmetric Emotional Investment',
    scientificDefinition:
      'Sự pha trộn giữa tự trách và ngại ngùng khi người dùng đánh giá sự chân thành trước đây của mình là "dại" hoặc "lụy" (PSY-002, PSY-001).',
    applicabilityConditions: ['Người dùng tự trách, thấy xấu hổ, ngại hoặc tự cho mình quá lụy.'],
    supportingEvidencePatterns: ['xau ho', 'tu trach', 'thay minh dai', 'qua luy', 'tu ti', 'ngai qua'],
    counterEvidencePatterns: ['khong tu trach', 'tu hao'],
    emotionalIndicators: ['shame', 'regret', 'hurt'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Việc từng chân thành đầu tư phản ánh khả năng yêu nghiêm túc của bạn, không phải khuyết điểm.',
      'Cảm giác ngại ngùng lúc này có thể là tín hiệu cho thấy bạn đang muốn thiết lập lại ranh giới tự trọng.',
    ],
    commonMisinterpretations: ['Đánh đồng sự chân thành với sự yếu đuối.'],
    contraindications: ['Câu hỏi trung tính không có yếu tố tự trách hay xấu hổ.'],
    relevantTarotSymbols: ['Nine of Swords', 'Strength', 'Six of Wands'],
    sourceIds: ['PSY-002', 'PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Có vẻ bên cạnh nỗi buồn về chuyện đã qua, bạn còn đang khá khắt khe với chính mình vì đã từng đặt nhiều kỳ vọng.',
      goldenInsightSeedVi:
        'Việc bạn từng thật lòng không phải là lỗi cần xấu hổ — điều quan trọng bây giờ là cách bạn bảo vệ giới hạn của mình từ điểm này trở đi.',
      openQuestionVi:
        'Nếu một người bạn thân ở đúng vị trí của bạn lúc đó, bạn có trách họ nặng nề như cách bạn đang tự trách mình không?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình thấy xấu hổ và tự trách bản thân quá lụy vì cứ nhắn trước mãi.', shouldTrigger: true, reason: 'Tự trách rõ ràng.' },
      { input: 'Hôm nay năng lượng công việc của tôi ra sao?', shouldTrigger: false, reason: 'Không liên quan.' },
    ],
  },
  {
    mechanismId: 'MECH-EMO-07',
    category: 'emotion',
    nameVi: 'Hy vọng thận trọng đi kèm nỗi sợ lặp lại tổn thương',
    nameEn: 'Guarded Hope Tempered by Fear of Repeat Disappointment',
    scientificDefinition:
      'Trạng thái cảm xúc kép nơi hy vọng mới nhen nhóm luôn đi kèm cảnh giác tự vệ để tránh thất vọng thêm một lần nữa (PSY-002).',
    applicabilityConditions: ['Người dùng thấy tín hiệu tích cực nhưng vẫn e dè, sợ đặt kỳ vọng sai.'],
    supportingEvidencePatterns: ['hy vong', 'so that vong', 'lai nhan tin', 'ru di an', 'so tuong bo', 'so ao tuong'],
    counterEvidencePatterns: ['het hy vong hoan toan', 'khong quan tam'],
    emotionalIndicators: ['hope', 'insecurity'],
    relationshipIndicators: ['current_crush', 'new_person_talking', 'getting_to_know', 'getting_to_know'],
    alternativeExplanations: [
      'Tín hiệu chủ động của họ thật sự thể hiện mong muốn gặp gỡ và tìm hiểu sâu hơn.',
      'Lời mời gặp mặt có thể xuất phát từ sự quý mến bạn bè hoặc thói quen rủ người quen đi ăn mà chưa mang hàm ý yêu đương.',
    ],
    commonMisinterpretations: ['Coi một lời mời đơn lẻ là bằng chứng chắc chắn đối phương đã yêu mình.'],
    contraindications: ['Người dùng khẳng định đã hết tình cảm và không muốn tương tác.'],
    relevantTarotSymbols: ['The Star', 'Page of Cups', 'Seven of Pentacles'],
    sourceIds: ['PSY-002', 'PSY-004'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Khi thấy họ chủ động trở lại, một phần trong bạn dễ thấy ấm lên, nhưng phần lý trí lại lập tức giữ phanh vì sợ mình kỳ vọng quá nhanh.',
      goldenInsightSeedVi:
        'Bạn có thể đón nhận một tín hiệu tích cực bằng sự quan sát bình tĩnh mà không cần vội biến nó thành lời hứa — cũng không cần đóng chặt cửa chỉ để tự vệ.',
      openQuestionVi:
        'Nếu coi lần tương tác này là một dịp quan sát thay vì bài kiểm tra cuối cùng, bạn muốn chú ý điều gì nhất ở cách họ cư xử?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Tui thích ẻm 7 tháng r mà chưa tỏ tình, dạo này tui ko chủ động nx thì ẻm lại nt rủ đi ăn.', shouldTrigger: true, reason: 'Tín hiệu chủ động mới sau khoảng lùi tạo hy vọng thận trọng.' },
      { input: 'Tôi đã chia tay và không muốn liên lạc gì nữa.', shouldTrigger: false, reason: 'Không có tín hiệu hy vọng.' },
    ],
  },
  {
    mechanismId: 'MECH-EMO-08',
    category: 'emotion',
    nameVi: 'Sợ mất kết nối khi giảm mức độ chủ động',
    nameEn: 'Fear of Losing Connection Upon Stepping Back',
    scientificDefinition:
      'Lo âu xảy ra khi người dùng thử ngừng gồng gánh kết nối một chiều vì sợ sự im lặng sẽ làm mối quan hệ chấm dứt hoàn toàn (PSY-002, PSY-004).',
    applicabilityConditions: ['Người dùng lo rằng nếu mình không nhắn trước thì hai bên sẽ mất liên lạc hẳn.'],
    supportingEvidencePatterns: ['so mat ket noi', 'so mat lien lac', 'khong nhan thi im luon', 'so ho quen', 'ngung chu dong'],
    counterEvidencePatterns: ['mat lien lac cung duoc', 'khong so mat'],
    emotionalIndicators: ['fear_of_losing_connection', 'insecurity'],
    relationshipIndicators: ['current_crush', 'new_person_talking', 'getting_to_know', 'current_partner'],
    alternativeExplanations: [
      'Sự im lặng khi bạn lùi lại có thể phản ánh mức độ chủ động thật sự của đối phương.',
      'Đối phương cũng có thể e ngại làm phiền hoặc chờ tín hiệu rõ ràng từ bạn.',
    ],
    commonMisinterpretations: ['Tin rằng chỉ cần mình tiếp tục gồng gánh nhắn trước thì sẽ giữ được tình cảm thật.'],
    contraindications: ['Câu hỏi không liên quan đến duy trì kết nối.'],
    relevantTarotSymbols: ['Four of Pentacles', 'The Hanged Man', 'Two of Cups'],
    sourceIds: ['PSY-002', 'PSY-004'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Có thể lý do khiến bạn chần chừ khi lùi lại một bước là nỗi lo rằng nếu mình thôi chủ động, sợi dây kết nối sẽ đứt hẳn.',
      goldenInsightSeedVi:
        'Một kết nối chỉ tồn tại khi duy nhất một người liên tục kéo giữ thường khiến bạn mệt dần — đôi khi việc lùi lại một nhịp lại là cách trung thực nhất để nhìn thấy phần chủ động thật sự từ phía bên kia.',
      openQuestionVi:
        'Nếu bạn tạm dừng việc nhắn trước trong vài ngày, điều khiến bạn lo nhất là mất liên lạc hay phải đối diện với câu trả lời rằng họ không bước tới?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình sợ nếu mình ngừng chủ động thì hai đứa mất liên lạc luôn.', shouldTrigger: true, reason: 'Sợ mất kết nối trực tiếp.' },
      { input: 'Mất liên lạc cũng được, mình không quan tâm.', shouldTrigger: false, reason: 'Counter-evidence rõ ràng.' },
    ],
  },

  // ===================== 2. MOTIVATION (6) =====================
  {
    mechanismId: 'MECH-MOT-01',
    category: 'motivation',
    nameVi: 'Tự bảo vệ bằng cách rút lui trước khi bị từ chối',
    nameEn: 'Preemptive Withdrawal to Avoid Rejection Pain',
    scientificDefinition:
      'Động lực phòng vệ: chủ động lùi lại hoặc ngừng thể hiện tình cảm để giữ cảm giác kiểm soát trước nỗi sợ bị khước từ (PSY-001).',
    applicabilityConditions: ['Người dùng vẫn còn tình cảm nhưng chọn im lặng, không tỏ tình hoặc rút lui để đỡ đau.'],
    supportingEvidencePatterns: ['so bi tu choi', 'rut lui', 'khong dam noi', 'chua to tinh', 'khong chu dong nua', 'ngung theo duoi'],
    counterEvidencePatterns: ['da noi thang', 'khong so tu choi'],
    emotionalIndicators: ['insecurity', 'fear_of_losing_connection'],
    relationshipIndicators: ['current_crush', 'new_person_talking', 'getting_to_know'],
    alternativeExplanations: [
      'Việc tạm lùi lại giúp bạn bình tĩnh lại và tránh đầu tư quá sâu khi chưa có tín hiệu tương xứng.',
      'Việc giữ khoảng cách cũng có thể vô tình khiến đối phương hiểu nhầm rằng bạn không còn hứng thú.',
    ],
    commonMisinterpretations: ['Cho rằng rút lui luôn đồng nghĩa với việc đã hết thích.'],
    contraindications: ['Người dùng xác nhận đã hết tình cảm hoàn toàn.'],
    relevantTarotSymbols: ['Nine of Wands', 'Four of Swords', 'Seven of Wands'],
    sourceIds: ['PSY-001', 'PSY-004'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Việc bạn chủ động lùi lại đôi khi không hẳn vì hết thích, mà là cách tự nhiên để bảo vệ mình khỏi cảm giác cho đi một chiều.',
      goldenInsightSeedVi:
        'Bạn không nhất thiết phải hết thích một người mới dừng việc chủ động một chiều — đôi khi lùi lại chỉ là cách bạn giữ tự trọng trong khi chờ xem phía kia có bước tới hay không.',
      openQuestionVi:
        'Khi bạn lùi lại lần này, bạn đang muốn tự bảo vệ mình, muốn thử xem phản ứng của họ, hay thực sự muốn khép lại?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Tui thích ẻm 7 tháng r mà chưa tỏ tình, dạo này tui ko chủ động nx.', shouldTrigger: true, reason: 'Vẫn thích nhưng ngừng chủ động và chưa tỏ tình.' },
      { input: 'Tôi đã nói thẳng hết rồi và không còn thích họ nữa.', shouldTrigger: false, reason: 'Đã nói thẳng và hết thích.' },
    ],
  },
  {
    mechanismId: 'MECH-MOT-02',
    category: 'motivation',
    nameVi: 'Tìm kiếm sự xác nhận bên ngoài thay vì tin vào cảm nhận của mình',
    nameEn: 'External Validation Seeking Under Ambiguity',
    scientificDefinition:
      'Khi thiếu tín hiệu rõ ràng, người dùng có xu hướng tìm kiếm sự công nhận hoặc câu trả lời chắc chắn từ bên ngoài để giảm lo âu (PSY-001, PSY-002).',
    applicabilityConditions: ['Người dùng muốn được công nhận, sợ mình không đủ tốt hoặc dò xét từng chi tiết nhỏ.'],
    supportingEvidencePatterns: ['duoc cong nhan', 'khong du tot', 'so nguoi ta danh gia', 'so minh sai', 'xac nhan'],
    counterEvidencePatterns: ['tu tin vao quyet dinh', 'khong can ai cong nhan'],
    emotionalIndicators: ['need_for_recognition', 'insecurity'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Mong muốn nghe phản hồi rõ ràng là nhu cầu bình thường khi đứng trước một quyết định quan trọng.',
      'Sự bất an có thể đến từ môi trường thiếu phản hồi cụ thể chứ không phải do bạn yếu kém.',
    ],
    commonMisinterpretations: ['Gán nhãn người dùng là phụ thuộc cảm xúc.'],
    contraindications: ['Câu hỏi tra cứu thực tế ngắn gọn.'],
    relevantTarotSymbols: ['Six of Wands', 'The High Priestess', 'Queen of Pentacles'],
    sourceIds: ['PSY-001', 'PSY-002'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Có thể điều bạn đang tìm kiếm không chỉ là một câu trả lời đúng sai, mà là cảm giác được công nhận rằng nỗ lực của mình có ý nghĩa.',
      goldenInsightSeedVi:
        'Khi câu trả lời từ bên ngoài cứ chậm lại, rất dễ rơi vào cảm giác mình chưa đủ tốt — dù thực tế sự im lặng của người khác chưa bao giờ là thước đo trọn vẹn giá trị của bạn.',
      openQuestionVi:
        'Nếu tạm không chờ sự gật đầu từ bên ngoài, tiêu chuẩn nào của chính bạn khiến bạn thấy quyết định này là xứng đáng?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình cố gắng rất nhiều mà không được công nhận, bắt đầu thấy mình không đủ tốt.', shouldTrigger: true, reason: 'Nhu cầu được công nhận rõ.' },
      { input: 'Tôi rất tự tin vào quyết định chuyển việc này.', shouldTrigger: false, reason: 'Counter-evidence rõ.' },
    ],
  },
  {
    mechanismId: 'MECH-MOT-03',
    category: 'motivation',
    nameVi: 'Kéo dài hy vọng để trì hoãn cảm giác mất mát',
    nameEn: 'Sustaining Hope to Defer Grief of Closure',
    scientificDefinition:
      'Cơ chế giữ lại khả năng mở nhằm tránh phải đối mặt ngay với nỗi hụt hẫng khi đóng lại một kỳ vọng (PSY-001).',
    applicabilityConditions: ['Người dùng biết mối quan hệ khó tiến triển nhưng vẫn khó dứt hẳn.'],
    supportingEvidencePatterns: ['kho buong', 'van hy vong', 'biet la khong nen nhung', 'chua dut duoc', 'cu cho doi'],
    counterEvidencePatterns: ['da buong bo hoan toan', 'khong con hy vong'],
    emotionalIndicators: ['hope', 'longing', 'fear_of_losing_connection'],
    relationshipIndicators: ['actual_ex_partner', 'getting_to_know', 'past_unrequited_crush'],
    alternativeExplanations: [
      'Bạn vẫn đang nhìn thấy một vài dấu hiệu chưa hoàn toàn khép lại nên chưa nỡ bỏ qua.',
      'Bạn cần thêm thời gian để cảm xúc theo kịp những gì lý trí đã nhận ra.',
    ],
    commonMisinterpretations: ['Thúc ép người dùng "phải buông bỏ ngay lập tức".'],
    contraindications: ['Người dùng nói rõ không muốn nghe lời khuyên buông bỏ hay chữa lành.'],
    relevantTarotSymbols: ['Eight of Cups', 'Five of Cups', 'Death'],
    sourceIds: ['PSY-001', 'PSY-002'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Lý trí có thể đã thấy những điểm chưa ổn, nhưng phần tình cảm vẫn giữ một khe cửa nhỏ vì khép lại hoàn toàn đồng nghĩa với việc chấp nhận hụt hẫng.',
      goldenInsightSeedVi:
        'Khó buông một câu chuyện dang dở đôi khi không phải vì bạn không thấy sự thật, mà vì giữ lại một chút hy vọng nhẹ nhàng hơn cảm giác phải chính thức khép lại.',
      openQuestionVi:
        'Điều gì khiến bạn thấy khó khép lại nhất ở thời điểm này: tình cảm hiện tại hay quãng thời gian đã đầu tư?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình biết là không nên chờ nữa nhưng vẫn khó buông và còn hy vọng.', shouldTrigger: true, reason: 'Vừa biết khó tiến triển vừa khó buông.' },
      { input: 'Mình đã buông bỏ hoàn toàn rồi, giờ chỉ hỏi về công việc.', shouldTrigger: false, reason: 'Đã buông hoàn toàn.' },
    ],
  },
  {
    mechanismId: 'MECH-MOT-04',
    category: 'motivation',
    nameVi: 'Áp lực làm hài lòng kỳ vọng gia đình trước mong muốn cá nhân',
    nameEn: 'Duty-Driven Compliance vs Personal Autonomy',
    scientificDefinition:
      'Xung đột động lực giữa nhu cầu gắn kết, báo hiếu gia đình với quyền tự quyết lộ trình học tập/nghề nghiệp của bản thân (PSY-001).',
    applicabilityConditions: ['Có xung đột giữa lựa chọn của người dùng và ý kiến/kỳ vọng của bố mẹ, gia đình.'],
    supportingEvidencePatterns: ['bo me muon', 'gia dinh phan doi', 'ap luc gia dinh', 'khong ung ho', 'theo y bo me'],
    counterEvidencePatterns: ['gia dinh ung ho hoan toan'],
    emotionalIndicators: ['insecurity', 'need_for_recognition', 'disappointment'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Sự phản đối của gia đình thường xuất phát từ nỗi lo an toàn tài chính hoặc tương lai cho bạn, hơn là phủ nhận năng lực của bạn.',
      'Khác biệt có thể nằm ở việc gia đình chưa nhìn thấy kế hoạch cụ thể chứ chưa hẳn bác bỏ hoàn toàn con đường của bạn.',
    ],
    commonMisinterpretations: ['Đặt gia đình và tự do cá nhân thành hai cực tuyệt đối phải hy sinh một bên.'],
    contraindications: ['Câu hỏi không liên quan đến gia đình.'],
    relevantTarotSymbols: ['The Hierophant', 'Two of Wands', 'Six of Pentacles'],
    sourceIds: ['PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Có vẻ bạn đang bị kéo giữa hai điều đều quan trọng: giữ sự yên lòng cho gia đình và không bỏ quên điều chính mình muốn theo đuổi.',
      goldenInsightSeedVi:
        'Mong muốn tự quyết con đường của mình không đối lập với việc tôn trọng gia đình — nút thắt thường nằm ở cách chứng minh tính thực tế của lựa chọn thay vì tranh luận đúng sai.',
      openQuestionVi:
        'Điều gia đình bạn thực sự lo ngại nhất trong lựa chọn này là rủi ro cụ thể nào?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình muốn đổi ngành nhưng bố mẹ phản đối và tạo áp lực gia đình quá.', shouldTrigger: true, reason: 'Áp lực gia đình rõ rệt.' },
      { input: 'Gia đình ủng hộ hoàn toàn quyết định của mình.', shouldTrigger: false, reason: 'Counter-evidence rõ.' },
    ],
  },
  {
    mechanismId: 'MECH-MOT-05',
    category: 'motivation',
    nameVi: 'Trì hoãn vì sợ kết quả không như chuẩn mực tự đặt',
    nameEn: 'Perfectionistic Avoidance & Fear of Underperformance',
    scientificDefinition:
      'Động lực né tránh hành động khi tiêu chuẩn thành công quá cao khiến nỗi sợ thất bại lấn át bước bắt đầu (PSY-001).',
    applicabilityConditions: ['Sợ thi trượt, áp lực điểm số, trì hoãn ôn tập hoặc chuyển việc vì sợ không đủ giỏi.'],
    supportingEvidencePatterns: ['so thi truot', 'so minh se truot', 'so khong du gioi', 'ap luc diem', 'tri hoan', 'so that bai'],
    counterEvidencePatterns: ['da thi truot thang truoc'],
    emotionalIndicators: ['insecurity', 'shame'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Cảm giác căng thẳng có thể xuất phát từ khối lượng ôn tập/công việc chưa được chia nhỏ vừa sức.',
      'Nỗi lo cho thấy mục tiêu này thật sự có ý nghĩa với bạn, không có nghĩa bạn thiếu năng lực.',
    ],
    commonMisinterpretations: ['Nhầm giữa "đã thất bại" (quá khứ) và "sợ sẽ thất bại" (tương lai).'],
    contraindications: ['Sự kiện đã xảy ra xong trong quá khứ (ví dụ: đã thi trượt rồi).'],
    relevantTarotSymbols: ['Eight of Swords', 'Eight of Pentacles', 'Nine of Swords'],
    sourceIds: ['PSY-001', 'PSY-002'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Nỗi lo về kết quả sắp tới đang chiếm khá nhiều năng lượng khiến bạn khó tập trung trọn vẹn vào phần việc trước mắt.',
      goldenInsightSeedVi:
        'Nỗi sợ làm chưa tốt thường rút cạn năng lượng trước cả khi thử thách thật sự diễn ra — chia mục tiêu lớn thành một mốc kiểm tra nhỏ trong tuần sẽ giảm áp lực rõ hơn việc cố đoán kết quả.',
      openQuestionVi:
        'Phần kiến thức hoặc kỹ năng nào cụ thể nhất đang làm bạn thiếu yên tâm ở thời điểm này?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Tui sợ mình sẽ thi trượt kỳ thi đại học tháng tới, càng lo càng khó học.', shouldTrigger: true, reason: 'Sợ thi trượt ở thì tương lai.' },
      { input: 'Tui đã thi trượt tháng trước rồi.', shouldTrigger: false, reason: 'Sự kiện đã xảy ra trong quá khứ.' },
    ],
  },
  {
    mechanismId: 'MECH-MOT-06',
    category: 'motivation',
    nameVi: 'Tái định hướng sau khi trải qua cú vấp thực tế',
    nameEn: 'Post-Setback Reorientation vs Identity Generalization',
    scientificDefinition:
      'Quá trình phục hồi động lực sau một thất bại đã xảy ra bằng cách tách sự kiện cụ thể khỏi đánh giá toàn bộ bản thân (PSY-001, PSY-002).',
    applicabilityConditions: ['Người dùng đã thi trượt, bị từ chối offer, hoặc gặp thất bại cụ thể trong quá khứ gần.'],
    supportingEvidencePatterns: ['da thi truot', 'rot phong van', 'khong dau', 'bi tu choi offer', 'that bai roi'],
    counterEvidencePatterns: ['so se truot', 'chua thi'],
    emotionalIndicators: ['disappointment', 'shame', 'regret'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Kết quả chưa đạt có thể đến từ chiến lược chuẩn bị hoặc thời điểm chưa phù hợp hơn là giới hạn năng lực dài hạn.',
      'Quãng chững lại giúp bạn rà soát lại phương pháp trước khi bước vào vòng tiếp theo.',
    ],
    commonMisinterpretations: ['Nói sáo rỗng "thất bại là mẹ thành công" mà bỏ qua cảm giác hụt hẫng hiện tại.'],
    contraindications: ['Sự kiện chưa diễn ra.'],
    relevantTarotSymbols: ['The Tower', 'The Star', 'Three of Pentacles'],
    sourceIds: ['PSY-001', 'PSY-002'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Sau một kết quả không như mong đợi đã xảy ra, cảm giác chùng xuống là điều rất tự nhiên trước khi bạn sẵn sàng nhìn lại bước tiếp theo.',
      goldenInsightSeedVi:
        'Một lần kết quả chưa đạt nói lên điểm cần điều chỉnh trong phương pháp ở thời điểm đó, chứ không đóng khung năng lực của bạn cho những chặng sau.',
      openQuestionVi:
        'Nếu nhìn lại quá trình vừa rồi như một người quan sát khách quan, một điểm cụ thể nào bạn sẽ làm khác đi ở lần tới?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Tui đã thi trượt kỳ thi đại học tháng trước rồi, giờ phải chuẩn bị lại sao?', shouldTrigger: true, reason: 'Thất bại đã xảy ra trong quá khứ.' },
      { input: 'Tui sợ tháng tới mình sẽ thi trượt.', shouldTrigger: false, reason: 'Chỉ là lo lắng tương lai, chưa thi.' },
    ],
  },

  // ===================== 3. NEED (7) =====================
  {
    mechanismId: 'MECH-NEED-01',
    category: 'need',
    nameVi: 'Nhu cầu đối ứng hai chiều trong sự chủ động',
    nameEn: 'Need for Reciprocal Effort in Relationship Maintenance',
    scientificDefinition:
      'Trong lý thuyết Relationship Responsiveness (Canevello & Crocker 2010, PSY-004), sự an toàn quan hệ đòi hỏi cảm nhận được thiện chí và sự chủ động qua lại từ cả hai phía.',
    applicabilityConditions: ['Người dùng luôn là bên nhắn trước, cố gắng một chiều hoặc mệt vì chỉ mình giữ kết nối.'],
    supportingEvidencePatterns: ['luc nao cung phai chu dong', 'chi mot minh co gang', 'toan minh nhan truoc', 'chu dong mot chieu', 'khong muon luc nao cung chu dong'],
    counterEvidencePatterns: ['hai ben deu chu dong', 'ho nhan truoc suot'],
    emotionalIndicators: ['exhausted_by_inconsistency', 'feeling_unchosen', 'hurt'],
    relationshipIndicators: ['current_crush', 'new_person_talking', 'getting_to_know', 'current_partner'],
    alternativeExplanations: [
      'Đối phương có phong cách giao tiếp thụ động hoặc ngại làm phiền, dù vẫn quý trọng kết nối.',
      'Mức độ ưu tiên của hai bên cho mối quan hệ này hiện chưa cân bằng nhau.',
    ],
    commonMisinterpretations: ['Nhầm rằng người dùng muốn chấm dứt tình cảm ngay lập tức, trong khi thực chất họ muốn sự cân bằng.'],
    contraindications: ['Câu hỏi không nhắc đến sự chủ động hay công sức giữ kết nối.'],
    relevantTarotSymbols: ['Six of Pentacles', 'Two of Cups', 'Justice'],
    sourceIds: ['PSY-004', 'PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Có thể điều bạn đang cần không phải là cắt đứt tình cảm, mà là nhìn thấy sự chủ động đến từ cả hai phía.',
      goldenInsightSeedVi:
        'Điều bạn đang muốn thay đổi có thể không phải là tình cảm dành cho họ, mà là việc chỉ có một mình bạn phải cố gắng duy trì kết nối.',
      openQuestionVi:
        'Một dấu hiệu chủ động nhỏ như thế nào từ phía họ sẽ khiến bạn cảm thấy mối quan hệ này có sự đồng hành thật sự?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Tôi vẫn thích họ, nhưng tôi không muốn là người lúc nào cũng phải chủ động.', shouldTrigger: true, reason: 'Mâu thuẫn chủ động một chiều điển hình.' },
      { input: 'Hai bên đều chủ động nhắn tin cho nhau rất vui.', shouldTrigger: false, reason: 'Đã có sự đối ứng hai chiều.' },
    ],
  },
  {
    mechanismId: 'MECH-NEED-02',
    category: 'need',
    nameVi: 'Nhu cầu biết rõ vị trí của mình trong mối quan hệ',
    nameEn: 'Need for Relational Clarity & Standing',
    scientificDefinition:
      'Nhu cầu tâm lý về sự minh bạch vai trò để người dùng biết mình nên đầu tư cảm xúc ở mức nào (PSY-004, PSY-002).',
    applicabilityConditions: ['Mập mờ, trên tình bạn dưới tình yêu, không rõ đối phương coi mình là gì.'],
    supportingEvidencePatterns: ['vi tri cua minh', 'coi minh la gi', 'tren tinh ban duoi tinh yeu', 'map mo', 'co thich minh khong', 'chua ro rang'],
    counterEvidencePatterns: ['da chinh thuc yeu', 'ro rang roi'],
    emotionalIndicators: ['unclear_standing', 'insecurity'],
    relationshipIndicators: ['current_crush', 'new_person_talking', 'getting_to_know', 'getting_to_know'],
    alternativeExplanations: [
      'Đối phương vẫn đang tìm hiểu dần và chưa sẵn sàng gắn nhãn mối quan hệ.',
      'Đối phương coi sự gần gũi hiện tại là tình bạn thân thiết mà chưa nghĩ theo hướng yêu đương.',
    ],
    commonMisinterpretations: ['Dùng lá bài để tuyên bố chắc chắn "họ thích bạn" hoặc "họ chỉ coi bạn là bạn".'],
    contraindications: ['Câu hỏi về người yêu tương lai chưa xuất hiện.'],
    relevantTarotSymbols: ['The Moon', 'Justice', 'Ace of Swords'],
    sourceIds: ['PSY-004', 'PSY-002'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Điều khiến đầu óc bạn cứ phải xoay quanh từng chi tiết nhỏ là vì bạn chưa biết rõ mình đang đứng ở đâu trong lòng họ.',
      goldenInsightSeedVi:
        'Sự nhẹ nhõm bạn đang tìm thường không nằm ở việc đoán đúng từng dòng tin nhắn, mà ở việc xác định rõ ranh giới để biết mình nên bước tiếp đến mức nào.',
      openQuestionVi:
        'Nếu tiếp tục trạng thái chưa rõ ràng này thêm một tháng nữa, điều gì ở bản thân bạn sẽ thấy mệt trước tiên?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Hai đứa cứ trên tình bạn dưới tình yêu, mình không biết họ coi mình là gì.', shouldTrigger: true, reason: 'Băn khoăn vị trí trong mối quan hệ.' },
      { input: 'Người yêu tương lai của mình sẽ có tính cách ra sao?', shouldTrigger: false, reason: 'Người yêu tương lai chưa xuất hiện.' },
    ],
  },
  {
    mechanismId: 'MECH-NEED-03',
    category: 'need',
    nameVi: 'Nhu cầu cảm giác an toàn qua sự nhất quán hành vi',
    nameEn: 'Need for Emotional Safety Through Behavioral Consistency',
    scientificDefinition:
      'Cảm giác an toàn quan hệ hình thành từ tính nhất quán có thể dự đoán được giữa lời nói và hành động qua thời gian (PSY-004).',
    applicabilityConditions: ['Đối phương nói ngọt nhưng hành động thiếu nhất quán, hứa rồi quên hoặc nóng lạnh.'],
    supportingEvidencePatterns: ['nhat quan', 'that thuong', 'hua nhung khong lam', 'noi mot dang lam mot neo', 'khong an toan', 'bat an'],
    counterEvidencePatterns: ['rat nhat quan', 'luon giu loi'],
    emotionalIndicators: ['exhausted_by_inconsistency', 'insecurity'],
    relationshipIndicators: ['current_partner', 'getting_to_know', 'new_person_talking', 'current_crush'],
    alternativeExplanations: [
      'Đối phương nói theo cảm xúc nhất thời lúc vui mà chưa cân nhắc khả năng thực hiện.',
      'Cách thể hiện sự quan tâm của hai người khác nhau nên tạo cảm giác lệch nhịp.',
    ],
    commonMisinterpretations: ['Chẩn đoán đối phương là "kiểu gắn bó né tránh" chỉ từ vài dòng kể.'],
    contraindications: ['Câu hỏi không liên quan đến sự nhất quán hay tin cậy.'],
    relevantTarotSymbols: ['King of Pentacles', 'Temperance', 'Four of Wands'],
    sourceIds: ['PSY-004'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Có thể sự bất an của bạn không phải vì bạn đòi hỏi quá nhiều, mà vì hành động của họ chưa đủ đều đặn để bạn yên tâm tin vào lời nói.',
      goldenInsightSeedVi:
        'Cảm giác an toàn trong một mối quan hệ hiếm khi đến từ một khoảnh khắc thật nồng nhiệt, mà đến từ sự đều đặn lặp lại trong những ngày rất bình thường.',
      openQuestionVi:
        'Trong vài tuần gần đây, hành động nào của họ là đều đặn nhất và điều nào khiến bạn thấy chênh vênh nhất?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Anh ấy hứa nhiều nhưng không giữ lời, lúc ngọt lúc lạnh làm mình rất bất an.', shouldTrigger: true, reason: 'Thiếu nhất quán giữa lời nói và hành động.' },
      { input: 'Bạn ấy luôn giữ lời và rất nhất quán.', shouldTrigger: false, reason: 'Counter-evidence trực tiếp.' },
    ],
  },
  {
    mechanismId: 'MECH-NEED-04',
    category: 'need',
    nameVi: 'Nhu cầu được lắng nghe trọn vẹn trước khi nhận lời khuyên',
    nameEn: 'Need for Non-Judgmental Listening Before Problem-Solving',
    scientificDefinition:
      'Theo Motivational Interviewing (PSY-001) và Computational Empathy (PSY-003), đôi khi người chia sẻ cần được phản ánh cảm xúc và công nhận trải nghiệm trước khi thảo luận giải pháp.',
    applicabilityConditions: ['Người dùng muốn tâm sự, xả lòng hoặc nói rõ không cần lời khuyên.'],
    supportingEvidencePatterns: ['chi muon tam su', 'lang nghe', 'khong can loi khuyen', 'nang long', 'khong biet noi voi ai'],
    counterEvidencePatterns: ['cho toi ke hoach cu the', 'chi can 3 buoc hanh dong'],
    emotionalIndicators: ['loneliness', 'hurt', 'exhausted_by_inconsistency'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Người dùng đã hiểu phần lý trí của vấn đề và chỉ cần một không gian an toàn để gọi tên cảm xúc.',
      'Việc vội đưa lời khuyên lúc này dễ tạo cảm giác bị phán xét hoặc không được lắng nghe.',
    ],
    commonMisinterpretations: ['Biến mọi câu tâm sự thành danh sách lời khuyên "bạn nên làm 1, 2, 3".'],
    contraindications: ['Người dùng yêu cầu thẳng giải pháp hành động ngắn gọn.'],
    relevantTarotSymbols: ['Queen of Cups', 'The High Priestess', 'Four of Swords'],
    sourceIds: ['PSY-001', 'PSY-003'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Lúc này có vẻ bạn chưa cần ai vội chỉ bảo phải làm gì, mà trước hết cần một khoảng lặng để những gì đang đè nặng được gọi đúng tên.',
      goldenInsightSeedVi:
        'Không phải nỗi nặng lòng nào cũng cần lời giải ngay lập tức — đôi khi chỉ cần nhìn thẳng vào cảm xúc của mình mà không tự phán xét đã là bước nhẹ đi đầu tiên.',
      openQuestionVi:
        'Trong toàn bộ chuyện này, phần nào đang khiến bạn thấy nặng nhất khi phải giữ một mình?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình chỉ muốn tâm sự thôi, không cần lời khuyên đâu, dạo này nặng lòng quá.', shouldTrigger: true, reason: 'Yêu cầu lắng nghe tường minh.' },
      { input: 'Cho tôi 3 bước cụ thể để đàm phán tăng lương.', shouldTrigger: false, reason: 'Yêu cầu kế hoạch hành động cụ thể.' },
    ],
  },
  {
    mechanismId: 'MECH-NEED-05',
    category: 'need',
    nameVi: 'Nhu cầu giữ lòng tự trọng và ranh giới cá nhân',
    nameEn: 'Need for Self-Respect & Personal Boundaries',
    scientificDefinition:
      'Nhu cầu bảo vệ giá trị bản thân và giới hạn chấp nhận được khi cảm thấy sự nhún nhường đang làm tổn hại lòng tự trọng (PSY-001, PSY-004).',
    applicabilityConditions: ['Người dùng cảm thấy mình nhún nhường quá mức, mất ranh giới hoặc sợ hạ thấp bản thân.'],
    supportingEvidencePatterns: ['tu trong', 'ranh gioi', 'ha thap ban than', 'nhun nhuong', 'khong ton trong', 'chieu theo'],
    counterEvidencePatterns: ['duoc ton trong hoan toan'],
    emotionalIndicators: ['hurt', 'shame', 'exhausted_by_inconsistency'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Việc đặt ranh giới rõ không phải là ích kỷ mà là điều kiện để kết nối lành mạnh lâu dài.',
      'Đối phương có thể chưa nhận ra giới hạn của bạn nếu bạn chưa từng nói rõ.',
    ],
    commonMisinterpretations: ['Khuyên người dùng cắt đứt cực đoan thay vì giúp họ xác định giới hạn phù hợp.'],
    contraindications: ['Không có dấu hiệu vượt ranh giới hay mất tự trọng.'],
    relevantTarotSymbols: ['Queen of Swords', 'Strength', 'King of Swords'],
    sourceIds: ['PSY-001', 'PSY-004'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Có thể điều đang lên tiếng mạnh mẽ bên trong bạn lúc này là nhu cầu được tôn trọng đúng với giá trị của mình.',
      goldenInsightSeedVi:
        'Giữ một ranh giới rõ ràng không làm bạn trở nên lạnh lùng — nó chỉ cho thấy bạn coi trọng sự bình an của mình ngang bằng với việc giữ mối quan hệ.',
      openQuestionVi:
        'Giới hạn nhỏ nhất nào mà từ bây giờ bạn không muốn tự thỏa hiệp nữa?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình thấy mình cứ nhún nhường mãi đến mức mất hết ranh giới và tự trọng.', shouldTrigger: true, reason: 'Ranh giới và tự trọng rõ.' },
      { input: 'Tất cả mọi người đều tôn trọng ranh giới của tôi.', shouldTrigger: false, reason: 'Counter-evidence rõ.' },
    ],
  },
  {
    mechanismId: 'MECH-NEED-06',
    category: 'need',
    nameVi: 'Nhu cầu nhìn thấy hình mẫu đồng hành phù hợp cho tương lai',
    nameEn: 'Values-Based Relational Vision for Future Partner',
    scientificDefinition:
      'Khám phá giá trị cốt lõi và phong cách đồng hành mà người dùng tìm kiếm ở một người bạn đời tương lai mang tính biểu tượng (PSY-004, PSY-005).',
    applicabilityConditions: ['Người dùng hỏi về người yêu tương lai chưa xuất hiện.'],
    supportingEvidencePatterns: ['nguoi yeu tuong lai', 'nua kia tuong lai', 'ban doi tuong lai', 'tinh cach nguoi yeu tuong lai', 'hinh mau'],
    counterEvidencePatterns: ['nguoi moi quen', 'dang nhan tin', 'nguoi yeu cu', 'nguoi yeu hien tai'],
    emotionalIndicators: ['hope'],
    relationshipIndicators: ['unmet_future_partner'],
    alternativeExplanations: [
      'Hình mẫu từ trải bài phản chiếu những phẩm chất tương hợp mà bạn đang coi trọng ở giai đoạn này.',
      'Trải bài gợi mở cách nhận diện sự phù hợp qua hành vi lâu dài, không tiên đoán tên, ngoại hình hay ngày gặp cố định.',
    ],
    commonMisinterpretations: ['Biến câu hỏi về người yêu tương lai thành bài giảng "bạn cần tự chữa lành trước".'],
    contraindications: ['Người dùng đang hỏi về một người thật đã xuất hiện (crush, người mới quen, người cũ).'],
    relevantTarotSymbols: ['Two of Cups', 'The Lovers', 'Knight of Cups', 'King of Pentacles'],
    sourceIds: ['PSY-004', 'PSY-005'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Câu hỏi của bạn đang hướng tới việc hình dung rõ hơn kiểu đồng hành và phẩm chất nào thực sự hợp nhịp với bạn trong chặng tới.',
      goldenInsightSeedVi:
        'Hình mẫu người yêu tương lai rõ nét nhất không nằm ở vẻ ngoài lý tưởng, mà ở cảm giác bạn được lắng nghe, tôn trọng và cùng đi đường dài trong những tình huống rất đời thường.',
      openQuestionVi:
        'Trong những phẩm chất biểu tượng của trải bài này, nét tính cách nào khiến bạn thấy an tâm nhất khi nghĩ về một mối quan hệ dài lâu?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình muốn biết người yêu tương lai của mình có tính cách và năng lượng thế nào?', shouldTrigger: true, reason: 'Hỏi trực tiếp về người yêu tương lai.' },
      { input: 'Mình đang thích một người mới quen ở công ty.', shouldTrigger: false, reason: 'Người thật đã xuất hiện.' },
    ],
  },
  {
    mechanismId: 'MECH-NEED-07',
    category: 'need',
    nameVi: 'Nhu cầu định hướng và ý nghĩa trong công việc / học tập',
    nameEn: 'Need for Direction, Competence & Meaningful Progress',
    scientificDefinition:
      'Nhu cầu tâm lý về sự rõ ràng mục tiêu và cảm giác tiến bộ có ý nghĩa khi bị chững lại trong học tập hoặc nghề nghiệp (PSY-001).',
    applicabilityConditions: ['Người dùng cảm thấy mất phương hướng, giậm chân tại chỗ trong công việc hoặc học tập.'],
    supportingEvidencePatterns: ['mat phuong huong', 'giam chan tai cho', 'nhay viec', 'doi nganh', 'dinh huong', 'khong biet nen di huong nao'],
    counterEvidencePatterns: ['da chot lo trinh ro rang'],
    emotionalIndicators: ['insecurity', 'disappointment', 'need_for_recognition'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Cảm giác chán nản có thể đến từ môi trường hoặc khối lượng việc hiện tại hơn là chọn sai toàn bộ nghề nghiệp.',
      'Bạn đang ở giai đoạn chuyển tiếp cần một phép thử nhỏ có dữ liệu thực thay vì một cú rẽ mù mờ.',
    ],
    commonMisinterpretations: ['Khuyên nghỉ việc hoặc bỏ học ngay mà không cân nhắc nguồn lực thực tế.'],
    contraindications: ['Câu hỏi thuần về tình cảm không nhắc tới định hướng công việc/học tập.'],
    relevantTarotSymbols: ['The Chariot', 'Two of Wands', 'Eight of Pentacles'],
    sourceIds: ['PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Cảm giác chững lại lúc này cho thấy bạn đang cần nhìn thấy lộ trình có ý nghĩa hơn là cứ cố chạy theo quán tính.',
      goldenInsightSeedVi:
        'Cảm giác mất hứng với công việc hiện tại đôi khi là tín hiệu bạn cần thay đổi cách làm hoặc môi trường thử nghiệm, trước khi phải kết luận mình đã đi sai hoàn toàn con đường.',
      openQuestionVi:
        'Nếu thử một bước kiểm chứng nhỏ trong 30 ngày tới mà chưa phải đánh cược toàn bộ, bạn muốn kiểm chứng điều gì đầu tiên?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Dạo này mình thấy mất phương hướng trong công việc và phân vân có nên nhảy việc không.', shouldTrigger: true, reason: 'Mất phương hướng công việc.' },
      { input: 'Người ấy hôm nay nhắn tin cho mình.', shouldTrigger: false, reason: 'Chủ đề tình cảm.' },
    ],
  },

  // ===================== 4. AMBIVALENCE (7) =====================
  {
    mechanismId: 'MECH-AMB-01',
    category: 'ambivalence',
    nameVi: 'Vừa muốn buông bỏ vừa còn hy vọng quay lại / giữ lại',
    nameEn: 'Double-Sided Ambivalence: Letting Go vs Holding Hope',
    scientificDefinition:
      'Mâu thuẫn nội tâm kinh điển trong Motivational Interviewing (PSY-001): hai giá trị đối lập cùng tồn tại — tự bảo vệ khỏi đau khổ và hy vọng cứu vãn kết nối.',
    applicabilityConditions: ['Vừa muốn dừng/buông vừa còn thương/hy vọng/chờ.'],
    supportingEvidencePatterns: ['muon buong nhung', 'vua muon dung vua', 'van hy vong nhung', 'muon quen nhung khong duoc', 'con thuong nhung met'],
    counterEvidencePatterns: ['khong muon quay lai', 'het thuong han'],
    emotionalIndicators: ['longing', 'hope', 'exhausted_by_inconsistency'],
    relationshipIndicators: ['actual_ex_partner', 'getting_to_know', 'current_crush', 'current_partner'],
    alternativeExplanations: [
      'Cả hai phía của mâu thuẫn đều có lý do hợp lý: một bên bảo vệ sức khỏe tinh thần, một bên trân trọng tình cảm từng có.',
      'Chưa sẵn sàng chọn một bên không phải là yếu đuối, mà là dấu hiệu cần một mốc quan sát thực tế rõ hơn.',
    ],
    commonMisinterpretations: ['Chỉ phản ánh một phía (chỉ khuyên buông hoặc chỉ khuyên chờ).'],
    contraindications: ['Người dùng đã tuyên bố dứt khoát một phía mà không phân vân.'],
    relevantTarotSymbols: ['Two of Swords', 'The Lovers', 'Eight of Cups'],
    sourceIds: ['PSY-001', 'PSY-002'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Một mặt bạn đã thấy mệt và muốn khép lại cho nhẹ lòng, nhưng mặt khác một phần tình cảm vẫn còn giữ hy vọng rằng mọi thứ có thể khác đi.',
      goldenInsightSeedVi:
        'Bạn không bị giằng xé vì thiếu quyết đoán — bạn đang đứng giữa hai nhu cầu rất thật: muốn bảo vệ mình khỏi hụt hẫng thêm, nhưng cũng chưa nỡ đóng sập một điều mình từng đặt nhiều lòng.',
      openQuestionVi:
        'Nếu đặt cả hai phía ấy lên bàn, điều gì sẽ giúp bạn biết chắc đã đến lúc nghiêng hẳn về một hướng?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình muốn buông bỏ người cũ nhưng vẫn hy vọng họ sẽ thay đổi.', shouldTrigger: true, reason: 'Mâu thuẫn buông vs hy vọng rõ.' },
      { input: 'Tui không muốn quay lại với người yêu cũ nữa, dứt khoát rồi.', shouldTrigger: false, reason: 'Đã dứt khoát phủ định quay lại.' },
    ],
  },
  {
    mechanismId: 'MECH-AMB-02',
    category: 'ambivalence',
    nameVi: 'Vừa muốn được quan tâm vừa không muốn phải chủ động một chiều',
    nameEn: 'Ambivalence: Desiring Closeness Without One-Sided Pursuit',
    scientificDefinition:
      'Phản ánh hai chiều (PSY-001) giữa mong muốn gần gũi và giới hạn tự trọng về tính đối ứng (PSY-004).',
    applicabilityConditions: ['Còn thích/muốn gần nhưng không muốn lúc nào cũng nhắn trước hoặc theo đuổi một chiều.'],
    supportingEvidencePatterns: ['van thich nhung khong muon chu dong', 'muon duoc quan tam nhung', 'khong muon luc nao cung phai chu dong', 'ngung chu dong nhung van thich'],
    counterEvidencePatterns: ['khong con thich'],
    emotionalIndicators: ['exhausted_by_inconsistency', 'feeling_unchosen', 'hope'],
    relationshipIndicators: ['current_crush', 'new_person_talking', 'getting_to_know', 'current_partner'],
    alternativeExplanations: [
      'Bạn vẫn trân trọng kết nối nhưng cần thấy sự đáp lại ngang bằng để tiếp tục.',
      'Việc giảm chủ động là phép thử tự nhiên giúp kiểm tra mức độ quan tâm thật từ phía kia.',
    ],
    commonMisinterpretations: ['Hiểu nhầm rằng ngừng chủ động có nghĩa là hết tình cảm.'],
    contraindications: ['Người dùng nói rõ không còn thích đối phương.'],
    relevantTarotSymbols: ['Six of Pentacles', 'Two of Cups', 'Strength'],
    sourceIds: ['PSY-001', 'PSY-004'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Một mặt bạn vẫn muốn giữ sự gần gũi với họ, nhưng mặt khác bạn không muốn tiếp tục là người duy nhất phải chạy theo để duy trì cuộc trò chuyện.',
      goldenInsightSeedVi:
        'Điều bạn đang muốn thay đổi có thể không phải là tình cảm dành cho họ, mà là việc chỉ có một mình bạn phải cố gắng duy trì kết nối.',
      openQuestionVi:
        'Nếu bạn chỉ giữ nhịp đáp lại ấm áp khi họ thực sự chủ động, bạn cảm thấy nhịp đó nhẹ nhàng hơn không?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Tôi vẫn thích họ, nhưng tôi không muốn là người lúc nào cũng phải chủ động.', shouldTrigger: true, reason: 'Đúng mẫu ambivalence chủ động một chiều.' },
      { input: 'Tôi không còn thích họ nữa nên không nhắn.', shouldTrigger: false, reason: 'Hết thích (counter-evidence).' },
    ],
  },
  {
    mechanismId: 'MECH-AMB-03',
    category: 'ambivalence',
    nameVi: 'Vừa muốn tiến tới vừa sợ bị từ chối hoặc làm hỏng sự tự nhiên',
    nameEn: 'Approach-Avoidance Conflict: Advancing vs Fear of Rejection',
    scientificDefinition:
      'Xung đột tiến-né (approach-avoidance) khi mong muốn tiến thêm bước mới gặp rào cản sợ bị từ chối hoặc mất đi sự thoải mái hiện tại (PSY-001).',
    applicabilityConditions: ['Muốn tỏ tình, muốn rủ đi chơi hoặc bước tới nhưng sợ bị từ chối / ngại mất tình bạn.'],
    supportingEvidencePatterns: ['muon tien toi nhung so', 'muon to tinh nhung so', 'so bi tu choi', 'so mat tinh ban', 'chua dam noi'],
    counterEvidencePatterns: ['da to tinh roi', 'khong muon tien toi'],
    emotionalIndicators: ['hope', 'insecurity', 'fear_of_losing_connection'],
    relationshipIndicators: ['current_crush', 'new_person_talking', 'getting_to_know'],
    alternativeExplanations: [
      'Sự ngập ngừng giúp bạn cân nhắc thời điểm và cách mở lời ít gây áp lực cho cả hai.',
      'Giữ im lặng quá lâu cũng có rủi ro khiến cảm xúc bị bỏ lỡ hoặc gây hiểu lầm rằng bạn không hứng thú.',
    ],
    commonMisinterpretations: ['Ép người dùng phải tỏ tình ngay bất chấp hoàn cảnh.'],
    contraindications: ['Người dùng đã tỏ tình hoặc không muốn tiến tới.'],
    relevantTarotSymbols: ['The Fool', 'Page of Wands', 'Two of Swords'],
    sourceIds: ['PSY-001', 'PSY-002'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Một phần trong bạn muốn bước gần hơn để không bỏ lỡ, nhưng phần còn lại lại chùn bước vì sợ lời nói thẳng có thể làm thay đổi sự thoải mái hiện tại.',
      goldenInsightSeedVi:
        'Bạn không cần chọn giữa im lặng hoàn toàn và một lời tỏ tình đầy áp lực — một bước tiến nhỏ, rõ ý nhưng nhẹ nhàng thường giúp cả hai dễ trả lời thật lòng hơn.',
      openQuestionVi:
        'Nếu bước tới bằng một cử chỉ nhỏ thay vì tuyên bố lớn, cách nào khiến bạn thấy vẫn là chính mình nhất?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình muốn tỏ tình với crush nhưng sợ bị từ chối rồi mất luôn tình bạn.', shouldTrigger: true, reason: 'Approach-avoidance rõ.' },
      { input: 'Mình đã tỏ tình rồi và hai đứa đang yêu nhau.', shouldTrigger: false, reason: 'Đã tỏ tình rồi.' },
    ],
  },
  {
    mechanismId: 'MECH-AMB-04',
    category: 'ambivalence',
    nameVi: 'Vừa muốn có câu trả lời rõ ràng vừa sợ nghe câu trả lời không như ý',
    nameEn: 'Desiring Certainty While Fearing Unfavorable Truth',
    scientificDefinition:
      'Mâu thuẫn giữa nhu cầu minh bạch để hết mệt mỏi với nỗi lo câu trả lời thật sẽ chấm dứt hy vọng hiện có (PSY-001, PSY-002).',
    applicabilityConditions: ['Muốn hỏi thẳng cho rõ nhưng sợ nghe câu trả lời phũ phàng hoặc lạnh nhạt.'],
    supportingEvidencePatterns: ['muon ro rang nhung so', 'muon hoi thang nhung so', 'so cau tra loi', 'khong dam hoi ro'],
    counterEvidencePatterns: ['da hoi thang va biet ro'],
    emotionalIndicators: ['unclear_standing', 'insecurity', 'fear_of_losing_connection'],
    relationshipIndicators: ['getting_to_know', 'current_crush', 'new_person_talking', 'actual_ex_partner'],
    alternativeExplanations: [
      'Sự mơ hồ tạm thời giữ lại hy vọng, nhưng kéo dài sẽ tiêu hao năng lượng tinh thần nhiều hơn.',
      'Đặt một câu hỏi nhẹ nhàng và tôn trọng giúp bạn thu thập sự thật thay vì tự vẽ kịch bản.',
    ],
    commonMisinterpretations: ['Cho rằng tránh hỏi thẳng sẽ giúp bảo vệ mối quan hệ lâu dài.'],
    contraindications: ['Người dùng đã biết rõ câu trả lời.'],
    relevantTarotSymbols: ['Ace of Swords', 'The Moon', 'Two of Swords'],
    sourceIds: ['PSY-001', 'PSY-002'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Bạn vừa muốn biết rõ ràng để khỏi phải đoán mãi, vừa e ngại rằng nếu câu trả lời không như mong đợi thì mọi hy vọng hiện tại sẽ khép lại.',
      goldenInsightSeedVi:
        'Nỗi sợ một câu trả lời rõ ràng thường nặng ở giây phút mở lời, còn sự mập mờ lại rút mòn năng lượng của bạn từng ngày một cách âm thầm hơn.',
      openQuestionVi:
        'Giữa việc tiếp tục đoán thêm nhiều tuần và việc biết sự thật sớm để chủ động lựa chọn, điều nào về lâu dài giúp bạn nhẹ đầu hơn?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình muốn hỏi thẳng cho rõ ràng nhưng lại sợ nghe câu trả lời họ không thích mình.', shouldTrigger: true, reason: 'Muốn rõ ràng nhưng sợ câu trả lời.' },
      { input: 'Họ đã trả lời thẳng với mình hôm qua rồi.', shouldTrigger: false, reason: 'Đã có câu trả lời.' },
    ],
  },
  {
    mechanismId: 'MECH-AMB-05',
    category: 'ambivalence',
    nameVi: 'Giằng co giữa an toàn ổn định và khao khát bứt phá',
    nameEn: 'Security vs Growth Ambivalence in Career & Life Choices',
    scientificDefinition:
      'Mâu thuẫn hai giá trị lành mạnh: bảo toàn vùng ổn định hiện có (thu nhập, vị trí quen) và mong muốn phát triển ở môi trường mới (PSY-001).',
    applicabilityConditions: ['Phân vân nghỉ việc/nhảy việc/đổi ngành vì sợ rủi ro mất ổn định.'],
    supportingEvidencePatterns: ['muon nghi viec nhung so', 'muon doi nghe nhung lo', 'on dinh nhung chan', 'muon buoc ra nhung so rui ro'],
    counterEvidencePatterns: ['da nop don nghi viec roi'],
    emotionalIndicators: ['insecurity', 'disappointment'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Cả sự thận trọng lẫn khao khát thay đổi đều đang bảo vệ hai mặt khác nhau của tương lai bạn.',
      'Bạn có thể kiểm tra cơ hội mới song song trước khi rời bỏ nền tảng an toàn.',
    ],
    commonMisinterpretations: ['Khuyên liều lĩnh bỏ việc hoặc khuyên cam chịu mãi.'],
    contraindications: ['Câu hỏi thuần tình cảm.'],
    relevantTarotSymbols: ['Two of Wands', 'Four of Pentacles', 'Three of Wands'],
    sourceIds: ['PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Sự do dự của bạn xuất phát từ hai nhu cầu hoàn toàn chính đáng: giữ sự an toàn tài chính hiện tại và không để bản thân mãi giậm chân tại chỗ.',
      goldenInsightSeedVi:
        'Bạn không phải chọn giữa liều lĩnh bỏ tất cả và đứng yên mãi — bước chuyển khôn ngoan nhất thường bắt đầu bằng việc kiểm chứng phương án mới ngay khi nền cũ vẫn còn nâng đỡ bạn.',
      openQuestionVi:
        'Mức dự phòng tối thiểu nào (tài chính hoặc offer cụ thể) sẽ giúp bạn yên tâm hơn khi bước sang hướng mới?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình muốn nghỉ việc để phát triển hơn nhưng sợ mất thu nhập ổn định.', shouldTrigger: true, reason: 'An toàn vs phát triển rõ.' },
      { input: 'Mình muốn xem về crush ở lớp.', shouldTrigger: false, reason: 'Chủ đề tình cảm.' },
    ],
  },
  {
    mechanismId: 'MECH-AMB-06',
    category: 'ambivalence',
    nameVi: 'Vừa muốn tha thứ vừa chưa hết tổn thương cũ',
    nameEn: 'Willingness to Repair vs Unresolved Emotional Injury',
    scientificDefinition:
      'Trạng thái muốn giữ mối quan hệ sau sai lầm/cãi vã nhưng niềm tin và cảm giác an toàn vẫn cần bằng chứng sửa sai thực tế (PSY-001, PSY-004).',
    applicabilityConditions: ['Cãi nhau, từng bị làm tổn thương, muốn tha thứ nhưng vẫn còn sợ lặp lại.'],
    supportingEvidencePatterns: ['muon tha thu nhung', 'van con so lap lai', 'mat niem tin', 'tung lam minh ton thuong'],
    counterEvidencePatterns: ['khong muon tha thu'],
    emotionalIndicators: ['hurt', 'insecurity', 'hope'],
    relationshipIndicators: ['current_partner', 'actual_ex_partner'],
    alternativeExplanations: [
      'Tha thứ là một quá trình cần thấy hành vi sửa chữa nhất quán theo thời gian, không phải công tắc bật trong một ngày.',
      'Nỗi cảnh giác còn sót lại là cơ chế tự bảo vệ bình thường chứ không có nghĩa bạn cố chấp.',
    ],
    commonMisinterpretations: ['Ép người dùng "đã tha thứ thì phải quên hết ngay".'],
    contraindications: ['Không có yếu tố tổn thương hay hàn gắn niềm tin.'],
    relevantTarotSymbols: ['Three of Swords', 'Temperance', 'Six of Pentacles'],
    sourceIds: ['PSY-001', 'PSY-004'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Dù lòng bạn vẫn muốn cho mối quan hệ một cơ hội hàn gắn, phần ký ức tổn thương vẫn đang nhắc bạn cần thấy sự thay đổi thật sự trước khi yên tâm lại.',
      goldenInsightSeedVi:
        'Tha thứ không đòi hỏi bạn phải giả vờ như vết xước chưa từng xảy ra — niềm tin chỉ quay lại bền vững khi lời xin lỗi đi cùng hành động nhất quán theo thời gian.',
      openQuestionVi:
        'Thay đổi cụ thể nào trong cách cư xử của họ sẽ giúp bạn cảm thấy sự cố cũ không lặp lại nữa?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình muốn tha thứ cho bạn trai nhưng vẫn còn sợ chuyện cũ lặp lại.', shouldTrigger: true, reason: 'Tha thứ vs tổn thương cũ.' },
      { input: 'Mình không muốn tha thứ và đã cắt đứt rồi.', shouldTrigger: false, reason: 'Counter-evidence rõ.' },
    ],
  },
  {
    mechanismId: 'MECH-AMB-07',
    category: 'ambivalence',
    nameVi: 'Vừa muốn tin vào tín hiệu mới vừa sợ tự đánh lừa mình',
    nameEn: 'Curiosity Toward New Signals vs Fear of Wishful Thinking',
    scientificDefinition:
      'Mâu thuẫn nhận thức khi đối phương bất ngờ chủ động lại: vừa muốn đón nhận, vừa lo mình diễn giải quá mức (PSY-001, PSY-004).',
    applicabilityConditions: ['Đối phương bất ngờ nhắn tin, rủ đi ăn hoặc quay lại quan tâm sau khi người dùng lùi bước.'],
    supportingEvidencePatterns: ['lai nhan tin', 'ru di an', 'bat ngo quan tam', 'co phai thich minh khong', 'so tuong bo', 'kho hieu'],
    counterEvidencePatterns: ['ho khong he lien lac'],
    emotionalIndicators: ['hope', 'unclear_standing', 'insecurity'],
    relationshipIndicators: ['current_crush', 'new_person_talking', 'getting_to_know', 'getting_to_know'],
    alternativeExplanations: [
      'Khi bạn giảm chủ động, họ nhận ra khoảng trống và muốn chủ động kết nối lại.',
      'Họ đơn giản có thời gian rảnh, thích sự dễ chịu khi đi ăn cùng bạn như một người bạn thân quen, chưa chắc đã xác định tình cảm yêu đương.',
    ],
    commonMisinterpretations: ['Khẳng định chắc chắn rằng "vì bạn lùi nên họ sợ mất bạn và yêu bạn rồi".'],
    contraindications: ['Đối phương hoàn toàn không có hành động chủ động lại.'],
    relevantTarotSymbols: ['Page of Cups', 'Knight of Cups', 'Seven of Cups'],
    sourceIds: ['PSY-001', 'PSY-004'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Việc họ chủ động nhắn tin đúng lúc bạn thôi cố gắng rất dễ khiến bạn vừa thấy vui trở lại, vừa cảnh giác không muốn tự đoán quá xa.',
      goldenInsightSeedVi:
        'Một lần họ chủ động rủ gặp mặt là tín hiệu mở đáng ghi nhận, nhưng điều thực sự trả lời câu hỏi của bạn sẽ nằm ở sự đều đặn sau cuộc gặp ấy hơn là suy đoán trước khi gặp.',
      openQuestionVi:
        'Trong buổi gặp hoặc những lần trò chuyện sắp tới, cách phản hồi nào từ họ sẽ giúp bạn phân biệt thiện chí bạn bè với sự quan tâm sâu hơn?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'dạo này tui ko chủ động nx thì ẻm lại nt rủ đi ăn, ko biết ý gì', shouldTrigger: true, reason: 'Đối phương chủ động rủ đi ăn khi người dùng giảm chủ động.' },
      { input: 'Họ hoàn toàn không liên lạc với mình nửa năm nay rồi.', shouldTrigger: false, reason: 'Không có tín hiệu mới.' },
    ],
  },

  // ===================== 5. RELATIONSHIP (8) =====================
  {
    mechanismId: 'MECH-REL-01',
    category: 'relationship',
    nameVi: 'Tác động đổi nhịp khi ngừng chủ động một chiều',
    nameEn: 'Pursuit-Reciprocity Shift After Stepping Back',
    scientificDefinition:
      'Trong động lực tương tác hai chiều (PSY-004), khi một bên từng chủ động liên tục đột ngột giảm nhịp, khoảng trống giao tiếp có thể kích hoạt phản hồi chủ động từ bên kia vì nhiều động cơ khác nhau.',
    applicabilityConditions: ['Người dùng giảm chủ động và đối phương sau đó chủ động nhắn tin hoặc mời gặp.'],
    supportingEvidencePatterns: ['khong chu dong nua', 'ngung chu dong', 'lai nhan tin', 'ru di an', 'lai chu dong'],
    counterEvidencePatterns: ['khong nhan lai', 'im lang luon'],
    emotionalIndicators: ['hope', 'unclear_standing'],
    relationshipIndicators: ['current_crush', 'new_person_talking', 'getting_to_know', 'getting_to_know'],
    alternativeExplanations: [
      'Đối phương thực sự chú ý tới sự vắng mặt của bạn và muốn giữ kết nối gần hơn.',
      'Đối phương quen với việc có bạn trò chuyện nên thấy thiếu thói quen tương tác, chưa hẳn là tình cảm yêu đương rõ ràng.',
      'Lời rủ đi ăn đơn giản xuất phát từ sự thoải mái xã giao hoặc lịch trình trùng hợp.',
    ],
    commonMisinterpretations: ['Kết luận chắc chắn đối phương đã đổ hoặc đang chơi trò tâm lý "đẩy-kéo".'],
    contraindications: ['Hai người đã chia tay lâu và hoàn toàn mất liên lạc.'],
    relevantTarotSymbols: ['Wheel of Fortune', 'Two of Cups', 'Temperance'],
    sourceIds: ['PSY-004', 'PSY-005'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Khi nhịp chủ động thay đổi, việc họ bất ngờ tìm đến là một dữ kiện thú vị, nhưng một hành động đơn lẻ vẫn có nhiều cách hiểu khác nhau.',
      goldenInsightSeedVi:
        'Khi bạn lùi lại và họ bước tới, điều đó mới cho thấy họ để ý tới sự hiện diện của bạn — còn mức độ tình cảm thật sự chỉ rõ ra qua cách họ duy trì nhịp gặp gỡ và trò chuyện sau đó.',
      openQuestionVi:
        'Nếu bạn đồng ý gặp với tâm thế thoải mái và quan sát xem họ có tiếp tục chủ động sau buổi gặp không, bạn thấy cách đó có dễ chịu hơn việc đoán ngay bây giờ không?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'tui thích ẻm 7 tháng r mà chưa tỏ tình, dạo này tui ko chủ động nx thì ẻm lại nt rủ đi ăn', shouldTrigger: true, reason: 'Chính xác kịch bản giảm chủ động -> đối phương rủ đi ăn.' },
      { input: 'Mình ngừng nhắn và họ cũng im lặng luôn 2 tháng rồi.', shouldTrigger: false, reason: 'Đối phương không chủ động lại.' },
    ],
  },
  {
    mechanismId: 'MECH-REL-02',
    category: 'relationship',
    nameVi: 'Phân biệt cảm tình lãng mạn và sự chú ý xã giao / thân thiện',
    nameEn: 'Differentiating Romantic Interest from Warmth or Attention',
    scientificDefinition:
      'Phân tích tính đáp hồi quan hệ (PSY-004) nhấn mạnh cần quan sát sự ưu tiên nhất quán và tính riêng biệt, không đánh đồng sự dễ mến hay thói quen nhắn tin thường xuyên với tình yêu.',
    applicabilityConditions: ['Người dùng phân vân liệu đối phương thích mình hay chỉ thân thiện / thả thính.'],
    supportingEvidencePatterns: ['hay nhan tin', 'tha thinh', 'bat den xanh', 'than thien', 'co thich minh khong', 'ban be hay hon'],
    counterEvidencePatterns: ['da chinh thuc yeu nhau'],
    emotionalIndicators: ['unclear_standing', 'hope', 'insecurity'],
    relationshipIndicators: ['current_crush', 'new_person_talking', 'getting_to_know', 'getting_to_know'],
    alternativeExplanations: [
      'Đối phương có cảm tình thật và đang thăm dò tín hiệu từ bạn.',
      'Đối phương coi bạn là bạn thân dễ chia sẻ nên nhắn tin thường xuyên.',
      'Đối phương vốn có thói quen giao tiếp nồng nhiệt với nhiều người xung quanh.',
    ],
    commonMisinterpretations: ['Đoán chắc ý định của đối phương thay vì gợi tiêu chí quan sát thực tế.'],
    contraindications: ['Quan hệ đã công khai chính thức.'],
    relevantTarotSymbols: ['Page of Cups', 'Seven of Cups', 'Queen of Swords'],
    sourceIds: ['PSY-004', 'PSY-005'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Sự gần gũi trong tin nhắn dễ tạo nhiều cách hiểu khác nhau, vì sự quan tâm lãng mạn và thói quen trò chuyện thân thiện đôi khi có bề ngoài khá giống nhau.',
      goldenInsightSeedVi:
        'Điều đáng quan sát không chỉ là người ấy nói chuyện vui đến đâu lúc rảnh, mà là họ có chủ động dành thời gian riêng, giữ lời hứa và duy trì sự quan tâm nhất quán qua nhiều dịp hay không.',
      openQuestionVi:
        'Ngoài những lúc nhắn tin vui vẻ, bạn có thấy họ chủ động tạo những khoảnh khắc dành riêng cho hai người không?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Người mới quen hay nhắn tin thả thính mỗi tối, không biết họ thích thật hay chỉ thân thiện?', shouldTrigger: true, reason: 'Phân biệt tình cảm vs sự chú ý.' },
      { input: 'Chúng mình đã yêu nhau chính thức 3 năm rồi.', shouldTrigger: false, reason: 'Đã yêu chính thức.' },
    ],
  },
  {
    mechanismId: 'MECH-REL-03',
    category: 'relationship',
    nameVi: 'Lệch nhịp trong tốc độ tìm hiểu ở giai đoạn người mới',
    nameEn: 'Pacing Asymmetry in Early-Stage Getting-to-Know',
    scientificDefinition:
      'Ở giai đoạn đầu tìm hiểu, hai người thường có tốc độ mở lòng và kỳ vọng tần suất liên lạc khác nhau (PSY-004).',
    applicabilityConditions: ['Người mới quen / đang tìm hiểu và cảm thấy nhịp hai bên chưa khớp.'],
    supportingEvidencePatterns: ['nguoi moi quen', 'dang tim hieu', 'moi noi chuyen', 'cham qua', 'nhanh qua', 'chua hop nhip'],
    counterEvidencePatterns: ['nguoi yeu cu', 'nguoi yeu tuong lai chua xuat hien'],
    emotionalIndicators: ['hope', 'insecurity', 'unclear_standing'],
    relationshipIndicators: ['new_person_present', 'new_person_talking', 'getting_to_know'],
    alternativeExplanations: [
      'Đối phương thuộc kiểu tìm hiểu chậm, cần gặp gỡ thực tế nhiều hơn nhắn tin.',
      'Cả hai đang ở hai mức kỳ vọng khác nhau về độ sâu của giai đoạn đầu.',
    ],
    commonMisinterpretations: ['Nhầm người mới đang tìm hiểu thành "người yêu tương lai chưa xuất hiện" hoặc "người yêu cũ".'],
    contraindications: ['Câu hỏi về người yêu tương lai chưa xuất hiện hoặc người yêu cũ.'],
    relevantTarotSymbols: ['Temperance', 'Knight of Pentacles', 'Three of Pentacles'],
    sourceIds: ['PSY-004'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Với một người mới đang tìm hiểu, sự chênh lệch về tốc độ nhắn tin hay mở lòng ở giai đoạn đầu là điều rất thường gặp.',
      goldenInsightSeedVi:
        'Ở giai đoạn mới tìm hiểu, nhịp độ tự nhiên khi cả hai cảm thấy thoải mái quan trọng hơn việc cố ép mọi thứ tiến nhanh cho có câu trả lời ngay.',
      openQuestionVi:
        'Khi tương tác với người mới này, bạn thấy mình đang thoải mái với tốc độ hiện tại hay đang cảm thấy hơi vội?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình vừa có một người mới đang tìm hiểu cùng công ty nhưng nhịp nhắn tin hơi lệch nhau.', shouldTrigger: true, reason: 'Người mới đang tìm hiểu, lệch nhịp.' },
      { input: 'Mình muốn biết người yêu tương lai của mình là ai.', shouldTrigger: false, reason: 'Chưa xuất hiện.' },
    ],
  },
  {
    mechanismId: 'MECH-REL-04',
    category: 'relationship',
    nameVi: 'Tình yêu đơn phương kéo dài và khoảng cách giữa hình dung với thực tế',
    nameEn: 'Prolonged Unrequited Crush & Idealization Gap',
    scientificDefinition:
      'Khi thích đơn phương trong thời gian dài mà chưa tương tác rõ ràng, hình ảnh về đối phương dễ được lý tưởng hóa bên trong suy nghĩ (PSY-002, PSY-004).',
    applicabilityConditions: ['Thích đơn phương nhiều tháng/năm mà chưa tỏ tình hoặc ít tương tác sâu.'],
    supportingEvidencePatterns: ['don phuong', 'thich lau roi', '7 thang', 'nhieu thang', 'chua tung yeu', 'yeu tham'],
    counterEvidencePatterns: ['da yeu nhau chinh thuc'],
    emotionalIndicators: ['longing', 'hope', 'regret'],
    relationshipIndicators: ['current_crush', 'past_unrequited_crush'],
    alternativeExplanations: [
      'Tình cảm kéo dài cho thấy người này có điểm thực sự chạm vào giá trị bạn quý trọng.',
      'Khoảng thời gian giữ kín trong lòng cũng dễ khiến bạn đầu tư cảm xúc vào hình dung trước khi kiểm chứng sự phù hợp thực tế giữa hai người.',
    ],
    commonMisinterpretations: ['Biến tình đơn phương thành câu chuyện "chia tay người yêu cũ".'],
    contraindications: ['Đã từng chính thức yêu nhau.'],
    relevantTarotSymbols: ['Seven of Cups', 'The Star', 'Page of Cups'],
    sourceIds: ['PSY-002', 'PSY-004'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Giữ tình cảm cho một người suốt một quãng thời gian dài mà chưa từng nói ra khiến cảm xúc ấy vừa bền bỉ vừa tích tụ khá nhiều suy nghĩ một mình.',
      goldenInsightSeedVi:
        'Khi bạn thích một người đủ lâu mà chưa bước vào tương tác rõ ràng, một bước kiểm chứng thực tế giúp bạn gặp con người thật của họ thay vì mãi đối thoại với nỗi băn khoăn trong đầu.',
      openQuestionVi:
        'Sau quãng thời gian ấy, điều bạn muốn biết nhất lúc này là liệu hai người có hợp nhau khi đi sâu hơn, hay liệu họ có mở lòng với bạn không?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Tui thích ẻm 7 tháng r mà chưa tỏ tình, giữ trong lòng lâu quá.', shouldTrigger: true, reason: 'Đơn phương 7 tháng chưa tỏ tình.' },
      { input: 'Tui và người yêu cũ yêu nhau 2 năm rồi mới chia tay.', shouldTrigger: false, reason: 'Đã từng chính thức yêu.' },
    ],
  },
  {
    mechanismId: 'MECH-REL-05',
    category: 'relationship',
    nameVi: 'Khác biệt giữa chia tay thật sự và kết thúc một cảm nắng chưa chính thức',
    nameEn: 'Actual Breakup Grief vs Unofficial Crush Closure',
    scientificDefinition:
      'Phân biệt chính xác loại mất mát quan hệ: người yêu cũ thực sự mang ký ức cam kết chung, còn người từng thích chưa yêu nhau mang nỗi tiếc cho khả năng chưa thành (PSY-002, PSY-004).',
    applicabilityConditions: ['Người dùng phân biệt rõ từng thích nhưng chưa yêu nhau vs người yêu cũ.'],
    supportingEvidencePatterns: ['tung thich nhung chua yeu', 'chua chinh thuc yeu', 'khong phai nguoi yeu cu', 'nguoi yeu cu', 'chia tay'],
    counterEvidencePatterns: ['nguoi yeu tuong lai'],
    emotionalIndicators: ['longing', 'regret', 'disappointment'],
    relationshipIndicators: ['past_unrequited_crush', 'actual_ex_partner'],
    alternativeExplanations: [
      'Nếu chưa từng yêu chính thức, nỗi day dứt thường gắn với cảm giác dang dở hơn là mất một cam kết cũ.',
      'Nếu từng chính thức yêu nhau, nỗi hụt hẫng gắn với sự đứt gãy thói quen, niềm tin và lịch sử gắn bó chung.',
    ],
    commonMisinterpretations: ['Gộp chung người từng thích chưa yêu vào nhãn "người yêu cũ".'],
    contraindications: ['Câu hỏi về công việc/học tập/người yêu tương lai.'],
    relevantTarotSymbols: ['Five of Cups', 'Six of Cups', 'Judgment'],
    sourceIds: ['PSY-002', 'PSY-004'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Gọi đúng bản chất mối quan hệ này giúp bạn nhìn rõ điều mình đang tiếc là một kỷ niệm từng thuộc về nhau hay một cơ hội chưa kịp thành hình.',
      goldenInsightSeedVi:
        'Mỗi kiểu kết thúc để lại một dư âm khác nhau — nhìn đúng ranh giới giữa điều đã thực sự xảy ra và điều mới chỉ là khả năng giúp bạn không tự gánh thêm nỗi đau không thuộc về mình.',
      openQuestionVi:
        'Nếu gọi tên chính xác điều còn vướng lại từ câu chuyện ấy, đó là ký ức cụ thể nào hay một câu hỏi chưa từng được trả lời?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Tui từng thích người đó nhưng chưa chính thức yêu nhau bao giờ, giờ thấy nhớ.', shouldTrigger: true, reason: 'Phân biệt chính xác từng thích chưa yêu.' },
      { input: 'Mình muốn hỏi về kế hoạch tài chính cuối năm.', shouldTrigger: false, reason: 'Chủ đề tài chính.' },
    ],
  },
  {
    mechanismId: 'MECH-REL-06',
    category: 'relationship',
    nameVi: 'Rạn nứt giao tiếp và cảm giác xa dần trong tình yêu hiện tại',
    nameEn: 'Communication Drift & Emotional Distance in Current Partnership',
    scientificDefinition:
      'Sự suy giảm self-disclosure và responsiveness hàng ngày khiến cặp đôi đang yêu nhau vẫn cảm thấy cô đơn cạnh nhau (PSY-004).',
    applicabilityConditions: ['Người yêu hiện tại dạo này ít nói chuyện, lạnh nhạt hơn hoặc hay cãi nhau vặt.'],
    supportingEvidencePatterns: ['nguoi yeu hien tai', 'ban trai', 'ban gai', 'it noi chuyen', 'hay cai nhau', 'xa dan', 'khong hieu nhau'],
    counterEvidencePatterns: ['da chia tay', 'chua yeu nhau'],
    emotionalIndicators: ['loneliness', 'disappointment', 'hurt'],
    relationshipIndicators: ['current_partner'],
    alternativeExplanations: [
      'Cả hai có thể đang chịu áp lực công việc/học tập khiến quỹ năng lượng trò chuyện sâu bị thu hẹp.',
      'Những bất đồng nhỏ chưa được nói rõ từ sớm tích tụ thành khoảng cách im lặng.',
    ],
    commonMisinterpretations: ['Vội suy đoán đối phương đã hết yêu hoặc có người thứ ba khi chưa có dữ kiện.'],
    contraindications: ['Đã chia tay hoặc chưa chính thức yêu nhau.'],
    relevantTarotSymbols: ['Two of Cups', 'Five of Wands', 'Temperance'],
    sourceIds: ['PSY-004'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Khi hai người vẫn đang ở cạnh nhau nhưng tần suất chia sẻ thật lòng thưa dần, cảm giác trống trải thường rõ hơn cả lúc ở một mình.',
      goldenInsightSeedVi:
        'Khoảng cách trong một mối quan hệ hiện tại hiếm khi xuất hiện sau một ngày — nó thường lớn lên từ những điều cả hai chọn im lặng bỏ qua để tránh tranh cãi.',
      openQuestionVi:
        'Gần đây có điều gì nhỏ mà bạn muốn chia sẻ thật với người yêu nhưng lại ngại mở lời vì sợ làm không khí căng thêm không?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình và bạn trai hiện tại yêu nhau 1 năm nhưng dạo này ít nói chuyện và hay hiểu lầm.', shouldTrigger: true, reason: 'Khoảng cách giao tiếp trong quan hệ hiện tại.' },
      { input: 'Mình và bạn ấy chưa từng yêu nhau bao giờ.', shouldTrigger: false, reason: 'Chưa yêu nhau.' },
    ],
  },
  {
    mechanismId: 'MECH-REL-07',
    category: 'relationship',
    nameVi: 'Tình bạn chuyển dịch khi hoàn cảnh sống thay đổi',
    nameEn: 'Friendship Evolution Under Diverging Life Contexts',
    scientificDefinition:
      'Sự thay đổi tần suất gặp gỡ hoặc độ thân thiết giữa bạn bè khi lịch trình, mục tiêu hoặc môi trường sống khác đi (PSY-004).',
    applicabilityConditions: ['Câu hỏi về bạn thân, nhóm bạn xa cách hoặc bất đồng với bạn bè.'],
    supportingEvidencePatterns: ['ban than', 'ban be', 'nhom ban', 'xa cach ban', 'hieu lam ban'],
    counterEvidencePatterns: ['nguoi yeu cu'],
    emotionalIndicators: ['loneliness', 'disappointment', 'hurt'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Việc ít gặp hơn thường đến từ áp lực lịch sống mới chứ chưa hẳn do bạn bè thay lòng.',
      'Một hiểu lầm nhỏ chưa kịp trao đổi thẳng có thể tạo cảm giác xa cách hơn thực tế.',
    ],
    commonMisinterpretations: ['Áp khung tâm lý yêu đương vào một câu chuyện tình bạn.'],
    contraindications: ['Câu hỏi thuần về người yêu/crush không liên quan bạn bè.'],
    relevantTarotSymbols: ['Three of Cups', 'Six of Cups', 'Four of Cups'],
    sourceIds: ['PSY-004'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Khi một tình bạn từng rất gần bỗng thưa nhịp, cảm giác chênh vênh thường đến từ việc bạn không biết hai người chỉ đang bận rộn hay đã thực sự xa nhau.',
      goldenInsightSeedVi:
        'Không phải tình bạn nào bớt gặp nhau cũng đã rạn nứt — đôi khi chỉ cần một cuộc trò chuyện thẳng thắn và giản dị là đủ phân biệt giữa bận rộn và khoảng cách thật sự.',
      openQuestionVi:
        'Nếu chủ động nhắn một lời hỏi thăm thật đơn giản không mang trách móc, bạn nghĩ điều gì đang khiến mình ngại bước đó?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình và nhóm bạn thân dạo này xa cách hẳn, không biết có hiểu lầm gì không.', shouldTrigger: true, reason: 'Câu chuyện tình bạn rõ.' },
      { input: 'Người yêu cũ nhắn tin đòi quay lại.', shouldTrigger: false, reason: 'Chủ đề người yêu cũ.' },
    ],
  },
  {
    mechanismId: 'MECH-REL-08',
    category: 'relationship',
    nameVi: 'Nhu cầu an toàn gắn kết (Góc nhìn tham khảo, không chẩn đoán)',
    nameEn: 'Attachment-Informed Safety Reflection (Non-Diagnostic)',
    scientificDefinition:
      'Vận dụng khái niệm nhu cầu an toàn gắn kết như một lăng kính tham khảo để hiểu phản ứng lo âu trước sự xa cách hoặc xu hướng thu mình khi áp lực — tuyệt đối không chẩn đoán kiểu gắn bó (PSY-004, PSY-005).',
    applicabilityConditions: ['Phản ứng lo lắng mạnh mỗi khi đối phương im lặng lâu hoặc xu hướng đóng cửa khi thấy quá gần.'],
    supportingEvidencePatterns: ['im lang la lo', 'so bi bo roi', 'rep cham la bat an', 'cu gan lai so', 'ngai mo long'],
    counterEvidencePatterns: ['khong lo lang gi'],
    emotionalIndicators: ['insecurity', 'fear_of_losing_connection'],
    relationshipIndicators: ['current_partner', 'getting_to_know', 'current_crush', 'new_person_talking'],
    alternativeExplanations: [
      'Phản ứng lo lắng khi tin nhắn chậm thường bị khuếch đại bởi trải nghiệm hụt hẫng trước đây chứ không hẳn do tình huống hiện tại nguy hiểm.',
      'Nhu cầu không gian riêng của đối phương không nhất thiết đồng nghĩa với việc họ rút lại tình cảm.',
    ],
    commonMisinterpretations: ['Dán nhãn chẩn đoán "bạn thuộc kiểu gắn bó lo âu / họ thuộc kiểu né tránh".'],
    contraindications: ['Người dùng chỉ hỏi 1 câu ngắn không có dấu hiệu phản ứng gắn kết lặp lại.'],
    relevantTarotSymbols: ['The Moon', 'Strength', 'Four of Wands'],
    sourceIds: ['PSY-004', 'PSY-005'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Có thể khoảng im lặng giữa hai tin nhắn dễ kích hoạt cảm giác bất an hơn mức sự việc thực tế, nhất là khi bạn coi trọng sự kết nối này.',
      goldenInsightSeedVi:
        'Khoảng trống trong giao tiếp rất dễ biến thành kịch bản xấu nhất trong suy nghĩ — tách riêng việc "họ chưa trả lời" khỏi kết luận "họ đang rời đi" sẽ giúp bạn giữ lại sự bình tĩnh.',
      openQuestionVi:
        'Khi khoảng im lặng kéo dài, điều gì thường giúp bạn kéo suy nghĩ quay về hiện tại thay vì tự dự đoán điều xấu nhất?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mỗi lần họ rep chậm hay im lặng là mình lại bất an và sợ bị bỏ rơi.', shouldTrigger: true, reason: 'Phản ứng lo lắng trước khoảng lặng.' },
      { input: 'Mình muốn chọn hướng học lập trình hay thiết kế.', shouldTrigger: false, reason: 'Chủ đề học tập.' },
    ],
  },
];
