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
      dprCap: isSoftwareGl ? 1 : isMobile ? 1.25 : 1.25,
      enableDust: false,
      enableRimLight: false,
    };
  }
  if (effectiveQuality === "high") {
    return {
      effectiveQuality: "high",
      dprCap: isMobile ? 1.65 : 1.6,
      enableDust: !isMobile,
      enableRimLight: true,
    };
  }
  return {
    effectiveQuality: "ultra",
    dprCap: isMobile ? 2.0 : 2.0,
    enableDust: true,
    enableRimLight: true,
  };
}

/**
 * Rolling Frame-Time & Adaptive Quality Controller (§4.3):
 * - Measures real FPS, average frame time, P95 frame time, and dropped frames (> 34ms).
 * - In `auto` mode, dynamically steps quality down/up with a 4-second hysteresis cooldown
 *   so visual quality never flickers.
 */
export class AdaptiveQualityController {
  private mode: QualityMode;
  private effectiveQuality: EffectiveQuality;
  private readonly isMobile: boolean;
  private readonly isSoftwareGl: boolean;

  private readonly samples = new Float32Array(60);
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
    return this.isMobile ? "high" : "high";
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
   * Records a rendered frame delta (ms). Returns updated QualityProfile if Auto mode changed tier.
   */
  recordFrame(deltaMs: number, nowMs: number): QualityProfile | null {
    const clamped = Math.max(4, Math.min(250, deltaMs));
    this.samples[this.sampleIdx] = clamped;
    this.sampleIdx = (this.sampleIdx + 1) % this.samples.length;
    if (this.sampleCount < this.samples.length) this.sampleCount += 1;
    if (clamped > 34) this.droppedFrames += 1;

    if (this.mode !== "auto" || this.isSoftwareGl) return null;
    if (this.sampleCount < 30 || nowMs - this.lastAdjustAt < 4000) return null;

    const { p95FrameTimeMs } = this.getMetrics();
    let next: EffectiveQuality = this.effectiveQuality;

    if (p95FrameTimeMs > 30) {
      if (this.effectiveQuality === "ultra") next = "high";
      else if (this.effectiveQuality === "high") next = "performance";
    } else if (p95FrameTimeMs < 18.5 && !this.isMobile) {
      if (this.effectiveQuality === "performance") next = "high";
      else if (this.effectiveQuality === "high") next = "ultra";
    } else if (p95FrameTimeMs < 20 && this.isMobile && this.effectiveQuality === "performance") {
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
    if (this.sampleCount === 0) {
      return {
        fps: 60,
        frameTimeMs: 16.7,
        p95FrameTimeMs: 16.7,
        droppedFrames: this.droppedFrames,
      };
    }
    let sum = 0;
    const sorted: number[] = [];
    for (let i = 0; i < this.sampleCount; i += 1) {
      const v = this.samples[i];
      sum += v;
      sorted.push(v);
    }
    sorted.sort((a, b) => a - b);
    const avg = sum / this.sampleCount;
    const p95Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
    const p95 = sorted[p95Idx];
    const fps = avg > 0 ? Math.min(120, Math.round(1000 / avg)) : 60;
    return {
      fps,
      frameTimeMs: Number(avg.toFixed(1)),
      p95FrameTimeMs: Number(p95.toFixed(1)),
      droppedFrames: this.droppedFrames,
    };
  }
}
