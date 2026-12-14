import type { PsychologicalMechanismV7 } from './types';

/**
 * ARCANA V7 Psychological Knowledge Pack — Part B (36 Mechanisms):
 * Categories: communication (7), expectation (7), self_awareness (7), behavior_change (7), decision_making (8).
 * Total with Part A = 72 deeply grounded psychological mechanisms.
 */
export const PSYCHOLOGICAL_PACK_PART_B: PsychologicalMechanismV7[] = [
  // ===================== 6. COMMUNICATION (7) =====================
  {
    mechanismId: 'MECH-COM-01',
    category: 'communication',
    nameVi: 'Tín hiệu im lặng và khoảng trống diễn giải',
    nameEn: 'Silence Ambiguity & Over-Interpretation Risk',
    scientificDefinition:
      'Khi đối phương im lặng hoặc "đã xem không trả lời", thiếu dữ kiện dễ khiến người nhận tự điền vào khoảng trống bằng giả thuyết tiêu cực nhất (PSY-004, PSY-005).',
    applicabilityConditions: ['Đã xem không trả lời, ghost, im lặng bất ngờ hoặc rep chậm.'],
    supportingEvidencePatterns: ['da xem khong tra loi', 'im lang bien mat', 'rep cham', 'khong tra loi tin nhan', 'im lang'],
    counterEvidencePatterns: ['tra loi rat nhanh', 'nhan tin deu dan'],
    emotionalIndicators: ['insecurity', 'feeling_unchosen', 'hurt'],
    relationshipIndicators: ['current_crush', 'new_person_talking', 'getting_to_know', 'current_partner'],
    alternativeExplanations: [
      'Đối phương đang bận, mệt hoặc chưa biết cách trả lời cho khéo.',
      'Sự im lặng kéo dài lặp lại nhiều lần có thể là tín hiệu họ đang giảm mức độ ưu tiên dành cho kết nối này.',
    ],
    commonMisinterpretations: ['Đoán chắc lý do sau một lần im lặng duy nhất.'],
    contraindications: ['Đối phương đang phản hồi đều đặn.'],
    relevantTarotSymbols: ['The Hanged Man', 'Four of Swords', 'The Hermit'],
    sourceIds: ['PSY-004', 'PSY-005'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Sự im lặng thường khó chịu không chỉ vì thiếu tin nhắn, mà vì nó để lại quá nhiều khoảng trống cho suy đoán.',
      goldenInsightSeedVi:
        'Một lần im lặng chỉ là một sự kiện, còn sự im lặng lặp lại qua nhiều lần mới là một mẫu hành vi — tách hai điều này ra giúp bạn không tự làm mình kiệt sức quá sớm.',
      openQuestionVi:
        'Sự chậm phản hồi này là điều mới xuất hiện gần đây hay đã là nhịp quen thuộc của họ từ trước?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Họ cứ seen không trả lời rồi im lặng mấy hôm làm mình suy nghĩ mãi.', shouldTrigger: true, reason: 'Seen/im lặng rõ.' },
      { input: 'Họ nhắn tin trả lời rất nhanh và đều đặn mỗi ngày.', shouldTrigger: false, reason: 'Counter-evidence rõ.' },
    ],
  },
  {
    mechanismId: 'MECH-COM-02',
    category: 'communication',
    nameVi: 'Đọc quá sâu từng câu chữ thay vì quan sát chuỗi hành động',
    nameEn: 'Micro-Signal Over-Analysis vs Behavioral Pattern Observation',
    scientificDefinition:
      'Thiên kiến tập trung vào từng câu chữ/icon ngắn hạn thay vì đánh giá chuỗi hành vi thực tế theo thời gian (PSY-004).',
    applicabilityConditions: ['Người dùng phân tích từng câu nói, story, tin nhắn nhỏ để đoán ý định.'],
    supportingEvidencePatterns: ['y gi', 'co y gi khong', 'nhan vay la sao', 'noi cau do', 'doc lai tin nhan', 'suy dien'],
    counterEvidencePatterns: ['da noi chuyen thang than'],
    emotionalIndicators: ['unclear_standing', 'insecurity'],
    relationshipIndicators: ['current_crush', 'new_person_talking', 'getting_to_know'],
    alternativeExplanations: [
      'Câu nói ấy có thể thực sự chứa thiện ý gần gũi.',
      'Câu nói ấy cũng có thể chỉ là cách trò chuyện tự nhiên không mang ẩn ý phức tạp.',
    ],
    commonMisinterpretations: ['Giải mã một câu nhắn ngắn như bằng chứng chắc chắn về nội tâm đối phương.'],
    contraindications: ['Hai người đã trao đổi rõ ràng trực diện.'],
    relevantTarotSymbols: ['Seven of Cups', 'Page of Swords', 'Ace of Swords'],
    sourceIds: ['PSY-004', 'PSY-005'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Khi chưa có xác nhận trực tiếp, rất tự nhiên khi bạn muốn soi kỹ từng chi tiết nhỏ để tìm một đầu mối chắc chắn.',
      goldenInsightSeedVi:
        'Một câu nói ngắn hiếm khi đủ sức nặng để kết luận tình cảm của ai đó — chuỗi hành động lặp lại khi hai người gặp nhau mới là dữ liệu đáng tin hơn.',
      openQuestionVi:
        'Nếu bỏ qua câu chữ riêng lẻ đó và chỉ nhìn vào hành động thực tế họ làm trong 2 tuần qua, bức tranh trông như thế nào?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Họ nhắn câu đó có ý gì không, mình cứ đọc lại tin nhắn mãi mà không hiểu.', shouldTrigger: true, reason: 'Phân tích quá sâu câu chữ.' },
      { input: 'Hai đứa mình đã nói chuyện thẳng thắn về mối quan hệ rồi.', shouldTrigger: false, reason: 'Đã trao đổi thẳng.' },
    ],
  },
  {
    mechanismId: 'MECH-COM-03',
    category: 'communication',
    nameVi: 'Lời kể của người khác (Reported Speech) khác với dữ kiện tự chứng kiến',
    nameEn: 'Distinguishing Reported Speech from Direct Behavioral Evidence',
    scientificDefinition:
      'Phân tách lời nói được nghe lại hoặc lời hứa bằng miệng khỏi bằng chứng hành động trực tiếp (PSY-004, PSY-005).',
    applicabilityConditions: ['Người dùng thuật lại lời đối phương nói hoặc lời nghe từ người thứ ba.'],
    supportingEvidencePatterns: ['ho noi', 'anh ay bao', 'co ay bao', 'nghe noi', 'noi rang', 'hua la'],
    counterEvidencePatterns: ['khong lien quan loi noi'],
    emotionalIndicators: ['unclear_standing', 'disappointment', 'hope'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Lời nói phản ánh cảm xúc thật của họ tại đúng khoảnh khắc nói ra.',
      'Giữa điều một người nói trong lúc dễ chịu và điều họ đủ sẵn sàng thực hiện lâu dài đôi khi vẫn có khoảng cách.',
    ],
    commonMisinterpretations: ['Coi lời thuật lại hoặc tin đồn là sự thật hiển nhiên 100%.'],
    contraindications: ['Không có yếu tố lời thuật lại.'],
    relevantTarotSymbols: ['Justice', 'Queen of Swords', 'Seven of Swords'],
    sourceIds: ['PSY-004', 'PSY-005'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Điều họ nói ra là một mảnh ghép đáng chú ý, nhưng sẽ rõ ràng hơn nhiều khi bạn đặt nó cạnh những gì họ thực sự làm sau đó.',
      goldenInsightSeedVi:
        'Lời nói cho biết họ muốn tin vào điều gì ở khoảnh khắc ấy, còn hành động sau đó mới cho thấy họ sẵn sàng đi cùng điều đó đến đâu.',
      openQuestionVi:
        'Sau khi họ nói câu ấy, hành động thực tế của họ có đi cùng hướng với lời nói không?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Anh ấy nói rất nhớ mình và hứa sẽ gặp nhưng mấy tuần rồi vẫn chưa hẹn.', shouldTrigger: true, reason: 'Lời nói đối lập hành động.' },
      { input: 'Hôm nay mình nên tập trung học môn nào?', shouldTrigger: false, reason: 'Không có reported speech.' },
    ],
  },
  {
    mechanismId: 'MECH-COM-04',
    category: 'communication',
    nameVi: 'Ngại nói nhu cầu thật vì sợ bị xem là đòi hỏi hoặc gây áp lực',
    nameEn: 'Suppressing Needs to Avoid Appearing Demanding',
    scientificDefinition:
      'Tự nén mong muốn cá nhân để giữ vẻ "dễ chịu", dẫn đến tích tụ ấm ức âm thầm vì đối phương không biết giới hạn thật (PSY-001, PSY-004).',
    applicabilityConditions: ['Người dùng ngại nói thẳng cảm giác của mình vì sợ đối phương phiền hoặc xa lánh.'],
    supportingEvidencePatterns: ['ngai noi', 'so lam phien', 'so ho kho chiu', 'khong dam noi', 'giu trong long', 'so tao ap luc'],
    counterEvidencePatterns: ['da noi ro nhu cau'],
    emotionalIndicators: ['hurt', 'fear_of_losing_connection', 'insecurity'],
    relationshipIndicators: ['current_partner', 'getting_to_know', 'current_crush', 'any'],
    alternativeExplanations: [
      'Đối phương có thể thực sự không biết điều gì làm bạn khó chịu vì bạn luôn tỏ ra ổn.',
      'Nói ra nhu cầu bằng giọng bình tĩnh giúp kiểm tra xem mối quan hệ có đủ an toàn cho sự trung thực hay không.',
    ],
    commonMisinterpretations: ['Đổ lỗi rằng người dùng tự chịu vì không nói.'],
    contraindications: ['Người dùng đã nói thẳng rõ ràng nhu cầu.'],
    relevantTarotSymbols: ['Two of Swords', 'Queen of Cups', 'King of Swords'],
    sourceIds: ['PSY-001', 'PSY-004'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Có vẻ bạn đang tự giữ lại khá nhiều điều chưa nói vì ngại tạo áp lực hoặc sợ làm hỏng bầu không khí giữa hai người.',
      goldenInsightSeedVi:
        'Giữ im lặng để mối quan hệ trông êm ả chỉ giúp tránh căng thẳng trước mắt, nhưng lâu dần lại khiến chính bạn thấy cô đơn ngay trong kết nối đó.',
      openQuestionVi:
        'Nếu diễn đạt một mong muốn nhỏ của bạn theo cách nhẹ nhàng nhất, câu đầu tiên bạn muốn nói là gì?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình thấy buồn nhưng ngại nói ra vì sợ làm phiền và tạo áp lực cho họ.', shouldTrigger: true, reason: 'Nén nhu cầu vì sợ làm phiền.' },
      { input: 'Mình đã nói rõ nhu cầu với họ tối qua rồi.', shouldTrigger: false, reason: 'Đã nói rõ.' },
    ],
  },
  {
    mechanismId: 'MECH-COM-05',
    category: 'communication',
    nameVi: 'Cập nhật cách hiểu khi người dùng đính chính thông tin',
    nameEn: 'Conversational Repair & Context Superseding',
    scientificDefinition:
      'Cơ chế sửa lỗi hội thoại: khi người dùng đính chính nhân vật hoặc hoàn cảnh, hệ thống lập tức hủy giả định cũ và bám theo thực thể mới (PSY-001).',
    applicabilityConditions: ['Lượt hỏi tiếp nối có cụm đính chính ("không, ý tôi là...", "thực ra là người mới").'],
    supportingEvidencePatterns: ['dinh chinh', 'y toi la', 'y minh la', 'khong phai nguoi cu', 'chu khong phai', 'noi nham'],
    counterEvidencePatterns: [],
    emotionalIndicators: ['unclear_standing'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Người dùng muốn thu hẹp hoặc chỉnh lại đúng đối tượng để lời luận giải khớp hoàn cảnh thật.',
      'Thông tin đính chính giúp loại bỏ nhiễu từ giả định ở lượt trước.',
    ],
    commonMisinterpretations: ['Bỏ qua lời đính chính và tiếp tục nói về người yêu cũ.'],
    contraindications: ['Lượt đầu tiên không có đính chính.'],
    relevantTarotSymbols: ['Ace of Swords', 'Judgment', 'Justice'],
    sourceIds: ['PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Cảm ơn bạn đã làm rõ lại — mình sẽ điều chỉnh toàn bộ góc nhìn theo đúng hoàn cảnh bạn vừa đính chính và gác giả định trước đó sang một bên.',
      goldenInsightSeedVi:
        'Khi đặt lại đúng đối tượng và hoàn cảnh thực tế, các lá bài sẽ soi chiếu vào hiện tại của bạn rõ ràng hơn nhiều so với những dữ kiện cũ.',
      openQuestionVi:
        'Với đúng hoàn cảnh bạn vừa làm rõ, khía cạnh nào bạn muốn nhìn sâu hơn ngay lúc này?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Không, ý tôi là người mới chứ không phải người cũ.', shouldTrigger: true, reason: 'Đính chính thực thể tường minh.' },
      { input: 'Hôm nay thời tiết thế nào?', shouldTrigger: false, reason: 'Không có đính chính.' },
    ],
  },
  {
    mechanismId: 'MECH-COM-06',
    category: 'communication',
    nameVi: 'Nói mỉa / giễu nhẹ như lớp vỏ che sự hụt hẫng',
    nameEn: 'Irony or Mild Sarcasm Masking Disappointment',
    scientificDefinition:
      'Ngôn ngữ giễu nhẹ hoặc mỉa mai trong tiếng Việt đời thường đôi khi che giấu cảm giác thất vọng mà người nói chưa muốn bộc lộ trực diện (PSY-002, PSY-003).',
    applicabilityConditions: ['Xuất hiện dấu hiệu mỉa mai rõ ràng trong lời kể ("chắc quan tâm lắm nhỉ", "tử tế quá ha").'],
    supportingEvidencePatterns: ['quan tam lam nhi', 'tu te qua ha', 'gioi qua ha', 'chac yeu lam nhi', 'vui ghe ha'],
    counterEvidencePatterns: ['khong co y mia mai'],
    emotionalIndicators: ['disappointment', 'hurt'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Cách nói nhẹ tênh giúp bạn giảm bớt sức nặng của cảm giác hụt hẫng.',
      'Có thể bạn chỉ đang kể lại theo phong cách hài hước đời thường chứ chưa hẳn tổn thương sâu.',
    ],
    commonMisinterpretations: ['Hiểu nghĩa đen rằng người dùng đang khen đối phương thật.'],
    contraindications: ['Câu nói hoàn toàn nghiêm túc không có dấu hiệu mỉa mai.'],
    relevantTarotSymbols: ['Seven of Swords', 'Five of Cups', 'Page of Swords'],
    sourceIds: ['PSY-002', 'PSY-003'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Đằng sau cách kể có vẻ nhẹ nhàng pha chút châm biếm đó, có thể vẫn có một chút hụt hẫng khi cách họ cư xử chưa như bạn kỳ vọng.',
      goldenInsightSeedVi:
        'Cười trừ cho qua đôi khi giúp tình huống đỡ căng ngay lúc đó, nhưng vẫn đáng để bạn tự hỏi điều gì trong cách cư xử ấy thực sự khiến mình thấy lấn cấn.',
      openQuestionVi:
        'Nếu bỏ lớp nói đùa sang một bên, hành động cụ thể nào của họ làm bạn thấy hụt hẫng nhất?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Họ bận cả tuần không nhắn một câu, chắc quan tâm lắm nhỉ.', shouldTrigger: true, reason: 'Dấu hiệu mỉa mai rõ.' },
      { input: 'Họ rất quan tâm và luôn chăm sóc mình chu đáo.', shouldTrigger: false, reason: 'Nghĩa đen tích cực.' },
    ],
  },
  {
    mechanismId: 'MECH-COM-07',
    category: 'communication',
    nameVi: 'Bất đồng giao tiếp trong môi trường công sở / đồng nghiệp',
    nameEn: 'Workplace Communication Friction & Expectation Alignment',
    scientificDefinition:
      'Xung đột công việc thường phát sinh từ tiêu chí đánh giá chưa minh bạch hoặc cách trao đổi lệch kênh giữa cấp trên và đồng nghiệp (PSY-001).',
    applicabilityConditions: ['Mâu thuẫn với sếp, đồng nghiệp, đội nhóm hoặc bất mãn trong công ty.'],
    supportingEvidencePatterns: ['sep', 'dong nghiep', 'cong ty', 'doi nhom', 'khong duoc ghi nhan', 'bat dong cong viec'],
    counterEvidencePatterns: ['cong viec rat thuan loi'],
    emotionalIndicators: ['need_for_recognition', 'disappointment', 'exhausted_by_inconsistency'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Bất đồng có thể nằm ở kỳ vọng đầu ra chưa thống nhất bằng văn bản hơn là ác cảm cá nhân.',
      'Môi trường làm việc hiện tại thực sự chưa phù hợp với phong cách phát triển của bạn.',
    ],
    commonMisinterpretations: ['Áp ngôn ngữ tình cảm cá nhân vào bối cảnh chuyên nghiệp công sở.'],
    contraindications: ['Câu hỏi thuần tình yêu không liên quan công việc.'],
    relevantTarotSymbols: ['Three of Pentacles', 'Five of Wands', 'King of Swords'],
    sourceIds: ['PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Sự mệt mỏi ở chỗ làm lúc này dường như không chỉ đến từ khối lượng việc, mà từ cảm giác nỗ lực và kỳ vọng giữa hai phía chưa gặp nhau.',
      goldenInsightSeedVi:
        'Trong môi trường công việc, làm rõ lại tiêu chí đánh giá và phạm vi trách nhiệm thường giải tỏa áp lực hiệu quả hơn việc cố gồng thêm giờ trong im lặng.',
      openQuestionVi:
        'Điểm nào trong trao đổi với sếp hoặc đội nhóm đang thiếu rõ ràng nhất ở thời điểm hiện tại?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình làm việc rất cố gắng nhưng bất đồng với sếp và đồng nghiệp ở công ty.', shouldTrigger: true, reason: 'Xung đột công sở rõ.' },
      { input: 'Người yêu cũ có quay lại không?', shouldTrigger: false, reason: 'Chủ đề tình cảm.' },
    ],
  },

  // ===================== 7. EXPECTATION (7) =====================
  {
    mechanismId: 'MECH-EXP-01',
    category: 'expectation',
    nameVi: 'Kỳ vọng ngầm chưa từng được nói thành lời',
    nameEn: 'Unspoken Expectations Generating Silent Resentment',
    scientificDefinition:
      'Khoảng cách giữa điều một người âm thầm mong đối phương tự hiểu với điều hai người thực sự từng thống nhất (PSY-004).',
    applicabilityConditions: ['Buồn vì đối phương "không tự hiểu", không làm điều mình ngầm chờ đợi.'],
    supportingEvidencePatterns: ['tu hieu', 'khong hieu y', 'ky vong', 'ngam hieu', 'tuong la ho biet', 'chua tung noi'],
    counterEvidencePatterns: ['da thong nhat ro rang'],
    emotionalIndicators: ['disappointment', 'hurt'],
    relationshipIndicators: ['current_partner', 'getting_to_know', 'any'],
    alternativeExplanations: [
      'Đối phương có cách thể hiện quan tâm khác nên không nhận ra tín hiệu ngầm bạn đang gửi.',
      'Kỳ vọng của bạn rất chính đáng, nhưng chỉ có cơ hội được đáp ứng công bằng khi được đặt lên bàn một cách rõ ràng.',
    ],
    commonMisinterpretations: ['Cho rằng "nếu yêu thật thì phải tự hiểu hết không cần nói".'],
    contraindications: ['Hai bên đã trao đổi minh bạch mọi thỏa thuận.'],
    relevantTarotSymbols: ['Seven of Cups', 'Justice', 'Two of Cups'],
    sourceIds: ['PSY-004'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Có thể một phần nỗi hụt hẫng đang đến từ khoảng cách giữa điều bạn âm thầm mong đợi và điều cả hai từng thực sự nói rõ với nhau.',
      goldenInsightSeedVi:
        'Thử kiểm chứng một kỳ vọng bằng lời nói rõ ràng luôn công bằng cho cả hai hơn là âm thầm chấm điểm đối phương dựa trên điều họ chưa từng nghe.',
      openQuestionVi:
        'Trong những điều làm bạn thấy hụt hẫng gần đây, có điều nào đối phương thực ra chưa từng nghe bạn nói trực tiếp không?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình cứ buồn vì anh ấy không tự hiểu ý mình, mình tưởng ở bên nhau lâu thì phải biết chứ.', shouldTrigger: true, reason: 'Kỳ vọng ngầm rõ.' },
      { input: 'Hai đứa đã thống nhất rõ ràng lịch hẹn từ đầu tuần.', shouldTrigger: false, reason: 'Đã thống nhất rõ.' },
    ],
  },
  {
    mechanismId: 'MECH-EXP-02',
    category: 'expectation',
    nameVi: 'Lệch pha giữa sự mới mẻ ban đầu và khả năng đồng hành lâu dài',
    nameEn: 'Novelty Excitement vs Sustainable Compatibility',
    scientificDefinition:
      'Phân biệt cảm giác hứng khởi nhất thời từ tương tác mới với độ tương hợp thực tế khi sự mới mẻ lắng xuống (PSY-004).',
    applicabilityConditions: ['Mới quen, thấy hợp khi nhắn tin nhưng phân vân về sự bền vững lâu dài.'],
    supportingEvidencePatterns: ['moi quen', 'nhan tin vui', 'su moi me', 'co hop nhau khong', 'co lau dai khong'],
    counterEvidencePatterns: ['da ben nhau nhieu nam'],
    emotionalIndicators: ['hope', 'unclear_standing'],
    relationshipIndicators: ['new_person_present', 'new_person_talking', 'getting_to_know'],
    alternativeExplanations: [
      'Cảm giác hứng thú ban đầu là khởi điểm tích cực để cả hai tìm hiểu thêm trong đời sống thực tế.',
      'Sự phù hợp dài lâu cần kiểm chứng qua cách hai người xử lý bất đồng nhỏ và lịch sinh hoạt thật.',
    ],
    commonMisinterpretations: ['Đánh đồng cảm giác hợp chuyện trong vài ngày với định mệnh lâu dài.'],
    contraindications: ['Quan hệ lâu năm hoặc chủ đề phi tình cảm.'],
    relevantTarotSymbols: ['Page of Wands', 'Knight of Pentacles', 'Four of Wands'],
    sourceIds: ['PSY-004'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Sự hào hứng lúc mới trò chuyện là tín hiệu dễ chịu, nhưng câu hỏi sâu hơn bạn đang đặt ra là liệu sự ăn ý này có bền khi bước ra ngoài những dòng tin nhắn hay không.',
      goldenInsightSeedVi:
        'Điều đáng quan sát không chỉ là người ấy khiến bạn vui bao nhiêu khi nhắn tin, mà là bạn có còn muốn tìm hiểu họ khi sự mới mẻ ban đầu giảm đi hay không.',
      openQuestionVi:
        'Khi nghĩ đến việc đồng hành lâu hơn giai đoạn mới mẻ này, phẩm chất thực tế nào bạn muốn quan sát ở họ trước tiên?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mới quen bạn này nhắn tin vui lắm nhưng không biết hai đứa có hợp lâu dài không.', shouldTrigger: true, reason: 'Mới mẻ vs lâu dài.' },
      { input: 'Mình đang ôn thi tốt nghiệp.', shouldTrigger: false, reason: 'Học tập.' },
    ],
  },
  {
    mechanismId: 'MECH-EXP-03',
    category: 'expectation',
    nameVi: 'Đầu tư thời gian cũ (Sunk Cost) giữ chân trong lựa chọn không còn phù hợp',
    nameEn: 'Sunk-Cost Attachment in Relationships or Careers',
    scientificDefinition:
      'Xu hướng tiếp tục đầu tư vào mối quan hệ hoặc công việc không còn mang lại giá trị chỉ vì tiếc quãng thời gian/công sức đã bỏ ra (PSY-001).',
    applicabilityConditions: ['Nhắc nhiều đến việc đã dành quá nhiều tháng/năm nên tiếc không nỡ dừng.'],
    supportingEvidencePatterns: ['tiec thoi gian', 'da bo qua nhieu', 'may nam roi', 'khong no bo', 'cong suc'],
    counterEvidencePatterns: ['san sang bat dau lai'],
    emotionalIndicators: ['regret', 'exhausted_by_inconsistency'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Quãng thời gian đã qua có ý nghĩa và trải nghiệm thật sự đáng trân trọng.',
      'Tuy nhiên, quyết định cho tương lai cần dựa trên điều phù hợp từ hôm nay trở đi hơn là cố gỡ lại thời gian đã qua.',
    ],
    commonMisinterpretations: ['Phủ nhận toàn bộ giá trị những năm tháng cũ là "lãng phí".'],
    contraindications: ['Không nhắc tới sự tiếc nuối công sức/thời gian cũ.'],
    relevantTarotSymbols: ['Eight of Cups', 'Seven of Pentacles', 'Six of Swords'],
    sourceIds: ['PSY-001', 'PSY-002'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Khi bạn đã dành rất nhiều thời gian và tâm sức cho một chặng đường, cảm giác tiếc công sức dễ khiến việc dừng lại trở nên nặng nề gấp đôi.',
      goldenInsightSeedVi:
        'Thời gian bạn đã dành cho điều gì đó có giá trị vì những gì bạn đã học được từ nó — không phải vì nó buộc bạn phải tiếp tục ở lại nếu hiện tại không còn phù hợp.',
      openQuestionVi:
        'Nếu bỏ qua quãng thời gian đã đầu tư và chỉ nhìn từ hôm nay trở đi, bạn có chọn bước vào tình huống này thêm một lần nữa không?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình đã bỏ 3 năm công sức vào công việc này rồi nên tiếc thời gian không nỡ bỏ.', shouldTrigger: true, reason: 'Sunk-cost rõ.' },
      { input: 'Mình mới bắt đầu thử việc tuần này thôi.', shouldTrigger: false, reason: 'Chưa có sunk-cost.' },
    ],
  },
  {
    mechanismId: 'MECH-EXP-04',
    category: 'expectation',
    nameVi: 'Kỳ vọng nhận câu trả lời tuyệt đối "Có / Không" cho tương lai mở',
    nameEn: 'Tolerance of Uncertainty vs Binary Prediction Seeking',
    scientificDefinition:
      'Khi căng thẳng cao, tâm trí muốn một câu trả lời nhị phân chắc chắn 100%, trong khi thực tế phụ thuộc vào điều kiện và hành động tiếp theo (PSY-005).',
    applicabilityConditions: ['Hỏi chắc chắn có hay không, bao giờ gặp, chắc chắn đậu hay rớt.'],
    supportingEvidencePatterns: ['chac chan khong', 'co hay khong', 'bao gio gap', 'co dau khong', 'co quay lai khong'],
    counterEvidencePatterns: ['chi muon goc nhin phan tu'],
    emotionalIndicators: ['insecurity'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Mong muốn câu trả lời gọn rõ xuất phát từ sự mệt mỏi khi phải chịu đựng trạng thái lơ lửng.',
      'Thay vì tiên đoán cứng nhắc, tách ra điều đang ủng hộ, điều đang cản trở và điều cần xác minh mang lại quyền chủ động thật hơn.',
    ],
    commonMisinterpretations: ['Chiều theo người dùng bằng cách đoán bừa "chắc chắn có" hoặc ngày giờ cụ thể.'],
    contraindications: ['Câu hỏi đã có bối cảnh mở rõ ràng.'],
    relevantTarotSymbols: ['Wheel of Fortune', 'Justice', 'The High Priestess'],
    sourceIds: ['PSY-005', 'PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Khi mọi thứ còn lơ lửng, rất dễ hiểu vì sao bạn muốn một câu trả lời dứt khoát ngay lúc này.',
      goldenInsightSeedVi:
        'Tarot không thể thay thế thực tế để khẳng định chắc chắn tương lai, nhưng có thể chỉ rõ yếu tố nào đang thuận lợi và điểm nào bạn cần kiểm chứng trực tiếp trước khi đặt kỳ vọng.',
      openQuestionVi:
        'Giữa hai kịch bản có thể xảy ra, yếu tố nào hiện nằm trong tầm tay bạn điều chỉnh được?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Cho hỏi chắc chắn tháng sau họ có quay lại hay không?', shouldTrigger: true, reason: 'Tìm câu trả lời tuyệt đối.' },
      { input: 'Mình chỉ muốn góc nhìn phản tư về bản thân.', shouldTrigger: false, reason: 'Counter-evidence rõ.' },
    ],
  },
  {
    mechanismId: 'MECH-EXP-05',
    category: 'expectation',
    nameVi: 'So sánh bản thân với nhịp sống của người xung quanh',
    nameEn: 'Upward Social Comparison Pressure',
    scientificDefinition:
      'Áp lực tự đánh giá thấp mình khi so tiến độ sự nghiệp, học tập hoặc tình cảm của bản thân với bạn bè đồng trang lứa (PSY-002).',
    applicabilityConditions: ['Nhắc đến bạn bè đã thành công, có người yêu, lương cao còn mình tụt lại.'],
    supportingEvidencePatterns: ['ban be ai cung', 'thua kem', 'tut lai', 'so sanh voi nguoi khac', 'nguoi ta da'],
    counterEvidencePatterns: ['khong so sanh voi ai'],
    emotionalIndicators: ['shame', 'insecurity', 'loneliness'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Cảm giác sốt ruột có thể phản ánh mong muốn tiến bộ chính đáng chứ không có nghĩa bạn đang thất bại.',
      'Mỗi người có xuất phát điểm và hoàn cảnh khác nhau, nên thước đo hữu ích nhất là so với chính mình của vài tháng trước.',
    ],
    commonMisinterpretations: ['Gạt đi bằng câu sáo rỗng "ai cũng có múi giờ riêng".'],
    contraindications: ['Không có dấu hiệu so sánh xã hội.'],
    relevantTarotSymbols: ['Seven of Pentacles', 'The Hermit', 'Eight of Pentacles'],
    sourceIds: ['PSY-002', 'PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Nhìn xung quanh thấy nhiều người đã đi nhanh hơn rất dễ kéo theo cảm giác mình đang bị tụt lại phía sau.',
      goldenInsightSeedVi:
        'Áp lực từ việc so sánh với người khác thường làm mờ đi những tiến bộ âm thầm bạn đã đi qua — điều cần xem lại là mục tiêu bạn thực sự muốn, không phải tốc độ của đám đông.',
      openQuestionVi:
        'Nếu không nhìn vào lịch trình của ai khác, mục tiêu nào thực sự quan trọng với riêng bạn trong 6 tháng tới?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Thấy bạn bè ai cũng ổn định rồi mà mình vẫn tụt lại, tự thấy thua kém quá.', shouldTrigger: true, reason: 'So sánh xã hội rõ.' },
      { input: 'Mình không so sánh với ai, chỉ đang tính lịch ôn thi.', shouldTrigger: false, reason: 'Counter-evidence rõ.' },
    ],
  },
  {
    mechanismId: 'MECH-EXP-06',
    category: 'expectation',
    nameVi: 'Lệch kỳ vọng giữa mong muốn cá nhân và định kiến vai trò',
    nameEn: 'Role Expectation Mismatch in Partnerships or Family',
    scientificDefinition:
      'Căng thẳng xảy ra khi hai bên mang những khuôn mẫu khác nhau về trách nhiệm, thời gian hay cách thể hiện sự quan tâm (PSY-004).',
    applicabilityConditions: ['Cãi nhau vì trách nhiệm, thời gian, tài chính hoặc vai trò trong gia đình/cặp đôi.'],
    supportingEvidencePatterns: ['trach nhiem', 'khong chia se viec', 'khac quan diem', 'bat dong quan diem', 'khong cung dinh huong'],
    counterEvidencePatterns: ['cung quan diem'],
    emotionalIndicators: ['disappointment', 'exhausted_by_inconsistency'],
    relationshipIndicators: ['current_partner', 'any'],
    alternativeExplanations: [
      'Mỗi người lớn lên với chuẩn mực gia đình khác nhau về cách thể hiện trách nhiệm.',
      'Cần phân biệt khác biệt có thể thương lượng với khác biệt chạm vào giá trị cốt lõi.',
    ],
    commonMisinterpretations: ['Kết luận hai người "không hợp mệnh" ngay khi có khác biệt quan điểm.'],
    contraindications: ['Không có yếu tố bất đồng vai trò/quan điểm.'],
    relevantTarotSymbols: ['The Hierophant', 'Six of Pentacles', 'Justice'],
    sourceIds: ['PSY-004'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Bất đồng ở đây dường như không chỉ là một chuyện lẻ tẻ, mà chạm vào cách mỗi người định nghĩa trách nhiệm và sự đồng hành.',
      goldenInsightSeedVi:
        'Hai người có thể thật lòng thương nhau nhưng vẫn va chạm nếu mỗi bên đang vận hành theo một bộ quy tắc ngầm khác nhau về trách nhiệm.',
      openQuestionVi:
        'Trong những điểm bất đồng đó, đâu là phần hai bên có thể thương lượng được và đâu là giá trị cốt lõi bạn không thể bỏ qua?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Hai đứa hay cãi nhau vì bất đồng quan điểm sống và không cùng định hướng trách nhiệm.', shouldTrigger: true, reason: 'Bất đồng vai trò/định hướng.' },
      { input: 'Hai đứa mình hoàn toàn cùng quan điểm.', shouldTrigger: false, reason: 'Counter-evidence.' },
    ],
  },
  {
    mechanismId: 'MECH-EXP-07',
    category: 'expectation',
    nameVi: 'Tập trung hoàn thiện bản thân để sẵn sàng cho chặng mới (khi người dùng chủ động hỏi)',
    nameEn: 'Self-Requested Personal Readiness & Growth Reflection',
    scientificDefinition:
      'Chỉ kích hoạt khi người dùng chủ động hỏi bản thân cần điều chỉnh gì để trưởng thành hoặc đón nhận mối quan hệ lành mạnh hơn (PSY-001).',
    applicabilityConditions: ['Người dùng tự hỏi "bản thân cần thay đổi gì", "cần cải thiện gì để gặp người phù hợp".'],
    supportingEvidencePatterns: ['ban than can thay doi gi', 'minh can cai thien gi', 'can chuan bi gi', 'phat trien ban than'],
    counterEvidencePatterns: ['khong can hoan thien ban than', 'khong can chua lanh', 'chi phan tich tinh cach nguoi yeu tuong lai'],
    emotionalIndicators: ['hope'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Người dùng đang ở tâm thế chủ động tự quan sát và muốn nâng chất lượng lựa chọn của mình.',
      'Thay đổi hữu ích nhất thường là điều chỉnh cách chọn lọc và giao tiếp ranh giới, không phải tự chê trách bản thân.',
    ],
    commonMisinterpretations: ['Ép khung "tự hoàn thiện" lên người dùng chỉ muốn phân tích tính cách người yêu tương lai.'],
    contraindications: ['Người dùng chỉ yêu cầu phân tích tính cách đối phương hoặc từ chối lời khuyên tự hoàn thiện.'],
    relevantTarotSymbols: ['The Empress', 'Strength', 'The Star'],
    sourceIds: ['PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Bạn đang chủ động nhìn vào phần nằm trong tầm tay của chính mình để chuẩn bị vững vàng hơn cho chặng tới.',
      goldenInsightSeedVi:
        'Điều giúp bạn gặp đúng người hơn thường không phải là cố biến thành một phiên bản hoàn hảo, mà là nhận diện rõ giá trị nào mình trân trọng và ranh giới nào mình sẽ giữ vững ngay từ đầu.',
      openQuestionVi:
        'Một thói quen giao tiếp hoặc tiêu chí chọn lọc nào bạn muốn giữ làm nguyên tắc trong giai đoạn sắp tới?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Tôi muốn biết bản thân cần thay đổi gì để gặp người phù hợp.', shouldTrigger: true, reason: 'Người dùng chủ động hỏi thay đổi bản thân.' },
      { input: 'Tôi chỉ muốn được phân tích tính cách người yêu tương lai, không cần lời khuyên hoàn thiện bản thân.', shouldTrigger: false, reason: 'Counter-evidence tường minh.' },
    ],
  },

  // ===================== 8. SELF AWARENESS (7) =====================
  {
    mechanismId: 'MECH-SELF-01',
    category: 'self_awareness',
    nameVi: 'Kiệt sức cảm xúc và suy giảm năng lượng tinh thần',
    nameEn: 'Emotional Exhaustion & Depleted Coping Bandwidth',
    scientificDefinition:
      'Trạng thái cạn năng lượng tinh thần sau thời gian dài chịu áp lực học tập, công việc hoặc bất ổn quan hệ kéo dài (PSY-002).',
    applicabilityConditions: ['Người dùng nêu rõ kiệt sức, mệt mỏi kéo dài, cạn năng lượng, quá tải.'],
    supportingEvidencePatterns: ['kiet suc', 'qua tai', 'met moi qua', 'can nang luong', 'burnout', 'khong con suc'],
    counterEvidencePatterns: ['rat tran day nang luong', 'khong thay met'],
    emotionalIndicators: ['exhausted_by_inconsistency', 'loneliness'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Khi năng lượng thể chất và tinh thần đều cạn, mọi vấn đề nhỏ cũng trở nên nặng nề hơn thực tế.',
      'Một khoảng nghỉ ngắn để phục hồi nhịp ngủ và cắt bớt đầu việc không thiết yếu giúp nhìn sáng lại trước khi ra quyết định lớn.',
    ],
    commonMisinterpretations: ['Đưa ra danh sách 10 việc phải làm thêm cho người đang kiệt sức.'],
    contraindications: ['Câu hỏi trung tính không có dấu hiệu kiệt sức.'],
    relevantTarotSymbols: ['Ten of Wands', 'Four of Swords', 'Nine of Wands'],
    sourceIds: ['PSY-002', 'PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Có vẻ bạn đã phải gồng gánh liên tục một thời gian dài đến mức năng lượng để suy nghĩ tiếp cũng đang cạn dần.',
      goldenInsightSeedVi:
        'Khi đang quá tải, việc cố ép mình phải tìm ra đáp án hoàn hảo ngay lập tức thường chỉ làm đầu óc rối thêm — giảm tải trước khi quyết định đôi khi là bước khôn ngoan nhất.',
      openQuestionVi:
        'Trong tuần này, có một đầu việc hoặc áp lực nhỏ nào bạn có thể tạm đặt xuống để lấy lại khoảng thở không?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Dạo này mình quá tải và kiệt sức cả công việc lẫn tình cảm, không còn sức nữa.', shouldTrigger: true, reason: 'Kiệt sức rõ ràng.' },
      { input: 'Hôm nay mình rất khỏe và hào hứng cho dự án mới.', shouldTrigger: false, reason: 'Không có dấu hiệu kiệt sức.' },
    ],
  },
  {
    mechanismId: 'MECH-SELF-02',
    category: 'self_awareness',
    nameVi: 'Tách cảm xúc hiện tại khỏi quyết định hành động',
    nameEn: 'Decoupling Current Emotion from Behavioral Choice',
    scientificDefinition:
      'Nhận thức trưởng thành (PSY-001, PSY-002): ta có thể vẫn còn cảm xúc (vẫn thích, vẫn buồn) mà vẫn chọn hành động bảo vệ lợi ích dài hạn của mình.',
    applicabilityConditions: ['Người dùng còn thích/còn thương nhưng biết nên dừng theo đuổi hoặc giữ khoảng cách.'],
    supportingEvidencePatterns: ['van thich nhung', 'con thuong nhung', 'dung theo duoi', 'khong quay lai du con nho', 'biet la nen dung'],
    counterEvidencePatterns: ['het cam xuc hoan toan'],
    emotionalIndicators: ['longing', 'disappointment', 'hurt'],
    relationshipIndicators: ['current_crush', 'actual_ex_partner', 'getting_to_know'],
    alternativeExplanations: [
      'Cảm xúc cần thời gian lắng xuống chậm hơn quyết định lý trí.',
      'Tôn trọng cả hai phần giúp bạn bớt dằn vặt khi bước đi.',
    ],
    commonMisinterpretations: ['Cho rằng còn thích thì không thể dừng, hoặc muốn dừng thì phải ép mình hết thích ngay.'],
    contraindications: ['Không có mâu thuẫn giữa cảm xúc và quyết định.'],
    relevantTarotSymbols: ['Strength', 'Queen of Swords', 'Eight of Cups'],
    sourceIds: ['PSY-001', 'PSY-002'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Bạn đang đứng ở điểm giao giữa điều trái tim vẫn còn rung động và điều lý trí biết là cần thiết để bảo vệ mình.',
      goldenInsightSeedVi:
        'Bạn không nhất thiết phải hết thích một người mới có thể quyết định ngừng theo đuổi họ — cảm xúc có thể lắng xuống sau khi ranh giới đã được đặt đúng chỗ.',
      openQuestionVi:
        'Nếu chấp nhận rằng cảm xúc cần thêm thời gian mới nguôi, quyết định nào hiện tại giúp bạn thấy tôn trọng bản thân nhất?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình vẫn còn thích họ nhưng biết là nên dừng theo đuổi cho đỡ mệt.', shouldTrigger: true, reason: 'Vẫn thích nhưng chọn dừng theo đuổi.' },
      { input: 'Mình hết cảm xúc hoàn toàn từ lâu rồi.', shouldTrigger: false, reason: 'Counter-evidence rõ.' },
    ],
  },
  {
    mechanismId: 'MECH-SELF-03',
    category: 'self_awareness',
    nameVi: 'Sáng suốt tĩnh lặng sau khi qua giai đoạn rối ren',
    nameEn: 'Quiet Clarity After Emotional Processing',
    scientificDefinition:
      'Trạng thái bình tĩnh, không còn bốc đồng, đã xác định rõ ranh giới và muốn kiểm chứng lại hướng đi mới (PSY-002).',
    applicabilityConditions: ['Người dùng bình tĩnh, đã đưa ra quyết định rõ và muốn củng cố góc nhìn.'],
    supportingEvidencePatterns: ['binh tinh hon', 'ro rang hon', 'da quyet dinh', 'tap trung cho ban than', 'nhe long hon'],
    counterEvidencePatterns: ['roi ren qua', 'hoang mang qua'],
    emotionalIndicators: ['hope'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Sự lắng lại cho thấy bạn đã đi qua giai đoạn phản ứng cảm xúc mạnh nhất.',
      'Giữ nhịp ổn định qua hành động nhỏ hàng ngày quan trọng hơn việc tìm cảm giác bùng nổ.',
    ],
    commonMisinterpretations: ['Tự ý gán thêm "tổn thương sâu kín" cho một người đang ở trạng thái bình tĩnh sáng suốt.'],
    contraindications: ['Người dùng đang hoang mang hoặc đau khổ cấp tính.'],
    relevantTarotSymbols: ['Temperance', 'The Star', 'Nine of Pentacles'],
    sourceIds: ['PSY-002', 'PSY-005'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Có thể cảm nhận rõ sự điềm tĩnh trong cách bạn nhìn lại câu chuyện lúc này, không còn bị cuốn theo cảm xúc nhất thời như trước.',
      goldenInsightSeedVi:
        'Sự rõ ràng bạn đang có đến từ việc bạn đã thôi tìm câu trả lời ở phía ngoài và bắt đầu đặt lại trọng tâm vào điều mình thực sự kiểm soát được.',
      openQuestionVi:
        'Để giữ vững nhịp bình tĩnh này trong vài tuần tới, thói quen nhỏ nào bạn muốn duy trì đầu tiên?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Sau khi suy nghĩ kỹ mình thấy bình tĩnh và nhẹ lòng hơn, đã quyết định tập trung cho bản thân.', shouldTrigger: true, reason: 'Quiet clarity rõ.' },
      { input: 'Mình đang rối ren và hoang mang quá không biết phải làm sao.', shouldTrigger: false, reason: 'Counter-evidence.' },
    ],
  },
  {
    mechanismId: 'MECH-SELF-04',
    category: 'self_awareness',
    nameVi: 'Nhận diện nỗi cô đơn tách biệt với nhu cầu tình yêu',
    nameEn: 'Distinguishing Situational Loneliness from Relational Readiness',
    scientificDefinition:
      'Phân biệt cảm giác trống trải nhất thời do thiếu kết nối xã hội với mong muốn gắn bó dài lâu cùng một người cụ thể (PSY-002).',
    applicabilityConditions: ['Người dùng nói thấy cô đơn, trống rỗng, muốn có ai đó bên cạnh cho đỡ buồn.'],
    supportingEvidencePatterns: ['co don', 'trong rong', 'lac long', 'cho do buon', 'chi muon co ai ben canh'],
    counterEvidencePatterns: ['khong thay co don'],
    emotionalIndicators: ['loneliness'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Nhu cầu kết nối và sẻ chia là nhu cầu tự nhiên của con người.',
      'Nhận ra mình đang cô đơn giúp bạn chọn mối quan hệ vì sự phù hợp thật sự thay vì chỉ để lấp khoảng trống.',
    ],
    commonMisinterpretations: ['Phán xét người dùng rằng "đừng yêu khi còn cô đơn".'],
    contraindications: ['Không có dấu hiệu cô đơn/trống rỗng.'],
    relevantTarotSymbols: ['The Hermit', 'Four of Cups', 'Nine of Pentacles'],
    sourceIds: ['PSY-002'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Cảm giác trống trải lúc này có thể đang khiến nhu cầu có một điểm tựa gần gũi trở nên rõ rệt hơn bình thường.',
      goldenInsightSeedVi:
        'Nhận diện đúng lúc nào mình đang cần sự đồng hành và lúc nào mình đang cần lấp khoảng trống giúp bạn bước vào những kết nối tiếp theo tỉnh táo và nhẹ nhàng hơn.',
      openQuestionVi:
        'Ngoài chuyện tình cảm, kết nối hoặc hoạt động nào trong đời sống thường ngày hay giúp bạn thấy ấm lòng lại?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Dạo này mình thấy cô đơn và trống rỗng quá, chỉ muốn có ai đó bên cạnh.', shouldTrigger: true, reason: 'Cô đơn/trống rỗng rõ.' },
      { input: 'Mình muốn hỏi cách ôn thi đại học hiệu quả.', shouldTrigger: false, reason: 'Học tập.' },
    ],
  },
  {
    mechanismId: 'MECH-SELF-05',
    category: 'self_awareness',
    nameVi: 'Ngưỡng chịu đựng áp lực khi quá nhiều vai trò chồng chéo',
    nameEn: 'Role Overload Across Study, Work & Personal Life',
    scientificDefinition:
      'Mất cân bằng năng lượng khi người dùng cố gánh đồng thời nhiều kỳ vọng học tập, công việc và gia đình (PSY-001).',
    applicabilityConditions: ['Vừa học vừa làm, vừa lo gia đình vừa lo sự nghiệp, ôm đồm nhiều việc.'],
    supportingEvidencePatterns: ['vua hoc vua lam', 'om dom', 'nhieu viec qua', 'khong can bang duoc', 'khong kip tho'],
    counterEvidencePatterns: ['thoi gian rat ranh'],
    emotionalIndicators: ['exhausted_by_inconsistency', 'insecurity'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Sự căng thẳng đến từ tổng tải vượt giới hạn thời gian chứ không phải bạn kém quản lý.',
      'Chọn 1–2 ưu tiên cốt lõi theo từng giai đoạn giúp giữ chất lượng thay vì dàn trải.',
    ],
    commonMisinterpretations: ['Đổ lỗi do thiếu kỷ luật.'],
    contraindications: ['Không có yếu tố chồng chéo nhiều vai trò.'],
    relevantTarotSymbols: ['Ten of Wands', 'Two of Pentacles', 'Temperance'],
    sourceIds: ['PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Bạn đang phải xoay xở quá nhiều vai trò cùng lúc nên cảm giác hụt hơi là phản ứng rất thật của cơ thể và tâm trí.',
      goldenInsightSeedVi:
        'Khi lịch trình đã chật cứng, bài toán không còn là cố làm nhanh hơn mà là chọn rõ việc nào thực sự cần ưu tiên trong giai đoạn này.',
      openQuestionVi:
        'Nếu chỉ được giữ 2 ưu tiên quan trọng nhất trong tháng này, đó sẽ là hai việc nào?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình vừa học vừa làm thêm lại lo việc nhà, ôm đồm nhiều quá không cân bằng được.', shouldTrigger: true, reason: 'Quá tải đa vai trò.' },
      { input: 'Mình đang có nhiều thời gian rảnh rỗi.', shouldTrigger: false, reason: 'Counter-evidence.' },
    ],
  },
  {
    mechanismId: 'MECH-SELF-06',
    category: 'self_awareness',
    nameVi: 'Tự nghi ngờ năng lực (Impostor Doubt) trước bước ngoặt mới',
    nameEn: 'Self-Doubt & Competence Uncertainty at New Thresholds',
    scientificDefinition:
      'Cảm giác lo mình chưa đủ giỏi khi sắp nhận vai trò mới, phỏng vấn hoặc chuyển môi trường, dù đã có nền tảng nỗ lực (PSY-002).',
    applicabilityConditions: ['Sắp phỏng vấn, nhận vị trí mới, chuyển ngành và sợ mình không đủ năng lực.'],
    supportingEvidencePatterns: ['khong du nang luc', 'so khong lam duoc', 'tu ti', 'phong van', 'thu viec', 'thang chuc'],
    counterEvidencePatterns: ['hoan toan tu tin'],
    emotionalIndicators: ['insecurity', 'shame'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Cảm giác bỡ ngỡ trước ngưỡng mới là dấu hiệu bình thường khi bước ra khỏi vùng quen thuộc.',
      'Tách kỹ năng đã có khỏi kỹ năng có thể học thêm trong 30 ngày đầu giúp giảm áp lực rõ rệt.',
    ],
    commonMisinterpretations: ['Khẳng định chắc chắn bạn sẽ thành công rực rỡ mà không dựa trên chuẩn bị thực tế.'],
    contraindications: ['Không có yếu tố nghi ngờ năng lực.'],
    relevantTarotSymbols: ['The Magician', 'Eight of Pentacles', 'Page of Pentacles'],
    sourceIds: ['PSY-002', 'PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Đứng trước một vai trò mới, cảm giác e rằng mình chưa đủ vững thường xuất hiện ngay cả khi bạn đã chuẩn bị khá nghiêm túc.',
      goldenInsightSeedVi:
        'Chưa quen với một ngưỡng mới không đồng nghĩa với việc thiếu năng lực — sự tự tin bền nhất thường đến sau vài đầu việc nhỏ hoàn thành thực tế chứ không đến trước khi bắt đầu.',
      openQuestionVi:
        'Kỹ năng nền nào bạn đã từng làm tốt trước đây có thể mang sang hỗ trợ cho chặng mới này?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Sắp đi phỏng vấn và thử việc vị trí mới mà mình tự ti sợ không đủ năng lực.', shouldTrigger: true, reason: 'Tự nghi ngờ năng lực.' },
      { input: 'Mình muốn hỏi người yêu cũ có nhớ mình không.', shouldTrigger: false, reason: 'Chủ đề khác.' },
    ],
  },
  {
    mechanismId: 'MECH-SELF-07',
    category: 'self_awareness',
    nameVi: 'Chủ động bảo vệ bình an sau quyết định không quay lại',
    nameEn: 'Boundary Consolidation After Choosing No Reconciliation',
    scientificDefinition:
      'Khi người dùng khẳng định rõ không muốn quay lại với người cũ, mục tiêu tâm lý chuyển từ cứu vãn sang củng cố ranh giới và khép lại êm dịu (PSY-001).',
    applicabilityConditions: ['Người dùng phủ định rõ việc quay lại với người yêu cũ.'],
    supportingEvidencePatterns: ['khong muon quay lai', 'khong dinh quay lai', 'cham dut han', 'khong quay lai voi nguoi cu'],
    counterEvidencePatterns: ['muon quay lai', 'hy vong tai hop'],
    emotionalIndicators: ['regret', 'longing'],
    relationshipIndicators: ['actual_ex_partner'],
    alternativeExplanations: [
      'Bạn vẫn có thể còn chút dư âm kỷ niệm mà không hề có ý định quay lại.',
      'Trải bài lúc này hỗ trợ cách khép lại nhẹ nhàng và giữ vững giới hạn bạn đã chọn.',
    ],
    commonMisinterpretations: ['Bỏ qua từ "không" và tư vấn cách tái hợp với người yêu cũ.'],
    contraindications: ['Người dùng nói rõ muốn quay lại.'],
    relevantTarotSymbols: ['Six of Swords', 'Eight of Cups', 'Queen of Swords'],
    sourceIds: ['PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Bạn đã xác định rất rõ ràng rằng mình không muốn quay lại — phần trọng tâm bây giờ là giữ vững ranh giới ấy mà không để dư âm cũ kéo ngược tâm trạng.',
      goldenInsightSeedVi:
        'Giữ lập trường không quay lại ngay cả khi ký ức đôi lúc thoáng qua là dấu hiệu bạn đang đặt sự bình an dài hạn của mình lên trước cảm giác quen thuộc cũ.',
      openQuestionVi:
        'Điều gì trong nhịp sống hiện tại giúp bạn cảm thấy bước sang chương mới nhẹ nhàng nhất?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Tui không muốn quay lại với người yêu cũ sau 4 tháng chia tay.', shouldTrigger: true, reason: 'Phủ định quay lại tường minh.' },
      { input: 'Tui rất muốn quay lại với người yêu cũ.', shouldTrigger: false, reason: 'Counter-evidence rõ.' },
    ],
  },

  // ===================== 9. BEHAVIOR CHANGE (7) =====================
  {
    mechanismId: 'MECH-BEH-01',
    category: 'behavior_change',
    nameVi: 'Bước ngoặt khi dừng vòng lặp cũ để quan sát phản ứng thực',
    nameEn: 'Behavioral Pattern Interruption & Natural Experiment',
    scientificDefinition:
      'Thay đổi một hành vi lặp lại (như luôn nhắn trước, luôn nhún nhường) tạo ra phép thử tự nhiên giúp lộ rõ động lực thực sự của tình huống (PSY-001, PSY-004).',
    applicabilityConditions: ['Người dùng vừa thay đổi thói quen ứng xử và bắt đầu thấy phản ứng khác từ đối phương hoặc hoàn cảnh.'],
    supportingEvidencePatterns: ['dao nay tui khong', 'tu luc minh dung', 'ngung chu dong', 'thay doi cach', 'khong lam nhu truoc'],
    counterEvidencePatterns: ['van lam y nhu cu'],
    emotionalIndicators: ['hope', 'unclear_standing'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Sự thay đổi hành vi của bạn đã phá vỡ quán tính cũ khiến đối phương phải tự điều chỉnh.',
      'Cần theo dõi thêm vài nhịp tương tác để biết phản ứng mới của họ là nhất thời hay bền vững.',
    ],
    commonMisinterpretations: ['Coi việc thay đổi hành vi là chiêu trò thao túng thay vì điều chỉnh ranh giới lành mạnh.'],
    contraindications: ['Không có thay đổi hành vi nào được nhắc đến.'],
    relevantTarotSymbols: ['Wheel of Fortune', 'The Hanged Man', 'Death'],
    sourceIds: ['PSY-001', 'PSY-004'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Khi bạn thay đổi nhịp hành xử quen thuộc của chính mình, bức tranh tương tác lập tức chuyển động theo hướng khác để bạn có thêm dữ liệu quan sát.',
      goldenInsightSeedVi:
        'Đổi một hành vi lặp lại không phải để điều khiển phản ứng của ai đó, mà để bạn thôi mắc kẹt trong cùng một kịch bản cũ và nhìn thấy điều gì tự nhiên xảy ra.',
      openQuestionVi:
        'Từ lúc bạn thay đổi cách phản hồi đó, chính bản thân bạn cảm thấy nhẹ hơn hay căng thẳng hơn?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Dạo này tui không chủ động nữa thì ẻm lại nhắn tin rủ đi ăn.', shouldTrigger: true, reason: 'Thay đổi hành vi tạo phản hồi mới.' },
      { input: 'Mọi thứ vẫn y như cũ không có gì đổi.', shouldTrigger: false, reason: 'Counter-evidence.' },
    ],
  },
  {
    mechanismId: 'MECH-BEH-02',
    category: 'behavior_change',
    nameVi: 'Thử nghiệm bước nhỏ thay vì quyết định tất tay',
    nameEn: 'Low-Stakes Behavioral Experiment Before Major Commitment',
    scientificDefinition:
      'Nguyên lý hành vi trong MI (PSY-001): giảm lực cản bằng cách kiểm chứng một giả thuyết qua hành động nhỏ có thể đo lường.',
    applicabilityConditions: ['Đứng trước bước ngoặt học tập, nghề nghiệp, tài chính hoặc tỏ tình lớn.'],
    supportingEvidencePatterns: ['co nen thu', 'bat dau tu dau', 'so rui ro', 'phan van qua', 'nen lam gi'],
    counterEvidencePatterns: ['khong can loi khuyen', 'chi muon tam su'],
    emotionalIndicators: ['insecurity', 'hope'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Một phép thử nhỏ mang lại dữ liệu thật với chi phí thấp hơn nhiều so với suy nghĩ mãi trong đầu.',
      'Kết quả dù thuận hay chưa thuận đều giúp bạn ra quyết định bước kế tiếp sáng hơn.',
    ],
    commonMisinterpretations: ['Đưa lời khuyên hành động khi người dùng đã yêu cầu chỉ lắng nghe.'],
    contraindications: ['Người dùng chọn `no_advice` hoặc `only_listen`.'],
    relevantTarotSymbols: ['Page of Pentacles', 'Three of Pentacles', 'Ace of Wands'],
    sourceIds: ['PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Thay vì cố giải hết cả chặng đường dài trong một bước, việc tách ra một phép thử nhỏ giúp bạn có dữ liệu thật để tự tin hơn.',
      goldenInsightSeedVi:
        'Hành động nhỏ có thể kiểm chứng trong một tuần luôn cho bạn câu trả lời trung thực hơn hàng tuần đoán trước kịch bản.',
      openQuestionVi:
        'Bước kiểm chứng nhỏ nhất nào bạn có thể thử trong vài ngày tới mà vẫn giữ được sự thoải mái cho mình?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình phân vân quá không biết nên bắt đầu từ đâu cho dự án chuyển nghề.', shouldTrigger: true, reason: 'Cần bước thử nhỏ.' },
      { input: 'Mình chỉ muốn tâm sự thôi, không cần lời khuyên hành động.', shouldTrigger: false, reason: 'User constraint no_advice.' },
    ],
  },
  {
    mechanismId: 'MECH-BEH-03',
    category: 'behavior_change',
    nameVi: 'Chuyển từ đoán ý sang đối thoại nhẹ nhàng có ranh giới',
    nameEn: 'Shifting from Mind-Reading to Direct Gentle Inquiry',
    scientificDefinition:
      'Giảm căng thẳng nhận thức bằng cách thay thế việc đoán ý đối phương bằng giao tiếp minh bạch, ngắn gọn, không đổ lỗi (PSY-004, PSY-001).',
    applicabilityConditions: ['Đoán ý kéo dài trong mối quan hệ hiện tại hoặc mập mờ đã kéo dài nhiều tháng.'],
    supportingEvidencePatterns: ['cu doan mai', 'khong biet ho nghi gi', 'map mo lau', 'nen hoi thang khong'],
    counterEvidencePatterns: ['khong can loi khuyen', 'da hoi thang roi'],
    emotionalIndicators: ['unclear_standing', 'exhausted_by_inconsistency'],
    relationshipIndicators: ['current_partner', 'getting_to_know', 'current_crush', 'new_person_talking'],
    alternativeExplanations: [
      'Hỏi ngắn gọn theo hướng chia sẻ cảm nhận của mình ít gây phòng thủ hơn câu hỏi chất vấn.',
      'Nếu chưa sẵn sàng hỏi thẳng ngay, quan sát hành vi qua 1–2 lần gặp trực tiếp cũng là bước đệm hợp lý.',
    ],
    commonMisinterpretations: ['Xúi người dùng chất vấn gay gắt hoặc đặt tối hậu thư.'],
    contraindications: ['Người dùng đã từ chối nhận lời khuyên.'],
    relevantTarotSymbols: ['Ace of Swords', 'Two of Cups', 'Queen of Swords'],
    sourceIds: ['PSY-004', 'PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Việc phải tự đoán ý đối phương suốt một thời gian dài đang ngốn khá nhiều năng lượng của bạn.',
      goldenInsightSeedVi:
        'Một câu chia sẻ ngắn gọn về cảm nhận của chính bạn thường mở ra nhiều thông tin thật hơn hàng tuần tự phân tích tín hiệu từ xa.',
      openQuestionVi:
        'Nếu chọn một câu hỏi nhẹ nhàng nhất để hiểu nhịp của họ mà không tạo áp lực, bạn sẽ hỏi điều gì?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Hai đứa mập mờ lâu quá, mình cứ đoán mãi không biết họ nghĩ gì, nên hỏi thẳng không?', shouldTrigger: true, reason: 'Đoán ý kéo dài.' },
      { input: 'Mình đã hỏi thẳng rồi và mọi chuyện rõ rồi.', shouldTrigger: false, reason: 'Đã hỏi thẳng.' },
    ],
  },
  {
    mechanismId: 'MECH-BEH-04',
    category: 'behavior_change',
    nameVi: 'Tái thiết lập nhịp học tập / làm việc sau giai đoạn mất đà',
    nameEn: 'Rebuilding Momentum After Slump or Burnout',
    scientificDefinition:
      'Khôi phục thói quen bền vững qua mốc nhỏ đều đặn thay vì dồn ép cực đoan dễ bỏ cuộc (PSY-001).',
    applicabilityConditions: ['Mất động lực học, sắp xếp lịch ôn thi, quay lại guồng công việc sau giai đoạn chững.'],
    supportingEvidencePatterns: ['lich on thi', 'mat dong luc hoc', 'khong tap trung', 'sap xep thoi gian', 'on thi ielts'],
    counterEvidencePatterns: ['chi hoi tinh cam'],
    emotionalIndicators: ['insecurity', 'exhausted_by_inconsistency'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Khó tập trung thường do kế hoạch quá dàn trải hoặc mục tiêu mỗi buổi học quá mơ hồ.',
      'Giữ một khung giờ cố định vừa sức giúp lấy lại cảm giác kiểm soát nhanh hơn học dồn.',
    ],
    commonMisinterpretations: ['Nói chung chung "hãy cố gắng hơn nữa".'],
    contraindications: ['Câu hỏi thuần tình cảm.'],
    relevantTarotSymbols: ['Eight of Pentacles', 'The Chariot', 'Knight of Pentacles'],
    sourceIds: ['PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Điều khó nhất khi mất đà thường không phải thiếu kiến thức, mà là cảm giác lịch học dày đặc khiến mình ngại mở sách từ phút đầu tiên.',
      goldenInsightSeedVi:
        'Lấy lại đà học tập bền vững bắt đầu từ một khối việc nhỏ hoàn thành trọn vẹn mỗi ngày, thay vì một lịch ôn dày kín khiến bạn dễ bỏ ngang sau ba hôm.',
      openQuestionVi:
        'Khung giờ nào trong ngày bạn thường tỉnh táo nhất để dành riêng cho phần khó nhất?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình đang phân vân cách sắp xếp lịch ôn thi IELTS trong 2 tháng tới mà dạo này khó tập trung.', shouldTrigger: true, reason: 'Sắp xếp lịch học/ôn thi.' },
      { input: 'Người mới quen có thích mình không?', shouldTrigger: false, reason: 'Tình cảm.' },
    ],
  },
  {
    mechanismId: 'MECH-BEH-05',
    category: 'behavior_change',
    nameVi: 'Nhịp kiểm chứng thực tế cho một lời mời gặp mặt',
    nameEn: 'Using an In-Person Meeting as Grounded Reality Check',
    scientificDefinition:
      'Gặp gỡ trực tiếp mang lại tín hiệu phi ngôn ngữ, sự hiện diện và độ nhất quán rõ hơn nhiều so với tương tác qua màn hình (PSY-004).',
    applicabilityConditions: ['Đối phương rủ đi ăn, hẹn gặp, đi cà phê hoặc đi chơi.'],
    supportingEvidencePatterns: ['ru di an', 'ru di choi', 'ru di ca phe', 'hen gap', 'moi di an'],
    counterEvidencePatterns: ['huy hen lien tuc', 'tu choi gap'],
    emotionalIndicators: ['hope', 'unclear_standing'],
    relationshipIndicators: ['current_crush', 'new_person_talking', 'getting_to_know', 'getting_to_know'],
    alternativeExplanations: [
      'Buổi gặp trực tiếp giúp bạn cảm nhận sự tự nhiên và mức độ chú tâm thực sự của họ.',
      'Cách họ chủ động sắp xếp thời gian và phản hồi sau buổi gặp sẽ cho bạn nhiều dữ kiện hơn mọi suy đoán trước khi gặp.',
    ],
    commonMisinterpretations: ['Khẳng định buổi đi ăn chắc chắn là buổi hẹn hò tỏ tình.'],
    contraindications: ['Không có lời mời hay kế hoạch gặp mặt.'],
    relevantTarotSymbols: ['Three of Cups', 'Two of Cups', 'Page of Cups'],
    sourceIds: ['PSY-004'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Lời mời gặp mặt trực tiếp lần này là cơ hội tốt để bạn chuyển từ suy đoán qua tin nhắn sang quan sát thực tế.',
      goldenInsightSeedVi:
        'Một buổi đi ăn tự nhiên có thể cho bạn thấy nhiều điều về sự chú tâm của họ hơn cả tháng nhắn tin — miễn là bạn bước vào buổi gặp để quan sát thay vì đặt áp lực phải có kết luận ngay.',
      openQuestionVi:
        'Trong buổi gặp đó, cảm giác nào ở chính bạn sẽ cho bạn biết mình muốn bước tiếp gần hơn với người này?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Dạo này tui không chủ động nữa thì ẻm lại nhắn tin rủ đi ăn.', shouldTrigger: true, reason: 'Có lời mời đi ăn.' },
      { input: 'Họ liên tục hủy hẹn và từ chối gặp mình.', shouldTrigger: false, reason: 'Counter-evidence rõ.' },
    ],
  },
  {
    mechanismId: 'MECH-BEH-06',
    category: 'behavior_change',
    nameVi: 'Tạo không gian bình tĩnh khi đối thoại với gia đình',
    nameEn: 'De-Escalating Family Disagreements with Concrete Preparation',
    scientificDefinition:
      'Trong bất đồng gia đình, chuyển từ tranh cãi cảm xúc sang chuẩn bị phương án thực tế giúp giảm phòng thủ của cả hai thế hệ (PSY-001).',
    applicabilityConditions: ['Muốn thuyết phục bố mẹ về ngành học, công việc, ra riêng hoặc tình cảm.'],
    supportingEvidencePatterns: ['thuyet phuc bo me', 'noi voi me', 'noi voi bo', 'gia dinh khong dong y', 'cai nhau voi bo me'],
    counterEvidencePatterns: ['bo me dong y roi'],
    emotionalIndicators: ['hurt', 'insecurity', 'need_for_recognition'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Nỗi lo của phụ huynh thường gắn với rủi ro thực tế hơn là thiếu tin tưởng vào bạn.',
      'Bắt đầu trao đổi với một người dễ lắng nghe nhất trong nhà thường hiệu quả hơn tranh luận cùng lúc khi đang căng thẳng.',
    ],
    commonMisinterpretations: ['Đứng về một phía công kích gia đình hoặc ép người dùng nghe lời tuyệt đối.'],
    contraindications: ['Không liên quan gia đình.'],
    relevantTarotSymbols: ['The Hierophant', 'Temperance', 'King of Pentacles'],
    sourceIds: ['PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Khi hai thế hệ nhìn rủi ro khác nhau, cuộc nói chuyện rất dễ biến thành tranh cãi dù cả hai bên đều xuất phát từ sự quan tâm.',
      goldenInsightSeedVi:
        'Điều thường làm dịu sự phản đối của gia đình không phải là tranh luận gay gắt hơn, mà là cho họ thấy bạn đã tính kỹ rủi ro và có phương án dự phòng cụ thể.',
      openQuestionVi:
        'Nếu chọn một mối lo lớn nhất của bố mẹ để chuẩn bị câu trả lời cụ thể trước khi nói chuyện lại, đó sẽ là điểm nào?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình muốn thuyết phục bố mẹ cho chuyển ngành học nhưng gia đình không đồng ý.', shouldTrigger: true, reason: 'Thuyết phục gia đình rõ.' },
      { input: 'Bố mẹ mình đồng ý rồi.', shouldTrigger: false, reason: 'Counter-evidence.' },
    ],
  },
  {
    mechanismId: 'MECH-BEH-07',
    category: 'behavior_change',
    nameVi: 'Thận trọng kiểm chứng dữ liệu thực trước quyết định tài chính',
    nameEn: 'Grounded Risk Check Before Financial Commitments',
    scientificDefinition:
      'Tách cảm xúc sốt ruột hoặc sợ bỏ lỡ (FOMO) khỏi việc kiểm tra dòng tiền, rủi ro và tư vấn chuyên môn thực tế (PSY-005).',
    applicabilityConditions: ['Câu hỏi về đầu tư, vay nợ, chi tiêu lớn, tài chính cá nhân.'],
    supportingEvidencePatterns: ['tai chinh', 'dau tu', 'vay no', 'tien bac', 'mua nha', 'chi tieu', 'tiet kiem'],
    counterEvidencePatterns: [],
    emotionalIndicators: ['insecurity'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Cảm giác gấp gáp dễ khiến ta đánh giá thấp chi phí phát sinh và thời gian hoàn vốn.',
      'Tarot chỉ dùng để soi lại tâm lý ra quyết định, không thay thế phân tích tài chính hay cố vấn chuyên môn.',
    ],
    commonMisinterpretations: ['Dùng lá bài để khuyên mua cổ phiếu/crypto hay cam đoan lợi nhuận.'],
    contraindications: ['Không liên quan tài chính.'],
    relevantTarotSymbols: ['Four of Pentacles', 'Seven of Pentacles', 'King of Pentacles'],
    sourceIds: ['PSY-005', 'PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Với quyết định liên quan tiền bạc, tâm lý sốt ruột hoặc lo bỏ lỡ dễ làm mờ những rủi ro nhỏ trên giấy tờ.',
      goldenInsightSeedVi:
        'Một quyết định tài chính an toàn cần đứng vững bằng số liệu dòng tiền thực tế và biên độ dự phòng của bạn — trải bài chỉ là điểm dừng để kiểm tra xem cảm xúc có đang thúc ép mình quyết quá vội hay không.',
      openQuestionVi:
        'Giả định nào trong kế hoạch tài chính này nếu không như ý sẽ ảnh hưởng mạnh nhất đến nhịp sống của bạn?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình đang cân nhắc đầu tư khoản tiết kiệm này nhưng lo rủi ro tài chính.', shouldTrigger: true, reason: 'Quyết định tài chính.' },
      { input: 'Crush hôm nay cười với mình.', shouldTrigger: false, reason: 'Tình cảm.' },
    ],
  },

  // ===================== 10. DECISION MAKING (8) =====================
  {
    mechanismId: 'MECH-DEC-01',
    category: 'decision_making',
    nameVi: 'Mệt mỏi vì phải cân nhắc quá nhiều kịch bản (Decision Fatigue)',
    nameEn: 'Decision Fatigue Under Over-Analysis',
    scientificDefinition:
      'Suy giảm chất lượng ra quyết định khi tâm trí xoay vòng quá lâu qua nhiều phương án mà thiếu tiêu chí ưu tiên rõ ràng (PSY-002).',
    applicabilityConditions: ['Nghĩ mãi không quyết được, rối tung giữa nhiều lựa chọn, phân vân kéo dài.'],
    supportingEvidencePatterns: ['nghi mai khong ra', 'qua nhieu lua chon', 'phan van mai', 'roi qua khong quyet duoc', 'nen chon cai nao'],
    counterEvidencePatterns: ['da chot phuong an'],
    emotionalIndicators: ['exhausted_by_inconsistency', 'insecurity'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Bế tắc thường đến từ việc cố tìm phương án hoàn hảo không có nhược điểm.',
      'Chốt 2 tiêu chí quan trọng nhất giúp loại nhanh các phương án gây nhiễu.',
    ],
    commonMisinterpretations: ['Ra quyết định hộ người dùng thay vì giúp họ lọc tiêu chí.'],
    contraindications: ['Người dùng đã chốt phương án.'],
    relevantTarotSymbols: ['Seven of Cups', 'Two of Swords', 'Justice'],
    sourceIds: ['PSY-002', 'PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Khi xoay vòng quá lâu giữa nhiều khả năng, đầu óc rất dễ mỏi mệt vì phương án nào nhìn kỹ cũng có mặt được và mặt rủi ro.',
      goldenInsightSeedVi:
        'Bạn khó chốt không hẳn vì thiếu thông tin, mà vì đang cố tìm một lựa chọn hoàn toàn không có rủi ro — trong khi quyết định tốt nhất chỉ là lựa chọn có nhược điểm mà bạn chấp nhận được.',
      openQuestionVi:
        'Nếu buộc phải loại bớt phương án bằng đúng 1 tiêu chí quan trọng nhất với bạn lúc này, tiêu chí đó là gì?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình có quá nhiều lựa chọn nên nghĩ mãi không ra, rối quá không quyết được.', shouldTrigger: true, reason: 'Decision fatigue rõ.' },
      { input: 'Mình đã chốt phương án A rồi.', shouldTrigger: false, reason: 'Đã chốt.' },
    ],
  },
  {
    mechanismId: 'MECH-DEC-02',
    category: 'decision_making',
    nameVi: 'So sánh hai cơ hội nghề nghiệp / đàm phán lương thưởng',
    nameEn: 'Structured Career Trade-Off & Negotiation Clarity',
    scientificDefinition:
      'Đánh giá cân bằng giữa thu nhập, cơ hội học hỏi, văn hóa đội nhóm và thời gian hồi sức trước khi đổi việc hoặc đàm phán (PSY-001).',
    applicabilityConditions: ['Đàm phán lương, chọn giữa 2 offer, thăng chức hoặc chuyển việc.'],
    supportingEvidencePatterns: ['dam phan luong', 'tang luong', 'offer', 'thang chuc', 'chon cong viec', 'chuyen cong ty'],
    counterEvidencePatterns: [],
    emotionalIndicators: ['hope', 'need_for_recognition', 'insecurity'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Một vị trí lương cao hơn nhưng văn hóa bào mòn năng lượng có thể đắt hơn vẻ ngoài.',
      'Chuẩn bị dữ liệu thành tích cụ thể giúp cuộc đàm phán tự tin và khách quan hơn.',
    ],
    commonMisinterpretations: ['Chỉ nhìn một biến số duy nhất là tiền lương hoặc cảm tính nhất thời.'],
    contraindications: ['Không liên quan sự nghiệp.'],
    relevantTarotSymbols: ['Two of Pentacles', 'Three of Pentacles', 'King of Pentacles'],
    sourceIds: ['PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Đây là thời điểm bạn đang cân nhắc lại giá trị đóng góp của mình so với cơ hội phát triển thực tế ở môi trường làm việc.',
      goldenInsightSeedVi:
        'Giá trị thật của một lựa chọn nghề nghiệp nằm ở tổng hòa giữa thu nhập, kỹ năng bạn tích lũy được sau 1 năm và mức năng lượng bạn còn giữ lại sau giờ làm.',
      openQuestionVi:
        'Thành tích cụ thể nào trong 6 tháng qua là bằng chứng rõ nhất cho giá trị công việc của bạn?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình đang phân vân cách đàm phán lương và lộ trình thăng chức ở công ty.', shouldTrigger: true, reason: 'Đàm phán lương/thăng chức.' },
      { input: 'Mình nhớ người yêu cũ.', shouldTrigger: false, reason: 'Tình cảm.' },
    ],
  },
  {
    mechanismId: 'MECH-DEC-03',
    category: 'decision_making',
    nameVi: 'Quyết định tiếp tục hay dừng lại dựa trên giới hạn thời gian rõ ràng',
    nameEn: 'Time-Boxed Evaluation Criteria vs Indefinite Waiting',
    scientificDefinition:
      'Đặt mốc thời gian và tiêu chí quan sát cụ thể giúp người dùng thoát khỏi vòng chờ đợi vô thời hạn mà vẫn tôn trọng tự quyết (PSY-001, PSY-004).',
    applicabilityConditions: ['Chờ đợi kéo dài trong mối quan hệ hoặc cơ hội mà chưa biết khi nào nên dừng.'],
    supportingEvidencePatterns: ['cho doi mai', 'nen cho tiep khong', 'den bao gio', 'tiep tuc hay dung', 'cho them'],
    counterEvidencePatterns: ['khong muon cho nua', 'da dung han'],
    emotionalIndicators: ['exhausted_by_inconsistency', 'hope', 'unclear_standing'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Cho tình huống một khung thời gian hợp lý giúp bạn không vội cắt ngang khi cơ hội còn đang chuyển biến.',
      'Có mốc dừng rõ bảo vệ bạn khỏi việc đánh mất nhiều tháng trong hy vọng không hồi đáp.',
    ],
    commonMisinterpretations: ['Ra lệnh "bỏ ngay hôm nay" hoặc "hãy cứ kiên nhẫn chờ mãi".'],
    contraindications: ['Người dùng đã khẳng định không chờ nữa.'],
    relevantTarotSymbols: ['Seven of Pentacles', 'Temperance', 'The Hanged Man'],
    sourceIds: ['PSY-001', 'PSY-004'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Câu hỏi lớn nhất lúc này là ranh giới giữa việc cho tình huống đủ thời gian chín muồi và việc để mình chờ đợi vô thời hạn.',
      goldenInsightSeedVi:
        'Sự kiên nhẫn chỉ thực sự lành mạnh khi nó đi kèm một tiêu chí quan sát cụ thể — không có tiêu chí rõ, kiên nhẫn rất dễ trượt thành tự làm mình kiệt sức.',
      openQuestionVi:
        'Trong 3–4 tuần tới, dấu hiệu cụ thể nào sẽ giúp bạn thấy đáng tiếp tục, và điều gì sẽ là tín hiệu để bạn nhẹ nhàng rút lui?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình chờ họ mấy tháng rồi, không biết nên tiếp tục hay dừng lại nữa.', shouldTrigger: true, reason: 'Tiếp tục hay dừng lại.' },
      { input: 'Mình không muốn chờ nữa và đã dừng hẳn rồi.', shouldTrigger: false, reason: 'Đã dừng hẳn.' },
    ],
  },
  {
    mechanismId: 'MECH-DEC-04',
    category: 'decision_making',
    nameVi: 'Chọn giữa hai đối tượng hoặc hai hướng tình cảm khác nhau',
    nameEn: 'Comparative Values Clarification Between Relational Options',
    scientificDefinition:
      'Khi xuất hiện nhiều đối tượng (ví dụ: người cũ và người mới), quyết định lành mạnh dựa trên giá trị đồng hành hiện tại thay vì cảm giác quen thuộc nhất thời (PSY-001, PSY-004).',
    applicabilityConditions: ['Câu hỏi có nhiều đối tượng cùng lúc (ví dụ phân vân người cũ và người mới).'],
    supportingEvidencePatterns: ['hai nguoi', 'nguoi cu va nguoi moi', 'chon ai', 'phan van giua hai'],
    counterEvidencePatterns: ['chi hoi mot nguoi'],
    emotionalIndicators: ['insecurity', 'hope', 'longing'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Người quen cũ mang lại cảm giác quen thuộc nhưng đi kèm lịch sử tổn thương cũ; người mới mang lại không gian mới nhưng cần thời gian kiểm chứng.',
      'Bạn không nhất thiết phải chọn ngay một ai khi chính mình vẫn đang cần thêm sự rõ ràng.',
    ],
    commonMisinterpretations: ['Đứng ra chỉ định "hãy chọn người A, bỏ người B".'],
    contraindications: ['Chỉ hỏi về một đối tượng duy nhất.'],
    relevantTarotSymbols: ['The Lovers', 'Two of Swords', 'Justice'],
    sourceIds: ['PSY-001', 'PSY-004'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Đứng giữa hai người thường không chỉ là chọn một cái tên, mà là chọn kiểu kết nối và cảm giác sống nào bạn muốn gắn bó.',
      goldenInsightSeedVi:
        'Cách so sánh trung thực nhất giữa hai lựa chọn không phải là ai khiến bạn hồi hộp hơn lúc này, mà là ở cạnh ai bạn được là chính mình thoải mái và an tâm nhất.',
      openQuestionVi:
        'Khi đặt hai sự kết nối cạnh nhau, ở cạnh ai bạn cảm thấy ít phải gồng hoặc đoán ý hơn?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình đang phân vân giữa người cũ quay lại và người mới đang tìm hiểu.', shouldTrigger: true, reason: 'Hai đối tượng cùng lúc.' },
      { input: 'Mình chỉ hỏi về người mới quen thôi, không có ai khác.', shouldTrigger: false, reason: 'Chỉ một đối tượng.' },
    ],
  },
  {
    mechanismId: 'MECH-DEC-05',
    category: 'decision_making',
    nameVi: 'Định hướng học tập và chọn ngành theo năng lực thực tế',
    nameEn: 'Grounded Academic & Major Selection Reflection',
    scientificDefinition:
      'Tách hứng thú bề mặt khỏi thực tế học tập hàng ngày và khả năng theo đường dài (PSY-001).',
    applicabilityConditions: ['Chọn ngành đại học, chuyển ngành, học lên cao hoặc thi cử.'],
    supportingEvidencePatterns: ['chon nganh', 'chuyen nganh', 'thi dai hoc', 'hoc bong', 'nganh hoc', 'hoc len cao'],
    counterEvidencePatterns: [],
    emotionalIndicators: ['insecurity', 'hope'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Cảm giác lấn cấn về ngành học có thể giải tỏa bằng cách nói chuyện với người đang học/làm thật trong ngành.',
      'Chọn ngành không khóa cứng toàn bộ cuộc đời bạn; kỹ năng nền vững vẫn cho phép rẽ nhánh về sau.',
    ],
    commonMisinterpretations: ['Đoán điểm thi hay khẳng định chắc chắn ngành nào sẽ giàu.'],
    contraindications: ['Không liên quan học tập.'],
    relevantTarotSymbols: ['The Hierophant', 'Three of Pentacles', 'Page of Swords'],
    sourceIds: ['PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Chọn hướng học là một quyết định lớn nên sự cẩn trọng và phân vân của bạn ở thời điểm này hoàn toàn có cơ sở.',
      goldenInsightSeedVi:
        'Một ngành học phù hợp không chỉ khiến bạn thấy thích ở tên gọi, mà còn phải có phần việc lặp lại hằng ngày mà bạn đủ kiên nhẫn theo được trong nhiều năm.',
      openQuestionVi:
        'Bạn đã có dịp tìm hiểu xem lịch học và công việc thực tế mỗi ngày của ngành này gồm những phần nào chưa?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình đang phân vân chọn ngành đại học năm nay giữa kinh tế và công nghệ.', shouldTrigger: true, reason: 'Chọn ngành học.' },
      { input: 'Crush có thích mình không?', shouldTrigger: false, reason: 'Tình cảm.' },
    ],
  },
  {
    mechanismId: 'MECH-DEC-06',
    category: 'decision_making',
    nameVi: 'Phân tách nỗi sợ ngắn hạn khỏi hối tiếc dài hạn',
    nameEn: 'Short-Term Discomfort vs Long-Term Regret Framing',
    scientificDefinition:
      'Tái khung nhận thức (Cognitive Reframing §3.8): so sánh cảm giác ngại ngùng vài phút khi thử hoặc nói thật với nỗi day dứt kéo dài nếu không làm gì.',
    applicabilityConditions: ['Chần chừ mãi không dám bước tới, mở lời hoặc nộp hồ sơ chỉ vì ngại nhất thời.'],
    supportingEvidencePatterns: ['ngai qua', 'chua dam', 'chan chu', 'so que', 'so mat mat'],
    counterEvidencePatterns: ['khong co y dinh thu'],
    emotionalIndicators: ['regret', 'insecurity', 'shame'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Cảm giác ngại ngùng bảo vệ hình ảnh bản thân trước mắt, nhưng đôi khi phóng đại mức độ rủi ro thực tế.',
      'Thử một bước nhỏ có chừng mực giúp bạn giữ thể diện dù kết quả ra sao.',
    ],
    commonMisinterpretations: ['Thúc giục liều lĩnh bất chấp ngữ cảnh an toàn.'],
    contraindications: ['Quyết định có rủi ro lớn cần thận trọng hơn là thúc đẩy.'],
    relevantTarotSymbols: ['The Fool', 'Knight of Wands', 'Strength'],
    sourceIds: ['PSY-001', 'PSY-002'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Điều đang níu chân bạn dường như là cảm giác ngại ngùng trước mắt hơn là việc lựa chọn đó thực sự không đáng thử.',
      goldenInsightSeedVi:
        'Nỗi ngại khi mở lời thường chỉ kéo dài trong vài khoảnh khắc, còn câu hỏi "giá như hồi đó mình thử" lại hay đi theo rất lâu.',
      openQuestionVi:
        'Nếu kết quả không như mong đợi, phương án nhẹ nhàng nào giúp bạn vẫn thấy thoải mái bước tiếp sau đó?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Mình muốn mở lời rủ họ nhưng cứ chần chừ sợ quê quá.', shouldTrigger: true, reason: 'Ngại trước mắt vs tiếc dài hạn.' },
      { input: 'Mình không có ý định thử việc này.', shouldTrigger: false, reason: 'Counter-evidence.' },
    ],
  },
  {
    mechanismId: 'MECH-DEC-07',
    category: 'decision_making',
    nameVi: 'Chủ động dừng lại để thu thập thêm thông tin thực tế',
    nameEn: 'Strategic Pause for Information Gathering',
    scientificDefinition:
      'Ra quyết định chín chắn không phải lúc nào cũng là quyết định ngay — đôi khi tạm dừng để kiểm tra sự kiện còn thiếu là lựa chọn tối ưu (PSY-001).',
    applicabilityConditions: ['Thiếu thông tin quan trọng, bối cảnh vừa thay đổi đột ngột, chưa rõ sự thật.'],
    supportingEvidencePatterns: ['chua ro su that', 'vua moi xay ra', 'chua du thong tin', 'tam dung', 'quan sat them'],
    counterEvidencePatterns: ['phai quyet ngay lap tuc'],
    emotionalIndicators: ['unclear_standing', 'insecurity'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Khi sự việc vừa mới xảy ra, cảm xúc nóng dễ kéo quyết định đi quá xa.',
      'Cho phép mình thêm thời gian quan sát giúp câu trả lời tự lộ rõ hơn.',
    ],
    commonMisinterpretations: ['Đánh đồng sự cẩn trọng có chủ đích với sự trì hoãn yếu đuối.'],
    contraindications: ['Tình huống đã đủ dữ liệu rõ ràng và có hạn chót gấp.'],
    relevantTarotSymbols: ['The Hanged Man', 'The High Priestess', 'Four of Swords'],
    sourceIds: ['PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Khi dữ kiện thực tế vẫn còn đang hé lộ, việc chưa vội kết luận ngay là một sự tỉnh táo chứ không phải do dự.',
      goldenInsightSeedVi:
        'Không phải câu hỏi nào cũng cần chốt đáp án trong hôm nay — đôi khi quyết định sáng suốt nhất là xác định đúng một dữ kiện còn thiếu để quan sát thêm.',
      openQuestionVi:
        'Một thông tin cụ thể nào nếu rõ ràng hơn sẽ giúp bạn tự tin đưa ra quyết định?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Chuyện mới xảy ra hôm nay và còn nhiều điểm chưa rõ sự thật, mình chưa biết nên quyết sao.', shouldTrigger: true, reason: 'Thiếu dữ kiện cần quan sát thêm.' },
      { input: 'Chiều nay hết hạn nộp hồ sơ nên mình phải quyết ngay lập tức.', shouldTrigger: false, reason: 'Counter-evidence.' },
    ],
  },
  {
    mechanismId: 'MECH-DEC-08',
    category: 'decision_making',
    nameVi: 'Định vị năng lượng hằng ngày theo một trọng tâm vừa sức',
    nameEn: 'Focused Daily Intention & Grounded Prioritization',
    scientificDefinition:
      'Với câu hỏi thông điệp hằng ngày / trung tính, phản hồi cần thực tế, ngắn gọn, không tự gán bi kịch tâm lý hay lời khuyên sáo rỗng (PSY-005).',
    applicabilityConditions: ['Câu hỏi năng lượng hôm nay, thông điệp ngày mới, rút 1 lá nhẹ nhàng.'],
    supportingEvidencePatterns: ['hom nay', 'thong diep ngay moi', 'rut mot la', 'nang luong hom nay', 'sang nay'],
    counterEvidencePatterns: ['nguoi yeu cu', 'chia tay', 'ton thuong'],
    emotionalIndicators: ['hope'],
    relationshipIndicators: ['any'],
    alternativeExplanations: [
      'Người dùng muốn một điểm neo suy ngẫm nhẹ nhàng cho ngày hôm nay chứ không có khủng hoảng tâm lý.',
      'Giữ lời giải giản dị, sát hình ảnh lá bài và không phóng đại là cách tôn trọng ngữ cảnh nhất.',
    ],
    commonMisinterpretations: ['Tự vẽ ra nỗi đau, sang chấn hay bài giảng chữa lành cho câu hỏi rút 1 lá buổi sáng.'],
    contraindications: ['Câu chuyện tình cảm/tâm lý sâu có nhiều dữ kiện cụ thể.'],
    relevantTarotSymbols: ['The Sun', 'The Fool', 'Ace of Pentacles', 'Ace of Wands'],
    sourceIds: ['PSY-005', 'PSY-001'],
    safeExpressionRules: {
      reflectiveTemplateVi:
        'Với trải bài nhẹ cho ngày hôm nay, điều hữu ích nhất là chọn một điểm tập trung rõ ràng và vừa sức.',
      goldenInsightSeedVi:
        'Một ngày trôi qua dễ chịu hơn khi bạn chọn rõ một việc đáng làm trọn vẹn, thay vì để năng lượng bị xé lẻ bởi quá nhiều đầu việc vụn.',
      openQuestionVi:
        'Trong hôm nay, một việc nhỏ nào hoàn thành xong sẽ khiến bạn thấy nhẹ lòng nhất vào buổi tối?',
      avoidAbsoluteClaim: true,
    },
    testCases: [
      { input: 'Rút một lá thông điệp năng lượng hôm nay cho mình nhé.', shouldTrigger: true, reason: 'Thông điệp hằng ngày trung tính.' },
      { input: 'Người yêu cũ chia tay 2 tháng nay làm mình tổn thương quá.', shouldTrigger: false, reason: 'Câu chuyện tình cảm sâu.' },
    ],
  },
];
