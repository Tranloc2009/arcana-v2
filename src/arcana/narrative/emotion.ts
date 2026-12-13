import type { Plan } from "../reasoning";
import { fold } from "../context";
const feelings: Record<string, string> = {
  buon: "buồn",
  "met moi": "mệt mỏi",
  "kiet suc": "kiệt sức",
  "so bi tu choi": "sợ bị từ chối",
  "that vong": "thất vọng",
  "ap luc": "áp lực",
  "lo lang": "lo lắng",
  "bat an": "bất an",
  "co don": "cô đơn",
  "tui than": "tủi thân",
  "nhe nhom": "nhẹ nhõm",
  "hoang mang": "hoang mang",
  tiec: "tiếc",
  so: "sợ",
  ghen: "ghen",
  "chan nan": "chán nản",
  "ton thuong": "tổn thương",
};
export function emotionalContext(p: Plan) {
  let current: { name: string; turn: number } | undefined;
  for (const turn of p.active) {
    for (const clause of turn.raw.split(/[,;.!?]|\bnhưng\b/iu)) {
      const q = fold(clause);
      if (
        /\b(khong|ko|k|khum) (con )?(buon|lo lang|tui than|ghen|so|ap luc)\b/.test(
          q,
        ) &&
        !/^(anh ay|co ay|ho) /.test(q)
      ) {
        current = undefined;
        continue;
      }
      if (/^(neu|gia su|lieu|vi sao ho|tai sao ho|co phai)\b/.test(q)) continue;
      const match = q.match(
        new RegExp(
          "^(?:gio |hien tai |hom qua |hom nay |nhung |bay gio |thuc ra )?(?:toi|minh|tui|em|mik|mk|t) (?:(?:cam thay|thay|van|da|dang|rat|qua|hoi|cung|con|bi|that su|kha|thuong) )*(?:(khong con|het|ko|khong|chua) )?(" +
            Object.keys(feelings).join("|") +
            ")\\b",
        ),
      );
      if (match)
        current = match[1]
          ? undefined
          : { name: feelings[match[2]], turn: turn.index };
    }
  }
  return current;
}
