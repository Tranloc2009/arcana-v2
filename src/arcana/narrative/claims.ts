import { grounded, unsafe } from "../corpus";
import type { Plan } from "../reasoning";
import { banned } from "./repetition";
export function unsupported(text: string, p: Plan) {
  return (
    /\b(?:undefined|null|NaN|[a-z]+[A-Z][a-z]+)\b/.test(text) ||
    banned.test(text) ||
    unsafe(text) ||
    !grounded(text, p.drawn) ||
    /chắc chắn (?:họ|người ấy|bạn)|(?:họ|người ấy) (?:đang giấu|thầm yêu|sẽ quay lại|chắc chắn|vẫn yêu|thực sự yêu)|bạn (?:sắp gặp|sẽ đậu|nhất định sẽ)|tôi thấy trước|số phận đã|đọc được (?:tâm trí|ý nghĩ)|đảm bảo rằng/i.test(
      text,
    ) ||
    (p.events.includes("stopWaiting") &&
      /hãy chờ|nên chờ|cứ đợi|nếu chọn chờ|hãy đợi|cứ chờ/i.test(text))
  );
}
