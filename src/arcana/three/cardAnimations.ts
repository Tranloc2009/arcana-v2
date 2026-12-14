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

export function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

export function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

/**
 * Exponentially damped spring step (frame-rate independent via real deltaMs).
 */
export function dampValue(
  current: number,
  target: number,
  lambda: number,
  dtSec: number,
  reduceMotion: boolean,
): { value: number; moving: boolean } {
  if (reduceMotion || Math.abs(current - target) < 0.0008) {
    return { value: target, moving: false };
  }
  const factor = 1 - Math.exp(-lambda * dtSec);
  const next = current + (target - current) * factor;
  return {
    value: Math.abs(next - target) < 0.0008 ? target : next,
    moving: Math.abs(next - target) >= 0.0008,
  };
}

/**
 * Computes allocation-free procedural Tarot choreography offsets for each card (§5.1–§5.10).
 * Mutates `out` in place — zero per-frame allocations!
 */
export function computeCardChoreography(params: {
  animState: AnimationState;
  elapsedSec: number;
  cardIndex: number;
  totalCards: number;
  cardWidth: number;
  isPicked: boolean;
  isRevealed: boolean;
  flipProgress: number; // 0..1 when actively flipping
  pickProgress: number; // 0..1 when flying from fan to spread slot
  reduceMotion: boolean;
  out: MotionOffset;
}): void {
  const {
    animState,
    elapsedSec,
    cardIndex,
    totalCards,
    cardWidth,
    isPicked,
    flipProgress,
    pickProgress,
    reduceMotion,
    out,
  } = params;

  resetMotionOffset(out);
  if (reduceMotion) return;

  // 1. Intro & Home ambient floating (§5.1)
  if (animState === "HOME") {
    const introT = easeOutCubic(Math.min(1, elapsedSec / 0.65));
    const liftIn = (1 - introT) * 26;
    const wave = Math.sin(elapsedSec * 1.15 + cardIndex * 1.35);
    out.oy = -liftIn + wave * 4.5;
    out.oz = (1 - introT) * -18;
    out.rz = Math.cos(elapsedSec * 0.85 + cardIndex * 1.1) * 0.018;
    out.rx = Math.sin(elapsedSec * 0.7 + cardIndex) * 0.025;
    out.scaleMul = 0.94 + 0.06 * introT;
    out.active = true;
    return;
  }

  // 2. Riffle Shuffle — 5-stage physical 2-half weave (§5.2)
  if (animState === "RIFFLE" && !isPicked && elapsedSec < 1.15) {
    const u = elapsedSec / 1.15;
    const isRightHalf = cardIndex % 2 === 1;
    const side = isRightHalf ? 1 : -1;
    const halfRank = Math.floor(cardIndex / 2) / Math.max(1, Math.ceil(totalCards / 2));

    if (u < 0.24) {
      // Stage 1: Split & slide two halves apart
      const t = easeInOutCubic(u / 0.24);
      out.ox = side * t * cardWidth * 0.92;
      out.oz = t * (isRightHalf ? 6 : 2);
      out.rz = -side * t * 0.07;
    } else if (u < 0.4) {
      // Stage 2: Bow/arch inward slightly before interleaving
      const t = easeInOutCubic((u - 0.24) / 0.16);
      out.ox = side * cardWidth * (0.92 - 0.1 * t);
      out.oy = t * 8 * (0.4 + halfRank * 0.6);
      out.oz = (isRightHalf ? 6 : 2) + t * 14 * halfRank;
      out.ry = -side * t * 0.16;
      out.rz = -side * (0.07 + 0.05 * t);
    } else if (u < 0.78) {
      // Stage 3: Card-by-card staggered interleaving weave (no clipping!)
      const localU = Math.max(0, Math.min(1, (u - 0.4 - halfRank * 0.18) / 0.22));
      const t = easeInOutCubic(localU);
      const arch = Math.sin(t * Math.PI);
      out.ox = side * cardWidth * 0.82 * (1 - t);
      out.oy = arch * 18;
      out.oz = (1 - t) * 10 + arch * (cardWidth * 0.28 + (isRightHalf ? 8 : 2));
      out.ry = -side * 0.16 * (1 - t);
      out.rz = -side * 0.12 * (1 - t);
    } else {
      // Stage 4: Crisp square-up with tactile micro-bounce
      const t = (u - 0.78) / 0.22;
      const bounce = Math.sin(t * Math.PI) * (1 - t) * 7;
      out.oy = bounce;
      out.oz = bounce * 0.6;
      out.scaleMul = 1 + Math.sin(t * Math.PI) * 0.015;
    }
    out.active = true;
    return;
  }

  // 3. Overhand Shuffle — 4 rhythmic packet transfers with inertia (§5.3)
  if (animState === "OVERHAND" && !isPicked && elapsedSec < 1.15) {
    const packetCount = 4;
    const packetIdx = Math.min(
      packetCount - 1,
      Math.floor((cardIndex / Math.max(1, totalCards)) * packetCount),
    );
    const packetStart = packetIdx * 0.21;
    const packetDur = 0.42;
    const localU = (elapsedSec - packetStart) / packetDur;
    if (localU >= 0 && localU <= 1) {
      const lift = Math.sin(localU * Math.PI);
      const slide = easeInOutCubic(localU < 0.5 ? localU * 2 : (1 - localU) * 2);
      const dir = packetIdx % 2 === 0 ? 1 : -1;
      out.ox = dir * slide * cardWidth * 0.78;
      out.oy = lift * 28;
      out.oz = lift * (cardWidth * 0.45 + packetIdx * 8);
      out.rz = dir * slide * (0.12 + packetIdx * 0.025);
      out.rx = -lift * 0.14;
    }
    out.active = true;
    return;
  }

  // 4. Cut Deck — staggered slide-out feel (§5.4)
  if (animState === "CUT" && !isPicked && elapsedSec < 0.55) {
    const delay = (cardIndex % 5) * 0.035;
    const t = easeOutCubic((elapsedSec - delay) / 0.35);
    out.oy = (1 - t) * -14;
    out.oz = (1 - t) * 10;
    out.active = true;
    return;
  }

  // 5. Fan Spread — cascading silk wave expansion from center (§5.5)
  if (animState === "FAN" && !isPicked && elapsedSec < 0.95) {
    const normalizedIdx = cardIndex / Math.max(1, totalCards - 1);
    const distFromCenter = Math.abs(normalizedIdx - 0.5) * 2;
    const delay = distFromCenter * 0.24;
    const t = easeOutCubic((elapsedSec - delay) / 0.45);
    out.oy = (1 - t) * -22;
    out.oz = (1 - t) * -14;
    out.scaleMul = 0.92 + 0.08 * t;
    out.active = true;
    return;
  }

  // 6. Pick parabolic flight arc (§5.7)
  if (isPicked && pickProgress > 0 && pickProgress < 1) {
    const arc = Math.sin(pickProgress * Math.PI);
    out.oy += arc * 34;
    out.oz += arc * Math.min(cardWidth * 1.15, 110);
    out.rx += arc * 0.16;
    out.scaleMul *= 1 + arc * 0.06;
    out.active = true;
  }

  // 7. Card Flip — 560ms lift + edge-visible Y-axis arc + soft settle (§5.8)
  if (isPicked && flipProgress > 0 && flipProgress < 1) {
    const lift = Math.sin(flipProgress * Math.PI);
    out.oz += lift * Math.min(cardWidth * 1.35, 130);
    out.oy += lift * 20;
    out.rx += lift * 0.12;
    out.scaleMul *= 1 + lift * 0.075;
    out.active = true;
  }
}
