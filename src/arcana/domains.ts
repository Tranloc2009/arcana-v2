// Specific observations by domain and suit. The paired alternatives are tests, not claims about the user.
const observations = [
  [
    "Điều bạn từng coi là tình yêu có giống điều bạn cần ở hiện tại?",
    "Một cử chỉ dịu dàng có khiến hai người gần nhau hơn cả sau lần gặp đó?",
    "Lời hẹn nào đã được cả hai thu xếp, kể cả lúc bận?",
    "Khi nhắc đến tương lai, hai bạn dùng những từ nào để nói về nhau?",
    "Nếu một người ngừng đề xuất cuộc hẹn, người kia có tiếp tục vun đắp không?",
  ],
  [
    "Bạn sẽ giữ nguyên tắc nào ngay cả khi bị ai đó thu hút?",
    "Hãy hình dung cách bạn muốn được lắng nghe sau một ngày khó khăn.",
    "Một lịch sinh hoạt khác bạn có thật sự là điều khó chấp nhận?",
    "Trong bất đồng, bạn mong họ hỏi thêm hay vội kết luận?",
    "Hãy quan sát xem người đó có chủ động làm điều đã đề nghị hay không.",
  ],
  [
    "Thử tách điều bạn mong người ấy cảm thấy khỏi điều họ đã thực sự nói.",
    "Một lần thân mật và một thói quen quan tâm đều đặn có sức nặng khác nhau.",
    "Nếu hẹn gặp rồi bận, người ấy có tự đề xuất buổi khác?",
    "Lời nào là của họ, phần nào là ý bạn tự thêm vào sau khi đọc tin nhắn?",
    "Hãy nhìn vào những lần họ tự tìm đến bạn mà không cần một cái cớ.",
  ],
  [
    "Giả sử không ai hỏi tên trường, bạn còn muốn theo đuổi phần nào của ngành?",
    "Cảm giác thích một nghề trên phim có còn khi bạn thử bài tập nhập môn?",
    "Bạn sẽ cần bao nhiêu giờ tự học mỗi tuần ngoài giờ trên lớp?",
    "Một bài kiểm tra khó có đại diện cho năng lực bạn cần trong cả ngành không?",
    "Bạn có thể thử một buổi thực hành trước khi quyết định theo học lâu dài.",
  ],
  [
    "Bạn mong công việc mang lại điều gì ngoài chức danh?",
    "Hãy nhớ lần gần nhất bạn thấy mình có ích trong đội. Điều gì giúp bạn làm được vậy?",
    "Nếu đổi việc, phần thu nhập và thời gian nào bạn không thể đánh đổi?",
    "Có nhận xét cụ thể nào về công việc bạn có thể kiểm tra lại với quản lý?",
    "Bạn có thể nhận một đầu việc khác để thử hướng mới ngay tại nơi làm không?",
  ],
  [
    "Bạn đang muốn bảo vệ khoản dự phòng hay dành chỗ cho một cột mốc lớn?",
    "Cảm giác nào thường xuất hiện ngay trước khi bạn chi ngoài dự tính?",
    "Đối chiếu một khoản chi dự kiến với số tiền thực trên sao kê.",
    "Kiểm tra xem con số nào dựa trên chứng từ, con số nào chỉ là kỳ vọng.",
    "Hạn thanh toán nào khiến bạn cảm thấy cần quyết ngay?",
  ],
  [
    "Trong nhà, ai là người phải sống lâu nhất với hệ quả của lựa chọn này?",
    "Bạn muốn được nghe ý kiến hay chỉ cần người thân nghe bạn nói hết?",
    "Ai có thể nhận trọn một phần trách nhiệm thay vì chỉ giúp khi được nhờ?",
    "Điều người thân thực sự yêu cầu có trùng với điều bạn nghĩ họ mong đợi?",
    "Một cuộc nói chuyện riêng với ai sẽ dễ bắt đầu hơn một buổi họp gia đình?",
  ],
  [
    "Bạn có còn muốn giữ cách hai người từng chơi với nhau?",
    "Bạn nhớ tình bạn này nhất ở điều gì?",
    "Lịch sinh hoạt thay đổi có làm hai bạn khó thu xếp một buổi gặp không?",
    "Có câu nào trong lần nói chuyện gần nhất bạn muốn hỏi lại cho rõ?",
    "Khi một người ngừng rủ, hai bạn còn tìm dịp gặp nhau không?",
  ],
  [
    "Bạn có còn muốn điều này nếu chẳng ai khác biết về lựa chọn của bạn?",
    "Bạn muốn giữ lại khoảnh khắc nào trong tuần vừa qua?",
    "Thời gian và sức lực hiện có cho phép thử hướng nào trước?",
    "Thử phân biệt một giới hạn thực tế với điều bạn tự mặc định về mình.",
    "Điều gì bạn muốn thử trong một buổi mà chưa cần cam kết lâu dài?",
  ],
  [
    "Chọn một việc hôm nay để tối về bạn thấy ngày này có ý nghĩa.",
    "Lúc nào trong ngày bạn cần một quãng nghỉ yên tĩnh nhất?",
    "Kiểm tra lại lịch trước khi nhận thêm lời hẹn.",
    "Một điều chưa rõ có đáng để bạn bận tâm cả ngày không?",
    "Nếu chỉ làm được một việc trước giờ nghỉ, bạn sẽ bắt đầu từ đâu?",
  ],
];
const familyStudy = [
  "Ngành bạn chọn có ý nghĩa gì với bạn và với người nhà?",
  "Muốn gia đình yên lòng có đang lấn át điều bạn thực sự thích học?",
  "Nếu biết rõ học phí, gia đình có còn giữ nguyên ý kiến?",
  "Người nhà đã nói thẳng họ lo điều gì về ngành này?",
  "Một buổi tham quan trường cùng nhau có giúp cả nhà hiểu hơn về lựa chọn của bạn?",
];
export function observation(topic: number, suit: number, family: boolean) {
  return (family ? familyStudy : observations[topic] || observations[8])[suit];
}
export function perspective(topic: number, suit: number, family: boolean) {
  if (family)
    return [
      "quyền chọn ngành",
      "mong muốn được gia đình ủng hộ",
      "gánh nặng chi phí học",
      "lý do phản đối",
      "cách trình bày kế hoạch học",
    ][suit];
  return "";
}
