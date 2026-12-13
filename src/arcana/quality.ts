import { fold } from "./context";
import { grounded, unsafe } from "./corpus";
import type { Session } from "./engine";
export function validateResponse(
  text: string,
  s: Session,
  q: string,
  stop: boolean,
  follow: boolean,
) {
  const issues: string[] = [];
  if (
    !text.trim() ||
    unsafe(text) ||
    /hãy yêu bản thân|thời gian sẽ chữa lành|bạn xứng đáng với tất cả|vũ trụ sẽ|người ấy chắc chắn|tôi biết họ đang/i.test(
      text,
    )
  )
    issues.push("generic-or-unsafe");
  if (!grounded(text, s.picked)) issues.push("card");
  if (fold(q) === fold(text)) issues.push("echo");
  if (stop && /hãy chờ|nên đợi|hãy đợi|cứ chờ|nên chờ|nếu chọn chờ/i.test(text))
    issues.push("negation");
  if (s.messages.some((m, i) => i % 2 === 0 && fold(m) === fold(text)))
    issues.push("repeat");
  if (
    !follow &&
    s.depth === 2 &&
    s.picked.length >= 3 &&
    !s.messages.length &&
    !s.roles.every((role) => text.includes(role + " · "))
  )
    issues.push("roles");
  return issues;
}
export function overlap(a: string, b: string) {
  const chunks = (x: string) => {
    const words = fold(x).split(" ");
    return new Set(
      words.slice(3).map((_, i) => words.slice(i, i + 4).join(" ")),
    );
  };
  const l = chunks(a),
    r = chunks(b);
  return (
    [...l].filter((v) => r.has(v)).length /
    Math.max(1, Math.min(l.size, r.size))
  );
}
