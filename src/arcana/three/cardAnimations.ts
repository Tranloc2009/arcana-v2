import type { AnimationState } from "./types";

export interface MotionOffset {
  ox: number;
  oy: number;
  oz: number;
  rx: number;
  ry: number;
  rz: number;
  scaleMul: number;
  active: boolean;
}

export function resetMotionOffset(out: MotionOffset): void {
  out.ox = 0;
  out.oy = 0;
  out.oz = 0;
  out.rx = 0;
  out.ry = 0;
  out.rz = 0;
  out.scaleMul = 1;
  out.active = false;
}

export function clamp01(t: number): number {
  return t <= 0 ? 0 : t >= 1 ? 1 : t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0 || 1));
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(t: number): number {
  const c = clamp01(t);
  const inv = 1 - c;
  return 1 - inv * inv * inv;
}

export function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

/**
 * Zero-allocation frame-rate independent exponential scalar damping.
 */
export function dampScalar(
  current: number,
  target: number,
  lambda: number,
  dtSec: number,
  reduceMotion: boolean,
  eps = 0.001,
): number {
  const diff = target - current;
  if (reduceMotion || Math.abs(diff) <= eps) {
    return target;
  }
  const factor = 1 - Math.exp(-lambda * dtSec);
  const next = current + diff * factor;
  return Math.abs(target - next) <= eps ? target : next;
}

/**
 * Shortest angular interpolation (radians) without allocations.
 */
export function dampAngle(
  current: number,
  target: number,
  lambda: number,
  dtSec: number,
  reduceMotion: boolean,
  eps = 0.0015,
): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (reduceMotion || Math.abs(diff) <= eps) {
    return target;
  }
  const factor = 1 - Math.exp(-lambda * dtSec);
  const next = current + diff * factor;
  return Math.abs(target - next) <= eps ? target : next;
}

/**
 * Zero-allocation procedural choreography for deck-level animations (HOME, RIFFLE, OVERHAND, CUT).
 * Uses smoothstep-blended phases for C1 continuous position and velocity — no abrupt stage kinks.
 * Individual card transitions (FAN, PICK, FLIP, READING) are driven by the per-card Timeline Engine.
 */
export function computeDeckChoreography(
  animState: AnimationState,
  elapsedSec: number,
  cardIndex: number,
  totalCards: number,
  cardWidth: number,
  isPicked: boolean,
  reduceMotion: boolean,
  out: MotionOffset,
): void {
  resetMotionOffset(out);
  if (reduceMotion) return;

  // 1. Intro & Home ambient floating
  if (animState === "HOME") {
    const introT = easeOutCubic(elapsedSec / 0.65);
    const liftIn = (1 - introT) * 24;
    const wave = Math.sin(elapsedSec * 1.1 + cardIndex * 1.35);
    out.oy = -liftIn + wave * 4.2;
    out.oz = (1 - introT) * -16;
    out.rz = Math.cos(elapsedSec * 0.8 + cardIndex * 1.1) * 0.016;
    out.rx = Math.sin(elapsedSec * 0.65 + cardIndex) * 0.022;
    out.scaleMul = 0.94 + 0.06 * introT;
    out.active = true;
    return;
  }

  // 2. Riffle Shuffle — C1-continuous 2-half weave without stage-boundary jumps
  if (animState === "RIFFLE" && !isPicked && elapsedSec < 1.15) {
    const u = elapsedSec / 1.15;
    const isRightHalf = (cardIndex & 1) === 1;
    const side = isRightHalf ? 1 : -1;
    const halfRank = (cardIndex >> 1) / Math.max(1, (totalCards + 1) >> 1);

    // Smooth split-out (0 -> 0.28) and staggered weave-back (0.38..0.78)
    const splitOut = smoothstep(0.0, 0.26, u);
    const weaveStart = 0.36 + halfRank * 0.18;
    const weaveIn = smoothstep(weaveStart, weaveStart + 0.24, u);
    const lateral = splitOut * (1 - weaveIn);

    // Smooth arch during interleave
    const arch = Math.sin(weaveIn * Math.PI) * smoothstep(0.24, 0.38, u);
    // Gentle bow before weave
    const bow = smoothstep(0.18, 0.36, u) * (1 - weaveIn);
    // Crisp square-up settle (0.78 -> 1.0)
    const settleU = clamp01((u - 0.78) / 0.22);
    const bounce = Math.sin(settleU * Math.PI) * (1 - settleU) * 6;

    out.ox = side * lateral * cardWidth * 0.88;
    out.oy = bow * 7 * (0.4 + halfRank * 0.6) + arch * 17 + bounce;
    out.oz =
      lateral * (isRightHalf ? 6 : 2) +
      bow * 12 * halfRank +
      arch * (cardWidth * 0.26 + (isRightHalf ? 7 : 2)) +
      bounce * 0.5;
    out.ry = -side * (bow * 0.15 + arch * 0.08);
    out.rz = -side * (lateral * 0.09 + bow * 0.03);
    out.scaleMul = 1 + Math.sin(settleU * Math.PI) * 0.012;
    out.active = true;
    return;
  }

  // 3. Overhand Shuffle — 4 smooth rhythmic packet transfers with continuous velocity
  if (animState === "OVERHAND" && !isPicked && elapsedSec < 1.15) {
    const packetCount = 4;
    const packetIdx = Math.min(
      packetCount - 1,
      Math.floor((cardIndex / Math.max(1, totalCards)) * packetCount),
    );
    const packetStart = packetIdx * 0.2;
    const packetDur = 0.44;
    const localU = (elapsedSec - packetStart) / packetDur;
    if (localU > 0 && localU < 1) {
      const bell = Math.sin(localU * Math.PI);
      const smoothBell = bell * bell;
      const dir = (packetIdx & 1) === 0 ? 1 : -1;
      out.ox = dir * smoothBell * cardWidth * 0.76;
      out.oy = bell * 26;
      out.oz = bell * (cardWidth * 0.42 + packetIdx * 7);
      out.rz = dir * smoothBell * (0.11 + packetIdx * 0.02);
      out.rx = -bell * 0.12;
    }
    out.active = true;
    return;
  }

  // 4. Cut Deck — gentle staggered packet arrival
  if (animState === "CUT" && !isPicked && elapsedSec < 0.55) {
    const delay = (cardIndex % 5) * 0.032;
    const t = easeOutCubic((elapsedSec - delay) / 0.36);
    out.oy = (1 - t) * -12;
    out.oz = (1 - t) * 8;
    out.active = true;
  }
}
