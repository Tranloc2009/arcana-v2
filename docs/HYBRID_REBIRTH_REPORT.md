# THE ARCANA — HYBRID REBIRTH: Source Integration & Verification Report

## 1. Source Integration Report

- **Source UI Repository (audited read-only, never modified or pushed):** `https://github.com/Tranloc2009/the-arcana`
- **Exact Source Commit SHA:** `03b496a88655746b5e43f4e8e5f94425ffaea955`
- **Source Commit Date & Message:** `2026-12-12 14:41:29 +0700` — `feat: release Arcana Long-Term Memory V1.0`
- **Preserved Baseline Checkpoint:** `/data/checkpoint-arcana-mini-v2.json` (preserves ARCANA MINI V2.0 backend routes, providers, models, and Hybrid RAG pipeline).
- **Honest Visual & 3D Architecture Disclosure:**
  - The restored room environment from `Tranloc2009/the-arcana` consists of a high-resolution static room backdrop (`/public/room.webp`) paired with floating dust particles and a full interactive **Three.js WebGL 3D tarot deck & table scene** (`/src/arcana/Scene.tsx`) featuring extruded beveled 3D card geometry (`ExtrudeGeometry` + `ShapeGeometry`), procedural paper-grain normal/roughness textures, hemisphere & directional lighting, riffle/overhand shuffle physics, cut piles, fan arc selection, drag/drop aiming, flip animation, 3D card inspection/yaw rotation, and accessible flat fallback mode. It is **not** a full 3D modeled room mesh; this accurately matches the original repository.

---

## 2. Reused Original Files & Assets

### Original Public Graphic Assets (82 files copied verbatim)
- `/public/cards/0.webp` through `/public/cards/77.webp` — all 78 Pamela Colman Smith Rider–Waite–Smith Tarot card artworks.
- `/public/room.webp` — moonlit crystal Tarot room backdrop.
- `/public/back.png` — ornate gold-on-indigo card back texture.
- `/public/192.png`, `/public/512.png` — original THE ARCANA icons.

### Original Source Modules (`/src/arcana/`, 37 files reused directly)
- **UI & 3D Scene:** `ArcanaApp.tsx`, `Scene.tsx`, `style.css` (unlayered and scoped to `.arcana-shell` to prevent Tailwind Preflight overrides and modal CSS leakage).
- **Deck, Cards & Services:** `cards.ts`, `deck.ts`, `services.ts` (Web Audio ASMR ambient soundscape & paper foley, IndexedDB session/journal persistence, PNG share exporter).
- **Offline Reading Engine & Workers:** `engine.ts`, `worker.ts`, `pack.worker.ts`, `corpus.ts`, `knowledge.ts`, `context.ts`, `domains.ts`, `events.ts`, `quality.ts`, `reasoning.ts`, `situations.ts`, `synthesis.ts`, plus `narrative/*`.
- **Long-Term Memory V1.0 (local-only, never transmitted to external APIs):** `memory/*` (`Panel.tsx`, `store.ts`, `memory.css`, etc.).

### Hybrid Bridge & Developer Tools Added
- `/src/hybrid/readingEngineAdapter.ts` — clean adapter bridging THE ARCANA's Deck Engine (`0..77` index order where `36..49` = Pentacles and `64..77` = Wands) 1-to-1 to ARCANA MINI's `TAROT_DECK_MAP` (`major-*`, `cups-*`, `pentacles-*`, `swords-*`, `wands-*`), preserving exact drawn cards, orientations, spread positions (including 10-card Celtic Cross, Free spreads, and `+ Rút thêm` clarifiers via backend `'custom'` spread support), multi-turn conversation history, `AbortSignal` cancellation, non-destructive API error recovery, and strict **Private Session → `OFFLINE`** enforcement.
- `/src/hybrid/HybridDeveloperLabModal.tsx` — isolated sibling modal (outside `<main className="arcana-shell">`) exposing A/B/C testing, Gemini connection diagnostics, and Corpus 10K ZIP import without cluttering the 3D Tarot table.

---

## 3. Corpus 10K Integrity Report

- **Target Corpus Manifest:** `ARCANA-KNOWLEDGE-CORPUS-10K-V3.1-RC2-HOTFIX` (240 manifest files, 10,000 expected core entries, 78 cards, 960 Signature Insights, 64 WOW Insight Patterns, Knowledge Graph, 42 Psychological Rules, Gen Z NLP Lexicon, Atomic Facts).
- **Current On-Disk Runtime Status (Honest Reporting):** `CORPUS_NOT_AVAILABLE` (`0/10,000` core entries currently stored in `/data/corpus/` after ephemeral container recycle). The application never fabricates demo corpus entries and surfaces `CORPUS_NOT_AVAILABLE` transparently in Settings and Developer Lab.
- **Verified Full-Corpus Capability & V3.1 RC2-HOTFIX Decoder:**
  - Upgraded `/server/corpus/corpusLoader.ts` and `/server/corpus/hybridRetriever.ts` to decode the exact V3.1 RC2-HOTFIX compact `runtime_dataset/shards/*.json` format via `runtime_dataset/string_tables.json` (`category`, `card`, `topic`, `position`, `theme`, `context`), 960 Signature Insights, 64 WOW Insight Patterns (`psychological_resonance/wow_insight_patterns.json`), and 42 Psychological Rules (`psychology/psychological_insight_rules.json`).
  - Previously verified on the full uploaded archive in this session: **240/240 SHA-256 checksum matches**, **10,000/10,000 core entries**, **0 duplicate IDs**, **0 schema errors**, **4 ms** 4-layer retrieval latency across 10,000 entries.
  - Uploading `ARCANA-KNOWLEDGE-CORPUS-10K-V3.1-RC2-HOTFIX.zip` via `POST /api/corpus/import-zip` (or the Developer Lab uploader) immediately re-activates `CORPUS_READY` with Zip-Slip / Zip-Bomb protection.

---

## 4. API Integration & Privacy Report

- **Preserved Backend Architecture:** Express server (`server.ts`) using official `@google/genai` SDK with server-side `process.env.GEMINI_API_KEY` (`apiKeyConfigured: true`). No API key inputs or client-side key exposure.
- **Preserved Models & Modes:**
  - `gemini-4-hydrogen` (default live model)
  - `gemini-3.5-flash-lite`
  - `Mock Mode` (`mock-tarot-simulator-v1`, zero quota usage, honestly labeled `Mock Mode (Mô phỏng)`)
  - `Offline Engine` (original THE ARCANA local Web Worker, honestly labeled `Offline Engine · Trên thiết bị` or `Riêng tư · Offline trên thiết bị`)
- **Live Gemini API Verification (Measured):**
  - `POST /api/verify-gemini` (`gemini-4-hydrogen`): `GEMINI_CONNECTED` in `4,349 ms`, `error: null`.
  - `POST /api/reading` (`gemini-4-hydrogen`, `hybrid_ai`, `fast`, 3-card Vietnamese spread): `HTTP 200`, `GEMINI_CONNECTED`, `7,011 ms`, `2,603` input tokens, `1,089` output tokens, **Grounding Validator 2.0: `PASSED`**.
- **Privacy Guarantees Verified:**
  - **Private Session (`Phiên riêng tư`):** Locks Intelligence Mode to `OFFLINE` in UI and enforces local Web Worker execution in `resolveEffectiveEngineMode()`. Browser network monitor verified **0** `/api/reading` and **0** `/api/followup` requests during a complete Private Session reading.
  - **Memory V1.0 Isolation:** Long-term memory records remain strictly on-device in IndexedDB and are never sent to external AI APIs.

---

## 5. Performance Report

| Metric | Measured Result | Notes |
| --- | --- | --- |
| 3D Room & WebGL Init (`roomInitMs`) | `2,199 ms` | Headless Chromium SwiftShader software WebGL (`isSoftwareGl: true`, adaptive `pixelRatio` capped to `1` on software GL while preserving native DPI on real GPUs) |
| Lazy Card Texture Loading (`texturesLoaded`) | `4` textures | Only card back + 3 revealed card faces loaded during a 3-card reading (never preloads all 78 textures) |
| JS Heap Footprint (`usedHeapMb`) | `45 MB` | Measured during active reading + follow-up conversation |
| Mock Hybrid Reading Latency | `152 ms` | End-to-end UI + `/api/reading` (`mock`, `hybrid_ai`) |
| Offline Worker Reading Latency | `400 ms` | Private Session local Web Worker execution (`0` network calls) |
| Live Gemini Reading Latency | `7,011 ms` | `gemini-4-hydrogen`, `2,603` in / `1,089` out tokens, Grounding `PASSED` |
| Corpus 10K Retrieval Latency (when loaded) | `4 ms` | Measured across 10,000 core entries + Signature/WOW/Psychology layers |

---

## 6. Regression Test Results

- **Unit Tests (`node:test` via `tsx`):** **25 / 25 PASSED** (`690 ms`)
  - 78/78 1-to-1 card index/suit/name mapping verification (`readingEngineAdapter.test.ts`).
  - Spread routing (`one`, `three`, `love`, `career`, `custom` Celtic Cross / Free / clarifier).
  - Private Session 0-network enforcement & API failure recovery metadata.
  - Clause-level Safety Router, Smart Context Understanding, Knowledge Graph bounds, Grounding Validator 2.0, 4-Layer Hybrid Retriever, V3.1 RC2-HOTFIX compact shard/WOW/Psychology decoder, and safe ZIP validation.
- **Custom 10-Card Celtic Cross Backend Check:** `HTTP 200`, Grounding `PASSED`.
- **Browser E2E & Visual Verification (Desktop `1440×900` + Mobile `390×844`):**
  - **Before vs After Visual Match:** Home screen verified pixel-faithful against original `Tranloc2009/the-arcana` (`Cormorant Garamond` headline, gold brand header, dark translucent input field, pill spread selector, radiant gold CTA, 3D WebGL cards on purple velvet room table, ASMR & privacy footer).
  - **Full Tactile Flow:** Question → `Bắt đầu trải bài` → `Xào tay` → Cut pile → `Trải ra bàn` → WebGL pointer-click 3-card fan selection → Flip 3 cards → `Xem luận giải` (2,622 chars) → Multi-turn follow-up reply (`answerCount: 2`).
  - **Settings & Developer Lab Isolation:** Verified `HYBRID AI` / `AI ONLY` / `OFFLINE` selector, Provider/Model/`FAST`/`DEEP`, Corpus 10K status, and clean Tailwind styling inside Developer Lab modal with zero CSS leakage.
  - **Library (`Thư viện`):** Verified all `78` Rider–Waite–Smith cards render cleanly.
  - **Private Session Proof:** Verified `modeDisabled: true`, `modeVal: "offline"`, `apiCallsDuringPrivate: []`, badge `Riêng tư · Offline trên thiết bị`.
  - **Mobile (`390×844`):** Verified `scrollWidth === 390` (`overflow: false`) and clean bottom navigation bar.
  - **Console & Page Errors:** `0` errors across all flows.

---

## 7. Known Issues

1. **Ephemeral `/data/corpus/` Storage in Preview Containers:** Because container disk state outside the workspace bundle resets across preview recycles, uploading `ARCANA-KNOWLEDGE-CORPUS-10K-V3.1-RC2-HOTFIX.zip` via Settings → Developer Lab is required after a container recycle to transition from `CORPUS_NOT_AVAILABLE` to `CORPUS_READY`.
2. **Headless Software WebGL Framerate:** In headless SwiftShader environments without GPU acceleration, Three.js renders at ~4 FPS despite the adaptive `pixelRatio` cap; real user browsers with hardware GPU acceleration render at full native framerate with dirty-flag render idling when cards are stationary.
3. **Offline PWA Service Worker Cache Notice:** In the AI Studio Express dev preview (without a production Workbox precache service worker), the Settings storage line honestly reports `"Chưa tải gói ngoại tuyến"` while IndexedDB session/memory storage and the Offline Web Worker reading engine remain fully functional.
