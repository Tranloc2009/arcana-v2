type Evidence = {
  name: string;
  symbol: string;
  key: string;
  s: number;
  id: number;
  role: string;
  rev: boolean;
  group: number;
};
const pathways = [
  [
    "Khi một người nói muốn gắn bó, cách họ có mặt trong những chuyện nhỏ mới cho biết hai người hiểu chữ gắn bó giống nhau đến đâu.",
    "Có thể sự rung động là thật mà hai người vẫn cần những mức cam kết khác nhau.",
    "Lịch hẹn và thời gian dành cho nhau sẽ cho bạn thêm căn cứ để hiểu lời hứa.",
    "Nếu một lời nói có thể hiểu theo hai nghĩa, hãy kiểm tra cách người kia dùng từ ấy trước khi đặt hy vọng vào nó.",
    "Chủ động một lần để mở lời và phải chủ động mãi để giữ liên lạc là hai trải nghiệm rất khác nhau.",
  ],
  [
    "Nếu gặp người có cùng lý tưởng, hãy xem hai bạn đưa lý tưởng đó vào đời sống hàng ngày thế nào.",
    "Cảm giác quen thuộc đáng được lắng nghe, song độ phù hợp còn tùy cách cả hai ứng xử khi không vui.",
    "Những thói quen nhỏ về thời gian và tiền bạc có thể cho thấy hai bạn dễ sống cùng nhau đến đâu.",
    "Cách họ giải thích một hiểu lầm có thể nói nhiều hơn lời giới thiệu ban đầu.",
    "Sức hút dễ thấy nhất lúc mới gặp. Khả năng cùng nhau thực hiện một dự định lại cần thêm thời gian.",
  ],
  [
    "Nếu điều bạn tìm là một mối quan hệ rõ ràng, vài lần gần gũi vẫn chưa trả lời được hai người có cùng mong muốn hay không.",
    "Bạn có thể thấy một khoảnh khắc rất thân mật mà chưa biết với người kia nó mang ý nghĩa gì.",
    "Một lời mời có sức nặng hơn khi cả hai cùng sắp xếp để cuộc gặp thực sự diễn ra.",
    "Nếu có hai cách hiểu cùng hợp lý, một câu hỏi ngắn về ý định của họ hữu ích hơn việc đọc lại từng chữ.",
    "Người thích trò chuyện khi được hỏi và người tự tìm dịp để gặp bạn đang thể hiện hai mức chủ động khác nhau.",
  ],
  [
    "Điều bạn muốn ở nghề này cần đủ sức giữ bạn lại cả trong những học kỳ ít thú vị.",
    "Có hứng thú với một môn là điểm khởi đầu. Hãy thử cả phần việc lặp lại mà người trong ngành vẫn làm mỗi ngày.",
    "Một lịch học vừa sức có thể làm thay đổi cả đánh giá của bạn về ngành.",
    "Khi chưa có bài làm hay trải nghiệm thực tế để đối chiếu, rất dễ nhầm cảm giác chưa quen với thiếu năng lực.",
    "Hãy để một buổi làm thử kiểm tra hình dung của bạn trước khi tính đến cam kết vài năm.",
  ],
  [
    "Hãy so điều bạn coi trọng trong nghề với những việc chiếm nhiều giờ nhất mỗi tuần.",
    "Cảm giác mất hứng có thể đến từ môi trường. Nếu chuyển đội mà vẫn giữ việc cũ, bạn sẽ có một phép thử khá rõ.",
    "Một cơ hội hấp dẫn trên giấy có thể đổi nghĩa khi tính cả thời gian đi lại và thời gian hồi sức.",
    "Phản hồi có ví dụ cụ thể sẽ cho biết bạn cần học thêm kỹ năng nào trước khi chuyển vai trò.",
    "Một dự án ngắn hạn có thể kiểm tra hướng đi mới mà chưa buộc bạn phải nghỉ việc.",
  ],
  [
    "Điều bạn đang cố bảo vệ sẽ quyết định khoản nào cần được kiểm tra kỹ trước.",
    "Cảm giác yên tâm khi chi tiền có thể qua rất nhanh. Nên xem cả ảnh hưởng đến tháng sau.",
    "Hai phương án chỉ có thể so được khi đã tính cùng một khoảng thời gian và cả chi phí phát sinh.",
    "Hãy kiểm tra giả định dễ sai nhất trên giấy tờ thật trước khi cam kết.",
    "Cảm giác phải quyết ngay đáng được kiểm tra bằng thời hạn ghi trong điều khoản.",
  ],
  [
    "Yêu thương người nhà và muốn tự quyết có thể cùng tồn tại. Mỗi bên cần biết đâu là điều mình có thể thương lượng.",
    "Một người có thể muốn được nghe hết câu trước khi nghe bất kỳ lời khuyên nào.",
    "Một lời hứa giúp đỡ chỉ thực sự giảm tải khi biết ai nhận việc gì và vào ngày nào.",
    "Một điều cả nhà vẫn ngầm hiểu có thể mang nghĩa rất khác với từng người.",
    "Thử bắt đầu với người sẵn sàng nghe bạn nói trọn ý thay vì thuyết phục cả nhà trong một lần.",
  ],
  [
    "Có những tình bạn cần một cách gần nhau mới khi hoàn cảnh thay đổi.",
    "Nhớ thời thân thiết và muốn nối lại tình bạn hiện tại là hai điều có thể tách ra để nhìn.",
    "Khó hẹn gặp vì đổi lịch khác với việc từ chối mọi cơ hội gặp lại.",
    "Hỏi lại một câu khiến bạn băn khoăn sẽ giúp hai người sửa hiểu lầm sớm hơn.",
    "Sau lời mời đầu tiên, hãy để bạn mình góp một phần vào việc sắp xếp.",
  ],
  [
    "Thử xem mục tiêu này còn quan trọng với bạn khi tạm gác kỳ vọng của người khác sang bên không.",
    "Việc khiến bạn thấy nhẹ lòng thường ngày có thể là một đầu mối về điều đang thiếu.",
    "Một lựa chọn có thể đúng hướng mà hiện tại bạn chưa có đủ thời gian để theo.",
    "Điều bạn từng làm chưa tốt không đủ để kết luận rằng lần tới cũng vậy.",
    "Thử một việc nhỏ sẽ giúp bạn biết mình có muốn dành thêm một tháng cho hướng này không.",
  ],
  [
    "Hôm nay có thể dễ thở hơn nếu một việc quan trọng được chọn trước khi những việc vụn lấp đầy lịch.",
    "Một quãng yên tĩnh ngắn có thể giúp bạn nhận ra mình đang cần gì trước khi nhận thêm lời hẹn.",
    "Hãy chừa một khoảng trống cho việc phát sinh thay vì xếp kín từng giờ.",
    "Xác minh một chi tiết còn vướng từ đầu ngày có thể tiết kiệm nhiều lần nghĩ đi nghĩ lại.",
    "Đặt một mốc dừng rõ ràng cho việc bạn định bắt đầu hôm nay.",
  ],
];
export function synthesis(
  c: Evidence,
  all: Evidence[],
  topic: number,
  family: boolean,
) {
  const out = all.at(-1)!,
    past = all[0];
  const through = family
    ? [
        "Việc tự chọn ngành không nhất thiết đòi hỏi bạn phải từ bỏ sự gắn bó với gia đình.",
        "Mong muốn giữ hòa khí có thể khiến bạn chọn phương án ít gây tranh luận nhất trước khi biết mình có học nổi nhiều năm hay không.",
        "Nếu vấn đề nằm ở chi phí, một bảng dự tính có thể thay đổi cuộc trao đổi hơn cả việc cố chứng minh ngành này thú vị.",
        "Hãy tách phản đối về ngành học khỏi phản đối về nơi học. Hai điều này cần hai giải pháp khác nhau.",
        "Mời người nhà xem một buổi học thực tế có thể dễ hơn việc cố giải thích vì sao bạn thích ngành ấy.",
      ][c.s]
    : pathways[topic][c.s];
  const contrast = all.find(
    (d) => d.id !== c.id && c.group >= 0 && (d.group ^ 1) === c.group,
  );
  const anchor = contrast || (out.id !== c.id ? out : past);
  const change = c.rev !== anchor.rev;
  const close = contrast
    ? "Điểm căng giữa " +
      c.name +
      " và " +
      contrast.name +
      " nằm ở hai nhu cầu có thể cùng xuất hiện, “" +
      c.key +
      "” và “" +
      contrast.key +
      "”."
    : c.id === anchor.id
      ? "Mình sẽ lấy hình ảnh " +
        c.symbol +
        " làm điểm để quay lại khi mạch suy nghĩ bị rối."
      : change
        ? "Đặt cạnh " +
          anchor.name +
          ", chiều " +
          (c.rev ? "ngược" : "xuôi") +
          " của " +
          c.name +
          " khiến mình muốn kiểm tra “" +
          c.key +
          "” trước khi diễn giải xa hơn."
        : "Mình sẽ dùng “" +
          anchor.key +
          "” của " +
          anchor.name +
          " để soi lại “" +
          c.key +
          "” trên " +
          c.name +
          ".";
  return close + " " + through;
}
