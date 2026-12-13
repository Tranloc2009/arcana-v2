import type { Plan } from "../reasoning";
import { interpret } from "./interpret";
import { linkSpread } from "./crossCards";
import { emotionalContext } from "./emotion";
import { extractCoreQuestion } from "./question";
export function buildArgument(p: Plan) {
  const core = extractCoreQuestion(p);
  const feeling = emotionalContext(p);
  const cards = p.drawn.map((c) => interpret(c, core));
  const network = linkSpread(cards, p.central.id);
  const { pivot, other, counter } = network;
  const point = core.subject;
  const evidence = p.active
    .flatMap((t) =>
      t.raw
        .split(/[,;.!?]| nhưng | mà /iu)
        .map((s) => s.trim())
        .filter(
          (s) =>
            s.length >= 10 &&
            s.length < 90 &&
            /^(người ấy|họ |anh ấy|cô ấy|người yêu|bạn trai|bạn gái|sếp |bố |mẹ |gia đình|ba mẹ|em (?:đã|vừa|phải)|mình (?:đã|vừa|phải|muốn)|tôi (?:đã|vừa|phải|muốn))/iu.test(
              s,
            ) &&
            !/(?:liệu|tại sao|thì sao|có nên|nếu |không\s*$|có phải|chắc|sẽ |\d+%|“|”)/iu.test(
              s,
            ) &&
            (!t.hypothetical || /[,;]| nhưng | mà /iu.test(t.raw)),
        )
        .map((text) => ({ text, turn: t.index })),
    )
    .at(-1);
  const test = [
    "Một lần thử nhỏ sẽ cho bạn biết thêm điều mà suy nghĩ mãi cũng khó trả lời.",
    "Khoảng dừng chỉ có ích khi bạn biết mình cần làm rõ điều gì trong lúc đó.",
    "Một phía làm nhiều hơn chưa chắc giúp hai bên hiểu nhau hơn.",
    "Bạn có thể từ chối một phần mà vẫn giữ lại điều quan trọng.",
    "Một chi tiết có thể kiểm chứng đáng để dựa vào hơn nhiều ấn tượng mơ hồ.",
    "Khi còn hai lời giải thích hợp lý, chưa cần chọn lời khiến mình lo nhất.",
    "Điều đáng đo là cái gì đã thay đổi so với lần trước.",
    "Nếu hôm nay mới bắt đầu, bạn có còn chọn như cũ không?",
  ][pivot.mode];
  const issue = core.thesis;
  const insight = counter
    ? "Nếu chỉ cố " +
      pivot.verb +
      ", bạn có thể bỏ qua một việc cũng quan trọng là " +
      counter.verb +
      "."
    : test;
  const conclusion =
    other && other.mode !== pivot.mode
      ? "Với " +
        point +
        ", mình nghiêng về việc " +
        pivot.verb +
        " trước, rồi mới " +
        other.verb +
        "."
      : "Với " + point + ", điều đáng thử trước là " + pivot.verb + ".";
  return {
    core,
    evidence,
    feeling,
    cards,
    network,
    issue,
    insight,
    conclusion,
  };
}
export type Argument = ReturnType<typeof buildArgument>;
