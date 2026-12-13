import { fold } from "../context";
import type { Core } from "./question";
export function generic(text: string, core: Core, full = false) {
  return (
    /hãy yêu (?:thương )?bản thân|mọi chuyện rồi sẽ ổn|tin vào chính mình|vũ trụ sẽ|hãy kiên nhẫn|thời gian sẽ chữa lành|luôn là chính mình/i.test(
      text,
    ) ||
    (full &&
      ![core.subject, core.thesis, core.left, core.right, core.ask].some((s) =>
        fold(text).includes(fold(s)),
      ))
  );
}
