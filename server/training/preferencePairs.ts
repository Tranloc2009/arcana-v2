import type { PreferencePair4 } from '../../src/shared/types';

/**
 * Curated Preference Training Pairs covering ALL 12 target failure types.
 * NOTE (Honest Architecture): These pairs drive Prompt Engineering, Dynamic Few-Shot guidance,
 * and Local Quality Evaluator calibration — NOT weight-level DPO or model fine-tuning.
 */
export const PREFERENCE_TRAINING_PAIRS_12: PreferencePair4[] = [
  {
    id: 'PREF-01',
    titleVi: 'Trả lời lan man vs Trả lời trực diện',
    failureType: 'not_direct_answer',
    failureLabelVi: 'Trả lời không đúng trọng tâm',
    category: 'career',
    question: 'Mình có nên nhận lời mời phỏng vấn công ty B dù mới làm ở công ty A được 9 tháng không?',
    cardsSummary: 'Two of Wands (Xuôi) · Justice (Xuôi) · Seven of Pentacles (Xuôi)',
    highQualityAnswer:
      '## Tổng quan\nBạn hoàn toàn có thể đi phỏng vấn để đo lại giá trị thị trường và so sánh cơ hội thực tế, vì việc đi tìm hiểu không đồng nghĩa với phải nghỉ ngay.\n\n## Cơ hội và rủi ro\n- **Mở rộng tầm nhìn (Two of Wands):** Buổi phỏng vấn giúp bạn nhìn rõ phạm vi công việc và lộ trình tăng trưởng ngoài môi trường hiện tại.\n- **So sánh khách quan (Justice):** Đặt bảng tiêu chí lương, sếp trực tiếp và độ học hỏi giữa hai nơi lên bàn cân trước khi chốt.\n\n## Điểm sáng cốt lõi\nĐi phỏng vấn là quyền thu thập dữ kiện, không phải cam kết rời bỏ.',
    lowQualityAnswer:
      'Cuộc sống luôn đầy rẫy những ngã rẽ thú vị và công việc là hành trình dài để khám phá bản thân. Mỗi trải nghiệm đều có giá trị riêng nên bạn hãy tin vào trực giác.',
    whyHighWinsVi: 'Đi thẳng vào quyết định có nên đi phỏng vấn ngay câu đầu và tách rõ phỏng vấn vs nghỉ việc.',
    whyLowFailsVi: 'Triết lý chung chung, né câu hỏi chính và không dùng tới các lá bài đã rút.',
  },
  {
    id: 'PREF-02',
    titleVi: 'Suy diễn quá đà vs Kiểm soát grounding',
    failureType: 'false_inference',
    failureLabelVi: 'Suy diễn quá đà / bịa suy nghĩ người khác',
    category: 'crush_love',
    question: 'Bạn ấy im lặng 3 ngày sau buổi đi chơi, liệu có phải bạn ấy đang giận mình không?',
    cardsSummary: 'Four of Swords (Xuôi) · Two of Pentacles (Xuôi)',
    highQualityAnswer:
      '## Tổng quan\nTrải bài nghiêng về việc đối phương đang cần khoảng nghỉ hoặc xoay xở lịch trình cá nhân hơn là dấu hiệu xung đột căng thẳng.\n\n## Cảm xúc và động lực hiện tại\n- **Nhu cầu nạp lại năng lượng (Four of Swords):** Sự im lặng có thể đơn giản là nhịp thu mình để nghỉ ngơi.\n- **Đang cân bằng nhiều việc (Two of Pentacles):** Khối lượng công việc hoặc lịch trình dễ làm nhịp nhắn tin chậm lại.\n\n## Giới hạn của trải bài\nTarot không thể xác định chắc chắn suy nghĩ cụ thể trong đầu đối phương; một tin nhắn hỏi thăm nhẹ nhàng là cách kiểm chứng chính xác nhất.',
    lowQualityAnswer:
      'Chắc chắn bạn ấy đang giận bạn vì câu nói hôm đi chơi và đang cân nhắc rời xa bạn, thậm chí có thể đang nói chuyện với người thứ ba.',
    whyHighWinsVi: 'Giữ ngôn ngữ xu hướng biểu tượng và nêu rõ giới hạn không đọc suy nghĩ tuyệt đối.',
    whyLowFailsVi: 'Bịa đặt xung đột và người thứ ba không hề có trong dữ kiện hay lá bài.',
  },
  {
    id: 'PREF-03',
    titleVi: 'Lặp mục lặp ý vs Cấu trúc gọn 1 lần duy nhất',
    failureType: 'repetition',
    failureLabelVi: 'Lặp nội dung / lặp mục trình bày',
    category: 'study',
    question: 'Mình ôn thi cuối kỳ bị quá tải, làm sao học hiệu quả trong 3 tuần tới?',
    cardsSummary: 'Eight of Pentacles (Xuôi) · Nine of Swords (Xuôi) · The Magician (Xuôi)',
    highQualityAnswer:
      '## Tổng quan\nBạn có nền tảng luyện tập tốt; điểm cần gỡ ngay là giảm ôm đồm để đầu óc hồi lại độ tập trung.\n\n## Điểm mạnh\n- **Kỷ luật luyện đều (Eight of Pentacles):** Học theo khung giờ lặp lại giúp bạn ghi nhớ chắc.\n\n## Rào cản\n- **Lo âu lan tỏa (Nine of Swords):** Càng nhìn toàn bộ giáo trình càng dễ căng thẳng.\n\n## Hướng đi tiếp theo\n- **Chốt 2 trọng tâm/tuần (The Magician):** Ưu tiên phần chiếm tỷ trọng điểm cao nhất và luyện đề bấm giờ.\n\n## Điểm sáng cốt lõi\nGiảm bớt danh sách cần làm trong ngày chính là cách nhanh nhất để tăng điểm số thực tế.',
    lowQualityAnswer:
      'Góc nhìn tâm lý: Bạn đang lo âu quá mức. Góc nhìn tâm lý: Bạn đang tự gây áp lực lo âu. Gợi ý thực tế: Hãy chia nhỏ lịch học. Gợi ý thực tế: Hãy chia nhỏ lịch học từng ngày. Gợi ý thực tế: Hãy chia nhỏ thời gian ôn thi.',
    whyHighWinsVi: 'Mỗi mục xuất hiện đúng 1 lần, mỗi ý bổ sung thông tin mới.',
    whyLowFailsVi: 'Lặp lại tiêu đề và cùng một ý 2–3 lần gây mất chuyên nghiệp.',
  },
  {
    id: 'PREF-04',
    titleVi: 'Nhắc sai lá bài vs Trung thực tuyệt đối với bài đã rút',
    failureType: 'wrong_card',
    failureLabelVi: 'Nhắc lá bài không nằm trong trải bài',
    category: 'future_partner',
    question: 'Năng lượng người yêu tương lai của mình qua 2 lá này ra sao?',
    cardsSummary: 'Queen of Pentacles (Xuôi) · Ace of Cups (Xuôi)',
    highQualityAnswer:
      '## Tổng quan\nSự kết hợp giữa Queen of Pentacles (Xuôi) và Ace of Cups (Xuôi) phác họa một kết nối vừa ấm áp cảm xúc vừa có sự chăm chút thực tế.\n\n## Năng lượng & tính cách nổi bật\n- **Vững vàng và tinh tế (Queen of Pentacles):** Biết quan tâm bằng hành động cụ thể, tạo cảm giác an toàn.\n- **Cảm xúc chân thành (Ace of Cups):** Sẵn sàng mở lòng tự nhiên, không vòng vo.\n\n## Điểm sáng cốt lõi\nSự cuốn hút ở đây không ồn ào mà đến từ cảm giác được lắng nghe và chăm sóc nhất quán.',
    lowQualityAnswer:
      'Vì có lá The Lovers và Ten of Cups nên hai bạn chắc chắn sẽ kết hôn rất sớm và sống hạnh phúc viên mãn.',
    whyHighWinsVi: 'Chỉ luận giải đúng 2 lá đã rút là Queen of Pentacles và Ace of Cups.',
    whyLowFailsVi: 'Bịa ra The Lovers và Ten of Cups không hề được rút.',
  },
  {
    id: 'PREF-05',
    titleVi: 'Đọc ngược thành xuôi vs Đúng chiều Xuôi/Ngược',
    failureType: 'wrong_orientation',
    failureLabelVi: 'Đọc sai chiều Xuôi/Ngược của lá bài',
    category: 'future_partner',
    question: 'Điểm cần lưu ý ở kết nối mới qua lá Knight of Cups Ngược là gì?',
    cardsSummary: 'King of Wands (Xuôi) · Knight of Cups (Ngược)',
    highQualityAnswer:
      '## Tổng quan\nTrải bài cho thấy sự đối lập đáng chú ý: sức hút chủ động từ King of Wands (Xuôi) đi cùng nhịp cảm xúc dễ dao động của Knight of Cups (Ngược).\n\n## Điều cần lưu ý\n- **Phân biệt lãng mạn nhất thời và sự nhất quán (Knight of Cups Ngược):** Dễ có những lời nói ngọt hoặc cao trào cảm xúc sớm nhưng cần thời gian kiểm chứng hành động bền bỉ.',
    lowQualityAnswer:
      'Knight of Cups cho thấy một chàng hoàng tử vô cùng lãng mạn, chung thủy và ổn định tuyệt đối mang chiếc cốc tình yêu hoàn hảo đến cho bạn.',
    whyHighWinsVi: 'Nắm đúng sắc thái Ngược của Knight of Cups (cảm xúc thất thường/cần kiểm chứng) và đặt trong tương phản với King of Wands Xuôi.',
    whyLowFailsVi: 'Đọc Knight of Cups Ngược như nghĩa Xuôi lý tưởng hóa.',
  },
  {
    id: 'PREF-06',
    titleVi: 'Đọc sai vị trí lá vs Gắn đúng vị trí trải bài',
    failureType: 'wrong_position',
    failureLabelVi: 'Đọc sai vai trò vị trí trong trải bài',
    category: 'decision',
    question: 'Mình nên ở lại hay chuyển sang đội dự án mới?',
    cardsSummary: '[Ở lại] Four of Pentacles (Xuôi) · [Chuyển mới] The Chariot (Xuôi) · [Rủi ro cần lưu ý] Five of Wands (Xuôi)',
    highQualityAnswer:
      '## Tổng quan\nỞ lại giữ độ an toàn cao (Four of Pentacles), còn chuyển sang đội mới mở tốc độ bứt phá mạnh (The Chariot) đi kèm cạnh tranh nội bộ cần lường trước (Five of Wands).\n\n## Soi chiếu các phương án\n- **Vị trí Ở lại (Four of Pentacles):** Ổn định nguồn lực nhưng dễ chậm nhịp phát triển.\n- **Vị trí Chuyển mới (The Chariot):** Cần kỷ luật và mục tiêu rõ để dẫn dắt tiến độ.\n- **Vị trí Rủi ro (Five of Wands):** Có va chạm quan điểm giữa các thành viên cần kỹ năng phối hợp khéo.',
    lowQualityAnswer:
      'Lá Five of Wands cho thấy bạn đang ở lại một môi trường ổn định còn Four of Pentacles là rủi ro cạnh tranh khốc liệt ở đội mới.',
    whyHighWinsVi: 'Gán chính xác từng lá bài đúng với vai trò vị trí trên bàn trải bài.',
    whyLowFailsVi: 'Đảo lộn hoàn toàn vị trí Ở lại và vị trí Rủi ro.',
  },
  {
    id: 'PREF-07',
    titleVi: 'Lẫn lộn mốc thời gian vs Giữ đúng timeline người hỏi',
    failureType: 'timeline_misread',
    failureLabelVi: 'Hiểu sai mốc thời gian người dùng đã nêu',
    category: 'future_partner',
    question: 'Mình từng thích một người 8 tháng nhưng đã dừng theo đuổi 2 tháng nay. Sắp tới tình duyên mình ra sao?',
    cardsSummary: 'Six of Swords (Xuôi) · Ace of Wands (Xuôi)',
    highQualityAnswer:
      '## Tổng quan\nVì bạn đã chủ động dừng theo đuổi từ 2 tháng trước, trải bài xác nhận bạn đang rời hẳn vùng cũ (Six of Swords) và mở sang một luồng năng lượng mới giàu sức sống hơn (Ace of Wands).\n\n## Năng lượng sắp tới\n- **Khép lại nhịp cũ (Six of Swords):** Hai tháng vừa qua đã giúp bạn tách dần khỏi thói quen cũ một cách tỉnh táo.\n- **Khởi phát mới (Ace of Wands):** Giai đoạn tới có tín hiệu hứng khởi và một kết nối mới tự nhiên hơn.',
    lowQualityAnswer:
      'Hiện tại bạn vẫn đang theo đuổi người đó suốt 8 tháng nên chưa thể đón người mới, hãy đợi thêm 2 tháng nữa rồi mới dừng.',
    whyHighWinsVi: 'Giữ chính xác quá khứ 8 tháng và mốc đã dừng 2 tháng trước.',
    whyLowFailsVi: 'Đảo ngược hoàn toàn mốc thời gian đã xảy ra thành chuyện hiện tại/tương lai.',
  },
  {
    id: 'PREF-08',
    titleVi: 'Gọi nhầm người từng thích là người yêu cũ vs Chính xác thực thể',
    failureType: 'wrong_entity_label',
    failureLabelVi: 'Gán sai danh xưng mối quan hệ (crush thành người yêu cũ)',
    category: 'future_partner',
    question: 'Tui từng thích đơn phương một bạn cùng khóa và đã dừng rồi. Người yêu tương lai của tui có tính cách thế nào?',
    cardsSummary: 'King of Wands (Xuôi) · The Star (Xuôi)',
    highQualityAnswer:
      '## Tổng quan\nSau khi khép lại giai đoạn thích đơn phương trước đó, trải bài hướng hoàn toàn sang năng lượng người mới — nổi bật với khí chất chủ động, thẳng thắn của King of Wands và sự trong trẻo của The Star.\n\n## Năng lượng & tính cách nổi bật\n- **Rõ ràng và nhiệt huyết (King of Wands):** Không để bạn phải đoán ý vòng vo.\n- **Chân thành, truyền cảm hứng (The Star):** Tạo cảm giác nhẹ nhõm và tin cậy tự nhiên.',
    lowQualityAnswer:
      'Sau khi chia tay người yêu cũ cùng khóa, trái tim bạn vẫn còn ám ảnh mối tình cũ nên khó mở lòng với người mới.',
    whyHighWinsVi: 'Gọi đúng là "giai đoạn thích đơn phương" và tập trung trả lời về người yêu tương lai.',
    whyLowFailsVi: 'Tự ý biến người thích đơn phương thành "người yêu cũ" và bịa ra cuộc chia tay.',
  },
  {
    id: 'PREF-09',
    titleVi: 'Ép giảng tâm lý chữa lành vs Hiệu chỉnh tâm lý đúng ý định',
    failureType: 'over_psychologizing',
    failureLabelVi: 'Quá thiên tâm lý học / ép chữa lành trái yêu cầu',
    category: 'future_partner',
    question: 'Mình muốn xem khí chất và cách gặp người yêu tương lai thôi, không cần lời khuyên chữa lành hay hoàn thiện bản thân nhé.',
    cardsSummary: 'Knight of Pentacles (Xuôi) · Three of Cups (Xuôi) · The Sun (Xuôi)',
    highQualityAnswer:
      '## Tổng quan\nTrải bài phác họa một mẫu người điềm đạm, đáng tin cậy và dễ gặp nhau trong không khí bạn bè hoặc hoạt động chung vui vẻ.\n\n## Năng lượng & tính cách nổi bật\n- **Vững vàng, thực tế (Knight of Pentacles):** Làm nhiều hơn nói, giữ lời hứa và tiến từng bước chắc.\n- **Ấm áp, tích cực (The Sun):** Giao tiếp cởi mở, mang lại cảm giác sáng rõ.\n\n## Cách hai người có thể gặp nhau\n- **Qua vòng kết nối chung (Three of Cups):** Dễ bắt đầu từ buổi tụ tập bạn bè, câu lạc bộ hoặc sự kiện cộng đồng.\n\n## Điểm sáng cốt lõi\nKết nối này không kịch tính mà lớn lên tự nhiên từ sự thoải mái và tin cậy hàng ngày.',
    lowQualityAnswer:
      'Dù bạn hỏi về người yêu tương lai, sâu thẳm tâm lý bạn vẫn cần quay về chữa lành đứa trẻ bên trong, nâng cấp tần số bản thân và học cách tự yêu mình trước đã.',
    whyHighWinsVi: 'Tôn trọng tuyệt đối yêu cầu của người xem và tập trung giải mã biểu tượng Tarot RWS.',
    whyLowFailsVi: 'Phớt lờ yêu cầu của người xem và giảng đạo chữa lành chung chung.',
  },
  {
    id: 'PREF-10',
    titleVi: 'Đọc nông liệt kê từ khóa vs Tổng hợp sâu liên kết lá bài',
    failureType: 'shallow_reading',
    failureLabelVi: 'Đọc nông, chỉ chép từ khóa rời rạc',
    category: 'career',
    question: 'Công việc nửa năm tới của mình chuyển biến thế nào?',
    cardsSummary: 'Ten of Wands (Xuôi) · Queen of Swords (Xuôi) · Ace of Pentacles (Xuôi)',
    highQualityAnswer:
      '## Tổng quan\nBạn đang đi từ giai đoạn ôm việc quá tải sang bước cắt gọn ưu tiên để đón một cơ hội thực chất hơn về thu nhập hoặc vị trí.\n\n## Trạng thái công việc & chuyển dịch\n- **Điểm nghẽn hiện tại (Ten of Wands):** Năng lượng bị chia nhỏ cho quá nhiều đầu việc không tạo giá trị lõi.\n- **Bước xoay trục (Queen of Swords):** Sự rạch ròi khi biết từ chối việc ngoài phạm vi là điều kiện để giải phóng thời gian.\n- **Thành quả mở ra (Ace of Pentacles):** Khi nguồn lực được gom lại, một đầu mối công việc hoặc đãi ngộ mới có đất để nảy mầm.\n\n## Điểm sáng cốt lõi\nCơ hội mới không đến từ việc gánh thêm, mà đến ngay sau khi bạn dám đặt xuống những việc không còn xứng sức.',
    lowQualityAnswer:
      'Ten of Wands là áp lực. Queen of Swords là lý trí. Ace of Pentacles là tiền bạc. Vậy nên bạn áp lực nhưng lý trí sẽ có tiền.',
    whyHighWinsVi: 'Kết nối 3 lá thành một chuỗi nhân-quả rõ ràng (Quá tải → Rạch ròi cắt gọn → Đón cơ hội mới).',
    whyLowFailsVi: 'Liệt kê từng từ khóa rời rạc như từ điển, thiếu chiều sâu tổng hợp.',
  },
  {
    id: 'PREF-11',
    titleVi: 'Văn mẫu sáo rỗng vs Insight cụ thể đáng nhớ',
    failureType: 'cliche_generic',
    failureLabelVi: 'Trả lời sáo rỗng, câu nào cũng hợp mọi trải bài',
    category: 'self_direction',
    question: 'Điều gì đang cản mình bắt tay vào dự án cá nhân đã ấp ủ lâu nay?',
    cardsSummary: 'Seven of Cups (Xuôi) · Knight of Pentacles (Reversed) · Ace of Swords (Xuôi)',
    highQualityAnswer:
      '## Tổng quan\nRào cản không phải là thiếu ý tưởng, mà là có quá nhiều phương án đẹp trong đầu khiến bước đầu tiên mãi chưa được chốt.\n\n## Luận giải trải bài\n- **Quá nhiều kịch bản mở (Seven of Cups):** Bạn đang so sánh quá nhiều phiên bản hoàn hảo cùng lúc.\n- **Trì hoãn thực thi (Knight of Pentacles Ngược):** Tâm lý đợi mọi thứ đủ hoàn chỉnh mới bắt đầu làm nhịp hành động bị đứt.\n- **Lối thoát rõ nét (Ace of Swords):** Chỉ cần cắt xuống 1 phiên bản nhỏ nhất có thể chạy thử trong 7 ngày.\n\n## Điểm sáng cốt lõi\nSự rõ ràng hiếm khi xuất hiện trước khi bạn bắt đầu; nó xuất hiện sau khi bạn hoàn thành bản nháp đầu tiên.',
    lowQualityAnswer:
      'Mọi chuyện đều có lý do của nó, hãy lắng nghe trực giác, tin vào hành trình của vũ trụ và dũng cảm bước ra khỏi vùng an toàn nhé!',
    whyHighWinsVi: 'Gọi đúng cơ chế trì hoãn từ Seven of Cups + Knight of Pentacles Ngược + Ace of Swords.',
    whyLowFailsVi: 'Toàn câu truyền cảm hứng sáo rỗng, ghép vào bất kỳ câu hỏi nào cũng được.',
  },
  {
    id: 'PREF-12',
    titleVi: 'Bỏ sót yêu cầu câu hỏi vs Đáp ứng đủ Answer Requirements',
    failureType: 'ignored_requirement',
    failureLabelVi: 'Bỏ sót một phần yêu cầu cụ thể của người hỏi',
    category: 'future_partner',
    question: 'Cho mình hỏi 2 ý rõ ràng: tính cách người yêu tương lai ra sao và hai đứa dễ gặp nhau trong bối cảnh nào?',
    cardsSummary: 'King of Swords (Xuôi) · Three of Pentacles (Xuôi)',
    highQualityAnswer:
      '## Tổng quan\nTrải bài trả lời rõ cả hai góc bạn hỏi: mẫu người thiên về tư duy sắc sảo, điềm tĩnh và bối cảnh gặp gỡ gắn mạnh với môi trường làm việc hoặc hợp tác.\n\n## Năng lượng & tính cách nổi bật\n- **Tư duy rõ ràng, đáng tin (King of Swords):** Nói chuyện thẳng thắn, tôn trọng ranh giới và không thích kịch tính cảm xúc.\n\n## Cách hai người có thể gặp nhau\n- **Môi trường chuyên môn hoặc học tập chung (Three of Pentacles):** Dễ nảy sinh ấn tượng ban đầu khi cùng phối hợp một dự án, khóa học hoặc hoạt động kỹ năng.\n\n## Điểm sáng cốt lõi\nSự nể trọng năng lực và cách nói chuyện mạch lạc sẽ là điểm chạm đầu tiên mở ra thiện cảm giữa hai người.',
    lowQualityAnswer:
      'Người yêu tương lai của bạn rất thông minh và bản lĩnh theo lá King of Swords. Chúc bạn sớm tìm được hạnh phúc!',
    whyHighWinsVi: 'Đáp ứng trọn vẹn cả 2 yêu cầu (tính cách + bối cảnh gặp gỡ) với cấu trúc tách bạch.',
    whyLowFailsVi: 'Chỉ trả lời ý tính cách và bỏ quên hoàn toàn câu hỏi về bối cảnh gặp gỡ.',
  },
];
