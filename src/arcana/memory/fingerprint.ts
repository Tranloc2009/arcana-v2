import { fold } from "../context";
export function fingerprint(text: string) {
  let n = 2166136261;
  for (const ch of fold(text)) n = Math.imul(n ^ ch.charCodeAt(0), 16777619);
  return (n >>> 0).toString(36);
}
