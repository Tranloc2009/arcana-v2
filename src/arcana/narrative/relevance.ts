import type { Core } from "./question";
import { fold } from "../context";
export function relevant(text: string, c: Core) {
  const v = fold(text);
  const limits: [number[], RegExp][] = [
    [[0, 1, 2], /\b(hen ho|nguoi yeu cu|to tinh|chia tay|yeu tham|crush)\b/],
    [[3], /\b(diem thi|bai thi|on thi|diem so|de thi|tuyen sinh|hoc phi)\b/],
    [[4], /\b(tuyen dung|phong van xin viec|thang chuc|doi sep)\b/],
  ];
  if (
    c.lens === "studyFamily" &&
    /viec lam|tuyen dung/.test(v) &&
    !/nguoi yeu|hen ho/.test(v)
  )
    return true;
  return !limits.some(([ok, re]) => !ok.includes(c.topic) && re.test(v));
}
