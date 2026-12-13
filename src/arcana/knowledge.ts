import { cards } from "./cards";
export const fragments = cards.flatMap((c) =>
  [c.up, c.down, c.tip].map((text, j) => ({
    id: "rws-" + c.id + "-" + j,
    cardIds: [c.id],
    orientations: j === 2 ? [false, true] : [!!j],
    themes: j === 2 ? [c.light, c.shade] : [j ? c.shade : c.light],
    function: j === 2 ? "PracticalGuidance" : "CardMeaning",
    text,
    priority: j === 2 ? 1 : 4,
    sourceReferences: ["RWS-1909", "Arcana-VI"],
    contentVersion: 1,
  })),
);
const byCard = new Map(
  cards.map((c) => [c.id, fragments.filter((f) => f.cardIds.includes(c.id))]),
);
export function retrieve(
  id: number,
  rev: boolean,
  kind: string,
  history: string[] = [],
) {
  return byCard
    .get(id)!
    .filter((f) => f.orientations.includes(rev) && f.function === kind)
    .sort(
      (a, b) =>
        b.priority -
        Number(history.includes(b.id)) * 5 -
        (a.priority - Number(history.includes(a.id)) * 5),
    )[0];
}
export const graph = new Map<
  string,
  {
    card: number;
    rev: boolean;
    meaning: string;
    contrast: string;
    reflection: string;
  }[]
>();
for (const c of cards)
  for (const rev of [false, true]) {
    let key = rev ? c.shade : c.light;
    graph.set(key, [
      ...(graph.get(key) || []),
      {
        card: c.id,
        rev,
        meaning: rev ? c.down : c.up,
        contrast: rev ? c.light : c.shade,
        reflection: c.tip,
      },
    ]);
  }
export const topicGuides = [
  [
    "Bạn đang tìm sự thân mật, sự cam kết hay một câu trả lời rõ ràng?",
    "Khi hai người bất đồng, bạn có cảm thấy an toàn để nói thật?",
    "Thử đề nghị một cuộc hẹn cụ thể. Cách hai bên sắp xếp thường nói nhiều hơn một lời hứa mơ hồ.",
  ],
  [
    "Hãy nghĩ về một ngày bình thường bên nhau. Bạn muốn được lắng nghe theo cách nào?",
    "Có điểm nào bạn dễ nhầm giữa cảm giác quen thuộc và mức độ phù hợp?",
    "Bạn có thể quan sát cách một người phản ứng khi nghe lời từ chối. Sự tôn trọng thể hiện rõ ở ranh giới.",
  ],
  [
    "Sự im lặng có nhiều cách hiểu. Điều gì đã được nói thẳng và điều gì bạn đang phải tự đoán?",
    "Hãy nhìn vào một lần tương tác gần nhất. Bạn cần sự rõ ràng, sự quan tâm hay thêm khoảng riêng?",
    "Bạn có thể hỏi “Dạo này mình thấy nhịp liên lạc thay đổi. Bạn muốn tụi mình giữ liên lạc thế nào?”",
  ],
  [
    "Hãy đối chiếu môn bạn thích với công việc thật sau khi học xong. Hai điều ấy có gần nhau không?",
    "Điều đang làm bạn chùn bước là kết quả gần đây, áp lực từ bên ngoài hay chính nội dung ngành học?",
    "Xin xem đề cương của một môn cốt lõi và thử làm một bài trước khi quyết định theo lâu dài.",
  ],
  [
    "Nếu vẫn làm đúng công việc này ở một đội khác, bạn còn muốn chuyển việc không?",
    "Bạn cần thêm cơ hội học hỏi, quyền tự quyết hay một lịch làm việc bền vững hơn?",
    "Ghi lại một tuần làm việc thực tế rồi đánh dấu những nhiệm vụ bạn muốn làm nhiều hơn.",
  ],
  [
    "Tách khoản cần cho sinh hoạt khỏi khoản dành cho mong muốn dài hạn để thấy rõ áp lực hiện tại.",
    "Thông tin nào trong kế hoạch còn là ước lượng?",
    "Hãy kiểm tra chi phí phát sinh trong một kịch bản kém thuận lợi và hỏi người có chuyên môn.",
  ],
  [
    "Có điều gì trong nhà mọi người ngầm mong bạn hiểu nhưng chưa ai nói thành lời?",
    "Nếu không phải đứng giữa hai phía, bạn muốn bày tỏ điều gì?",
    "Thử nói về một sự việc cụ thể và ảnh hưởng của nó đến bạn, tránh kể lại mọi bất đồng cũ cùng lúc.",
  ],
  [
    "Hai bạn có còn chia sẻ được cả những điều khó nói như trước?",
    "Bạn đang nhớ chính người bạn ấy hay nhớ khoảng thời gian từng thân thiết?",
    "Thay vì thử lòng bằng im lặng, hãy nói rõ bạn muốn gặp lại và để người kia tự chọn thời gian.",
  ],
  [
    "Khi cảm thấy mất phương hướng, hãy nhìn gần hơn. Việc gì trong tuần này vẫn đáng để bạn dành sức?",
    "Có mong muốn nào bạn từng gạt đi vì sợ làm người khác thất vọng?",
    "Thử dành mười lăm phút cho một việc bạn tự chọn và ghi lại cảm giác sau đó.",
  ],
  [
    "Bạn có thể làm dịu phần nào trong lịch hôm nay?",
    "Điều gì đáng được chú ý ngay cả khi bạn chưa hoàn thành mọi việc?",
    "Trước khi ngủ, ghi lại một khoảnh khắc nhỏ bạn muốn mang theo sang ngày mai.",
  ],
];
