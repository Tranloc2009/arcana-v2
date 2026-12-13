import { fold } from "./context";
type Signal = {
  id: string;
  pattern: RegExp;
  observation: string;
  question: string;
};
export const signals: Signal[] = [
  {
    id: "definedFriend",
    pattern: /gioi thieu .*la ban|chi xem .*la ban/,
    observation:
      "Cách họ gọi bạn trước mặt người khác cho biết họ đang công khai mối quan hệ thế nào. Điều họ muốn khi chỉ có hai người vẫn cần được hỏi rõ.",
    question: "Khi ở riêng, họ từng gọi mối quan hệ này bằng từ nào?",
  },
  {
    id: "coordination",
    pattern: /ky niem.*sap xep|toan .*len ke hoach/,
    observation:
      "Một người có thể rất vui khi tham gia mà chưa nhận ra người kia phải lo hết từ ý tưởng đến sắp xếp.",
    question:
      "Lần nào bạn giao hẳn việc lên kế hoạch cho họ, chuyện diễn ra thế nào?",
  },
  {
    id: "familyCareer",
    pattern: /kho xin viec|hoi ve thu nhap|lo .*viec lam/,
    observation:
      "Chuyện có tìm được việc và mức thu nhập ban đầu là hai điều có thể tìm hiểu riêng.",
    question:
      "Người nhà cần biết về cơ hội sau khi ra trường hay chi phí trong lúc theo học?",
  },
  {
    id: "lead",
    pattern: /dan .*du an|dao tao nhan vien|quan ly nhom/,
    observation:
      "Được giao hướng dẫn người khác cho bạn dịp kiểm tra năng lực dẫn dắt, dù chưa nói lên quyết định thăng chức.",
    question:
      "Người giao việc đã nói thế nào là hoàn thành tốt vai trò này chưa?",
  },
  {
    id: "disclosure",
    pattern: /chua ngo loi|chua dam noi/,
    observation:
      "Khi bạn chưa ngỏ lời, điều bạn đang đoán có thể là phản ứng của họ trước một câu hỏi họ chưa từng nghe.",
    question: "Bạn muốn thử mời họ đi riêng trước hay nói rõ tình cảm ngay?",
  },
  {
    id: "listening",
    pattern: /dong y nghe|nghe .*trinh bay/,
    observation:
      "Đồng ý nghe là một thay đổi có ý nghĩa, dù hai bên có thể chưa cùng quan điểm.",
    question: "Bạn muốn họ hiểu đúng nhất điều gì sau buổi nói chuyện này?",
  },

  {
    id: "group",
    pattern: /ca nhom|cung nhom|ca lop|nham nhom/,
    observation:
      "Khi cả nhóm cùng có mặt, lời mời ít nói lên ý muốn gặp riêng hơn.",
    question:
      "Ngoài hoạt động chung, hai người có từng tự thu xếp thời gian cho nhau chưa?",
  },
  {
    id: "distance",
    pattern: /khoang cach|o xa|chuyen ve gan|chuyen cho o/,
    observation:
      "Khoảng cách địa lý ảnh hưởng đến việc gặp nhau. Việc hai bên có dành thời gian cho nhau lại là một câu hỏi riêng.",
    question:
      "Nếu khoảng cách ngắn lại, điều khó nhất giữa hai người còn là gì?",
  },
  {
    id: "limitedTime",
    pattern:
      /ve nghi le|chi.*mot thang|chi ranh|mot ngay|mot buoi|hai hom|ngay nghi|thu sau/,
    observation:
      "Khoảng thời gian bạn vừa nêu đặt ra giới hạn cho điều có thể kiểm chứng ngay.",
    question:
      "Trong thời gian đó, có một việc nhỏ nào bạn muốn thử trước khi tính xa hơn?",
  },
  {
    id: "notConfirmed",
    pattern:
      /chua dong y|chua co loi hua|moi hoi|moi phong van|thu tu dong|co hoi nop|chua mo|chua nhan loi/,
    observation:
      "Giữa một cơ hội đang mở và một việc đã được xác nhận vẫn còn một bước.",
    question: "Bạn cần câu trả lời cụ thể nào trước khi thay đổi kế hoạch?",
  },
  {
    id: "studyCosts",
    pattern: /hoc phi|hoc bong|tin chi|giam so mon/,
    observation:
      "Chi phí và khối lượng học có thể làm một ngành phù hợp trở nên khó theo ở thời điểm này.",
    question:
      "Nếu chia nhỏ học phí hoặc giảm số môn, bạn còn muốn học tiếp không?",
  },
  {
    id: "testScore",
    pattern:
      /mot diem|hai diem|de khac|xem lai bai|diem thu|diem da|on thi|thi lai/,
    observation:
      "Muốn biết điểm số nói lên điều gì, cần so những bài có độ khó và cách chấm gần nhau.",
    question:
      "Bạn thường mất điểm ở phần chưa hiểu, thiếu thời gian hay đọc sai đề?",
  },
  {
    id: "careerMove",
    pattern: /khong hop sep|noi bo|chuyen doi|chuyen nhom|nhom khac|doi viec/,
    observation:
      "Nếu công việc vẫn cuốn hút bạn khi thay người quản lý, lý do rời đi có thể nằm ở môi trường.",
    question: "Bạn có thể hỏi ai về cách giao việc và đánh giá ở đội mới?",
  },
  {
    id: "workload",
    pattern: /tang ca|tan ca|nghi bu|lich lam viec|doi lich|dua don con/,
    observation:
      "Một buổi nghỉ có thể giúp bạn hồi sức, còn lịch lặp lại hàng tuần mới cho thấy nhịp này có bền không.",
    question: "Khung giờ nào trong tuần cần được bảo vệ trước tiên?",
  },
  {
    id: "feedback",
    pattern:
      /du an|dao tao|ung tuyen|tuyen dung|gui email|goi lai|hen them vong/,
    observation:
      "Điều có thể làm rõ ngay là bên kia đang đánh giá điều gì và khi nào họ sẽ phản hồi.",
    question:
      "Bạn có thể xin một tiêu chí cụ thể hoặc hẹn ngày nhận phản hồi không?",
  },
  {
    id: "familyWork",
    pattern: /o gan nhat|viec nha|cham ba|phu giup|chia viec/,
    observation:
      "Ở gần hay có thời gian rảnh không nhất thiết đồng nghĩa với việc một người phải nhận hết phần việc.",
    question:
      "Việc nào có thể giao hẳn cho một người thay vì phải nhắc lại mỗi lần?",
  },
  {
    id: "oldMessages",
    pattern: /tin nhan cu|anh cu|an anh|cat het anh|tra do|tha tim/,
    observation:
      "Một dấu vết của chuyện cũ có thể gợi lại cảm xúc rất thật, dù hiện tại chưa có thỏa thuận nào mới.",
    question:
      "Sau lần đó, có hành động nào cho thấy điều từng làm bạn tổn thương đang được giải quyết?",
  },
  {
    id: "boundaries",
    pattern:
      /ranh gio|khoang rieng|anh chup|di cong tac|chua tung noi|chua thong nhat/,
    observation:
      "Khi giới hạn chưa được nói rõ, hai người rất dễ dùng hai chuẩn khác nhau cho cùng một việc.",
    question: "Bạn muốn hai người đồng ý trước với nhau về điều gì?",
  },
  {
    id: "money",
    pattern: /mua nhieu|phat sinh|sua nha|gop tien|chi tieu|khoan nao/,
    observation:
      "Một khoản đột xuất và một thói quen chi lặp lại cần hai cách xử lý khác nhau.",
    question:
      "Khoản nào sẽ lặp lại ngay cả khi tháng sau không có việc phát sinh?",
  },
  {
    id: "explore",
    pattern:
      /hai ke hoach|tinh nguyen|ket hop|chuyen nha|di lam ngay|hai nghe|ban thoi gian|lop ve/,
    observation:
      "Hai hướng này có thể cùng được thử ở quy mô nhỏ trước khi bạn phải chọn một hướng lâu dài.",
    question:
      "Liệu một buổi trải nghiệm có giúp bạn loại bớt một giả định về mỗi hướng?",
  },
  {
    id: "silent",
    pattern:
      /khong rep|im lang|chua hen ngay|chua tra loi|chua nhan|chi doc|mat tich/,
    observation:
      "Chưa nhận được câu trả lời là dữ kiện. Lý do phía sau khoảng im lặng ấy vẫn còn bỏ ngỏ.",
    question:
      "Bạn cần một lời xác nhận vào thời điểm nào để còn tự sắp xếp việc của mình?",
  },
  {
    id: "care",
    pattern: /giu loi|chu dong goi|chuan bi qua|lang nghe|san sang nghe/,
    observation:
      "Một hành động cụ thể đáng chú ý hơn những gì mình phải tự đoán. Mức độ đều đặn vẫn cần nhìn qua nhiều lần.",
    question: "Điều đó có còn xảy ra khi bạn không nhắc trước không?",
  },
];
export function signalFor(text: string) {
  const q = fold(text);
  return signals.find((x) =>
    new RegExp("\\b(?:" + x.pattern.source + ")\\b").test(q),
  );
}
export function namesIn(raw: string) {
  return Array.from(
    raw.matchAll(
      /(?:anh|chị|bạn|em|tên|với|về|là|còn)\s+(\p{Lu}\p{Ll}{1,12})(?=\s|[.,!?]|$)/gu,
    ),
    (m) => m[1],
  ).filter((x) => !["The", "Tarot", "Kiếm", "Tiền", "Cốc", "Gậy"].includes(x));
}
