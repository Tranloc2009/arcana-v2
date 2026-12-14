import * as T from "three";
import { cards } from "../cards";
import type { EffectiveQuality } from "./types";

interface CachedFront {
  cardId: number;
  material: T.MeshStandardMaterial;
  texture: T.Texture;
  loaded: boolean;
  failed: boolean;
  lastAttemptAt: number;
  pinned: boolean;
  inUse: boolean;
  lastUsedAt: number;
}

function createPlaceholderTexture(
  kind: "back" | "front",
  label = "THE ARCANA",
  sublabel = "TAROT",
): T.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 466;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 256, 466);
    grad.addColorStop(0, "#191129");
    grad.addColorStop(0.5, "#110B1E");
    grad.addColorStop(1, "#0B0714");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 466);

    ctx.strokeStyle = "rgba(217, 189, 131, 0.72)";
    ctx.lineWidth = 3;
    ctx.strokeRect(12, 12, 232, 442);
    ctx.strokeStyle = "rgba(217, 189, 131, 0.32)";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(20, 20, 216, 426);

    ctx.save();
    ctx.translate(128, 210);
    ctx.strokeStyle = "rgba(217, 189, 131, 0.42)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -76);
    ctx.lineTo(44, 0);
    ctx.lineTo(0, 76);
    ctx.lineTo(-44, 0);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = "#E6C98C";
    ctx.font = "28px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(kind === "back" ? "✦" : "✧", 0, 2);
    ctx.restore();

    ctx.fillStyle = "#F0DEC0";
    ctx.textAlign = "center";
    ctx.font = kind === "back" ? "600 15px Georgia, serif" : "600 17px Georgia, serif";
    ctx.fillText(label.slice(0, 22), 128, 336);
    ctx.fillStyle = "rgba(217, 189, 131, 0.76)";
    ctx.font = "11px sans-serif";
    ctx.fillText(sublabel.slice(0, 26), 128, 362);
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createProceduralPaperMaps(): {
  normalMap: T.DataTexture;
  roughnessMap: T.DataTexture;
} {
  const grain = new Uint8Array(128 * 128 * 4);
  let seed = 1973;
  for (let i = 0; i < grain.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    grain[i] = 105 + (seed % 46);
    grain[i + 1] = 105 + ((seed >> 6) % 46);
    grain[i + 2] = 252;
    grain[i + 3] = 255;
  }
  const normalMap = new T.DataTexture(grain, 128, 128);
  const roughnessMap = new T.DataTexture(grain, 128, 128);
  for (const tex of [normalMap, roughnessMap]) {
    tex.needsUpdate = true;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(2, 4);
  }
  return { normalMap, roughnessMap };
}

function isCrossOriginUrl(url: string): boolean {
  if (!/^https?:\/\//i.test(url)) return false;
  if (typeof window === "undefined") return false;
  try {
    return new URL(url, window.location.href).origin !== window.location.origin;
  } catch {
    return false;
  }
}

/**
 * Loads an image cleanly for WebGL texture upload:
 * - Does NOT set `crossOrigin = "anonymous"` for same-origin relative URLs (`/cards/{id}.webp`, `/back.png`)
 *   to avoid Chrome's non-CORS cached response rejection!
 * - Decodes off the main thread via `img.decode()` when available.
 * - Strictly verifies `naturalWidth > 0 && naturalHeight > 0`.
 */
function loadImageDirect(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    if (isCrossOriginUrl(url)) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => {
      if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
        reject(new Error(`EMPTY_IMAGE_DIMENSIONS:${url}`));
        return;
      }
      if (typeof img.decode === "function") {
        img
          .decode()
          .then(() => resolve(img))
          .catch(() => resolve(img));
      } else {
        resolve(img);
      }
    };
    img.onerror = () => reject(new Error(`IMAGE_LOAD_FAILED:${url}`));
    img.src = url;
  });
}

/**
 * Fallback loader via `fetch()` + `Blob` + `ObjectURL` so corrupted HTTP cache entries
 * or transient decoder quirks still resolve cleanly to a valid `HTMLImageElement`.
 */
async function loadImageViaFetchBlob(url: string, bypassCache = false): Promise<HTMLImageElement> {
  const res = await fetch(url, {
    credentials: "same-origin",
    cache: bypassCache ? "reload" : "default",
  });
  if (!res.ok) {
    throw new Error(`HTTP_${res.status}:${url}`);
  }
  const ct = (res.headers.get("content-type") || "").toLowerCase();
  if (ct && !ct.includes("image/") && !ct.includes("octet-stream")) {
    throw new Error(`INVALID_IMAGE_MIME:${ct}:${url}`);
  }
  const blob = await res.blob();
  if (blob.size < 256) {
    throw new Error(`TRUNCATED_IMAGE_BLOB:${blob.size}:${url}`);
  }
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await loadImageDirect(objectUrl);
    return img;
  } finally {
    // Defer revoke slightly so WebGL texImage2D has completed reading decoded pixels
    setTimeout(() => URL.revokeObjectURL(objectUrl), 15000);
  }
}

async function loadDecodedCardImage(url: string, attempt: number): Promise<HTMLImageElement> {
  const effectiveUrl = attempt > 0 ? `${url}${url.includes("?") ? "&" : "?"}r=${attempt}` : url;
  try {
    return await loadImageDirect(effectiveUrl);
  } catch {
    return await loadImageViaFetchBlob(effectiveUrl, attempt > 0);
  }
}

/**
 * V6.2 Hardened Texture Recovery, Same-Origin Safe Decode & Bounded LRU Cache:
 * - Fixes Chrome same-origin CORS cache rejection by omitting `crossOrigin` on relative `/cards/*` paths.
 * - Falls back automatically to `fetch() -> Blob -> Image` if direct `<img>` load fails.
 * - NEVER permanently locks a card on the placeholder: automatically retries failed cards when requested/flipped.
 * - Decodes off-main-thread (`img.decode()`), preserves full original WebP art with mipmaps + anisotropy.
 * - Never evicts or disposes textures that are `pinned` or currently `inUse` by a mesh.
 */
export class CardTextureManager {
  private readonly maxFrontCache: number;
  private readonly onDirty: () => void;
  private quality: EffectiveQuality;
  private maxAnisotropy: number;

  private readonly backPlaceholderTex: T.CanvasTexture;
  private readonly paperMaps: { normalMap: T.DataTexture; roughnessMap: T.DataTexture };
  readonly edgeMaterial: T.MeshStandardMaterial;
  readonly backMaterial: T.MeshStandardMaterial;
  private backTextureLoaded = false;

  private fronts = new Map<number, CachedFront>();
  private inFlight = new Set<number>();
  private totalLoadMs = 0;
  private loadedCount = 0;
  private failedCount = 0;
  private disposed = false;

  constructor(options: {
    isMobile: boolean;
    quality: EffectiveQuality;
    maxAnisotropy: number;
    onDirty: () => void;
  }) {
    this.maxFrontCache = options.isMobile ? 20 : 36;
    this.quality = options.quality;
    this.maxAnisotropy = options.maxAnisotropy;
    this.onDirty = options.onDirty;

    this.paperMaps = createProceduralPaperMaps();
    this.backPlaceholderTex = createPlaceholderTexture(
      "back",
      "THE ARCANA",
      "RIDER · WAITE · SMITH",
    );

    this.edgeMaterial = new T.MeshStandardMaterial({
      color: 0xd4b476,
      roughness: 0.42,
      metalness: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 2,
    });

    this.backMaterial = this.createCardMaterial(this.backPlaceholderTex);
    this.loadBackTexture();
  }

  private getEffectiveAnisotropy(): number {
    if (this.quality === "performance") return 1;
    if (this.quality === "high") return Math.min(2, this.maxAnisotropy);
    return Math.min(4, this.maxAnisotropy);
  }

  private createCardMaterial(tex: T.Texture): T.MeshStandardMaterial {
    const useDetailMaps = this.quality !== "performance";
    return new T.MeshStandardMaterial({
      map: tex,
      normalMap: useDetailMaps ? this.paperMaps.normalMap : null,
      normalScale: new T.Vector2(0.14, 0.14),
      roughnessMap: useDetailMaps ? this.paperMaps.roughnessMap : null,
      roughness: useDetailMaps ? 0.92 : 0.78,
      metalness: 0.04,
    });
  }

  private createUploadedTexture(img: HTMLImageElement): T.Texture {
    const tex = new T.Texture(img);
    tex.colorSpace = T.SRGBColorSpace;
    tex.flipY = true;
    tex.anisotropy = this.getEffectiveAnisotropy();
    tex.generateMipmaps = true;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.magFilter = T.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  setQuality(nextQuality: EffectiveQuality) {
    if (this.quality === nextQuality || this.disposed) return;
    this.quality = nextQuality;
    const useDetail = nextQuality !== "performance";
    const aniso = this.getEffectiveAnisotropy();

    const applyToMat = (mat: T.MeshStandardMaterial) => {
      mat.normalMap = useDetail ? this.paperMaps.normalMap : null;
      mat.roughnessMap = useDetail ? this.paperMaps.roughnessMap : null;
      mat.roughness = useDetail ? 0.92 : 0.78;
      mat.needsUpdate = true;
      if (mat.map) {
        mat.map.anisotropy = aniso;
        mat.map.needsUpdate = true;
      }
    };

    applyToMat(this.backMaterial);
    for (const entry of this.fronts.values()) {
      applyToMat(entry.material);
    }
    this.onDirty();
  }

  private loadBackTexture(attempt = 0) {
    if (this.disposed) return;
    const t0 = performance.now();
    loadDecodedCardImage("/back.png", attempt)
      .then((img) => {
        if (this.disposed) return;
        const tex = this.createUploadedTexture(img);
        const prev = this.backMaterial.map;
        this.backMaterial.map = tex;
        this.backMaterial.needsUpdate = true;
        if (prev && prev !== this.backPlaceholderTex) {
          prev.dispose();
        }
        this.backTextureLoaded = true;
        this.loadedCount += 1;
        this.totalLoadMs += performance.now() - t0;
        this.onDirty();
      })
      .catch(() => {
        if (attempt < 2 && !this.disposed) {
          setTimeout(() => this.loadBackTexture(attempt + 1), 450 * (attempt + 1));
        } else {
          this.failedCount += 1;
        }
      });
  }

  isFrontLoaded(cardId: number): boolean {
    return this.fronts.get(cardId)?.loaded === true;
  }

  getOrLoadFrontMaterial(
    cardId: number,
    pinned = false,
  ): T.MeshStandardMaterial {
    const now = performance.now();
    const existing = this.fronts.get(cardId);
    if (existing) {
      existing.lastUsedAt = now;
      if (pinned) {
        existing.pinned = true;
        existing.inUse = true;
      }
      // Never permanently lock a card on placeholder: retry failed loads cleanly after cooldown!
      if (
        !existing.loaded &&
        !this.inFlight.has(cardId) &&
        now - existing.lastAttemptAt > 1200
      ) {
        existing.failed = false;
        this.fetchFrontTexture(cardId, 1);
      }
      return existing.material;
    }

    this.evictIfOverCap();

    const card = cards[cardId];
    const placeholder = createPlaceholderTexture(
      "front",
      card?.name ?? `Lá #${cardId}`,
      card?.en ?? "THE ARCANA",
    );
    const mat = this.createCardMaterial(placeholder);
    const entry: CachedFront = {
      cardId,
      material: mat,
      texture: placeholder,
      loaded: false,
      failed: false,
      lastAttemptAt: now,
      pinned,
      inUse: pinned,
      lastUsedAt: now,
    };
    this.fronts.set(cardId, entry);
    this.fetchFrontTexture(cardId, 0);
    return mat;
  }

  preloadFronts(cardIds: number[]) {
    for (let i = 0; i < cardIds.length; i += 1) {
      const id = cardIds[i];
      if (id >= 0 && id < cards.length) {
        this.getOrLoadFrontMaterial(id, true);
      }
    }
  }

  setPinnedCards(pinnedIds: Set<number>) {
    for (const entry of this.fronts.values()) {
      entry.pinned = pinnedIds.has(entry.cardId);
    }
  }

  setInUseCards(activeIds: Set<number>) {
    for (const entry of this.fronts.values()) {
      entry.inUse = activeIds.has(entry.cardId);
    }
  }

  private fetchFrontTexture(cardId: number, attempt: number) {
    if (this.disposed || this.inFlight.has(cardId)) return;
    const card = cards[cardId];
    if (!card?.image) return;

    const existingEntry = this.fronts.get(cardId);
    if (existingEntry) {
      existingEntry.lastAttemptAt = performance.now();
    }

    this.inFlight.add(cardId);
    const t0 = performance.now();
    loadDecodedCardImage(card.image, attempt)
      .then((img) => {
        this.inFlight.delete(cardId);
        if (this.disposed) return;
        const entry = this.fronts.get(cardId);
        if (!entry) return;

        const tex = this.createUploadedTexture(img);
        const oldTex = entry.texture;
        entry.texture = tex;
        entry.material.map = tex;
        entry.material.needsUpdate = true;
        entry.loaded = true;
        entry.failed = false;
        if (oldTex && oldTex !== tex) {
          oldTex.dispose();
        }

        this.loadedCount += 1;
        this.totalLoadMs += performance.now() - t0;
        this.onDirty();
      })
      .catch(() => {
        this.inFlight.delete(cardId);
        if (attempt < 2 && !this.disposed) {
          setTimeout(() => this.fetchFrontTexture(cardId, attempt + 1), 450 * (attempt + 1));
          return;
        }
        const entry = this.fronts.get(cardId);
        if (entry) {
          entry.failed = true;
          entry.lastAttemptAt = performance.now();
        }
        this.failedCount += 1;
        this.onDirty();
      });
  }

  private evictIfOverCap() {
    while (this.fronts.size >= this.maxFrontCache) {
      let oldestKey = -1;
      let oldestTime = Infinity;
      for (const [id, entry] of this.fronts.entries()) {
        if (!entry.pinned && !entry.inUse && !this.inFlight.has(id) && entry.lastUsedAt < oldestTime) {
          oldestTime = entry.lastUsedAt;
          oldestKey = id;
        }
      }
      if (oldestKey === -1) break;
      const victim = this.fronts.get(oldestKey);
      if (victim) {
        victim.texture.dispose();
        victim.material.dispose();
        this.fronts.delete(oldestKey);
      }
    }
  }

  markAllNeedsUpdate() {
    this.paperMaps.normalMap.needsUpdate = true;
    this.paperMaps.roughnessMap.needsUpdate = true;
    this.backPlaceholderTex.needsUpdate = true;
    if (this.backMaterial.map) this.backMaterial.map.needsUpdate = true;
    this.backMaterial.needsUpdate = true;
    this.edgeMaterial.needsUpdate = true;
    for (const entry of this.fronts.values()) {
      entry.texture.needsUpdate = true;
      entry.material.needsUpdate = true;
      if (!entry.loaded && !this.inFlight.has(entry.cardId)) {
        this.fetchFrontTexture(entry.cardId, 1);
      }
    }
    if (!this.backTextureLoaded) {
      this.loadBackTexture(0);
    }
    this.onDirty();
  }

  getStats() {
    let activePlaceholders = 0;
    for (const entry of this.fronts.values()) {
      if (entry.inUse && !entry.loaded) activePlaceholders += 1;
    }
    return {
      residentFronts: this.fronts.size,
      loadedCount: this.loadedCount,
      failedCount: this.failedCount,
      activePlaceholders,
      avgLoadMs:
        this.loadedCount > 0 ? Math.round(this.totalLoadMs / this.loadedCount) : 0,
    };
  }

  dispose() {
    this.disposed = true;
    this.inFlight.clear();
    if (this.backMaterial.map && this.backMaterial.map !== this.backPlaceholderTex) {
      this.backMaterial.map.dispose();
    }
    this.backPlaceholderTex.dispose();
    this.backMaterial.dispose();
    this.edgeMaterial.dispose();
    this.paperMaps.normalMap.dispose();
    this.paperMaps.roughnessMap.dispose();
    for (const entry of this.fronts.values()) {
      entry.texture.dispose();
      entry.material.dispose();
    }
    this.fronts.clear();
  }
}
