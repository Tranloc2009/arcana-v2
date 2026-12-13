import * as T from "three";
import { useRef, useEffect, useState } from "react";
import type { Draw } from "./engine";
import { cards } from "./cards";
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
};
export function layout(p: Props, W: number, H: number) {
  const { phase, deck, picked, shown, piles } = p,
    small = W < 700,
    poses: Pose[] = [];
  function add(
    d: Draw,
    x: number,
    y: number,
    w: number,
    a = 0,
    b = 0,
    z = 0,
    f = false,
    active = true,
  ) {
    poses.push({ id: d.id, x, y, w, a, b, z, f, active });
  }
  const home = phase === "home",
    fan = phase === "fan",
    reading = phase === "read",
    flip = phase === "flip";
  if (p.inspect) {
    add(
      picked[0],
      W / 2,
      H / 2,
      Math.min(W * 0.72, H * 0.47),
      picked[0].rev ? Math.PI : 0,
      0,
      0,
      true,
    );
    return poses;
  }
  if (home) {
    let size = Math.min(W * 0.125, H * 0.16, 148);
    if (small) size = Math.min(W * 0.23, H * 0.139);
    [-1, 1, 0].forEach((k, i) =>
      add(
        deck[i],
        W / 2 + k * size * 0.87,
        H * 0.748 + Math.abs(k) * size * 0.12,
        size,
        k * 0.29,
        0.1,
        i * 3,
      ),
    );
  } else if (fan) {
    const count = small ? 4 : 2,
      cols = Math.ceil(deck.length / count),
      w = Math.min(W * (small ? 0.119 : 0.086), H * (small ? 0.072 : 0.144));
    deck.forEach((d, i) => {
      let row = Math.floor(i / cols),
        t = (i % cols) / (cols - 1 || 1) - 0.5;
      add(
        d,
        W * (0.5 + t * 0.8),
        H *
          ((small ? 0.422 : 0.48) +
            row * (small ? 0.111 : 0.235) +
            t * t * 0.3),
        w,
        t * 0.65,
        0.15,
        (i % cols) * w * 0.024 + row * w * 0.99,
      );
    });
  } else if (!reading && !flip) {
    const n = phase === "cut" ? piles : 1,
      w = Math.min(H * 0.21, W / (n * 1.6 + 1));
    deck.forEach((d, i) => {
      if (i % 3) return;
      let j = Math.floor((i * n) / deck.length),
        l = i % Math.ceil(deck.length / n);
      add(
        d,
        W / 2 + (j - (n - 1) / 2) * w * 1.55,
        H * 0.612 - l * 0.29,
        w,
        0,
        0.53,
        i * w * 0.005,
        false,
        true,
      );
    });
  }
  if (picked.length) {
    let n = picked.length,
      cols = Math.min(n, small ? 3 : 5),
      rows = Math.ceil(n / cols),
      w = Math.min(
        (W * (reading && !small ? 0.52 : 0.85)) / cols / 1.2,
        (H * (fan ? 0.076 : reading && small ? 0.19 : 0.29)) / rows,
      );
    picked.forEach((d, i) => {
      let row = Math.floor(i / cols),
        x = ((i % cols) - (Math.min(n - row * cols, cols) - 1) / 2) * w * 1.19;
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
        w = Math.min(H * 0.079, W * 0.062);
        add(
          d,
          W * (reading ? 0.295 : 0.5) + (u - 0.5) * w * 1.9,
          H * 0.51 + v * w * 2,
          w,
          (i === 1 ? Math.PI / 2 : 0) +
            (d.rev && p.revealed?.includes(d.id) ? Math.PI : 0),
          0,
          i * 2,
          p.revealed ? p.revealed.includes(d.id) : i < shown,
        );
        return;
      }
      add(
        d,
        W * (reading && !small ? 0.304 : 0.5) + x,
        H * (fan ? 0.3 : reading && small ? 0.27 : 0.515) +
          (row - (rows - 1) / 2) * w * 1.93,
        w,
        (p.revealed ? p.revealed.includes(d.id) : i < shown) && d.rev
          ? Math.PI
          : 0,
        0,
        2 + i,
        p.revealed ? p.revealed.includes(d.id) : i < shown,
        !fan,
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
) {
  if (x < 0 || x > w || y < 0 || y > h) return false;
  if (!moved) return true;
  return (
    phase === "fan" &&
    Math.abs(x - w / 2) <= w * 0.22 &&
    Math.abs(y - h * 0.29) <= h * 0.081
  );
}
export function Scene(p: Props) {
  const flatDrag = useRef<{ x: number; y: number; id: number } | null>(null);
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
  const box = useRef<HTMLDivElement>(null),
    state = useRef(p),
    [fail, setFail] = useState(false),
    [size, setSize] = useState([0, 0]);
  state.current = p;
  useEffect(() => {
    const el = box.current!,
      obs = new ResizeObserver(() =>
        setSize([el.clientWidth, el.clientHeight]),
      );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  useEffect(() => {
    if (p.light || fail) return;
    const initStartedAt = performance.now();
    let r: T.WebGLRenderer;
    let isSoftwareGl = false;
    try {
      r = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
      const gl = r.getContext();
      const dbg = gl.getExtension("WEBGL_debug_renderer_info");
      if (dbg) {
        const rendererStr = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "");
        isSoftwareGl = /SwiftShader|llvmpipe|Software|Basic Render/i.test(rendererStr);
      }
    } catch {
      setFail(true);
      return;
    }
    const perfTarget = window as unknown as {
      __ARCANA_PERF__?: {
        webglActive: boolean;
        isSoftwareGl: boolean;
        roomInitMs: number;
        renderedFrames: number;
        lastDeltaMs: number;
        texturesLoaded: number;
      };
    };
    perfTarget.__ARCANA_PERF__ = {
      webglActive: true,
      isSoftwareGl,
      roomInitMs: Math.round(performance.now() - initStartedAt),
      renderedFrames: 0,
      lastDeltaMs: 0,
      texturesLoaded: 0,
    };
    let el = box.current!,
      W = 0,
      H = 0,
      scene = new T.Scene(),
      cam = new T.PerspectiveCamera(45, 1, 1, 4000),
      frame = 0,
      dirty = true,
      alive = true;
    el.appendChild(r.domElement);
    scene.add(new T.HemisphereLight(0xfff6ff, 0xbca4ee, 1.85));
    let sun = new T.DirectionalLight(0xffefd3, 2.1);
    sun.position.set(-2, 4, 6);
    scene.add(sun);
    let shape = new T.Shape(),
      x = 0.5,
      y = 0.91,
      b = 0.046;
    shape.moveTo(-x + b, -y);
    shape.lineTo(x - b, -y);
    shape.quadraticCurveTo(x, -y, x, -y + b);
    shape.lineTo(x, y - b);
    shape.quadraticCurveTo(x, y, x - b, y);
    shape.lineTo(-x + b, y);
    shape.quadraticCurveTo(-x, y, -x, y - b);
    shape.lineTo(-x, -y + b);
    shape.quadraticCurveTo(-x, -y, -x + b, -y);
    let g = new T.ShapeGeometry(shape),
      uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, uv.getX(i) + 0.5, uv.getY(i) / 1.82 + 0.5);
    let edge = new T.ExtrudeGeometry(shape, {
        depth: 0.012,
        bevelEnabled: false,
      }),
      paper = new T.MeshStandardMaterial({ color: 0xc69a64, roughness: 0.75 }),
      loader = new T.TextureLoader();
    // Fine paper grain generated on the device. The same normals and finish are shared by all faces.
    const grain = new Uint8Array(128 * 128 * 4);
    let seed = 1973;
    for (let i = 0; i < grain.length; i += 4) {
      seed = (seed * 16807) % 2147483647;
      grain.set([105 + (seed % 46), 105 + ((seed >> 6) % 46), 252, 255], i);
    }
    const normal = new T.DataTexture(grain, 128, 128),
      finish = new T.DataTexture(grain, 128, 128);
    for (const texture of [normal, finish]) {
      texture.needsUpdate = true;
      texture.wrapS = texture.wrapT = T.RepeatWrapping;
      texture.repeat.set(2, 4);
    }
    function material(url: string) {
      let map = loader.load(url, () => {
        if (perfTarget.__ARCANA_PERF__) {
          perfTarget.__ARCANA_PERF__.texturesLoaded += 1;
        }
        dirty = true;
      });
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 4;
      return new T.MeshStandardMaterial({
        map,
        normalMap: normal,
        normalScale: new T.Vector2(0.18, 0.18),
        roughnessMap: finish,
        roughness: 1,
        metalness: 0.025,
      });
    }
    let back = material("/back.png"),
      fronts = new Map<number, T.MeshStandardMaterial>();
    let nodes = cards.map(() => {
      let o = new T.Group(),
        body = new T.Mesh(edge, paper),
        rear = new T.Mesh(g, back),
        face = new T.Mesh(g, back);
      body.position.z = -0.006;
      rear.position.z = 0.007;
      face.rotation.y = Math.PI;
      face.position.z = -0.007;
      o.add(body, rear, face);
      scene.add(o);
      return { o, face };
    });
    let lastFrame = 0,
      prev: Props | undefined,
      poses: Pose[] = [],
      hover = -1,
      drag = -1,
      start = 0,
      dx = 0,
      dy = 0,
      yaw = 0,
      downX = 0,
      downY = 0;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    function loop(now: number) {
      if (!alive) return;
      frame = requestAnimationFrame(loop);
      if (document.hidden) return;
      let p = state.current;
      if (W !== el.clientWidth || H !== el.clientHeight) {
        W = el.clientWidth;
        H = el.clientHeight;
        if (!W || !H) return;
        r.setPixelRatio(
          isSoftwareGl ? 1 : Math.min(devicePixelRatio, W < 700 ? 1.6 : 1.35),
        );
        r.setSize(W, H);
        cam.aspect = W / H;
        cam.position.z = H / 2 / Math.tan(Math.PI / 8);
        cam.updateProjectionMatrix();
        prev = undefined;
      }
      if (prev !== p) {
        if (prev?.phase !== p.phase) {
          start = now;
          hover = -1;
          drag = -1;
          dx = dy = 0;
        }
        prev = p;
        poses = layout(p, W, H);
        nodes.forEach((n) => (n.o.visible = false));
        for (let pose of poses) {
          const { o, face } = nodes[pose.id];
          o.visible = true;
          if (pose.f && !fronts.has(pose.id)) {
            face.material = material(cards[pose.id].image);
            fronts.set(pose.id, face.material);
          }
        }
        dirty = true;
      }
      if (!dirty) return;
      dirty = false;
      const delta = Math.min(80, now - lastFrame);
      lastFrame = now;
      const mix = (a: number, b: number) => {
        if (reduce || Math.abs(a - b) < 0.001) return b;
        dirty = true;
        return a + (b - a) * (1 - Math.exp(-delta / 82));
      };
      if (drag === -1) {
        const lens: Record<string, number> = {
          home: 45,
          shuffle: 38,
          cut: 39,
          fan: 49,
          flip: 36,
          read: 40,
          inspect: 30,
        };
        cam.fov = mix(cam.fov, lens[p.phase] || 38);
        cam.position.z = H / 2 / Math.tan((cam.fov * Math.PI) / 360);
        cam.far = Math.max(4000, cam.position.z * 2);
        cam.updateProjectionMatrix();
      }
      for (let t of poses) {
        let o = nodes[t.id].o,
          held = drag === t.id,
          h = hover === t.id || held,
          shuffle = ["riffle", "over"].includes(p.phase),
          u = (now - start) / 1000;
        let xx = 0,
          yy = 0,
          tilt = 0;
        if (shuffle && u < 1.1 && !reduce) {
          const v = Math.sin((u * Math.PI) / 1.1);
          xx =
            p.phase === "riffle"
              ? (Math.round(t.z / (t.w * 0.015)) % 2 ? 1 : -1) * v * t.w * 0.75
              : Math.sin(u * 14 + t.z * 0.26) * v * t.w * 0.42;
          yy = Math.sin(u * 11 + t.z * 0.3) * v * 32;
          tilt = (xx / t.w) * 0.25;
          dirty = true;
        }
        let z = t.z + (h && !p.inspect ? Math.min(t.w * 2.2, H * 0.28) : 0),
          k = 1 - z / cam.position.z;
        o.position.set(
          mix(o.position.x, (t.x - W / 2 + xx + (held ? dx : 0)) * k),
          mix(o.position.y, (H / 2 - t.y + yy + (held ? -dy : h ? 14 : 0)) * k),
          mix(o.position.z, z),
        );
        o.scale.setScalar(mix(o.scale.x, t.w * k * (h ? 1.055 : 1)));
        o.rotation.set(
          mix(o.rotation.x, t.b),
          mix(o.rotation.y, (t.f ? Math.PI : 0) + yaw),
          mix(o.rotation.z, -t.a + tilt),
          "ZXY",
        );
      }
      r.render(scene, cam);
      if (perfTarget.__ARCANA_PERF__) {
        perfTarget.__ARCANA_PERF__.renderedFrames += 1;
        perfTarget.__ARCANA_PERF__.lastDeltaMs = Math.round(delta);
      }
    }
    const hit = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect(),
        x = e.clientX - rect.left,
        y = e.clientY - rect.top;
      return (
        [...poses]
          .reverse()
          .find(
            (t) =>
              t.active &&
              Math.abs(t.x - x) < t.w * 0.51 &&
              Math.abs(t.y - y) < t.w * 0.91,
          )?.id ?? -1
      );
    };
    const move = (e: PointerEvent) => {
      if (drag !== -1) {
        if (p.inspect) yaw = (e.clientX - downX) * 0.018;
        else {
          dx = e.clientX - downX;
          dy = e.clientY - downY;
        }
        dirty = true;
      } else {
        let n = hit(e);
        if (hover !== n) {
          hover = n;
          dirty = true;
          el.style.cursor = n >= 0 ? "grab" : "default";
        }
      }
    };
    const down = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0 || drag >= 0) return;
      drag = hit(e);
      if (drag < 0) return;
      downX = e.clientX;
      downY = e.clientY;
      el.setPointerCapture(e.pointerId);
      if (state.current.phase === "fan") el.classList.add("aiming");
      dirty = true;
    };
    const up = (e: PointerEvent) => {
      if (!e.isPrimary) return;
      const rect = el.getBoundingClientRect();
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY) > 9;
      const ok = dropAllowed(
        state.current.phase,
        moved,
        e.clientX - rect.left,
        e.clientY - rect.top,
        W,
        H,
      );
      el.classList.remove("aiming");
      let id = drag;
      drag = hover = -1;
      dx = dy = 0;
      dirty = true;
      if (ok && id >= 0 && !p.inspect && e.type === "pointerup")
        state.current.act(id);
    };
    function escape(e: KeyboardEvent) {
      if (e.key !== "Escape" || drag < 0) return;
      drag = hover = -1;
      dx = dy = 0;
      dirty = true;
      el.classList.remove("aiming");
    }
    window.addEventListener("keydown", escape);
    el.onpointermove = move;
    el.onpointerdown = down;
    el.onpointercancel = up;
    el.onpointerup = up;
    frame = requestAnimationFrame(loop);
    return () => {
      alive = false;
      window.removeEventListener("keydown", escape);
      cancelAnimationFrame(frame);
      el.onpointermove =
        el.onpointerdown =
        el.onpointercancel =
        el.onpointerup =
          null;
      r.domElement.remove();
      normal.dispose();
      finish.dispose();
      g.dispose();
      edge.dispose();
      paper.dispose();
      [back, ...fronts.values()].forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
      r.dispose();
    };
  }, [p.light, fail]);
  return (
    <div className="scene" ref={box}>
      {layout(p, ...(size as [number, number])).map((t, i) => (
        <button
          disabled={!t.active}
          key={t.id}
          aria-label={t.f ? cards[t.id].name : "Lá úp " + (i + 1)}
          className={"hit " + (p.light || fail ? "flat" : "")}
          style={{
            left: t.x,
            top: t.y,
            width: t.w,
            height: t.w * 1.82,
            transform: "translate(-50%,-50%) rotate(" + t.a + "rad)",
            backgroundImage:
              p.light || fail
                ? "url(" + (t.f ? cards[t.id].image : "/back.png") + ")"
                : "",
          }}
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0 || !(fail || p.light)) return;
            flatDrag.current = { x: e.clientX, y: e.clientY, id: t.id };
            e.currentTarget.setPointerCapture(e.pointerId);
            if (p.phase === "fan") box.current?.classList.add("aiming");
          }}
          onPointerCancel={() => {
            flatDrag.current = null;
            box.current?.classList.remove("aiming");
          }}
          onPointerUp={(e) => {
            if (!e.isPrimary) return;
            const d = flatDrag.current;
            flatDrag.current = null;
            box.current?.classList.remove("aiming");
            if (
              d &&
              d.id === t.id &&
              dropAllowed(
                p.phase,
                Math.hypot(e.clientX - d.x, e.clientY - d.y) > 9,
                e.clientX,
                e.clientY,
                ...(size as [number, number]),
              )
            )
              p.act(t.id);
          }}
          onClick={(e) => {
            if (!e.detail) p.act(t.id);
          }}
        />
      ))}
    </div>
  );
}
