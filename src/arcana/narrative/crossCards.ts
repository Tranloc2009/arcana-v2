import type { Reading } from "../reasoning";
import { operator, type Interpretation } from "./interpret";
export function relation(a: number, b: number) {
  return a === b ? "echo" : (a ^ 1) === b ? "tension" : "extend";
}
const tensions = [
  "Bạn có thể thử một bước nhỏ mà chưa cần quyết định toàn bộ.",
  "Gần nhau đến đâu còn tùy vào việc mỗi người có được quyền nói không.",
  "Có một phần đã rõ và một phần vẫn cần hỏi lại. Đừng dùng phần này để đoán thay phần kia.",
  "Điều từng đáng giữ có thể cần một hình thức khác để tiếp tục.",
];
export function connect(cards: Reading[]) {
  if (cards.length < 2) return "";
  const [a, b] = cards,
    x = operator(a),
    y = operator(b),
    r = relation(x.mode, y.mode);
  return (
    a.label +
    " ở vị trí " +
    a.role.toLowerCase() +
    " nhắc bạn " +
    x.verb +
    ". " +
    b.label +
    " (" +
    b.role.toLowerCase() +
    ") " +
    (r === "tension"
      ? "kéo theo hướng khác. Bạn cũng cần "
      : r === "echo"
        ? "củng cố cách đọc ấy. Bạn có thể "
        : "bổ sung một việc có thể làm ngay là ") +
    y.verb +
    "." +
    (r === "tension" ? " " + tensions[x.mode >> 1] : "") +
    cards
      .slice(2)
      .map((c) => " " + c.label + " nhắc bạn " + operator(c).verb + ".")
      .join("")
  );
}
export function linkSpread(cards: Interpretation[], id: number) {
  const pivot = cards.find((x) => x.card.id === id)!;
  const edges = cards.flatMap((a, i) =>
    cards
      .slice(i + 1)
      .map((b) => ({
        a: a.card.id,
        b: b.card.id,
        type: relation(a.mode, b.mode),
      })),
  );
  const neighbors = cards.filter((x) => x !== pivot);
  const counter = neighbors.find(
    (x) => relation(x.mode, pivot.mode) === "tension",
  );
  const ally = neighbors.find((x) => x.mode === pivot.mode);
  return {
    pivot,
    edges,
    counter,
    ally,
    other: counter ?? ally ?? neighbors.at(-1),
  };
}
