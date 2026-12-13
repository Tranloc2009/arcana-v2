import type { Draw } from "./engine";
function rand(n: number) {
  let x;
  do {
    x = crypto.getRandomValues(new Uint32Array(1))[0];
  } while (x >= 4294967296 - (4294967296 % n));
  return x % n;
}
export function shuffle(deck: Draw[]) {
  const a = deck.slice();
  for (let i = a.length - 1; i > 0; i--) {
    let j = rand(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function fresh(reverse = true) {
  return shuffle(
    Array.from({ length: 78 }, (_, id) => ({ id, rev: reverse && !!rand(2) })),
  );
}
export function cut(a: Draw[], n: number, k: number) {
  let groups = Array.from({ length: n }, (_, i) =>
    a.slice(
      Math.floor((i * a.length) / n),
      Math.floor(((i + 1) * a.length) / n),
    ),
  );
  return [...groups.slice(k), ...groups.slice(0, k)].flat();
}
