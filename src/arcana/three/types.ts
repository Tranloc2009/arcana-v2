export type QualityMode = "auto" | "performance" | "high" | "ultra";
export type EffectiveQuality = "performance" | "high" | "ultra";

export type AnimationState =
  | "HOME"
  | "SHUFFLE"
  | "RIFFLE"
  | "OVERHAND"
  | "CUT"
  | "GATHER"
  | "FAN"
  | "PICK"
  | "FLIP"
  | "READING"
  | "INSPECT";

export type WebGLStatus =
  | "active"
  | "compatibility_user"
  | "compatibility_no_webgl"
  | "context_lost"
  | "context_restored"
  | "software_gl";

export interface ArcanaPerfTelemetry {
  webglActive: boolean;
  webglStatus: WebGLStatus;
  isSoftwareGl: boolean;
  roomInitMs: number;
  renderedFrames: number;
  fps: number;
  frameTimeMs: number;
  p95FrameTimeMs: number;
  lastDeltaMs: number;
  droppedFrames: number;
  drawCalls: number;
  triangles: number;
  instancedCards: number;
  pooledCards: number;
  longTasks: number;
  textureCount: number;
  texturesLoaded: number;
  texturesFailed: number;
  placeholdersActive: number;
  avgTextureLoadMs: number;
  resolution: string;
  dpr: number;
  animationState: AnimationState;
  qualityMode: QualityMode;
  effectiveQuality: EffectiveQuality;
  updatedAt: number;
}

export function mapPhaseToAnimationState(
  phase: string,
  inspect?: boolean,
  justPicked?: boolean,
): AnimationState {
  if (inspect) return "INSPECT";
  switch (phase) {
    case "home":
      return "HOME";
    case "shuffle":
      return "SHUFFLE";
    case "riffle":
      return "RIFFLE";
    case "over":
      return "OVERHAND";
    case "cut":
      return "CUT";
    case "gather":
      return "GATHER";
    case "fan":
      return justPicked ? "PICK" : "FAN";
    case "flip":
      return "FLIP";
    case "read":
      return "READING";
    default:
      return "HOME";
  }
}

export function getPerfHost(): {
  __ARCANA_PERF__?: ArcanaPerfTelemetry;
  __ARCANA_TOGGLE_PERF__?: () => void;
} {
  return window as unknown as {
    __ARCANA_PERF__?: ArcanaPerfTelemetry;
    __ARCANA_TOGGLE_PERF__?: () => void;
  };
}
