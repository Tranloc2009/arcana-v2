import React, { useEffect, useState } from "react";
import { Activity, X } from "lucide-react";
import {
  getPerfHost,
  type ArcanaPerfTelemetry,
  type QualityMode,
} from "../arcana/three/types";

interface PerfDebugPanelProps {
  qualityMode: QualityMode;
  onChangeQuality: (mode: QualityMode) => void;
}

/**
 * Developer-only 3D Performance Debug HUD (§9).
 * Hidden by default for all consumers. Activate via:
 * - URL query `?perf=1`
 * - Keyboard shortcut `Ctrl + Shift + P`
 * - Console helper `window.__ARCANA_TOGGLE_PERF__()`
 */
export function PerfDebugPanel({
  qualityMode,
  onChangeQuality,
}: PerfDebugPanelProps) {
  const [open, setOpen] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).get("perf") === "1";
  });
  const [perf, setPerf] = useState<ArcanaPerfTelemetry | null>(null);

  useEffect(() => {
    const host = getPerfHost();
    host.__ARCANA_TOGGLE_PERF__ = () => setOpen((v) => !v);

    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "p") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const sync = () => {
      const data = getPerfHost().__ARCANA_PERF__;
      if (data) setPerf({ ...data });
    };
    sync();
    const id = window.setInterval(sync, 300);
    return () => window.clearInterval(id);
  }, [open]);

  if (!open) return null;

  return (
    <aside
      className="arcana-perf-hud"
      role="region"
      aria-label="3D Performance Debug Panel"
      data-testid="perf-debug-panel"
    >
      <div className="arcana-perf-hud-head">
        <span>
          <Activity size={13} /> ARCANA 3D PERF
        </span>
        <button
          type="button"
          aria-label="Đóng Performance Debug"
          onClick={() => setOpen(false)}
        >
          <X size={13} />
        </button>
      </div>

      <div className="arcana-perf-grid">
        <div>
          <small>FPS</small>
          <strong>{perf?.fps ?? "—"}</strong>
        </div>
        <div>
          <small>Frame / P95</small>
          <strong>
            {perf ? `${perf.frameTimeMs}ms / ${perf.p95FrameTimeMs}ms` : "—"}
          </strong>
        </div>
        <div>
          <small>Draw Calls</small>
          <strong>{perf?.drawCalls ?? "—"}</strong>
        </div>
        <div>
          <small>Instanced / Pool</small>
          <strong>
            {perf ? `${perf.instancedCards} / ${perf.pooledCards}` : "—"}
          </strong>
        </div>
        <div>
          <small>Triangles</small>
          <strong>{perf ? perf.triangles.toLocaleString() : "—"}</strong>
        </div>
        <div>
          <small>Long Tasks</small>
          <strong>{perf?.longTasks ?? 0}</strong>
        </div>
        <div>
          <small>Textures</small>
          <strong>
            {perf
              ? `${perf.textureCount} (ok ${perf.texturesLoaded} / err ${perf.texturesFailed} / ph ${perf.placeholdersActive})`
              : "—"}
          </strong>
        </div>
        <div>
          <small>Tex Load Avg</small>
          <strong>{perf ? `${perf.avgTextureLoadMs}ms` : "—"}</strong>
        </div>
        <div>
          <small>Resolution / DPR</small>
          <strong>{perf ? `${perf.resolution} @${perf.dpr}x` : "—"}</strong>
        </div>
        <div>
          <small>Dropped</small>
          <strong>{perf?.droppedFrames ?? 0}</strong>
        </div>
        <div>
          <small>WebGL</small>
          <strong>{perf?.webglStatus ?? "—"}</strong>
        </div>
        <div>
          <small>State</small>
          <strong>{perf?.animationState ?? "—"}</strong>
        </div>
      </div>

      <div className="arcana-perf-quality-row">
        <small>Quality ({perf?.effectiveQuality ?? qualityMode}):</small>
        <div className="arcana-perf-quality-btns">
          {(["auto", "performance", "high", "ultra"] as QualityMode[]).map((m) => (
            <button
              key={m}
              type="button"
              className={qualityMode === m ? "is-active" : ""}
              onClick={() => onChangeQuality(m)}
            >
              {m}
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
