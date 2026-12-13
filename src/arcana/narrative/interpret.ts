import type { Reading } from "../reasoning";
import type { Core } from "./question";
// Semantic operators: experiment/pause, reciprocity/boundary,
// evidence/uncertainty, transition/attachment. One pair per RWS card.
const entries =
  `0thử một bước còn có thể rút lại|1kiểm tra rủi ro khi vẫn còn hào hứng
0dùng thứ đã có trong tay|1chọn một việc thay vì đuổi theo nhiều hướng
1nghe lại suy nghĩ riêng khi mọi thứ lắng xuống|5tách ý của mình khỏi những lời bàn xung quanh
2chăm chút điều có thể lớn dần qua từng ngày|3giữ lại sức cho chính mình
3nói rõ ai sẽ chịu trách nhiệm|6xem quy tắc cũ còn hợp với hiện tại không
4hỏi người đã đi qua tình huống tương tự|3tự chọn điều đáng giữ trong lời khuyên của người khác
2xem hai bên có cùng coi trọng một điều không|3nhìn thẳng vào những ưu tiên chưa gặp nhau
0chọn một đích đến trước khi tăng tốc|1dừng lại để xem mình còn đi đúng hướng không
1chọn cách đáp lại khi đã đủ bình tĩnh|5phân biệt một phút thiếu tự tin với khả năng thực tế
1dành chút thời gian suy nghĩ một mình|2tìm thêm một góc nhìn bên ngoài
6để ngỏ một lối đi khi hoàn cảnh đổi khác|7nhận ra đoạn nào trong câu chuyện cứ lặp lại
4cân nhắc hai phía theo cùng tiêu chuẩn|5kiểm tra xem mình có thiên vị một cách hiểu không
1thử nhìn từ vị trí của người khác|7tính cả cái giá của việc cứ để lửng
6chấp nhận một cách làm đã đến lúc kết thúc|7tách giá trị hiện tại khỏi công sức đã bỏ ra
2cho hai nhu cầu khác nhau một chỗ trong kế hoạch|3xem phần nào đang chiếm hết thời gian của bạn
7nhìn vào cái giá của sự dễ chịu trước mắt|6tìm lại một lựa chọn tưởng như đã mất
6sửa phần kế hoạch dựa trên giả định yếu nhất|7nhìn thẳng vào điều khó sửa thay vì né đi
6ghi nhận cả dấu hiệu hồi phục rất nhỏ|5so với lúc bắt đầu thay vì chỉ nhìn vào đích đến
5để trống phần mình chưa có bằng chứng|4dùng chi tiết mới để kiểm tra điều từng nghi ngờ
0nhìn xem điều gì thực sự khiến bạn vui|3cho phép mình nói cả phần chưa ổn
4xem lại quyết định cũ với những gì giờ đây bạn biết|6thay một lời tự trách bằng việc còn sửa được
6gọi tên điều đã hoàn tất|7xử lý một việc còn dang dở
0cho cảm xúc mới cơ hội được hình thành|1nhận ra cảm xúc trước khi ép mình phải hành động
2nhìn xem mỗi bên đang góp gì|3kiểm tra xem ai đang gánh phần giữ kết nối
2để người khác cùng chia sẻ niềm vui|3phân biệt có người bên cạnh với cảm giác được hiểu
1xem lại một khả năng mình từng bỏ qua|0cho một lời đề nghị cũ cơ hội được xét lại
7nhìn nhận điều đã mất mà không phủ nhận phần còn lại|6bắt đầu từ điều vẫn có thể cứu vãn
7nhận ra sức hút của cảm giác quen thuộc|5đối chiếu kỷ niệm đẹp với chuyện từng khiến mình khó xử
5tách điều có thể làm khỏi điều chỉ đẹp khi tưởng tượng|4loại những phương án không đáp ứng điều kiện tối thiểu
6rời khỏi cách làm đã không còn ý nghĩa|7xem điều gì khiến mình cứ quay lại điểm xuất phát
0thừa nhận điều mình thực sự mong muốn|5xem đạt được điều ấy có đủ khiến bạn hài lòng không
2tìm một cách sống có chỗ cho cả hai phía|3nhìn vào khác biệt ẩn sau vẻ hòa thuận
0thử bộc lộ một ý nghĩ còn ngập ngừng|1cho mình thời gian trước khi nói điều khó nói
0đưa một mong muốn thành lời đề nghị cụ thể|5xem lời hứa có đi cùng hành động
2lắng nghe mà chưa cần giải quyết thay|3trả lại phần trách nhiệm cảm xúc cho đúng người
1giữ bình tĩnh ngay cả khi bất đồng|3nói thật thay vì cố tỏ ra bình thản
0thử biến một cơ hội thành việc làm được ngay|4kiểm tra nguồn lực trước khi nhận lời
0điều chỉnh lịch theo điều đang thay đổi|3bớt một đầu việc trước khi nhận thêm
2phân công dựa trên điều mỗi người làm tốt|4làm rõ vai trò trước khi đánh giá kết quả
3giữ lại phần nguồn lực bạn thực sự cần|6thử nới một giới hạn đã quá chặt
3xác định mình đang thiếu gì để đi tiếp|2nhận một sự giúp đỡ có giới hạn rõ
2so sánh phần cho và phần nhận|3kiểm tra điều kiện đi kèm một sự giúp đỡ
1đánh giá tiến độ trước khi đầu tư thêm|5xem kết quả ban đầu đã đủ để đánh giá cả quá trình chưa
0luyện lại đúng bước còn yếu|3đặt ra tiêu chuẩn vừa đủ để có thể hoàn thành
3giữ khả năng tự quyết dù có người giúp|7xem một sự phụ thuộc đang ảnh hưởng đến lựa chọn nào
2tính tới điều có thể giữ được về lâu dài|3phân biệt quyền lợi riêng và kỳ vọng chung
0học thử bằng một việc nhỏ|1chọn một kỹ năng để tập trung
0xem điều gì bạn có thể duy trì đều đặn|7xem sự đều đặn đã trở thành quán tính chưa
2chăm lo bằng hành động thiết thực|3tính cả nhu cầu của mình khi lo cho người khác
4đánh giá cách sử dụng nguồn lực|3phân biệt chịu trách nhiệm với kiểm soát
4nói rõ một điều từng bị hiểu theo nhiều cách|5hỏi lại ý nghĩa của một lời nói
1xác định phần còn thiếu trước khi chọn|5gỡ từng thông tin trái chiều thay vì ép mình chọn ngay
3gọi tên điều khiến mình tổn thương|6xem việc gì có thể giúp hàn gắn
1nghỉ một nhịp trước khi đánh giá lại|0thử một thay đổi nhỏ nếu nghỉ ngơi vẫn chưa đủ
3cân nhắc cái giá của việc phải thắng|2tìm điểm hai bên có thể ngừng tranh cãi
6tìm một cách chuyển tiếp ít xáo trộn|7nhận ra điều cũ vẫn đang chi phối quyết định
4giữ lại khoảng riêng cần thiết khi lập kế hoạch|2làm rõ điều từng được giữ kín
5kiểm tra đâu là giới hạn thực sự|6thử dùng một quyền lựa chọn mình vừa nhận ra
5đặt điều mình lo cạnh bằng chứng thực tế|2chia sẻ phần khó nói với người đáng tin
1nhận ra lúc cần dừng để hồi sức|6đo tiến bộ từ lúc khó khăn nhất
4hỏi tận nguồn trước khi tin|5tách lời kể lại khỏi điều đã thấy
0giải quyết phần việc đã rõ|1kiểm tra chi tiết trước khi hành động vội
3nêu giới hạn bằng lời rõ ràng|2dành chỗ cho một lời giải thích khác
4dựa vào tiêu chí đã thống nhất|3xem ai đang có quyền quyết định
0thử sức khi vẫn còn hứng thú|1chuẩn bị điều kiện để bắt đầu
4so sánh hai hướng đi bằng cùng tiêu chí|5xem điều ngăn mình thử có phải một rủi ro thực tế
0mở rộng phạm vi thử nghiệm|1kiểm tra điểm nghẽn trước khi đổi hướng
2ghi nhận điều đã cùng nhau làm được|3xem nền tảng nào còn thiếu ổn định
2dùng bất đồng để hiểu thêm ưu tiên của nhau|7xem điều gì bị bỏ qua để giữ hòa khí
0ghi nhận kết quả có thể chỉ ra được|5phân biệt điều mình muốn với nhu cầu được khen
3bảo vệ điều đáng giữ|1chọn việc xứng đáng để dành sức
0nắm thời điểm khi đủ thông tin|4tìm bước khiến cả quá trình chậm lại
3giữ giới hạn sau một lần khó khăn|5kiểm tra xem mình có đang đề phòng một chuyện đã qua
3xác định phần không cần tự gánh|2giao bớt cả việc lẫn quyền quyết định
0thử điều khiến mình tò mò|1xem điều gì còn hấp dẫn sau lần thử đầu
0chuyển nhiệt tình thành hành động|1tính đến việc phải làm sau phút hào hứng
0chọn theo thế mạnh của mình|5đổi thước đo nếu mình đang so với người khác
2để người khác cùng tham gia quyết định|3trả lại tiếng nói cho người chịu tác động`
    .split("\n")
    .map((x) => x.split("|"));
export function operator(c: Reading) {
  const entry = entries[c.id][Number(c.rev)];
  return { mode: Number(entry[0]), verb: entry.slice(1) };
}
// Translate literal material/work metaphors into observable exchanges.
const personal: Record<number, [string, string]> = {
  4: [
    "nói rõ mỗi người muốn giữ liên lạc ra sao",
    "xem một quy ước cũ còn hợp với cả hai không",
  ],
  26: [
    "nhìn cả điều vẫn còn giữa hai người thay vì chỉ nhìn phần đang thiếu",
    "để ngỏ khả năng mình có thể bước tiếp",
  ],
  27: [
    "xem điều gì trong ký ức vẫn có ý nghĩa hôm nay",
    "nhìn lại cả những lần mọi chuyện không như mình mong",
  ],
  52: [
    "nói rõ điều gì khiến mình khó tiếp tục như trước",
    "nhìn xem điều gì có thể giúp khôi phục lòng tin",
  ],
  58: [
    "tách điều mình ngại nhất khỏi điều đã thật sự xảy ra",
    "kể với một người có thể lắng nghe mà không phán xét",
  ],
  1: ["chủ động nói ra một mong muốn", "chọn một điều cần nói rõ trước"],
  7: ["xem hai người đang đi về đâu", "xem mình đang cố tiến tới vì điều gì"],
  11: ["nhìn lại trách nhiệm của mỗi người", "thử đổi vai trước khi kết luận"],
  21: [
    "ghi nhận điều bạn đã học được về mình",
    "xác định chuyện gì vẫn chưa khép lại",
  ],
  36: [
    "biến ý muốn gặp thành một lời mời cụ thể",
    "xem mình còn thời gian để giữ lời hẹn không",
  ],
  37: ["thử thay đổi nhịp liên lạc", "ngừng nhận hết phần thu xếp về mình"],
  38: ["chia nhau phần lo liệu", "nói rõ mỗi người mong người kia làm gì"],
  39: ["giữ một khoảng riêng", "xem mình có sẵn sàng chia sẻ thêm một chút"],
  40: [
    "nói rõ mình đang thiếu sự quan tâm thế nào",
    "cho người khác biết họ có thể giúp gì",
  ],
  41: [
    "xem sự quan tâm được đáp lại thế nào",
    "xem mình có thấy phải đáp lại chỉ vì mang ơn",
  ],
  42: [
    "nhìn lại điều đã đổi sau những lần cố gắng",
    "tránh đòi hỏi một câu trả lời quá sớm",
  ],
  43: [
    "để ý một cử chỉ được lặp lại đều đặn",
    "chấp nhận rằng có việc cần hơn một cuộc trò chuyện",
  ],
  44: [
    "giữ một niềm vui riêng",
    "xem tâm trạng của mình phụ thuộc vào phản hồi của họ đến đâu",
  ],
  45: [
    "nhìn vào ảnh hưởng của những người thân cận",
    "phân biệt mong muốn của mình với ý kiến người nhà",
  ],
  46: [
    "bắt đầu từ một cử chỉ nhỏ có thể thực hiện được",
    "để ý xem mình có nói nhiều hơn làm",
  ],
  47: ["chọn một nhịp gặp gỡ vừa sức", "nhìn xem thói quen nào đã mất ý nghĩa"],
  49: [
    "xem thời gian mỗi bên thật sự dành cho nhau",
    "phân biệt quan tâm với kiểm soát",
  ],
  60: ["tìm hiểu bằng cách hỏi trực tiếp", "kiểm tra điều nghe từ người khác"],
  61: ["chủ động nói điều đã rõ", "nghĩ lại trước khi gửi một lời nóng nảy"],
  64: ["thử mở lời một cách nhẹ nhàng", "xem mình đã sẵn sàng mở lòng chưa"],
  68: [
    "thử nghe hết một ý kiến trái chiều",
    "gọi tên chuyện mình vẫn tránh nhắc tới",
  ],
  73: [
    "nói rõ phần bạn không thể gánh thay",
    "để người kia tự chịu trách nhiệm về lựa chọn của họ",
  ],
  77: [
    "cùng thống nhất bước kế tiếp",
    "tôn trọng quyền quyết định của mỗi người",
  ],
};
export function interpret(c: Reading, core: Core) {
  const op = operator(c),
    mode = op.mode;
  const variant =
    (core.topic < 3 || core.topic === 7) && personal[c.id]?.[Number(c.rev)];
  const verb = variant || op.verb;
  const role = c.role.toLowerCase();
  const phase = /quá khứ|gốc rễ|nền tảng/.test(role)
    ? "origin"
    : /trở ngại|rủi ro|cản trở/.test(role)
      ? "risk"
      : /khả năng|tiềm năng/.test(role)
        ? "outcome"
        : /cách|bước|khuyên|xác minh/.test(role)
          ? "advice"
          : "present";
  return {
    card: c,
    mode,
    verb,
    phase,
    adapted: !!variant,
    fragment: "rws-" + c.id + "-" + Number(c.rev),
  };
}
export type Interpretation = ReturnType<typeof interpret>;
