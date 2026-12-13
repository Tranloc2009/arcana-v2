# CHANGELOG — ARCANA MINI / THE ARCANA HYBRID EDITION

## [4.0.0] — THE ARCANA Tarot Reader Intelligence 4.0 (Intelligence Training System × Hybrid Corpus 10K × Premium Reading Experience)
- **Root-Cause Output Integrity & Anti-Duplication (`src/shared/readingResponse4.ts`, `server/providers/ckeyConfigStore.ts`, `server/providers/deepseekProvider.ts`)**:
  - Replaced ad-hoc section extraction with a Single Source of Truth `StructuredReading4` normalizer that eliminates repeated sections (2× Góc nhìn tâm lý, 3× Gợi ý thực tế), repairs broken `**` Markdown markers, deduplicates repeated card names/orientations, and detects truncation (`finish_reason === 'length'` or dangling mid-word cut) honestly.
  - Raised DeepSeek CKEY default `max_tokens` from `1000` to `1600` while preserving 1 request per reading/follow-up and zero auto-retries.
- **Premium Reading Interface 4.0 (`src/components/PremiumReadingView.tsx`, `src/components/GoldenInsightCard.tsx`, `src/arcana/ArcanaApp.tsx`, `src/arcana/style.css`)**:
  - Redesigned ONLY the reading display area in luxury mystical obsidian-purple & champagne-gold styling with scannable Smart Bullet Points, 1–3 deduplicated `GoldenInsightCard` highlights, collapsible per-card breakdowns, honest limitation/truncation banners, and 2–3 clickable contextual follow-up chips.
  - Preserved the 3D Tarot room, Deck Engine, 78 RWS card artworks, ASMR audio, Memory V1.0, Offline Engine, and CKEY Settings intact.
- **Intent Understanding 4.0 & Adaptive Response Structures (`src/shared/intentRouter4.ts`)**:
  - Added intent routing across 6 adaptive schemas (Future Partner, Crush/Situationship, Ex-Partner, Study, Career, Follow-up) plus explicit guards against mislabeling a former crush as an ex-partner (`neverLabelAsExPartner`) and unsolicited healing/self-improvement sermons (`suppressUnsolicitedHealing`).
- **Tarot Expert Knowledge & Hybrid Retrieval 4.0 (`src/shared/tarotExpertKnowledge.ts`, `server/corpus/hybridRetriever.ts`)**:
  - Synthesizes Major/Minor arcana balance, 4 Elements, Court Cards, Numerology, Upright/Reversed shifts, and Cross-Card Contrasts with an anti-determinism guard, alongside 8-bucket retrieval accounting (A–H) and psychology calibration suppression.
- **Master System Prompt 4.0, 300-Case Synthetic Dataset, Dynamic Few-Shot & Training Lab 4.0 (`src/shared/promptRegistry4.ts`, `server/training/*`, `src/components/TrainingLabPanel.tsx`, `src/shared/qualityEvaluator4.ts`)**:
  - Added versioned Prompt Registry with rollback (`v4.0-arcana-master` / `v3.0-hybrid-legacy`), 300 synthetic Golden Dataset cases (`200 dev / 50 val / 50 holdout`), 12 Preference Training Pairs covering 12 failure modes (prompt/few-shot/evaluator calibration — not weight-level fine-tuning or DPO), dev-only token-budgeted Dynamic Few-Shot engine, local 100-point Quality Evaluator (auto vs human-review split), and Training Lab 4.0 inside Developer Lab.
  - Added `/docs/INTELLIGENCE_4_REPORT.md` documenting architecture, verification status, and honest live DeepSeek verification boundaries.

## [3.0.0] — THE ARCANA Hybrid Rebirth (Original Experience × Hybrid Intelligence)
- **Restored Original THE ARCANA UI & Assets (`Tranloc2009/the-arcana` @ `03b496a88655746b5e43f4e8e5f94425ffaea955`)**:
  - Copied all 78 real Pamela Colman Smith Rider–Waite–Smith WebP card artworks, `room.webp`, `back.png`, icons, Three.js WebGL 3D card table (`src/arcana/Scene.tsx`), Deck Engine, ASMR Web Audio, IndexedDB Journal, PNG Share Exporter, Offline Web Worker Engine, and Long-Term Memory V1.0.
  - Scoped unlayered original styles under `.arcana-shell` and mounted `HybridDeveloperLabModal` as a sibling outside `<main>` to guarantee pixel-faithful restoration and zero CSS leakage.
  - Replaced native `window.confirm` dialogs with iFrame-safe two-click confirmation and added adaptive software-WebGL `pixelRatio` capping.
- **ReadingEngineAdapter (`src/hybrid/readingEngineAdapter.ts`)**:
  - Exact 1-to-1 78-card index mapping (`36..49` Pentacles, `64..77` Wands) verified by unit tests.
  - Supports all spreads including 10-card Celtic Cross, Free spreads (1–10 cards), and `+ Rút thêm` clarifiers via backend `'custom'` spread validation.
  - Three Intelligence Modes inside Settings (`HYBRID AI`, `AI ONLY`, `OFFLINE`), non-destructive API error recovery (keeps cards on table), honest engine badges, and strict **Private Session → `OFFLINE` (0 external API calls)** enforcement.
- **Corpus 10K V3.1 RC2-HOTFIX Loader Upgrade**:
  - Decodes compact `runtime_dataset/shards/*.json` via `string_tables.json`, 960 Signature Insights, 64 WOW Patterns, and 42 Psychological Rules while honestly reporting `CORPUS_NOT_AVAILABLE` when `/data/corpus/` is unpopulated.
- **Verification & Report**: Added `/docs/HYBRID_REBIRTH_REPORT.md`, expanded unit suite to 25/25 passing tests, verified live `gemini-4-hydrogen` (`GEMINI_CONNECTED`, Grounding `PASSED`), Private Session 0-network proof, and desktop (`1440×900`) + mobile (`390×844`) layouts.

## [2.0.0] — Hybrid Intelligence Architecture & Corpus 10K Integration Framework
- **Preserved V1.0 Baseline (`data/baseline-v1.json`)**: Kept existing server-side Gemini (`gemini-4-hydrogen`, `gemini-3.5-flash-lite`) and Mock providers, API key management, 78-card Rider–Waite–Smith deck, 7-step UI flow, and `AI_ONLY` control arm intact.
- **Manifest-Verified Corpus 10K Importer (`server/corpus/`)**:
  - Audits workspace and `/data/corpus/` against `manifest_61b09f2b.json` (240 files, SHA-256 verification, 10,000 expected core entries, 960 Signature Insights, 64 WOW Patterns, Knowledge Graph, Psychology Rules, NLP & Atomic Facts).
  - Honestly reports `CORPUS_NOT_AVAILABLE` when only the 18 root report/manifest files are present (`0/10,000` core entries) and never fabricates demo corpus entries.
  - Added pure-Node safe ZIP archive importer (`POST /api/corpus/import-zip`) with Zip-Slip and Zip-Bomb protection to activate `CORPUS_READY` immediately once the full `ARCANA-KNOWLEDGE-CORPUS-10K-V3.1-RC2-HOTFIX.zip` archive is uploaded.
- **Smart Context Understanding Engine & Clause-Level Safety Router (`src/shared/contextEngine.ts`, `src/shared/tarotEngine.ts`)**:
  - Vietnamese normalization, Gen Z / teen-code expansion, clause-level subject/polarity/modality extraction, timeline & negation preservation, contradiction/correction/decision-shift tracking.
  - Clause-level independent safety router matching V3.1 RC2 Hotfix (preserves benign Vietnamese idioms while preventing negated clauses from hiding medication-stop or crisis risks).
- **4-Layer Local Hybrid RAG Engine (`server/corpus/hybridRetriever.ts`)**:
  - Layer 1 Context Filtering -> Layer 2 Local BM25 & Knowledge Graph Retrieval -> Layer 3 Intelligent Reranking & Deduplication -> Layer 4 Context Compression, plus Signature Insight Eligibility Engine and Hard-Gated WOW Insight Engine.
- **Grounding Validator 2.0 (`src/shared/groundingValidator.ts`)**:
  - Sentence-level provenance (`fact`, `tarot_symbol`, `hypothesis`, `psychology`, `advice`, `safety`, `unknown`), card integrity verification, ungrounded mind-reading / concrete-detail-leak detection (`passed: false` when unverified claims exist).
- **Dual Mode (`AI_ONLY` / `HYBRID_AI`), `FAST` / `DEEP` Hybrid & Controlled A/B/C Testing**:
  - Added `/api/benchmark/abc` running Arms A, B, and C identically on the same model, question, spread, and fixed cards, plus 6 Holdout scenarios (`ho-01`..`ho-06`) and a collapsible Developer Intelligence Panel.

## [1.0.0] — AI Tarot Lab Baseline
- Standalone Vietnamese AI Tarot Lab with 78 Rider–Waite–Smith cards, 7-step reading experience, 4 spreads, Developer Fixed-Card Mode, multi-turn follow-up conversation, 24 synthetic Vietnamese benchmarks, Mock Mode (default) + server-side Gemini Mode, and Connection Status telemetry.
