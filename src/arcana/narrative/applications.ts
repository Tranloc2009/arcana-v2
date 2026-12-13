import type { Core } from "./question";
// Observations are indexed by domain and by the semantic operation of the
// oriented card. Each asks for evidence that could change the interpretation.
const evidence: Record<string, string[]> = {
  love: [
    "Nếu bạn bày tỏ một mong muốn nhỏ, người ấy có cùng bạn tìm cách thực hiện không?",
    "Giả sử bạn chưa phải trả lời hôm nay, điều gì trong mối quan hệ vẫn cần được nói ra?",
    "Khi hai người muốn hai điều khác nhau, ai thường là người đổi kế hoạch?",
    "Bạn muốn được hỏi ý trước khi hai người quyết định chuyện gì?",
    "Có điều gì hai bạn tưởng đã thống nhất nhưng chưa từng nói thành lời?",
    "Nếu chỉ giữ lại những gì người ấy đã nói và làm, bạn còn tin vào cách hiểu ban đầu đến đâu?",
    "Điều gì giữa hai bạn phải thật sự thay đổi thì lựa chọn của bạn mới khác đi?",
    "Bạn còn muốn điều ấy nếu chưa từng hứa hẹn gì với nhau không?",
  ],
  connection: [
    "Nếu bạn đề nghị gặp riêng một lần, phản hồi nào sẽ giúp bạn hiểu rõ hơn?",
    "Trong những khoảng im lặng, ai thường là người nối lại câu chuyện?",
    "Khi bạn thôi gợi ý, họ chủ động dành thời gian cho bạn bằng cách nào?",
    "Bạn thấy thoải mái với mức độ gần gũi nào khi hai người chưa nói rõ?",
    "Có lời nào của họ đủ rõ để bạn không phải dịch từng cử chỉ thành tín hiệu?",
    "Nếu một người bạn bình thường cư xử như thế, bạn sẽ hiểu hành động ấy ra sao?",
    "So với lúc mới quen, điều gì đã thay đổi một cách đều đặn?",
    "Nếu ba tháng nữa hai người vẫn ở đúng chỗ này, bạn còn muốn tiếp tục như bây giờ không?",
  ],
  breakup: [
    "Nếu liên lạc lại, bạn muốn nói điều gì ngay cả khi họ không hồi âm?",
    "Sau một đêm không xem lại tin nhắn, bạn thường còn muốn nói cùng một điều không?",
    "Điều từng cần cả hai cùng sửa đã có phần đóng góp mới từ mỗi bên chưa?",
    "Kiểu liên lạc nào sẽ giúp bạn giữ được khoảng cách mình cần?",
    "Bạn đã thấy bằng chứng nào về một thay đổi ngoài những lời hứa?",
    "Nếu kể lại cả một ngày khó khăn bên nhau, ký ức nào còn thiếu trong bức tranh hiện tại?",
    "Từ lúc xa nhau, điều gì trong cuộc sống riêng bạn muốn giữ lại?",
    "Bạn muốn gặp lại họ như họ đang là, hay muốn trở về thời điểm hai người chưa có bất đồng?",
  ],
  learn: [
    "Bài thử nào có thể cho bạn câu trả lời ngay trong tuần này?",
    "Sau một buổi nghỉ, phần nào của việc học vẫn làm bạn thấy khó bắt đầu?",
    "Bạn muốn nhờ ai xem lại cách làm để chỉ ra đúng chỗ mình đang mắc?",
    "Bạn có thể bớt việc gì để dành một khoảng học không bị ngắt quãng?",
    "Nếu so hai bài cùng độ khó, kết quả thực tế nói gì về cách học hiện tại?",
    "Bạn đang dựa vào bài làm nào để đánh giá khả năng của mình?",
    "Cách học nào bạn muốn thử thay đổi trước khi đổi cả hướng đi?",
    "Nếu không phải tiếc thời gian đã học, bạn có chọn lại hướng này không?",
  ],
  choice: [
    "Có môn nhập môn nào bạn có thể học thử trước khi chọn ngành?",
    "Khi không còn áp lực phải trả lời ngay, phần nào của hướng học này vẫn hấp dẫn bạn?",
    "Ai đang làm nghề này có thể cho bạn xem một ngày làm việc thực tế?",
    "Mức thời gian và chi phí nào bạn có thể tự cam kết cho lựa chọn này?",
    "Trong chương trình chính thức, học phần bắt buộc nào khác nhất với hình dung của bạn?",
    "Điều bạn ngại về ngành này đến từ trải nghiệm của mình hay từ lời kể của người khác?",
    "Bạn muốn thử học theo cách nào khác trước khi quyết định đổi hướng?",
    "Nếu được chọn lại từ đầu, bạn sẽ giữ phần nào của những gì đã học?",
  ],
  home: [
    "Trong lần nói chuyện tới, bạn muốn bắt đầu bằng một đề nghị nhỏ nào?",
    "Nếu chưa cần thuyết phục nhau ngay, điều gì trong nhà cần được nghe hết trước?",
    "Việc gì bạn cần người thân cùng chịu trách nhiệm thay vì chỉ góp ý?",
    "Bạn muốn tự quyết phần nào, và sẵn lòng bàn với cả nhà phần nào?",
    "Có yêu cầu nào người nhà nói rõ khác với điều bạn vẫn tưởng họ mong đợi?",
    "Trong điều khiến bạn bận tâm, phần nào là lời người nhà đã nói và phần nào bạn đang tự đoán?",
    "Thỏa thuận nào trong nhà từng hợp lý nhưng giờ cần được bàn lại?",
    "Nếu không có lệ cũ trong nhà, bạn sẽ muốn mọi người đối xử với nhau thế nào?",
  ],
  job: [
    "Việc gì bạn có thể nhận thử trong thời gian ngắn để kiểm tra hướng đi này?",
    "Nếu được nghỉ đủ vài ngày, phần nào trong công việc vẫn khiến bạn muốn thay đổi?",
    "Muốn công việc chạy được mà bạn không phải gánh hết, ai cần nhận phần nào?",
    "Điều kiện làm việc nào bạn muốn nói rõ trước khi nhận thêm trách nhiệm?",
    "Bạn cần người giao việc xác nhận điều gì bằng một ví dụ cụ thể?",
    "Bạn đang đánh giá cơ hội từ công việc thực tế hay từ tên gọi của vị trí?",
    "Nếu đổi môi trường nhưng vẫn làm những việc này mỗi ngày, bạn có thấy đáng không?",
    "Nếu hôm nay mới xem mô tả công việc, bạn có muốn ứng tuyển không?",
  ],
};
export function application(c: Core, mode: number) {
  const key =
    c.lens === "breakup" || c.lens === "lettingGo"
      ? "breakup"
      : c.lens === "studyFamily"
        ? "home"
        : c.topic === 0
          ? "love"
          : c.topic === 2
            ? "connection"
            : c.topic === 3
              ? /lựa chọn|hướng học|chi phí/.test(c.subject)
                ? "choice"
                : "learn"
              : c.topic === 4
                ? "job"
                : c.topic === 6
                  ? "home"
                  : "";
  return evidence[key]?.[mode] ?? c.ask;
}

// Concrete consequences of an operation in its actual domain.
const moves: Record<string, string[]> = {
  contact: [
    "Nếu cần câu trả lời để sắp xếp một việc, bạn có thể hỏi cụ thể về việc đó thay vì nhắn thêm để thử phản ứng.",
    "Cho mình một lúc trước khi gửi tin tiếp theo sẽ giúp bạn phân biệt điều cần hỏi với cảm giác phải làm gì đó ngay.",
    "Điều đáng để ý là khi cuộc trò chuyện ngắt quãng, ai thường nối nó lại.",
    "Bạn có thể quyết định lúc nào mình sẽ quay về với kế hoạch riêng, kể cả khi điện thoại vẫn im.",
    "Việc có hồi âm hay không có thể kiểm tra được. Tình cảm của họ thì cần một cuộc trao đổi rõ hơn.",
    "Một dòng trạng thái trực tuyến không cho biết người kia có thể dành thời gian cho cuộc trò chuyện hay chưa.",
    "Nếu cách họ liên lạc đã khác trước, hãy xem sự thay đổi ấy kéo dài bao lâu.",
    "Một lần im lặng có thể khiến bạn nhớ những lần trước. Thử nhìn lại cả những lần họ tự tìm đến bạn.",
  ],
  bond: [
    "Một lời mời có thời gian cụ thể cho người kia cơ hội đáp lại bằng hành động.",
    "Bạn có thể để một khoảng trống trong cuộc trò chuyện mà không biến nó thành phép thử lòng.",
    "Việc một người tự nhớ đến điều bạn cần có sức nặng khác với đồng ý khi được nhờ.",
    "Nói rõ một việc bạn không muốn làm sẽ giúp bạn nhìn ra cách giới hạn ấy được đón nhận.",
    "Thử đặt lời họ nói cạnh lần gần nhất họ có cơ hội thực hiện điều đó.",
    "Một khoảng im lặng không tự nó cho biết người kia đang nghĩ gì.",
    "Một lần cư xử khác trước đáng ghi nhận, nhưng để tin vào thay đổi còn cần thấy nó ở những ngày không thuận lợi.",
    "Đôi khi điều giữ mình ở lại là hình dung về một ngày hai người sẽ khác đi.",
  ],
  ex: [
    "Bạn có thể viết điều mình định nói mà chưa cần gửi, rồi đọc lại xem mình đang mong được đáp lại điều gì.",
    "Khi cơn nhớ qua đi, lý do muốn kết nối còn nguyên hay cũng dịu xuống?",
    "Một mối quan hệ từng có hai người sẽ cần nhiều hơn nỗ lực sửa chữa từ phía bạn.",
    "Bạn có quyền giữ khoảng cách ngay cả khi không còn giận.",
    "Điều đáng tin hơn một lời hứa là cách hai người sẽ xử lý chính bất đồng từng khiến mình xa nhau.",
    "Một cử chỉ thân quen dễ đánh thức hy vọng trước khi bạn biết lần này có gì khác.",
    "Có những thói quen từng thuộc về hai người mà giờ bạn có thể giữ lại cho riêng mình.",
    "Thời gian từng bên nhau có giá trị riêng, dù lựa chọn ở hiện tại có khác đi.",
  ],
  school: [
    "Một bài thử nhỏ sẽ cho bạn biết mình còn muốn học tiếp sau khi qua phần thú vị nhất không.",
    "Kết quả sau một buổi học vừa sức sẽ là mốc so sánh công bằng hơn lúc đã quá mệt.",
    "Nhờ ai đó xem cách bạn làm từng bước thường hữu ích hơn chỉ hỏi bài đó đúng hay sai.",
    "Quỹ thời gian học thật sự còn lại sau giờ học bắt buộc có thể khác xa lịch dự tính.",
    "Một bài tự làm khi đóng sách giúp phân biệt nhớ lời giải với hiểu cách làm.",
    "Khi chưa thử phần khó nhất của một môn, cả nỗi sợ lẫn sự háo hức đều có thể khiến mình đánh giá sai.",
    "Đổi cách học một phần rồi so lại kết quả sẽ cho bạn căn cứ trước khi đổi cả kế hoạch.",
    "Công sức học từ trước vẫn có thể theo bạn sang hướng khác, kể cả khi bạn không học tiếp như cũ.",
  ],
  work: [
    "Một nhiệm vụ ngắn có thể giúp bạn thử vai trò mới trước khi nhận trách nhiệm dài hạn.",
    "Đừng để một ngày làm việc tệ nhất đại diện cho tất cả những gì nghề này đem lại.",
    "Nếu phải nhờ người khác hỗ trợ, hãy tính cả thời gian và quyền quyết định họ thực sự có.",
    "Khi nhận thêm việc, điều cần thống nhất luôn là đầu việc nào được phép lùi lại.",
    "Một ví dụ về kết quả được đánh giá tốt thường nói rõ hơn tên chức danh.",
    "Hình dung về một vị trí có thể rất khác với những việc chiếm nhiều giờ nhất trong tuần.",
    "Một thay đổi đáng giá cần hiện ra trong lịch làm việc hằng ngày, ngay cả khi cảm giác mới mẻ đã qua.",
    "Thâm niên có thể là vốn để chuyển hướng chứ không nhất thiết là lý do để ở lại.",
  ],
  family: [
    "Thử thỏa thuận một việc trong tuần này thay vì yêu cầu cả nhà đổi cách nghĩ ngay.",
    "Chọn lúc cả hai còn đủ thời gian nghe hết câu có thể thay đổi cách lời đề nghị được đón nhận.",
    "Người chịu trách nhiệm thực hiện cũng cần được tham gia quyết định.",
    "Bạn có thể ghi nhận nỗi lo của người thân mà vẫn giữ phần quyết định thuộc về mình.",
    "Hỏi người nhà điều họ lo nhất sẽ giúp bạn tránh chuẩn bị cả một lời giải thích cho chuyện họ không hề bận tâm.",
    "Khi người nhà chưa nói rõ, đừng vội dùng điều bạn sợ họ nghĩ làm căn cứ quyết định.",
    "Một thỏa thuận trong nhà có thể thay đổi theo hoàn cảnh mà không phủ nhận những gì từng làm cho nhau.",
    "Một thói quen lâu năm dễ bị hiểu thành nghĩa vụ ngay cả khi chưa ai thật sự đồng ý.",
  ],
};
export function consequence(c: Core, mode: number) {
  if (c.subject === "khoảng im lặng" || c.subject === "nhịp liên lạc")
    return moves.contact[mode];
  const group =
    c.lens === "breakup" || c.lens === "lettingGo"
      ? "ex"
      : c.lens === "studyFamily" || c.topic === 6
        ? "family"
        : c.topic === 3
          ? "school"
          : c.topic === 4
            ? "work"
            : c.topic < 3
              ? "bond"
              : "";
  return moves[group]?.[mode];
}
