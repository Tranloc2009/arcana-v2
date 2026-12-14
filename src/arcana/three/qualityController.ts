import type { EffectiveQuality, QualityMode } from "./types";

export interface QualityProfile {
  effectiveQuality: EffectiveQuality;
  dprCap: number;
  enableDust: boolean;
  enableRimLight: boolean;
}

export function resolveQualityProfile(
  effectiveQuality: EffectiveQuality,
  isMobile: boolean,
  isSoftwareGl: boolean,
): QualityProfile {
  if (isSoftwareGl || effectiveQuality === "performance") {
    return {
      effectiveQuality: "performance",
      dprCap: isSoftwareGl ? 1 : isMobile ? 1.35 : 1.35,
      enableDust: false,
      enableRimLight: false,
    };
  }
  if (effectiveQuality === "high") {
    return {
      effectiveQuality: "high",
      dprCap: isMobile ? 1.75 : 1.75,
      enableDust: !isMobile,
      enableRimLight: true,
    };
  }
  return {
    effectiveQuality: "ultra",
    dprCap: 2.0,
    enableDust: true,
    enableRimLight: true,
  };
}

/**
 * Zero-allocation Rolling Frame-Time & Adaptive Quality Controller (V6.1):
 * - Records REAL unclamped frame deltas (ignoring only tab-hidden / idle resume gaps > 500ms).
 * - Never allocates temporary arrays during getMetrics().
 * - Respects hysteresis (4s cooldown) and avoids switching quality mid-shuffle or mid-flip.
 */
export class AdaptiveQualityController {
  private mode: QualityMode;
  private effectiveQuality: EffectiveQuality;
  private readonly isMobile: boolean;
  private readonly isSoftwareGl: boolean;

  private readonly samples = new Float32Array(60);
  private readonly sortScratch = new Float32Array(60);
  private sampleIdx = 0;
  private sampleCount = 0;
  private droppedFrames = 0;
  private lastAdjustAt = 0;

  constructor(options: {
    mode: QualityMode;
    isMobile: boolean;
    isSoftwareGl: boolean;
  }) {
    this.mode = options.mode;
    this.isMobile = options.isMobile;
    this.isSoftwareGl = options.isSoftwareGl;
    this.effectiveQuality = this.pickInitialQuality();
  }

  private pickInitialQuality(): EffectiveQuality {
    if (this.mode !== "auto") return this.mode;
    if (this.isSoftwareGl) return "performance";
    return "high";
  }

  setMode(mode: QualityMode): QualityProfile {
    this.mode = mode;
    this.effectiveQuality = this.pickInitialQuality();
    this.lastAdjustAt = performance.now();
    return this.getProfile();
  }

  getMode(): QualityMode {
    return this.mode;
  }

  getProfile(): QualityProfile {
    return resolveQualityProfile(this.effectiveQuality, this.isMobile, this.isSoftwareGl);
  }

  /**
   * Records a REAL unclamped frame interval (ms).
   * Pass `allowAutoSwitch = false` during active shuffle/flip to prevent mid-motion switches.
   */
  recordFrame(
    rawFrameMs: number,
    nowMs: number,
    allowAutoSwitch = true,
  ): QualityProfile | null {
    // Ignore idle/tab-return gaps (> 500ms) or sub-millisecond duplicates
    if (rawFrameMs <= 1 || rawFrameMs > 500) return null;

    this.samples[this.sampleIdx] = rawFrameMs;
    this.sampleIdx = (this.sampleIdx + 1) % this.samples.length;
    if (this.sampleCount < this.samples.length) this.sampleCount += 1;
    if (rawFrameMs > 34) this.droppedFrames += 1;

    if (!allowAutoSwitch || this.mode !== "auto" || this.isSoftwareGl) return null;
    if (this.sampleCount < 30 || nowMs - this.lastAdjustAt < 4000) return null;

    const { p95FrameTimeMs } = this.getMetrics();
    let next: EffectiveQuality = this.effectiveQuality;

    if (p95FrameTimeMs > 32) {
      if (this.effectiveQuality === "ultra") next = "high";
      else if (this.effectiveQuality === "high") next = "performance";
    } else if (p95FrameTimeMs < 18.5 && !this.isMobile) {
      if (this.effectiveQuality === "performance") next = "high";
      else if (this.effectiveQuality === "high") next = "ultra";
    } else if (
      p95FrameTimeMs < 21 &&
      this.isMobile &&
      this.effectiveQuality === "performance"
    ) {
      next = "high";
    }

    if (next !== this.effectiveQuality) {
      this.effectiveQuality = next;
      this.lastAdjustAt = nowMs;
      return this.getProfile();
    }
    return null;
  }

  getMetrics() {
    const n = this.sampleCount;
    if (n === 0) {
      return {
        fps: 60,
        frameTimeMs: 16.7,
        p95FrameTimeMs: 16.7,
        droppedFrames: this.droppedFrames,
      };
    }
    let sum = 0;
    for (let i = 0; i < n; i += 1) {
      const v = this.samples[i];
      sum += v;
      this.sortScratch[i] = v;
    }
    // Insertion sort on <= 60 floats: zero allocations, ultra-fast
    for (let i = 1; i < n; i += 1) {
      const key = this.sortScratch[i];
      let j = i - 1;
      while (j >= 0 && this.sortScratch[j] > key) {
        this.sortScratch[j + 1] = this.sortScratch[j];
        j -= 1;
      }
      this.sortScratch[j + 1] = key;
    }
    const avg = sum / n;
    const p95Idx = Math.min(n - 1, Math.floor(n * 0.95));
    const p95 = this.sortScratch[p95Idx];
    const fps = avg > 0 ? Math.min(120, Math.round(1000 / avg)) : 60;
    return {
      fps,
      frameTimeMs: Number(avg.toFixed(1)),
      p95FrameTimeMs: Number(p95.toFixed(1)),
      droppedFrames: this.droppedFrames,
    };
  }
}
