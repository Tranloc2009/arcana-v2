import { z } from "zod";
import { cards } from "./cards";
import { fold } from "./context";
const words = z.array(z.string().trim().min(1).max(140)).max(64).default([]);
const card = z
  .union([
    z.number().int(),
    z
      .string()
      .regex(/^(?:rws[-:]?)?\d{1,2}$/i)
      .transform((s) => Number(s.replace(/\D/g, ""))),
  ])
  .pipe(z.number().int().min(0).max(77));
const orientation = z.union([
  z.boolean(),
  z
    .enum(["upright", "reversed", "xuôi", "ngược"])
    .transform((x) => x === "reversed" || x === "ngược"),
]);
export const functions = [
  "CardMeaning",
  "ContextualMeaning",
  "PositionInterpretation",
  "Connection",
  "Contrast",
  "EmotionalReflection",
  "PracticalGuidance",
  "Clarification",
  "FollowUp",
  "Summary",
] as const;
const fragment = z.strictObject({
  id: z.string().trim().min(1).max(120),
  text: z.string().trim().min(12).max(1800),
  cardIds: z.array(card).max(12).default([]),
  orientations: z.array(orientation).max(2).default([]),
  topics: words,
  intents: words,
  positionRoles: words,
  themes: words,
  prerequisites: words,
  excludes: words,
  facts: words,
  keywords: words,
  function: z.enum(functions),
  priority: z.number().min(-100).max(100).default(0),
  sourceReferences: words,
  contentVersion: z.number().int().positive().default(1),
});
export type Fragment = z.infer<typeof fragment>;
export type Pack = { version: string; fragments: Fragment[] };
export const unsafe = (s: string) =>
  /\d+\s*%|chắc chắn (sẽ|là|đậu|yêu|quay)|định mệnh đã|đọc được suy nghĩ|tôi cảm nhận được năng lượng|lorem ipsum|<script|bạn chỉ cần tin vào bản thân|mọi chuyện rồi sẽ ổn|hãy luôn là chính mình/i.test(
    s,
  );
export function validatePack(raw: unknown): Pack {
  const envelope = z.strictObject({
    version: z.union([z.number().int().positive(), z.string().min(1).max(80)]),
    fragments: z.array(fragment).min(1).max(20000),
  });
  const parsed = envelope.safeParse(
    Array.isArray(raw) ? { version: 1, fragments: raw } : raw,
  );
  if (!parsed.success)
    throw Error(
      "Sai cấu trúc tại " +
        parsed.error.issues[0].path.join(".") +
        ": " +
        parsed.error.issues[0].message,
    );
  const ids = new Set<string>(),
    texts = new Set<string>();
  for (const f of parsed.data.fragments) {
    const text = fold(f.text);
    if (
      !text ||
      ids.has(f.id) ||
      texts.has(text) ||
      (f.id.startsWith("rws-") && /^rws-\d+-[01]$/.test(f.id))
    )
      throw Error("Trùng ID hoặc nội dung: " + f.id);
    if (
      unsafe(f.text) ||
      new Set(f.cardIds).size !== f.cardIds.length ||
      f.excludes.some((x) => [...f.prerequisites, ...f.facts].includes(x))
    )
      throw Error("Điều kiện mâu thuẫn hoặc nội dung không an toàn: " + f.id);
    if (
      !f.cardIds.length &&
      !f.topics.length &&
      !f.intents.length &&
      !f.themes.length &&
      !f.prerequisites.length &&
      !f.facts.length
    )
      throw Error("Thiếu điều kiện truy xuất: " + f.id);
    ids.add(f.id);
    texts.add(text);
  }
  return {
    version: String(parsed.data.version),
    fragments: parsed.data.fragments,
  };
}
export type Query = {
  cards: { id: number; rev: boolean; role: string; theme: string }[];
  topic: string;
  intent: string;
  themes: string[];
  facts: string[];
  used: string[];
  q: string;
  functions: readonly string[];
  focus?: number;
};
const match = (list: string[], s: string) => !list.length || list.includes(s);
export class Corpus {
  private buckets = new Map<number, Fragment[]>();
  constructor(pack: Pack) {
    for (const f of pack.fragments) {
      const key = f.cardIds[0] ?? -1;
      if (!this.buckets.has(key)) this.buckets.set(key, []);
      this.buckets.get(key)!.push(f);
    }
  }
  rank(input: Query) {
    const {
        cards: spread,
        topic,
        intent,
        facts,
        themes,
        used,
        q,
        focus,
      } = input,
      states = new Set([...facts, ...themes]);
    const already = new Set(used);
    let top: Fragment | undefined,
      score = -Infinity;
    for (const id of [-1, ...spread.map((c) => c.id)])
      for (const f of this.buckets.get(id) || []) {
        if (
          !input.functions.includes(f.function) ||
          already.has(f.id) ||
          !match(f.topics, topic) ||
          !match(f.intents, intent)
        )
          continue;
        if (
          f.cardIds.some((id) => !spread.some((c) => c.id === id)) ||
          (focus !== undefined &&
            f.cardIds.length &&
            !f.cardIds.includes(focus))
        )
          continue;
        const scope = spread.filter((c) =>
          !f.cardIds.length
            ? focus === undefined || focus === c.id
            : f.cardIds.includes(c.id),
        );
        const fits = (c: Query["cards"][number]) =>
          (!f.orientations.length || f.orientations.includes(c.rev)) &&
          match(f.positionRoles, c.role) &&
          (!f.themes.length ||
            f.themes.includes(c.theme) ||
            f.themes.some((t) => themes.includes(t)));
        if (f.cardIds.length ? !scope.every(fits) : !scope.some(fits)) continue;
        if (
          f.prerequisites.some((t) => !states.has(t)) ||
          f.facts.some((t) => !facts.includes(t)) ||
          f.excludes.some((t) => states.has(t))
        )
          continue;
        if (states.has("stopWaiting") && /chờ|đợi/i.test(f.text)) continue;
        const weight =
          f.priority * 0.1 +
          f.cardIds.length * 8 +
          Number(!!f.intents.length) * 5 +
          Number(!!f.topics.length) * 4 +
          Number(!!f.positionRoles.length) * 4 +
          Number(!!f.orientations.length) * 2 +
          f.prerequisites.length +
          f.facts.length +
          Number(!!f.themes.length) * 3 +
          f.keywords.filter((k) =>
            (" " + q + " ").includes(" " + fold(k) + " "),
          ).length *
            3;
        if (weight > score && grounded(f.text, spread)) {
          top = f;
          score = weight;
        }
      }
    return top;
  }
}
export function grounded(text: string, draws: { id: number; rev: boolean }[]) {
  const lower = text.toLowerCase();
  return (
    !unsafe(text) &&
    cards.every((c) => {
      const token = c.name.toLowerCase();
      const found =
        lower.includes("lá " + token) ||
        lower.includes(token + " (") ||
        new RegExp("\\b" + c.en.toLowerCase() + "\\b").test(lower);
      if (!found) return true;
      const d = draws.find((v) => v.id === c.id);
      return d && !lower.includes(token + (d.rev ? " (xuôi)" : " (ngược)"));
    })
  );
}
