import React, { useRef, useState } from "react";
import { cards } from "../arcana/cards";
import type { Draw } from "../arcana/engine";

interface CardInspectViewerProps {
  card: Draw;
}

/**
 * Interactive Hardware-Accelerated 3D Card Inspector (§4.2 & §5.10).
 * Allows smooth pointer-drag 3D inspection of artwork & champagne card edge
 * WITHOUT spawning a duplicate WebGL context (preventing iOS/Android context loss).
 */
export function CardInspectViewer({ card }: CardInspectViewerProps) {
  const [rot, setRot] = useState({ rx: 0, ry: 0 });
  const [imgFailed, setImgFailed] = useState(false);
  const dragRef = useRef<{ x: number; y: number; rx: number; ry: number } | null>(null);
  const info = cards[card.id];

  return (
    <div
      className="arcana-inspect-stage"
      data-testid="card-inspect-viewer"
      onPointerDown={(e) => {
        if (!e.isPrimary) return;
        dragRef.current = { x: e.clientX, y: e.clientY, rx: rot.rx, ry: rot.ry };
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }}
      onPointerMove={(e) => {
        const d = dragRef.current;
        if (!d) return;
        const nextRy = Math.max(-42, Math.min(42, d.ry + (e.clientX - d.x) * 0.35));
        const nextRx = Math.max(-22, Math.min(22, d.rx - (e.clientY - d.y) * 0.25));
        setRot({ rx: nextRx, ry: nextRy });
      }}
      onPointerUp={() => {
        dragRef.current = null;
      }}
      onPointerCancel={() => {
        dragRef.current = null;
      }}
      onDoubleClick={() => setRot({ rx: 0, ry: 0 })}
    >
      <div
        className="arcana-inspect-card3d"
        style={{
          transform: `rotateX(${rot.rx}deg) rotateY(${rot.ry}deg)${card.rev ? " rotateZ(180deg)" : ""}`,
        }}
      >
        {!imgFailed && info?.image ? (
          <img
            src={info.image}
            alt={info.name}
            draggable={false}
            onError={() => setImgFailed(true)}
          />
        ) : (
          <div className="arcana-inspect-fallback">
            <span>✦</span>
            <strong>{info?.name ?? "THE ARCANA"}</strong>
            <small>{info?.en ?? ""}</small>
          </div>
        )}
      </div>
      <small className="arcana-inspect-hint">Kéo để xoay 3D · Chạm đúp để cân bằng</small>
    </div>
  );
}
