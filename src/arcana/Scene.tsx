import * as T from "three";
import { useRef, useEffect, useState, useMemo } from "react";
import type { Draw } from "./engine";
import { cards } from "./cards";
import {
  clamp01,
  computeDeckChoreography,
  dampAngle,
  dampScalar,
  easeInOutCubic,
  easeOutCubic,
  resetMotionOffset,
  type MotionOffset,
} from "./three/cardAnimations";
import { AdaptiveQualityController } from "./three/qualityController";
import { CardTextureManager } from "./three/textureManager";
import {
  getPerfHost,
  mapPhaseToAnimationState,
  type QualityMode,
  type WebGLStatus,
} from "./three/types";

type Props = {
  revealed?: number[];
  spread?: string;
  phase: string;
  deck: Draw[];
  picked: Draw[];
  shown: number;
  piles: number;
  act: (id: number) => void;
  light: boolean;
  qualityMode?: QualityMode;
  inspect?: boolean;
};

type Pose = {
  x: number;
  y: number;
  w: number;
  a: number;
  b: number;
  z: number;
  f: boolean;
  id: number;
  active: boolean;
  isPicked: boolean;
};

type TimelineKind = "none" | "move" | "fan" | "pick" | "flip";

interface CardRuntimeState {
  initialized: boolean;
  visible: boolean;
  curX: number;
  curY: number;
  curZ: number;
  curScale: number;
  curRx: number;
  curRy: number;
  curRz: number;
  // Live projected screen coords for accurate hit-testing during motion (§8)
  screenX: number;
  screenY: number;
  screenW: number;
  screenRotZ: number;
  // Last layout target for change detection (never restart unchanged cards!)
  lastTargetX: number;
  lastTargetY: number;
  lastTargetZ: number;
  lastTargetW: number;
  lastTargetA: number;
  lastTargetF: boolean;
  // Unified timeline transition (§5)
  tlKind: TimelineKind;
  tlStartMs: number;
  tlDelayMs: number;
  tlDurationMs: number;
  fromX: number;
  fromY: number;
  fromZ: number;
  fromScale: number;
  fromRx: number;
  fromRy: number;
  fromRz: number;
  // Pool slot index (-1 when rendered by InstancedMesh)
  poolSlot: number;
}

interface PoolNode {
  group: T.Group;
  face: T.Mesh;
  cardId: number;
}

const DECK_CAPACITY = cards.length; // 78
const INTERACTIVE_POOL_SIZE = 16; // Supports up to 10-card Celtic Cross + hover + drag + margin
const FLIP_DURATION_MS = 540;
const PICK_DURATION_MS = 460;
const MOVE_DURATION_MS = 380;
const FAN_DURATION_MS = 460;
const DRAG_THRESHOLD_PX = 10;

const LENS_FOV: Record<string, number> = {
  home: 44,
  shuffle: 38,
  riffle: 38,
  over: 38,
  cut: 39,
  gather: 38,
  fan: 47,
  flip: 36,
  read: 39,
  inspect: 30,
};

/**
 * Computes half bounding-box extents of a rotated card (width = w, height = w * 1.82)
 * so no card ever clips past viewport margins (§8).
 */
function rotatedCardHalfExtents(w: number, angleRad: number): [number, number] {
  const hw = w * 0.5;
  const hh = w * 0.91;
  const c = Math.abs(Math.cos(angleRad));
  const s = Math.abs(Math.sin(angleRad));
  return [hw * c + hh * s, hw * s + hh * c];
}

export function layout(p: Props, W: number, H: number): Pose[] {
  const { phase, deck, picked, shown, piles } = p;
  if (!W || !H) return [];
  const small = W < 700;
  const compactPhone = W <= 400;
  const landscapeShort = H < 500 && W > H;
  const headerSafe = small ? 64 : landscapeShort ? 56 : 84;
  const bottomSafe = small ? 76 : landscapeShort ? 44 : 52;
  const sidePad = compactPhone ? 16 : small ? 18 : 26;
  const poses: Pose[] = [];

  function addClamped(
    d: Draw | undefined,
    x: number,
    y: number,
    w: number,
    a = 0,
    b = 0,
    z = 0,
    f = false,
    active = true,
    isPicked = false,
    clampToViewport = false,
  ) {
    if (!d) return;
    let cx = x;
    let cy = y;
    if (clampToViewport) {
      const [halfBx, halfBy] = rotatedCardHalfExtents(w, a);
      const minX = sidePad + halfBx;
      const maxX = Math.max(minX, W - sidePad - halfBx);
      const minY = headerSafe + halfBy;
      const maxY = Math.max(minY, H - bottomSafe - halfBy);
      cx = Math.max(minX, Math.min(maxX, cx));
      cy = Math.max(minY, Math.min(maxY, cy));
    }
    poses.push({ id: d.id, x: cx, y: cy, w, a, b, z, f, active, isPicked });
  }

  const home = phase === "home";
  const fan = phase === "fan";
  const reading = phase === "read";
  const flip = phase === "flip";

  if (p.inspect) {
    addClamped(
      picked[0],
      W / 2,
      H / 2,
      Math.min(W * 0.68, H * 0.45),
      picked[0]?.rev ? Math.PI : 0,
      0,
      0,
      true,
      true,
      true,
      true,
    );
    return poses;
  }

  if (home) {
    let size = Math.min(W * 0.122, H * 0.155, 146);
    if (small) size = Math.min(W * 0.21, H * 0.13, 90);
    if (landscapeShort) size = Math.min(H * 0.155, W * 0.085, 74);
    const baseY = landscapeShort
      ? H * 0.845
      : small
        ? H * 0.785
        : H * 0.755;
    [-1, 1, 0].forEach((k, i) =>
      addClamped(
        deck[i],
        W / 2 + k * size * (landscapeShort ? 0.96 : 0.88),
        baseY + Math.abs(k) * size * 0.11,
        size,
        k * (landscapeShort ? 0.22 : 0.28),
        0.09,
        i * 4,
        false,
        true,
        false,
        false,
      ),
    );
  } else if (fan) {
    const count = small ? 4 : landscapeShort ? 3 : 2;
    const cols = Math.ceil(deck.length / count);
    const w = small
      ? Math.max(38, Math.min(W * (compactPhone ? 0.12 : 0.114), H * 0.07))
      : Math.min(W * 0.084, H * 0.14, 110);
    const maxAngle = small ? 0.44 : 0.58;
    const [edgeHalfX] = rotatedCardHalfExtents(w, maxAngle * 0.5);
    const usableHalfSpan = Math.max(40, W / 2 - sidePad - edgeHalfX);
    const xSpanPx = Math.min(W * (small ? 0.41 : 0.39), usableHalfSpan);
    const topBase = small ? 0.435 : landscapeShort ? 0.42 : 0.47;
    const rowStep = small ? 0.105 : landscapeShort ? 0.165 : 0.226;
    deck.forEach((d, i) => {
      const row = Math.floor(i / cols);
      const t = (i % cols) / (cols - 1 || 1) - 0.5;
      addClamped(
        d,
        W * 0.5 + t * 2 * xSpanPx,
        H * (topBase + row * rowStep + t * t * (small ? 0.17 : 0.25)),
        w,
        t * maxAngle,
        0.14,
        (i % cols) * w * 0.026 + row * w * 0.95,
      );
    });
  } else if (!reading && !flip) {
    const n = phase === "cut" ? piles : 1;
    const usableW = Math.max(120, W - sidePad * 2);
    const w = Math.min(
      H * (small ? 0.18 : landscapeShort ? 0.22 : 0.21),
      usableW / (n * 1.48 + 0.6),
      152,
    );
    const stackY = small ? H * 0.56 : H * 0.6;
    deck.forEach((d, i) => {
      if (i % 3) return;
      const j = Math.floor((i * n) / deck.length);
      const l = i % Math.ceil(deck.length / n);
      addClamped(
        d,
        W / 2 + (j - (n - 1) / 2) * w * (small ? 1.34 : 1.5),
        stackY - l * 0.28,
        w,
        0,
        0.5,
        i * w * 0.0055,
        false,
        true,
        false,
        true,
      );
    });
  }

  if (picked.length) {
    const n = picked.length;
    const cols = Math.min(n, small ? (n === 4 ? 2 : 3) : 5);
    const rows = Math.ceil(n / cols);
    const usableW = Math.max(120, (reading && !small ? W * 0.52 : W) - sidePad * 2);
    const maxWByCols = usableW / Math.max(1, cols * 1.18);
    const maxWByRows = (H * (fan ? 0.075 : reading && small ? 0.165 : 0.275)) / rows;
    const w = Math.max(34, Math.min(maxWByCols, maxWByRows, 166));
    const stepX = Math.min(w * 1.18, cols > 1 ? (usableW - w) / (cols - 1) : w * 1.18);

    picked.forEach((d, i) => {
      const row = Math.floor(i / cols);
      const rowCount = Math.min(n - row * cols, cols);
      const x = ((i % cols) - (rowCount - 1) / 2) * stepX;
      const isRevealed = p.revealed ? p.revealed.includes(d.id) : i < shown;

      if (p.spread === "Celtic Cross" && !small && !fan && n === 10) {
        const [u, v] = [
          [0, 0],
          [0, 0],
          [0, 1],
          [-1, 0],
          [0, -1],
          [1, 0],
          [2, 1.5],
          [2, 0.5],
          [2, -0.5],
          [2, -1.5],
        ][i];
        const cw = Math.min(H * 0.076, W * 0.058);
        addClamped(
          d,
          W * (reading ? 0.295 : 0.5) + (u - 0.5) * cw * 1.9,
          H * 0.51 + v * cw * 2,
          cw,
          (i === 1 ? Math.PI / 2 : 0) + (d.rev && isRevealed ? Math.PI : 0),
          0,
          i * 2.5,
          isRevealed,
          true,
          true,
          true,
        );
        return;
      }

      const centerX = reading && !small ? W * 0.304 : W * 0.5;
      const centerY = fan
        ? H * 0.285
        : reading && small
          ? Math.max(headerSafe + w * 0.96, H * 0.245)
          : H * 0.51;

      addClamped(
        d,
        centerX + x,
        centerY + (row - (rows - 1) / 2) * w * 1.9,
        w,
        isRevealed && d.rev ? Math.PI : 0,
        0,
        4 + i * 2,
        isRevealed,
        !fan,
        true,
        true,
      );
    });
  }

  return poses;
}

export function dropAllowed(
  phase: string,
  moved: boolean,
  x: number,
  y: number,
  w: number,
  h: number,
): boolean {
  if (x < 0 || x > w || y < 0 || y > h) return false;
  if (!moved) return true;
  return (
    phase === "fan" &&
    Math.abs(x - w / 2) <= w * 0.26 &&
    Math.abs(y - h * 0.285) <= h * 0.11
  );
}

function triggerHaptic(ms = 10) {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(ms);
    }
  } catch {
    // ignore unsupported haptic errors
  }
}

function createCardState(): CardRuntimeState {
  return {
    initialized: false,
    visible: false,
    curX: 0,
    curY: 0,
    curZ: 0,
    curScale: 1,
    curRx: 0,
    curRy: 0,
    curRz: 0,
    screenX: 0,
    screenY: 0,
    screenW: 0,
    screenRotZ: 0,
    lastTargetX: 0,
    lastTargetY: 0,
    lastTargetZ: 0,
    lastTargetW: 0,
    lastTargetA: 0,
    lastTargetF: false,
    tlKind: "none",
    tlStartMs: 0,
    tlDelayMs: 0,
    tlDurationMs: 0,
    fromX: 0,
    fromY: 0,
    fromZ: 0,
    fromScale: 1,
    fromRx: 0,
    fromRy: 0,
    fromRz: 0,
    poolSlot: -1,
  };
}

export function Scene(p: Props) {
  const flatDrag = useRef<{ x: number; y: number; id: number; pointerId: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const state = useRef(p);
  const wakeRef = useRef<(() => void) | null>(null);
  const [fail, setFail] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [size, setSize] = useState<[number, number]>([0, 0]);
  const sizeRef = useRef<[number, number]>([0, 0]);
  state.current = p;

  // Wake the render-on-demand loop ONLY when layout/visual props change (zero idle RAF spin!)
  useEffect(() => {
    wakeRef.current?.();
  }, [
    p.phase,
    p.deck,
    p.picked,
    p.revealed,
    p.shown,
    p.spread,
    p.piles,
    p.qualityMode,
    p.inspect,
  ]);

  useEffect(() => {
    const cancel = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        flatDrag.current = null;
        box.current?.classList.remove("aiming");
      }
    };
    window.addEventListener("keydown", cancel);
    return () => window.removeEventListener("keydown", cancel);
  }, []);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const syncSize = () => {
      const nextW = el.clientWidth;
      const nextH = el.clientHeight;
      if (nextW !== sizeRef.current[0] || nextH !== sizeRef.current[1]) {
        sizeRef.current = [nextW, nextH];
        setSize([nextW, nextH]);
        wakeRef.current?.();
      }
    };
    syncSize();
    const obs = new ResizeObserver(syncSize);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Update telemetry when explicitly in compatibility / light mode
  useEffect(() => {
    if (!p.light && !fail) return;
    const perfHost = getPerfHost();
    const status: WebGLStatus = p.light ? "compatibility_user" : "compatibility_no_webgl";
    perfHost.__ARCANA_PERF__ = {
      webglActive: false,
      webglStatus: status,
      isSoftwareGl: false,
      roomInitMs: 0,
      renderedFrames: 0,
      fps: 60,
      frameTimeMs: 16.7,
      p95FrameTimeMs: 16.7,
      lastDeltaMs: 0,
      droppedFrames: 0,
      drawCalls: 0,
      triangles: 0,
      instancedCards: 0,
      pooledCards: 0,
      longTasks: 0,
      textureCount: 0,
      texturesLoaded: 0,
      texturesFailed: 0,
      placeholdersActive: 0,
      avgTextureLoadMs: 0,
      resolution: `${sizeRef.current[0]}x${sizeRef.current[1]}`,
      dpr: typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1,
      animationState: mapPhaseToAnimationState(p.phase, p.inspect),
      qualityMode: p.qualityMode ?? "auto",
      effectiveQuality: "performance",
      updatedAt: Date.now(),
    };
  }, [p.light, fail, p.phase, p.inspect, p.qualityMode]);

  useEffect(() => {
    if (p.light || fail) return;
    const el = box.current;
    if (!el) return;

    const initStartedAt = performance.now();
    const isMobile = window.innerWidth < 768 || navigator.maxTouchPoints > 0;
    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: T.WebGLRenderer;
    let isSoftwareGl = false;
    let maxAnisotropy = 4;

    try {
      renderer = new T.WebGLRenderer({
        antialias: !isMobile,
        alpha: true,
        powerPreference: isMobile ? "default" : "high-performance",
        stencil: false,
        depth: true,
      });
      const gl = renderer.getContext();
      if (!gl) throw new Error("NO_WEBGL_CONTEXT");
      const dbg = gl.getExtension("WEBGL_debug_renderer_info");
      if (dbg) {
        const rendererStr = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "");
        isSoftwareGl = /SwiftShader|llvmpipe|Software|Basic Render/i.test(rendererStr);
      }
      maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    } catch {
      setFail(true);
      return;
    }

    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;

    const qualityCtrl = new AdaptiveQualityController({
      mode: state.current.qualityMode ?? "auto",
      isMobile,
      isSoftwareGl,
    });
    let qualityProfile = qualityCtrl.getProfile();
    let webglStatus: WebGLStatus = isSoftwareGl ? "software_gl" : "active";

    let W = 0;
    let H = 0;
    let dpr = 1;
    let alive = true;
    let rafId = 0;
    let renderedFrames = 0;
    let lostContextFlag = false;
    let contextLostTimer: ReturnType<typeof setTimeout> | null = null;
    let longTasks = 0;

    // Optional Long Task observer (> 50ms main-thread blocks)
    let longTaskObs: PerformanceObserver | null = null;
    try {
      if (typeof PerformanceObserver !== "undefined") {
        longTaskObs = new PerformanceObserver((list) => {
          longTasks += list.getEntries().length;
        });
        longTaskObs.observe({ entryTypes: ["longtask"] });
      }
    } catch {
      longTaskObs = null;
    }

    const scene = new T.Scene();
    const cam = new T.PerspectiveCamera(45, 1, 50, 5000);
    el.appendChild(renderer.domElement);

    // Refined Mystic Luxury lighting (Obsidian + Champagne Gold)
    const hemi = new T.HemisphereLight(0xfff5ec, 0x3b2a58, 1.65);
    scene.add(hemi);

    const keyLight = new T.DirectionalLight(0xffe7bd, 2.05);
    keyLight.position.set(-2.2, 4.2, 6.5);
    scene.add(keyLight);

    const rimLight = new T.DirectionalLight(0xd9bd83, 0.72);
    rimLight.position.set(3.4, -1.8, 3.8);
    rimLight.visible = qualityProfile.enableRimLight;
    scene.add(rimLight);

    // Shared rounded card geometry with baked local Z-offsets so InstancedMesh & Pool share identical matrices!
    const shape = new T.Shape();
    const sx = 0.5;
    const sy = 0.91;
    const sb = 0.048;
    shape.moveTo(-sx + sb, -sy);
    shape.lineTo(sx - sb, -sy);
    shape.quadraticCurveTo(sx, -sy, sx, -sy + sb);
    shape.lineTo(sx, sy - sb);
    shape.quadraticCurveTo(sx, sy, sx - sb, sy);
    shape.lineTo(-sx + sb, sy);
    shape.quadraticCurveTo(-sx, sy, -sx, sy - sb);
    shape.lineTo(-sx, -sy + sb);
    shape.quadraticCurveTo(-sx, -sy, -sx + sb, -sy);

    const faceGeo = new T.ShapeGeometry(shape, 5);
    const uvAttr = faceGeo.attributes.uv;
    for (let i = 0; i < uvAttr.count; i += 1) {
      uvAttr.setXY(i, uvAttr.getX(i) + 0.5, uvAttr.getY(i) / 1.82 + 0.5);
    }

    const backGeo = faceGeo.clone();
    backGeo.translate(0, 0, 0.0085);

    const frontGeo = faceGeo.clone();
    frontGeo.rotateY(Math.PI);
    frontGeo.translate(0, 0, -0.0085);

    const edgeGeo = new T.ExtrudeGeometry(shape, {
      depth: 0.012,
      bevelEnabled: false,
      curveSegments: 5,
    });
    edgeGeo.translate(0, 0, -0.006);

    let forceRenderFrames = 0;
    const wakeLoop = () => {
      if (!alive || rafId !== 0 || document.hidden || lostContextFlag) return;
      rafId = requestAnimationFrame(loop);
    };
    const wakeForTextureUpdate = () => {
      // Guarantee at least 3 frames after any async texture upload so WebGL presents real artwork cleanly
      forceRenderFrames = Math.max(forceRenderFrames, 3);
      wakeLoop();
    };
    wakeRef.current = wakeLoop;

    const texMgr = new CardTextureManager({
      isMobile,
      quality: qualityProfile.effectiveQuality,
      maxAnisotropy,
      onDirty: wakeForTextureUpdate,
    });

    // GPU Instancing for all face-down deck cards (78 cards = 2 draw calls instead of 234!) (§3)
    const instancedEdges = new T.InstancedMesh(edgeGeo, texMgr.edgeMaterial, DECK_CAPACITY);
    const instancedBacks = new T.InstancedMesh(backGeo, texMgr.backMaterial, DECK_CAPACITY);
    instancedEdges.instanceMatrix.setUsage(T.DynamicDrawUsage);
    instancedBacks.instanceMatrix.setUsage(T.DynamicDrawUsage);
    instancedEdges.frustumCulled = false;
    instancedBacks.frustumCulled = false;

    const zeroMatrix = new T.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < DECK_CAPACITY; i += 1) {
      instancedEdges.setMatrixAt(i, zeroMatrix);
      instancedBacks.setMatrixAt(i, zeroMatrix);
    }
    instancedEdges.instanceMatrix.needsUpdate = true;
    instancedBacks.instanceMatrix.needsUpdate = true;
    scene.add(instancedEdges);
    scene.add(instancedBacks);

    // Reusable Object Pool for interactive / flipping / revealed cards (§3)
    const pool: PoolNode[] = [];
    for (let i = 0; i < INTERACTIVE_POOL_SIZE; i += 1) {
      const group = new T.Group();
      const body = new T.Mesh(edgeGeo, texMgr.edgeMaterial);
      const rear = new T.Mesh(backGeo, texMgr.backMaterial);
      const face = new T.Mesh(frontGeo, texMgr.backMaterial);
      group.add(body, rear, face);
      group.visible = false;
      scene.add(group);
      pool.push({ group, face, cardId: -1 });
    }

    // Subtle champagne dust motes (active ONLY on HOME in High/Ultra — never keeps static pages spinning!)
    const dustCount = 24;
    const dustPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i += 1) {
      dustPositions[i * 3] = (Math.random() - 0.5) * 900;
      dustPositions[i * 3 + 1] = (Math.random() - 0.5) * 520;
      dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 180;
    }
    const dustGeo = new T.BufferGeometry();
    dustGeo.setAttribute("position", new T.BufferAttribute(dustPositions, 3));
    const dustMat = new T.PointsMaterial({
      color: 0xe6cb92,
      size: 2.2,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    const dustPoints = new T.Points(dustGeo, dustMat);
    dustPoints.visible = false;
    scene.add(dustPoints);

    // Shader & Material Prewarm (§6) — compile once at init to prevent first-flip stutter
    try {
      pool[0].group.position.set(0, 0, -2500);
      pool[0].group.visible = true;
      renderer.compile(scene, cam);
      pool[0].group.visible = false;
    } catch {
      // non-fatal on restricted WebGL contexts
    }

    // Pre-allocated per-card runtime state & O(1) lookup tables (ZERO per-frame allocations!)
    const cardStates: CardRuntimeState[] = new Array(DECK_CAPACITY);
    const poseById: (Pose | undefined)[] = new Array(DECK_CAPACITY);
    for (let i = 0; i < DECK_CAPACITY; i += 1) {
      cardStates[i] = createCardState();
      poseById[i] = undefined;
    }

    // Direct reference-based layout invalidation (ZERO buildLayoutSignature strings in RAF!)
    let prevPhase = "";
    let prevDeck: Draw[] | null = null;
    let prevPicked: Draw[] | null = null;
    let prevRevealed: number[] | undefined = undefined;
    let prevShown = -1;
    let prevSpread: string | undefined = undefined;
    let prevPiles = -1;
    let prevInspect: boolean | undefined = undefined;
    let prevLayoutW = 0;
    let prevLayoutH = 0;

    let lastFrameNow = 0;
    let phaseStartedAt = performance.now();
    let poses: Pose[] = [];
    let hover = -1;
    let hoverRelX = 0;
    let hoverRelY = 0;
    let drag = -1;
    let activePointerId = -1;
    let dx = 0;
    let dy = 0;
    let yaw = 0;
    let downX = 0;
    let downY = 0;
    let lastPickAt = 0;
    let layoutForceDirty = true;

    const prevPickedIds = new Set<number>();
    const prevRevealedIds = new Set<number>();
    const pinnedSet = new Set<number>();
    const inUseFrontSet = new Set<number>();
    const preloadList: number[] = [];

    // Reusable scratch math objects (ZERO GC churn inside RAF!)
    const scratchPos = new T.Vector3();
    const scratchScale = new T.Vector3();
    const scratchEuler = new T.Euler(0, 0, 0, "ZXY");
    const scratchQuat = new T.Quaternion();
    const scratchMat = new T.Matrix4();
    const scratchOffset: MotionOffset = {
      ox: 0,
      oy: 0,
      oz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      scaleMul: 1,
      active: false,
    };

    const roomInitMs = Math.round(performance.now() - initStartedAt);
    const perfHost = getPerfHost();

    function acquirePoolSlot(cardId: number): PoolNode | null {
      const st = cardStates[cardId];
      if (st.poolSlot >= 0) {
        return pool[st.poolSlot];
      }
      for (let i = 0; i < INTERACTIVE_POOL_SIZE; i += 1) {
        if (pool[i].cardId === -1) {
          pool[i].cardId = cardId;
          st.poolSlot = i;
          return pool[i];
        }
      }
      return null;
    }

    function releasePoolSlot(cardId: number) {
      const st = cardStates[cardId];
      if (st.poolSlot >= 0) {
        const slot = pool[st.poolSlot];
        slot.group.visible = false;
        slot.cardId = -1;
        st.poolSlot = -1;
      }
    }

    function applyRendererSize(nextW: number, nextH: number) {
      if (!nextW || !nextH) return;
      W = nextW;
      H = nextH;
      dpr = Math.min(window.devicePixelRatio || 1, qualityProfile.dprCap);
      renderer.setPixelRatio(dpr);
      renderer.setSize(W, H, false);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      cam.aspect = W / H;
      cam.position.z = H / 2 / Math.tan((cam.fov * Math.PI) / 360);
      cam.far = Math.max(5000, cam.position.z * 2.5);
      cam.updateProjectionMatrix();
      layoutForceDirty = true;
      wakeLoop();
    }

    function applyQualityProfile(nextProfile: typeof qualityProfile) {
      qualityProfile = nextProfile;
      texMgr.setQuality(nextProfile.effectiveQuality);
      rimLight.visible = nextProfile.enableRimLight;
      if (W > 0 && H > 0) {
        applyRendererSize(W, H);
      }
      wakeLoop();
    }

    // WebGL Context Loss & Restoration
    const onContextLost = (e: Event) => {
      e.preventDefault();
      lostContextFlag = true;
      webglStatus = "context_lost";
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      setContextLost(true);
      if (contextLostTimer) clearTimeout(contextLostTimer);
      contextLostTimer = setTimeout(() => {
        if (lostContextFlag && alive) {
          setFail(true);
        }
      }, 5000);
    };

    const onContextRestored = () => {
      if (contextLostTimer) {
        clearTimeout(contextLostTimer);
        contextLostTimer = null;
      }
      lostContextFlag = false;
      webglStatus = "context_restored";
      setContextLost(false);
      texMgr.markAllNeedsUpdate();
      lastFrameNow = 0;
      wakeLoop();
    };

    renderer.domElement.addEventListener("webglcontextlost", onContextLost, false);
    renderer.domElement.addEventListener("webglcontextrestored", onContextRestored, false);

    // Completely stop RAF when hidden; cleanly reset clock & wake on return (§4)
    const onVisibilityChange = () => {
      if (document.hidden) {
        if (rafId !== 0) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        lastFrameNow = 0;
        wakeLoop();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    // ResizeObserver updates W/H without DOM reads inside RAF loop
    const canvasResizeObs = new ResizeObserver(() => {
      const nw = el.clientWidth;
      const nh = el.clientHeight;
      if (nw > 0 && nh > 0 && (nw !== W || nh !== H)) {
        applyRendererSize(nw, nh);
      }
    });
    canvasResizeObs.observe(el);
    if (el.clientWidth > 0 && el.clientHeight > 0) {
      applyRendererSize(el.clientWidth, el.clientHeight);
    }

    let lastPerfPublishAt = 0;

    function startCardTimeline(
      st: CardRuntimeState,
      kind: TimelineKind,
      now: number,
      durationMs: number,
      delayMs = 0,
    ) {
      st.tlKind = kind;
      st.tlStartMs = now;
      st.tlDelayMs = delayMs;
      st.tlDurationMs = durationMs;
      st.fromX = st.curX;
      st.fromY = st.curY;
      st.fromZ = st.curZ;
      st.fromScale = st.curScale;
      st.fromRx = st.curRx;
      st.fromRy = st.curRy;
      st.fromRz = st.curRz;
    }

    function syncLayoutIfChanged(curProps: Props, now: number): boolean {
      const changed =
        layoutForceDirty ||
        curProps.phase !== prevPhase ||
        curProps.deck !== prevDeck ||
        curProps.picked !== prevPicked ||
        curProps.revealed !== prevRevealed ||
        curProps.shown !== prevShown ||
        curProps.spread !== prevSpread ||
        curProps.piles !== prevPiles ||
        curProps.inspect !== prevInspect ||
        W !== prevLayoutW ||
        H !== prevLayoutH;

      if (!changed) return false;

      const phaseChanged = curProps.phase !== prevPhase;
      const prevPhaseSnapshot = prevPhase;

      prevPhase = curProps.phase;
      prevDeck = curProps.deck;
      prevPicked = curProps.picked;
      prevRevealed = curProps.revealed;
      prevShown = curProps.shown;
      prevSpread = curProps.spread;
      prevPiles = curProps.piles;
      prevInspect = curProps.inspect;
      prevLayoutW = W;
      prevLayoutH = H;
      layoutForceDirty = false;

      if (phaseChanged) {
        phaseStartedAt = now;
        hover = -1;
        drag = -1;
        activePointerId = -1;
        dx = 0;
        dy = 0;
      }

      poses = layout(curProps, W, H);

      // Refresh O(1) poseById table
      for (let i = 0; i < DECK_CAPACITY; i += 1) {
        poseById[i] = undefined;
      }
      for (let i = 0; i < poses.length; i += 1) {
        poseById[poses[i].id] = poses[i];
      }

      // Preload picked card fronts BEFORE flip so textures decode off-main-thread
      pinnedSet.clear();
      preloadList.length = 0;
      for (let i = 0; i < curProps.picked.length; i += 1) {
        const d = curProps.picked[i];
        pinnedSet.add(d.id);
        preloadList.push(d.id);
      }
      if (curProps.picked.length === 0) {
        prevPickedIds.clear();
        prevRevealedIds.clear();
      }
      texMgr.setPinnedCards(pinnedSet);
      if (preloadList.length > 0) {
        texMgr.preloadFronts(preloadList);
      }

      // Update visibility & trigger per-card timelines ONLY for cards whose target actually changed (§5)
      const totalPoses = poses.length;
      for (let i = 0; i < DECK_CAPACITY; i += 1) {
        const st = cardStates[i];
        const pose = poseById[i];
        if (!pose) {
          if (st.visible) {
            st.visible = false;
            st.tlKind = "none";
            releasePoolSlot(i);
            instancedEdges.setMatrixAt(i, zeroMatrix);
            instancedBacks.setMatrixAt(i, zeroMatrix);
          }
        }
      }

      const enteringFan = phaseChanged && curProps.phase === "fan";
      const camZ = cam.position.z || 1000;

      for (let i = 0; i < totalPoses; i += 1) {
        const pose = poses[i];
        const st = cardStates[pose.id];
        st.visible = true;

        const isNewlyPicked = pose.isPicked && !prevPickedIds.has(pose.id);
        const isNewlyRevealed = pose.f && !prevRevealedIds.has(pose.id);
        if (isNewlyPicked) {
          prevPickedIds.add(pose.id);
          lastPickAt = now;
        }
        if (isNewlyRevealed) {
          prevRevealedIds.add(pose.id);
          texMgr.getOrLoadFrontMaterial(pose.id, true);
        }

        const targetChanged =
          Math.abs(pose.x - st.lastTargetX) > 0.5 ||
          Math.abs(pose.y - st.lastTargetY) > 0.5 ||
          Math.abs(pose.z - st.lastTargetZ) > 0.5 ||
          Math.abs(pose.w - st.lastTargetW) > 0.5 ||
          Math.abs(pose.a - st.lastTargetA) > 0.002 ||
          pose.f !== st.lastTargetF;

        st.lastTargetX = pose.x;
        st.lastTargetY = pose.y;
        st.lastTargetZ = pose.z;
        st.lastTargetW = pose.w;
        st.lastTargetA = pose.a;
        st.lastTargetF = pose.f;

        if (!st.initialized) {
          const k = Math.max(0.2, 1 - pose.z / camZ);
          st.curX = (pose.x - W / 2) * k;
          st.curY = (H / 2 - pose.y) * k;
          st.curZ = pose.z;
          st.curScale = pose.w * k;
          st.curRx = pose.b;
          st.curRy = pose.f ? Math.PI : 0;
          st.curRz = -pose.a;
          st.screenX = pose.x;
          st.screenY = pose.y;
          st.screenW = pose.w;
          st.screenRotZ = pose.a;
          st.initialized = true;
          // Gentle spread-out when entering fan for the first time
          if (enteringFan && !pose.isPicked && !reduceMotion) {
            const normIdx = i / Math.max(1, totalPoses - 1);
            const distFromCenter = Math.abs(normIdx - 0.5) * 2;
            st.curX = 0;
            st.curY = -H * 0.1;
            st.curZ = -18;
            st.curScale = pose.w * 0.85;
            startCardTimeline(st, "fan", now, FAN_DURATION_MS, distFromCenter * 220);
          }
          continue;
        }

        if (reduceMotion) {
          st.tlKind = "none";
          continue;
        }

        if (isNewlyRevealed) {
          // Deterministic 180-deg Y-axis flip timeline (§5)
          startCardTimeline(st, "flip", now, FLIP_DURATION_MS, 0);
        } else if (isNewlyPicked) {
          // Continuous parabolic flight from exact dragged or fan position (§5)
          startCardTimeline(st, "pick", now, PICK_DURATION_MS, 0);
        } else if (enteringFan && !pose.isPicked) {
          const normIdx = i / Math.max(1, totalPoses - 1);
          const distFromCenter = Math.abs(normIdx - 0.5) * 2;
          startCardTimeline(st, "fan", now, FAN_DURATION_MS, distFromCenter * 220);
        } else if (
          targetChanged &&
          prevPhaseSnapshot !== "" &&
          st.tlKind !== "flip" &&
          st.tlKind !== "pick"
        ) {
          startCardTimeline(st, "move", now, MOVE_DURATION_MS, 0);
        }
      }

      instancedEdges.instanceMatrix.needsUpdate = true;
      instancedBacks.instanceMatrix.needsUpdate = true;
      return true;
    }

    function loop(now: number) {
      rafId = 0;
      if (!alive || document.hidden || lostContextFlag) return;

      if (!W || !H) {
        const nw = sizeRef.current[0];
        const nh = sizeRef.current[1];
        if (!nw || !nh) return;
        applyRendererSize(nw, nh);
      }

      const curProps = state.current;

      // Sync manual quality mode changes
      const requestedMode = curProps.qualityMode ?? "auto";
      if (requestedMode !== qualityCtrl.getMode()) {
        applyQualityProfile(qualityCtrl.setMode(requestedMode));
      }

      syncLayoutIfChanged(curProps, now);

      // Measure REAL unclamped frame interval separately from clamped simulation dt (§4)
      const rawFrameMs = lastFrameNow === 0 ? 16.67 : now - lastFrameNow;
      lastFrameNow = now;
      const simDtSec = Math.max(0.004, Math.min(0.05, rawFrameMs / 1000));

      let needsNextFrame = false;
      if (forceRenderFrames > 0) {
        forceRenderFrames -= 1;
        if (forceRenderFrames > 0) needsNextFrame = true;
      }

      // Camera FOV transition — ONLY call updateProjectionMatrix() when FOV actually changes (§4)
      if (drag === -1) {
        const targetFov =
          curProps.phase === "fan"
            ? W < 700
              ? 50
              : 47
            : (LENS_FOV[curProps.phase] ?? 38);
        const nextFov = dampScalar(cam.fov, targetFov, 7.5, simDtSec, reduceMotion, 0.01);
        if (Math.abs(nextFov - cam.fov) > 0.001) {
          cam.fov = nextFov;
          cam.position.z = H / 2 / Math.tan((cam.fov * Math.PI) / 360);
          cam.far = Math.max(5000, cam.position.z * 2.5);
          cam.updateProjectionMatrix();
          needsNextFrame = true;
        }
      }

      const animState = mapPhaseToAnimationState(
        curProps.phase,
        curProps.inspect,
        now - lastPickAt < PICK_DURATION_MS,
      );

      // Subtle champagne dust ONLY on HOME in High/Ultra — never keeps static reading/fan spinning!
      const showDust = qualityProfile.enableDust && !reduceMotion && animState === "HOME";
      dustPoints.visible = showDust;
      if (showDust) {
        dustPoints.rotation.y = now * 0.000035;
        dustPoints.rotation.x = Math.sin(now * 0.00018) * 0.03;
        needsNextFrame = true;
      }

      const elapsedSec = (now - phaseStartedAt) / 1000;
      const totalPoses = poses.length;
      const hoveredPose = hover >= 0 ? poseById[hover] : undefined;
      const camZ = cam.position.z;

      let instancedCount = 0;
      let pooledCount = 0;
      let instancesModified = false;
      inUseFrontSet.clear();

      for (let i = 0; i < totalPoses; i += 1) {
        const t = poses[i];
        const st = cardStates[t.id];
        const held = drag === t.id;
        const isHovered = hover === t.id || held;

        // Deck-level choreography (HOME, RIFFLE, OVERHAND, CUT) — zero allocations
        computeDeckChoreography(
          animState,
          elapsedSec,
          i,
          totalPoses,
          t.w,
          t.isPicked,
          reduceMotion,
          scratchOffset,
        );
        if (scratchOffset.active) needsNextFrame = true;

        // Subtle neighbor parting on desktop hover in Fan spread (O(1) lookup via poseById!)
        let neighborShiftX = 0;
        if (
          hoveredPose &&
          !isHovered &&
          curProps.phase === "fan" &&
          !t.isPicked &&
          !reduceMotion &&
          Math.abs(hoveredPose.y - t.y) < t.w * 0.9
        ) {
          const diffX = t.x - hoveredPose.x;
          if (Math.abs(diffX) < t.w * 2.1 && Math.abs(diffX) > 1) {
            neighborShiftX = Math.sign(diffX) * Math.min(12, t.w * 0.16);
          }
        }

        const hoverLiftZ =
          isHovered && !curProps.inspect ? Math.min(t.w * 1.95, H * 0.24) : 0;
        const baseTargetZ = t.z + scratchOffset.oz + hoverLiftZ;
        const k = Math.max(0.2, 1 - baseTargetZ / camZ);

        const baseTargetX =
          (t.x - W / 2 + scratchOffset.ox + neighborShiftX + (held ? dx : 0)) * k;
        const baseTargetY =
          (H / 2 -
            t.y +
            scratchOffset.oy +
            (held ? -dy : isHovered && !curProps.inspect ? 16 : 0)) *
          k;
        const baseTargetScale =
          t.w * k * scratchOffset.scaleMul * (isHovered && !curProps.inspect ? 1.06 : 1);

        const hoverTiltX =
          isHovered && !held && !curProps.inspect && !reduceMotion ? hoverRelY * 0.14 : 0;
        const hoverTiltY =
          isHovered && !held && !curProps.inspect && !reduceMotion ? hoverRelX * 0.18 : 0;

        const baseTargetRx = t.b + scratchOffset.rx + hoverTiltX;
        const baseTargetRy = (t.f ? Math.PI : 0) + yaw + scratchOffset.ry + hoverTiltY;
        const baseTargetRz = -t.a + scratchOffset.rz;

        if (held) {
          // Instant 1:1 pointer tracking during drag (zero sluggish damping lag §5)
          st.tlKind = "none";
          st.curX = baseTargetX;
          st.curY = baseTargetY;
          st.curZ = dampScalar(st.curZ, baseTargetZ, 26, simDtSec, reduceMotion, 0.2);
          st.curScale = dampScalar(st.curScale, baseTargetScale, 24, simDtSec, reduceMotion, 0.1);
          st.curRx = dampAngle(st.curRx, baseTargetRx, 20, simDtSec, reduceMotion);
          st.curRy = dampAngle(st.curRy, baseTargetRy, 20, simDtSec, reduceMotion);
          st.curRz = dampAngle(st.curRz, baseTargetRz, 20, simDtSec, reduceMotion);
          needsNextFrame = true;
        } else if (st.tlKind !== "none" && !reduceMotion) {
          // Unified per-card Timeline Engine (§5)
          const rawElapsed = now - st.tlStartMs - st.tlDelayMs;
          if (rawElapsed <= 0) {
            // Waiting for stagger delay — hold at from*
            st.curX = st.fromX;
            st.curY = st.fromY;
            st.curZ = st.fromZ;
            st.curScale = st.fromScale;
            st.curRx = st.fromRx;
            st.curRy = st.fromRy;
            st.curRz = st.fromRz;
            needsNextFrame = true;
          } else {
            const rawU = clamp01(rawElapsed / st.tlDurationMs);
            const eased =
              st.tlKind === "fan" ? easeOutCubic(rawU) : easeInOutCubic(rawU);

            let arcY = 0;
            let arcZ = 0;
            let arcRx = 0;
            let arcScale = 1;

            if (st.tlKind === "pick") {
              const arc = Math.sin(rawU * Math.PI);
              arcY = arc * 32;
              arcZ = arc * Math.min(t.w * 1.1, 105);
              arcRx = arc * 0.14;
              arcScale = 1 + arc * 0.055;
            } else if (st.tlKind === "flip") {
              const lift = Math.sin(rawU * Math.PI);
              arcY = lift * 18;
              arcZ = lift * Math.min(t.w * 1.32, 125);
              arcRx = lift * 0.11;
              arcScale = 1 + lift * 0.07;
            }

            st.curX = st.fromX + (baseTargetX - st.fromX) * eased;
            st.curY = st.fromY + (baseTargetY - st.fromY) * eased + arcY;
            st.curZ = st.fromZ + (baseTargetZ - st.fromZ) * eased + arcZ;
            st.curScale =
              (st.fromScale + (baseTargetScale - st.fromScale) * eased) * arcScale;
            st.curRx = st.fromRx + (baseTargetRx - st.fromRx) * eased + arcRx;
            // Deterministic 180-deg Y-axis flip (never ambiguous quaternion slerp!)
            st.curRy = st.fromRy + (baseTargetRy - st.fromRy) * eased;
            st.curRz = st.fromRz + (baseTargetRz - st.fromRz) * eased;

            if (rawU >= 1) {
              // Exact snap to target pose at completion (§5)
              st.curX = baseTargetX;
              st.curY = baseTargetY;
              st.curZ = baseTargetZ;
              st.curScale = baseTargetScale;
              st.curRx = baseTargetRx;
              st.curRy = baseTargetRy;
              st.curRz = baseTargetRz;
              st.tlKind = "none";
            } else {
              needsNextFrame = true;
            }
          }
        } else {
          // Smooth spring damping for hover, neighbor parting, & deck choreography settle
          const nx = dampScalar(st.curX, baseTargetX, 13.5, simDtSec, reduceMotion, 0.08);
          const ny = dampScalar(st.curY, baseTargetY, 13.5, simDtSec, reduceMotion, 0.08);
          const nz = dampScalar(st.curZ, baseTargetZ, 13.5, simDtSec, reduceMotion, 0.08);
          const ns = dampScalar(st.curScale, baseTargetScale, 14, simDtSec, reduceMotion, 0.06);
          const nrx = dampAngle(st.curRx, baseTargetRx, 14, simDtSec, reduceMotion, 0.0015);
          const nry = dampAngle(st.curRy, baseTargetRy, 14, simDtSec, reduceMotion, 0.0015);
          const nrz = dampAngle(st.curRz, baseTargetRz, 14, simDtSec, reduceMotion, 0.0015);

          if (
            nx !== st.curX ||
            ny !== st.curY ||
            nz !== st.curZ ||
            ns !== st.curScale ||
            nrx !== st.curRx ||
            nry !== st.curRy ||
            nrz !== st.curRz
          ) {
            st.curX = nx;
            st.curY = ny;
            st.curZ = nz;
            st.curScale = ns;
            st.curRx = nrx;
            st.curRy = nry;
            st.curRz = nrz;
            if (
              nx !== baseTargetX ||
              ny !== baseTargetY ||
              nz !== baseTargetZ ||
              ns !== baseTargetScale ||
              nrx !== baseTargetRx ||
              nry !== baseTargetRy ||
              nrz !== baseTargetRz
            ) {
              needsNextFrame = true;
            }
          }
        }

        // Update live projected screen coordinates for accurate hit-testing (§8)
        const invK = 1 / Math.max(0.2, 1 - st.curZ / camZ);
        st.screenX = st.curX * invK + W * 0.5;
        st.screenY = H * 0.5 - st.curY * invK;
        st.screenW = st.curScale * invK;
        st.screenRotZ = -st.curRz;

        // Decide whether this card needs an individual pooled mesh or renders via GPU Instancing (§3)
        const needsPool =
          t.f ||
          st.tlKind === "flip" ||
          held ||
          isHovered ||
          Boolean(curProps.inspect);

        scratchEuler.set(st.curRx, st.curRy, st.curRz, "ZXY");
        scratchQuat.setFromEuler(scratchEuler);

        if (needsPool) {
          const slot = acquirePoolSlot(t.id);
          if (slot) {
            // Hide in InstancedMesh so there is never double rendering
            instancedEdges.setMatrixAt(t.id, zeroMatrix);
            instancedBacks.setMatrixAt(t.id, zeroMatrix);
            instancesModified = true;

            slot.group.visible = true;
            slot.group.position.set(st.curX, st.curY, st.curZ);
            slot.group.scale.setScalar(st.curScale);
            slot.group.quaternion.copy(scratchQuat);

            if (t.f || st.tlKind === "flip") {
              const frontMat = texMgr.getOrLoadFrontMaterial(t.id, true);
              if (slot.face.material !== frontMat) {
                slot.face.material = frontMat;
              }
              inUseFrontSet.add(t.id);
              if (!texMgr.isFrontLoaded(t.id)) {
                // Keep texture upload responsive until the real WebP finishes loading
                inUseFrontSet.add(t.id);
              }
            } else if (slot.face.material !== texMgr.backMaterial) {
              slot.face.material = texMgr.backMaterial;
            }
            pooledCount += 1;
            continue;
          }
        }

        // Release pool slot if previously promoted and render cleanly via GPU InstancedMesh!
        if (st.poolSlot >= 0) {
          releasePoolSlot(t.id);
        }
        scratchPos.set(st.curX, st.curY, st.curZ);
        scratchScale.setScalar(st.curScale);
        scratchMat.compose(scratchPos, scratchQuat, scratchScale);
        instancedEdges.setMatrixAt(t.id, scratchMat);
        instancedBacks.setMatrixAt(t.id, scratchMat);
        instancesModified = true;
        instancedCount += 1;
      }

      texMgr.setInUseCards(inUseFrontSet);

      if (instancesModified) {
        instancedEdges.instanceMatrix.needsUpdate = true;
        instancedBacks.instanceMatrix.needsUpdate = true;
      }

      renderer.render(scene, cam);
      renderedFrames += 1;

      const isActiveTransition =
        animState === "RIFFLE" ||
        animState === "OVERHAND" ||
        animState === "FLIP" ||
        animState === "PICK";

      const updatedProfile = qualityCtrl.recordFrame(
        rawFrameMs,
        now,
        !isActiveTransition,
      );
      if (updatedProfile) {
        applyQualityProfile(updatedProfile);
      }

      if (now - lastPerfPublishAt >= 200 || renderedFrames <= 5 || !needsNextFrame) {
        lastPerfPublishAt = now;
        const qMetrics = qualityCtrl.getMetrics();
        const texStats = texMgr.getStats();
        perfHost.__ARCANA_PERF__ = {
          webglActive: true,
          webglStatus,
          isSoftwareGl,
          roomInitMs,
          renderedFrames,
          fps: qMetrics.fps,
          frameTimeMs: qMetrics.frameTimeMs,
          p95FrameTimeMs: qMetrics.p95FrameTimeMs,
          lastDeltaMs: Math.round(rawFrameMs),
          droppedFrames: qMetrics.droppedFrames,
          drawCalls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          instancedCards: instancedCount,
          pooledCards: pooledCount,
          longTasks,
          textureCount: renderer.info.memory.textures,
          texturesLoaded: texStats.loadedCount,
          texturesFailed: texStats.failedCount,
          placeholdersActive: texStats.activePlaceholders,
          avgTextureLoadMs: texStats.avgLoadMs,
          resolution: `${Math.round(W * dpr)}x${Math.round(H * dpr)}`,
          dpr: Number(dpr.toFixed(2)),
          animationState: animState,
          qualityMode: qualityCtrl.getMode(),
          effectiveQuality: qualityProfile.effectiveQuality,
          updatedAt: Date.now(),
        };
      }

      // True Render-on-Demand (§4): only schedule next RAF if scene is actively animating!
      if (needsNextFrame) {
        rafId = requestAnimationFrame(loop);
      } else {
        lastFrameNow = 0;
      }
    }

    // Live rotated-bounding-box hit test against ACTUAL current rendered pose (§8)
    const hitCard = (e: PointerEvent): { id: number; relX: number; relY: number } => {
      const rect = el.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      for (let i = poses.length - 1; i >= 0; i -= 1) {
        const t = poses[i];
        if (!t.active) continue;
        const st = cardStates[t.id];
        const cx = st.initialized ? st.screenX : t.x;
        const cy = st.initialized ? st.screenY : t.y;
        const cw = st.initialized && st.screenW > 1 ? st.screenW : t.w;
        const ca = st.initialized ? st.screenRotZ : t.a;
        const vx = px - cx;
        const vy = py - cy;
        const cosA = Math.cos(-ca);
        const sinA = Math.sin(-ca);
        const localX = vx * cosA - vy * sinA;
        const localY = vx * sinA + vy * cosA;
        const halfW = cw * 0.52;
        const halfH = cw * 0.92;
        if (Math.abs(localX) <= halfW && Math.abs(localY) <= halfH) {
          return {
            id: t.id,
            relX: Math.max(-1, Math.min(1, localX / halfW)),
            relY: Math.max(-1, Math.min(1, localY / halfH)),
          };
        }
      }
      return { id: -1, relX: 0, relY: 0 };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (drag !== -1) {
        if (e.pointerId !== activePointerId) return;
        if (state.current.inspect) {
          yaw = (e.clientX - downX) * 0.018;
        } else {
          dx = e.clientX - downX;
          dy = e.clientY - downY;
        }
        wakeLoop();
        return;
      }

      if (e.pointerType === "touch") return;

      const hit = hitCard(e);
      if (
        hover !== hit.id ||
        (hit.id >= 0 &&
          (Math.abs(hoverRelX - hit.relX) > 0.08 || Math.abs(hoverRelY - hit.relY) > 0.08))
      ) {
        hover = hit.id;
        hoverRelX = hit.relX;
        hoverRelY = hit.relY;
        el.style.cursor = hit.id >= 0 ? "grab" : "default";
        wakeLoop();
      }
    };

    const onPointerLeave = () => {
      if (drag === -1 && hover !== -1) {
        hover = -1;
        hoverRelX = 0;
        hoverRelY = 0;
        el.style.cursor = "default";
        wakeLoop();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!e.isPrimary || (e.pointerType === "mouse" && e.button !== 0) || drag >= 0) return;
      const hit = hitCard(e);
      if (hit.id < 0) return;
      drag = hit.id;
      activePointerId = e.pointerId;
      downX = e.clientX;
      downY = e.clientY;
      dx = 0;
      dy = 0;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // ignore synthetic events
      }
      if (state.current.phase === "fan") el.classList.add("aiming");
      wakeLoop();
    };

    const onPointerUpOrCancel = (e: PointerEvent) => {
      if (!e.isPrimary || (activePointerId !== -1 && e.pointerId !== activePointerId)) return;
      const rect = el.getBoundingClientRect();
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY) > DRAG_THRESHOLD_PX;
      const ok = dropAllowed(
        state.current.phase,
        moved,
        e.clientX - rect.left,
        e.clientY - rect.top,
        W,
        H,
      );
      el.classList.remove("aiming");
      const id = drag;
      drag = -1;
      activePointerId = -1;
      if (e.pointerType === "touch") hover = -1;
      dx = 0;
      dy = 0;

      if (ok && id >= 0 && !state.current.inspect && e.type === "pointerup") {
        // Keep current dragged world position intact so pick timeline flies continuously from here (§5)!
        if (e.pointerType === "touch") triggerHaptic(10);
        state.current.act(id);
      }
      wakeLoop();
    };

    const onEscape = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || drag < 0) return;
      drag = -1;
      hover = -1;
      activePointerId = -1;
      dx = 0;
      dy = 0;
      el.classList.remove("aiming");
      wakeLoop();
    };

    window.addEventListener("keydown", onEscape);
    el.addEventListener("pointermove", onPointerMove);
    el.addEventListener("pointerleave", onPointerLeave);
    el.addEventListener("pointerdown", onPointerDown);
    el.addEventListener("pointerup", onPointerUpOrCancel);
    el.addEventListener("pointercancel", onPointerUpOrCancel);

    wakeLoop();

    return () => {
      alive = false;
      wakeRef.current = null;
      if (contextLostTimer) clearTimeout(contextLostTimer);
      if (rafId !== 0) cancelAnimationFrame(rafId);
      if (longTaskObs) longTaskObs.disconnect();
      canvasResizeObs.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("keydown", onEscape);
      el.removeEventListener("pointermove", onPointerMove);
      el.removeEventListener("pointerleave", onPointerLeave);
      el.removeEventListener("pointerdown", onPointerDown);
      el.removeEventListener("pointerup", onPointerUpOrCancel);
      el.removeEventListener("pointercancel", onPointerUpOrCancel);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored);
      renderer.domElement.remove();
      instancedEdges.dispose();
      instancedBacks.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      faceGeo.dispose();
      backGeo.dispose();
      frontGeo.dispose();
      edgeGeo.dispose();
      texMgr.dispose();
      renderer.dispose();
    };
  }, [p.light, fail]);

  const isCompatibilityMode = p.light || fail || contextLost;
  const accessiblePoses = useMemo(
    () => layout(p, size[0], size[1]),
    [p.phase, p.deck, p.picked, p.revealed, p.shown, p.spread, p.piles, p.inspect, size[0], size[1]],
  );

  return (
    <div className="scene" ref={box}>
      {accessiblePoses.map((t, i) => (
        <button
          disabled={!t.active}
          key={t.id}
          aria-label={t.f ? cards[t.id].name : "Lá úp " + (i + 1)}
          className={"hit " + (isCompatibilityMode ? "flat" : "")}
          style={{
            left: t.x,
            top: t.y,
            width: t.w,
            height: t.w * 1.82,
            transform: "translate(-50%,-50%) rotate(" + t.a + "rad)",
            backgroundImage: isCompatibilityMode
              ? "url(" + (t.f ? cards[t.id].image : "/back.png") + ")"
              : "",
          }}
          onPointerDown={(e) => {
            if (
              !e.isPrimary ||
              (e.pointerType === "mouse" && e.button !== 0) ||
              !isCompatibilityMode
            ) {
              return;
            }
            flatDrag.current = {
              x: e.clientX,
              y: e.clientY,
              id: t.id,
              pointerId: e.pointerId,
            };
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            if (p.phase === "fan") box.current?.classList.add("aiming");
          }}
          onPointerCancel={() => {
            flatDrag.current = null;
            box.current?.classList.remove("aiming");
          }}
          onPointerUp={(e) => {
            if (!e.isPrimary || !isCompatibilityMode) return;
            const d = flatDrag.current;
            flatDrag.current = null;
            box.current?.classList.remove("aiming");
            if (!d || d.id !== t.id || d.pointerId !== e.pointerId) return;
            const rect = box.current?.getBoundingClientRect();
            const relX = rect ? e.clientX - rect.left : e.clientX;
            const relY = rect ? e.clientY - rect.top : e.clientY;
            if (
              dropAllowed(
                p.phase,
                Math.hypot(e.clientX - d.x, e.clientY - d.y) > DRAG_THRESHOLD_PX,
                relX,
                relY,
                size[0],
                size[1],
              )
            ) {
              if (e.pointerType === "touch") triggerHaptic(10);
              p.act(t.id);
            }
          }}
          onClick={(e) => {
            if (!e.detail) p.act(t.id);
          }}
        />
      ))}
    </div>
  );
}
