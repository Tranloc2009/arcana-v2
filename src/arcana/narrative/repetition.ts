import { fold } from "../context";
import { overlap } from "../quality";
export const banned =
  /ở đây,?\s*mình chú ý đến|điều bạn coi là một cam kết|gợi chủ đề|đặt lại chuyện|(?:theme|keyword|cardIds|mixedSignals|lowInitiative|undefinedLove|stopWaiting|prerequisites|rws-\d+)|\{\{|\$\{/iu;
export function repeated(text: string, previous: string[]) {
  const normal = fold(text);
  return previous.some(
    (v) =>
      fold(v).includes(normal) ||
      (normal.split(" ").length >= 10 && overlap(v, text) > 0.78),
  );
}
export function sentences(text: string) {
  return text.split(/(?<=[.?!])\s+|\n+/).filter(Boolean);
}
