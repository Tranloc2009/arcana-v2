import * as T from "three";
import { useRef, useEffect, useState } from "react";
import type { Draw } from "./engine";
import { cards } from "./cards";
import {
  computeCardChoreography,
  dampValue,
  easeInOutCubic,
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

const FLIP_DURATION_MS = 560;
const PICK_DURATION_MS = 460;
const DRAG_THRESHOLD_PX = 10;

export function layout(p: Props, W: number, H: number): Pose[] {
  const { phase, deck, picked, shown, piles } = p;
  if (!W || !H) return [];
  const small = W < 700;
  const compactPhone = W <= 400;
  const landscapeShort = H < 520 && W > H;
  const poses: Pose[] = [];

  function add(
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
  ) {
    if (!d) return;
    poses.push({ id: d.id, x, y, w, a, b, z, f, active, isPicked });
  }

  const home = phase === "home";
  const fan = phase === "fan";
  const reading = phase === "read";
  const flip = phase === "flip";

  if (p.inspect) {
    add(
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
    );
    return poses;
  }

  if (home) {
    let size = Math.min(W * 0.122, H * 0.155, 146);
    if (small) size = Math.min(W * 0.215, H * 0.132, 92);
    if (landscapeShort) size = Math.min(H * 0.21, 96);
    const baseY = small ? H * 0.775 : H * 0.75;
    [-1, 1, 0].forEach((k, i) =>
      add(
        deck[i],
        W / 2 + k * size * 0.88,
        baseY + Math.abs(k) * size * 0.12,
        size,
        k * 0.28,
        0.09,
        i * 4,
      ),
    );
  } else if (fan) {
    const count = small ? 4 : landscapeShort ? 3 : 2;
    const cols = Math.ceil(deck.length / count);
    const w = small
      ? Math.max(40, Math.min(W * (compactPhone ? 0.126 : 0.118), H * 0.072))
      : Math.min(W * 0.086, H * 0.142, 112);
    const xSpan = small ? 0.82 : 0.78;
    const topBase = small ? 0.43 : landscapeShort ? 0.41 : 0.47;
    const rowStep = small ? 0.106 : landscapeShort ? 0.165 : 0.228;
    deck.forEach((d, i) => {
      const row = Math.floor(i / cols);
      const t = (i % cols) / (cols - 1 || 1) - 0.5;
      add(
        d,
        W * (0.5 + t * xSpan),
        H * (topBase + row * rowStep + t * t * (small ? 0.18 : 0.26)),
        w,
        t * (small ? 0.48 : 0.62),
        0.14,
        (i % cols) * w * 0.026 + row * w * 0.95,
      );
    });
  } else if (!reading && !flip) {
    const n = phase === "cut" ? piles : 1;
    const w = Math.min(H * (small ? 0.185 : 0.21), W / (n * 1.58 + 0.9), 156);
    const stackY = small ? H * 0.56 : H * 0.6;
    deck.forEach((d, i) => {
      if (i % 3) return;
      const j = Math.floor((i * n) / deck.length);
      const l = i % Math.ceil(deck.length / n);
      add(
        d,
        W / 2 + (j - (n - 1) / 2) * w * (small ? 1.38 : 1.54),
        stackY - l * 0.28,
        w,
        0,
        0.5,
        i * w * 0.0055,
        false,
        true,
      );
    });
  }

  if (picked.length) {
    const n = picked.length;
    const cols = Math.min(n, small ? (n === 4 ? 2 : 3) : 5);
    const rows = Math.ceil(n / cols);
    const w = Math.min(
      (W * (reading && !small ? 0.5 : 0.86)) / cols / 1.22,
      (H * (fan ? 0.075 : reading && small ? 0.175 : 0.285)) / rows,
      168,
    );
    picked.forEach((d, i) => {
      const row = Math.floor(i / cols);
      const rowCount = Math.min(n - row * cols, cols);
      const x = ((i % cols) - (rowCount - 1) / 2) * w * 1.2;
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
        const cw = Math.min(H * 0.078, W * 0.06);
        add(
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
        );
        return;
      }

      add(
        d,
        W * (reading && !small ? 0.304 : 0.5) + x,
        H * (fan ? 0.285 : reading && small ? 0.255 : 0.51) +
          (row - (rows - 1) / 2) * w * 1.92,
        w,
        isRevealed && d.rev ? Math.PI : 0,
        0,
        4 + i * 2,
        isRevealed,
        !fan,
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

function buildLayoutSignature(p: Props, W: number, H: number): string {
  const pickedSig = p.picked.map((d) => `${d.id}:${d.rev ? 1 : 0}`).join(",");
  const revSig = p.revealed ? p.revealed.join(",") : String(p.shown);
  return `${p.phase}|${p.spread ?? ""}|${p.piles}|${p.inspect ? 1 : 0}|${p.deck.length}|${p.deck[0]?.id ?? -1}|${pickedSig}|${revSig}|${W}x${H}`;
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

export function Scene(p: Props) {
  const flatDrag = useRef<{ x: number; y: number; id: number; pointerId: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const state = useRef(p);
  const [fail, setFail] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [size, setSize] = useState<[number, number]>([0, 0]);
  const sizeRef = useRef<[number, number]>([0, 0]);
  state.current = p;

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
      textureCount: 0,
      texturesLoaded: 0,
      texturesFailed: 0,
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
    let dirty = true;
    let alive = true;
    let frame = 0;
    let renderedFrames = 0;
    let lostContextFlag = false;
    let contextLostTimer: ReturnType<typeof setTimeout> | null = null;

    const scene = new T.Scene();
    const cam = new T.PerspectiveCamera(45, 1, 1, 5000);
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

    // Shared rounded card geometry & extruded champagne edge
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

    const faceGeo = new T.ShapeGeometry(shape, 6);
    const uvAttr = faceGeo.attributes.uv;
    for (let i = 0; i < uvAttr.count; i += 1) {
      uvAttr.setXY(i, uvAttr.getX(i) + 0.5, uvAttr.getY(i) / 1.82 + 0.5);
    }

    const edgeGeo = new T.ExtrudeGeometry(shape, {
      depth: 0.012,
      bevelEnabled: false,
      curveSegments: 6,
    });

    const texMgr = new CardTextureManager({
      isMobile,
      quality: qualityProfile.effectiveQuality,
      maxAnisotropy,
      onDirty: () => {
        dirty = true;
      },
    });

    // Optional ultra-subtle champagne dust motes (ONLY on High/Ultra desktop, zero neon!)
    const dustCount = 26;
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
      opacity: 0.24,
      depthWrite: false,
    });
    const dustPoints = new T.Points(dustGeo, dustMat);
    dustPoints.visible = qualityProfile.enableDust && !reduceMotion;
    scene.add(dustPoints);

    // Pre-allocated 78 card scene nodes (reused across every phase — NEVER rebuilt!)
    const nodes = cards.map(() => {
      const o = new T.Group();
      const body = new T.Mesh(edgeGeo, texMgr.edgeMaterial);
      const rear = new T.Mesh(faceGeo, texMgr.backMaterial);
      const face = new T.Mesh(faceGeo, texMgr.backMaterial);
      body.position.z = -0.006;
      rear.position.z = 0.0065;
      face.rotation.y = Math.PI;
      face.position.z = -0.0065;
      o.add(body, rear, face);
      o.visible = false;
      scene.add(o);
      return { o, face, initialized: false };
    });

    // Animation & interaction state (zero allocations per frame!)
    let lastFrame = 0;
    let phaseStartedAt = performance.now();
    let lastPhase = "";
    let lastLayoutSig = "";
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
    const prevRevealedIds = new Set<number>();
    const prevPickedIds = new Set<number>();
    const flipStartById = new Map<number, number>();
    const pickStartById = new Map<number, number>();

    // Reusable scratch objects (ZERO GC churn inside RAF loop!)
    const scratchEuler = new T.Euler(0, 0, 0, "ZXY");
    const scratchQuat = new T.Quaternion();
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
      lastLayoutSig = "";
      dirty = true;
    }

    function applyQualityProfile(nextProfile: typeof qualityProfile) {
      qualityProfile = nextProfile;
      texMgr.setQuality(nextProfile.effectiveQuality);
      rimLight.visible = nextProfile.enableRimLight;
      dustPoints.visible = nextProfile.enableDust && !reduceMotion;
      if (W > 0 && H > 0) {
        applyRendererSize(W, H);
      }
      dirty = true;
    }

    // WebGL Context Loss & Restoration (§3.1)
    const onContextLost = (e: Event) => {
      e.preventDefault();
      lostContextFlag = true;
      webglStatus = "context_lost";
      setContextLost(true);
      if (contextLostTimer) clearTimeout(contextLostTimer);
      // If context does not restore within 5s, cleanly fall back to 2D compatibility keeping cards intact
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
      lastFrame = 0;
      dirty = true;
    };

    renderer.domElement.addEventListener("webglcontextlost", onContextLost, false);
    renderer.domElement.addEventListener("webglcontextrestored", onContextRestored, false);

    // Reset animation clock cleanly on tab visibility return (§4.1)
    const onVisibilityChange = () => {
      if (!document.hidden) {
        lastFrame = 0;
        dirty = true;
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    // ResizeObserver updates W/H without DOM reads inside RAF loop (§4.1)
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

    function loop(now: number) {
      if (!alive) return;
      frame = requestAnimationFrame(loop);
      if (document.hidden || lostContextFlag) return;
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

      // Only recompute layout when layout-affecting props or canvas size actually change (§4.1)
      const sig = buildLayoutSignature(curProps, W, H);
      if (sig !== lastLayoutSig) {
        if (lastPhase !== curProps.phase) {
          phaseStartedAt = now;
          lastPhase = curProps.phase;
          hover = -1;
          drag = -1;
          activePointerId = -1;
          dx = dy = 0;
        }
        lastLayoutSig = sig;
        poses = layout(curProps, W, H);

        // Preload picked card fronts BEFORE flip so textures never pop black (§3.2)
        const pinnedIds = new Set<number>();
        const pickedIdsToPreload: number[] = [];
        for (const d of curProps.picked) {
          pinnedIds.add(d.id);
          pickedIdsToPreload.push(d.id);
          if (!prevPickedIds.has(d.id)) {
            pickStartById.set(d.id, now);
            lastPickAt = now;
            prevPickedIds.add(d.id);
          }
        }
        if (curProps.picked.length === 0) {
          prevPickedIds.clear();
          prevRevealedIds.clear();
          pickStartById.clear();
          flipStartById.clear();
        }
        texMgr.setPinnedCards(pinnedIds);
        if (pickedIdsToPreload.length > 0) {
          texMgr.preloadFronts(pickedIdsToPreload);
        }

        for (let i = 0; i < nodes.length; i += 1) {
          nodes[i].o.visible = false;
        }
        for (let i = 0; i < poses.length; i += 1) {
          const pose = poses[i];
          const node = nodes[pose.id];
          node.o.visible = true;
          if (pose.f) {
            node.face.material = texMgr.getOrLoadFrontMaterial(pose.id, true);
            if (!prevRevealedIds.has(pose.id)) {
              flipStartById.set(pose.id, now);
              prevRevealedIds.add(pose.id);
            }
          }
        }
        dirty = true;
      }

      const animState = mapPhaseToAnimationState(
        curProps.phase,
        curProps.inspect,
        now - lastPickAt < PICK_DURATION_MS,
      );
      const hasAmbientMotion =
        !reduceMotion && (animState === "HOME" || dustPoints.visible);

      if (!dirty && !hasAmbientMotion) {
        lastFrame = 0;
        return;
      }

      // Real delta time with safe reset after idle/tab return (§4.1)
      const deltaMs =
        lastFrame === 0 ? 16.67 : Math.max(4, Math.min(50, now - lastFrame));
      lastFrame = now;
      const dtSec = deltaMs / 1000;
      dirty = false;

      // Smooth camera FOV transition decoupled from drag & React AI state (§5.9)
      if (drag === -1) {
        const lens: Record<string, number> = {
          home: 44,
          shuffle: 38,
          riffle: 38,
          over: 38,
          cut: 39,
          gather: 38,
          fan: W < 700 ? 50 : 47,
          flip: 36,
          read: 39,
          inspect: 30,
        };
        const targetFov = lens[curProps.phase] ?? 38;
        const fovStep = dampValue(cam.fov, targetFov, 7.5, dtSec, reduceMotion);
        if (fovStep.moving) dirty = true;
        cam.fov = fovStep.value;
        cam.position.z = H / 2 / Math.tan((cam.fov * Math.PI) / 360);
        cam.far = Math.max(5000, cam.position.z * 2.5);
        cam.updateProjectionMatrix();
      }

      // Gentle ambient dust drift on High/Ultra
      if (dustPoints.visible) {
        dustPoints.rotation.y = now * 0.000035;
        dustPoints.rotation.x = Math.sin(now * 0.00018) * 0.03;
      }

      const elapsedSec = (now - phaseStartedAt) / 1000;
      const totalPoses = poses.length;

      for (let i = 0; i < totalPoses; i += 1) {
        const t = poses[i];
        const node = nodes[t.id];
        const o = node.o;
        const held = drag === t.id;
        const isHovered = hover === t.id || held;

        // Flip & Pick progress trackers
        let flipProg = 1;
        const flipStart = flipStartById.get(t.id);
        if (flipStart !== undefined) {
          const rawF = (now - flipStart) / FLIP_DURATION_MS;
          if (rawF < 1) {
            flipProg = easeInOutCubic(rawF);
            dirty = true;
          } else {
            flipStartById.delete(t.id);
          }
        }

        let pickProg = 1;
        const pickStart = pickStartById.get(t.id);
        if (pickStart !== undefined) {
          const rawP = (now - pickStart) / PICK_DURATION_MS;
          if (rawP < 1) {
            pickProg = easeInOutCubic(rawP);
            dirty = true;
          } else {
            pickStartById.delete(t.id);
          }
        }

        computeCardChoreography({
          animState,
          elapsedSec,
          cardIndex: i,
          totalCards: totalPoses,
          cardWidth: t.w,
          isPicked: t.isPicked,
          isRevealed: t.f,
          flipProgress: flipProg,
          pickProgress: pickProg,
          reduceMotion,
          out: scratchOffset,
        });
        if (scratchOffset.active) dirty = true;

        // Neighbor subtle parting on desktop hover in Fan spread (§5.6)
        let neighborShiftX = 0;
        if (hover >= 0 && !isHovered && curProps.phase === "fan" && !t.isPicked && !reduceMotion) {
          const hoveredPose = poses.find((pItem) => pItem.id === hover);
          if (hoveredPose && Math.abs(hoveredPose.y - t.y) < t.w * 0.9) {
            const diffX = t.x - hoveredPose.x;
            if (Math.abs(diffX) < t.w * 2.1 && Math.abs(diffX) > 1) {
              neighborShiftX = Math.sign(diffX) * Math.min(12, t.w * 0.16);
            }
          }
        }

        const hoverLiftZ =
          isHovered && !curProps.inspect ? Math.min(t.w * 1.95, H * 0.24) : 0;
        const targetZ = t.z + scratchOffset.oz + hoverLiftZ;
        const k = Math.max(0.2, 1 - targetZ / cam.position.z);

        const targetX =
          (t.x - W / 2 + scratchOffset.ox + neighborShiftX + (held ? dx : 0)) * k;
        const targetY =
          (H / 2 - t.y + scratchOffset.oy + (held ? -dy : isHovered && !curProps.inspect ? 16 : 0)) *
          k;
        const targetScale =
          t.w * k * scratchOffset.scaleMul * (isHovered && !curProps.inspect ? 1.06 : 1);

        // Pointer-directed subtle hover tilt (§5.6)
        const hoverTiltX =
          isHovered && !held && !curProps.inspect && !reduceMotion ? hoverRelY * 0.14 : 0;
        const hoverTiltY =
          isHovered && !held && !curProps.inspect && !reduceMotion ? hoverRelX * 0.18 : 0;

        // Smooth 180-degree Y-axis flip rotation
        const targetRotY = (t.f ? Math.PI : 0) + yaw + scratchOffset.ry + hoverTiltY;
        const targetRotX = t.b + scratchOffset.rx + hoverTiltX;
        const targetRotZ = -t.a + scratchOffset.rz;

        scratchEuler.set(targetRotX, targetRotY, targetRotZ, "ZXY");
        scratchQuat.setFromEuler(scratchEuler);

        if (!node.initialized) {
          o.position.set(targetX, targetY, targetZ);
          o.scale.setScalar(targetScale);
          o.quaternion.copy(scratchQuat);
          node.initialized = true;
        } else {
          const lambdaPos = held ? 24 : 11.5;
          const sxStep = dampValue(o.position.x, targetX, lambdaPos, dtSec, reduceMotion);
          const syStep = dampValue(o.position.y, targetY, lambdaPos, dtSec, reduceMotion);
          const szStep = dampValue(o.position.z, targetZ, lambdaPos, dtSec, reduceMotion);
          const scStep = dampValue(o.scale.x, targetScale, 12.5, dtSec, reduceMotion);

          o.position.set(sxStep.value, syStep.value, szStep.value);
          o.scale.setScalar(scStep.value);

          if (reduceMotion) {
            o.quaternion.copy(scratchQuat);
          } else {
            const angleGap = o.quaternion.angleTo(scratchQuat);
            if (angleGap > 0.002) {
              const slerpAlpha = 1 - Math.exp(-(t.f && flipStart !== undefined ? 10.5 : 12.0) * dtSec);
              o.quaternion.slerp(scratchQuat, Math.min(1, slerpAlpha));
              dirty = true;
            } else {
              o.quaternion.copy(scratchQuat);
            }
          }

          if (sxStep.moving || syStep.moving || szStep.moving || scStep.moving) {
            dirty = true;
          }
        }
      }

      renderer.render(scene, cam);
      renderedFrames += 1;

      const updatedProfile = qualityCtrl.recordFrame(deltaMs, now);
      if (updatedProfile) {
        applyQualityProfile(updatedProfile);
      }

      if (now - lastPerfPublishAt >= 200 || renderedFrames <= 5) {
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
          lastDeltaMs: Math.round(deltaMs),
          droppedFrames: qMetrics.droppedFrames,
          drawCalls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          textureCount: renderer.info.memory.textures,
          texturesLoaded: texStats.loadedCount,
          texturesFailed: texStats.failedCount,
          avgTextureLoadMs: texStats.avgLoadMs,
          resolution: `${Math.round(W * dpr)}x${Math.round(H * dpr)}`,
          dpr: Number(dpr.toFixed(2)),
          animationState: animState,
          qualityMode: qualityCtrl.getMode(),
          effectiveQuality: qualityProfile.effectiveQuality,
          updatedAt: Date.now(),
        };
      }
    }

    // Accurate rotated-bounding-box hit test in canvas coordinates (§7)
    const hitCard = (e: PointerEvent): { id: number; relX: number; relY: number } => {
      const rect = el.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      for (let i = poses.length - 1; i >= 0; i -= 1) {
        const t = poses[i];
        if (!t.active) continue;
        const vx = px - t.x;
        const vy = py - t.y;
        const cosA = Math.cos(-t.a);
        const sinA = Math.sin(-t.a);
        const localX = vx * cosA - vy * sinA;
        const localY = vx * sinA + vy * cosA;
        const halfW = t.w * 0.52;
        const halfH = t.w * 0.92;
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
        dirty = true;
        return;
      }

      // Never trigger sticky hover on touchscreens (§5.6)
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
        dirty = true;
        el.style.cursor = hit.id >= 0 ? "grab" : "default";
      }
    };

    const onPointerLeave = () => {
      if (drag === -1 && hover !== -1) {
        hover = -1;
        hoverRelX = 0;
        hoverRelY = 0;
        el.style.cursor = "default";
        dirty = true;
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
        // ignore synthetic events without active pointer capture
      }
      if (state.current.phase === "fan") el.classList.add("aiming");
      dirty = true;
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
      dirty = true;

      if (ok && id >= 0 && !state.current.inspect && e.type === "pointerup") {
        if (e.pointerType === "touch") triggerHaptic(10);
        state.current.act(id);
      }
    };

    const onEscape = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || drag < 0) return;
      drag = -1;
      hover = -1;
      activePointerId = -1;
      dx = dy = 0;
      dirty = true;
      el.classList.remove("aiming");
    };

    window.addEventListener("keydown", onEscape);
    el.addEventListener("pointermove", onPointerMove);
    el.addEventListener("pointerleave", onPointerLeave);
    el.addEventListener("pointerdown", onPointerDown);
    el.addEventListener("pointerup", onPointerUpOrCancel);
    el.addEventListener("pointercancel", onPointerUpOrCancel);

    frame = requestAnimationFrame(loop);

    return () => {
      alive = false;
      if (contextLostTimer) clearTimeout(contextLostTimer);
      cancelAnimationFrame(frame);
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
      dustGeo.dispose();
      dustMat.dispose();
      faceGeo.dispose();
      edgeGeo.dispose();
      texMgr.dispose();
      renderer.dispose();
    };
  }, [p.light, fail]);

  const isCompatibilityMode = p.light || fail || contextLost;

  return (
    <div className="scene" ref={box}>
      {layout(p, size[0], size[1]).map((t, i) => (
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
            if (!e.isPrimary || (e.pointerType === "mouse" && e.button !== 0) || !isCompatibilityMode) {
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
            // Fixed canvas-relative coordinates for 2D compatibility mode (§7)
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
            // Keyboard activation only (prevents double-fire after pointerup §7)
            if (!e.detail) p.act(t.id);
          }}
        />
      ))}
    </div>
  );
}
