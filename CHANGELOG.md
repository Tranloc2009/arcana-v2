# CHANGELOG — THE ARCANA COMMERCIAL EDITION

## [5.2.0] — THE ARCANA V5 One-Tap Google Authentication & Server-Verified `/admin` CKEY Portal
- **Official Google Identity Services (GIS) & RS256 Server Verification (`server/auth/googleIdTokenVerifier.ts`, `src/lib/googleIdentity.ts`, `migrations/003_google_one_tap_auth.sql`)**:
  - Replaced consumer email/password/OTP registration friction completely with **Google One-Tap & Continue with Google** (`POST /api/auth/google/verify`), verifying RS256 signatures against Google's official JWKS (`https://www.googleapis.com/oauth2/v3/certs`) with minimal identity claims only (never requesting Gmail/Drive/Contacts).
  - Enforced **Google Subject ID (`google_sub`)** as the sole authoritative identity key (`migrations/003_google_one_tap_auth.sql` drops legacy `users_email_key` so two distinct Google subjects never auto-merge on email).
  - Permanently disabled public unverified email registration (`POST /api/auth/register` -> `403 PUBLIC_EMAIL_REGISTRATION_DISABLED`) and restricted `POST /api/auth/login` strictly to server-bootstrapped Admin accounts to block Free quota farming.
  - Upgraded server sessions to **30-day rotatable `HttpOnly` cookies** (`SameSite=Lax`, `Secure` on HTTPS, CSRF header protection), automatic session rotation on re-login, and multi-device session revocation (`POST /api/auth/sessions/revoke-all`) — zero Google or session tokens in `localStorage`.
  - Updated OWASP headers (`Cross-Origin-Opener-Policy: same-origin-allow-popups` and CSP directives for `https://accounts.google.com/gsi/*` and Google avatars).
- **Luxury Minimal One-Tap UI & Zero-Cost Welcome Unlock (`src/components/OneTapLoginModal.tsx`, `src/components/GoogleSignInButton.tsx`, `src/components/WelcomePreviewCard.tsx`, `src/components/CommercialPanels.tsx`, `src/arcana/ArcanaApp.tsx`)**:
  - Updated `LoginUnlockCard` with exact One-Tap unlock copy (`"✦ Trải bài của bạn đã sẵn sàng"`, `"Đăng nhập miễn phí để đọc toàn bộ lời giải."`, `"Tiếp tục với Google"`, `"Không cần mật khẩu. Không cần xác minh email với ARCANA. Không cần thanh toán."`), preserving cards, question, 3D scene, and scroll position in-place with **0 extra DeepSeek calls** and **0 Free quota deducted**.
  - Added luxury obsidian-purple frosted glass `OneTapLoginModal` for Account sign-in, Google avatar display, and `"Đăng xuất mọi thiết bị"` in `AccountPanel`.
- **Dedicated Server-Verified `/admin` Portal (`src/components/AdminPortalModal.tsx`, `src/hybrid/HybridDeveloperLabModal.tsx`)**:
  - Mounted `CkeySettingsSection` (encrypted AES-256-GCM server-side CKEY API Key entry, Base URL, Model ID, connection test) inside the `/admin` Admin Console — completely hidden from regular customers on `/`.
- **Acceptance Suite & Setup Guide (`server/oneTapAuth.test.ts`, `docs/GOOGLE_AUTH_SETUP_V5.md`, `.env.example`)**:
  - Verified **100 / 100** automated tests across 13 suites (covering all 12 §9 scenarios with real RS256-signed test JWTs offline) and clean `npm run build`.

## [5.1.0] — THE ARCANA 5.0 Smart Usage Economy (Token-Based Quota × 5-Hour & Weekly ICT Limits × Guest Welcome Preview & Zero-Cost Unlock)
- **Product Catalog V2 (`src/shared/productCatalog.ts`, `migrations/002_smart_usage_economy.sql`)**:
  - Replaced fixed-turn packs completely with transparent 30-day non-recurring AI Usage Point plans (`FREE 0đ · 150/200`, `MINI 19.000đ · 400/1.000`, `PLUS 39.000đ · 800/2.500` recommended, `PREMIUM 69.000đ · 1.500/6.000`), all editable dynamically from Admin Dashboard without retroactively cutting active 30-day entitlements.
- **Smart Token-Based Usage Engine & Dual Limits (`src/shared/usageEconomy.ts`, `server/economy/usageEconomyStore.ts`)**:
  - Implemented versioned formula (`weightedTokens = inputTokens + 4 × effectiveOutputTokens`, `usagePoints = ceil(weightedTokens / 60)`), no double-counting of reasoning tokens already in output, bounded conservative estimation labeled `estimated`, rolling 5-hour session window, Monday 00:00 `Asia/Ho_Chi_Minh` weekly reset (no rollover), atomic pre-flight reservation → actual settlement / excess refund / full failure refund (while logging real operational spend of failed calls), and 30-day upgrade preservation + auto-revert to FREE on expiry.
- **Adaptive Intelligence Budget (`fast` / `standard` / `deep`)**:
  - Wired `"Nhanh"`, `"Tiêu chuẩn"` (default), and `"Chuyên sâu"` into `hybridOrchestrator.ts`, `tokenBudgetManager.ts`, and `ArcanaApp.tsx` with friendly consumption hints and conscious lighter-mode recovery suggestions when quota is insufficient for heavier modes.
- **Guest-First Onboarding, Welcome Preview & Zero-Cost Unlock (`server/economy/welcomePreviewBuilder.ts`, `src/components/WelcomePreviewCard.tsx`, `server.ts`)**:
  - Guests enter the 3D room directly with `"Bắt đầu trải bài"` without forced login, receive a strictly server-trimmed preview (2–3 concrete points + pure skeleton locked area — zero full response leaked to client + unmasked safety alerts), and unlock the full reading after free registration/login (`LoginUnlockCard`) with **0 extra DeepSeek calls** and **0 Free quota deducted**, protected by signed HttpOnly `arcana_guest` cookie, 60-minute TTL, cross-guest ownership checks, IP spam rate limiting, and separate Welcome daily budget.
- **Usage Dashboard & Admin Revenue/Cost Control (`src/components/UsageDashboard.tsx`, `src/components/AdminEconomyPanel.tsx`, `docs/COST_ANALYSIS_AND_ECONOMY_V5.md`)**:
  - Built AI-service style Usage Dashboard (5H & Weekly progress bars with 0–69% / 70–89% / 90–100% severity colors, exact reset times, expandable consumption breakdown) and Admin-only Revenue & Cost Control panel (all 16 privacy-safe KPIs + dynamic plan/budget/pause/kill-switch controls).
- **Verification**: Added `server/smartUsageEconomy.test.ts` covering all §17 security & regression invariants (`99/99` tests PASS across 12 suites), plus full Desktop (`1280×800`) & Mobile (`390×844`) Browser QA with 0 console/page errors.

## [5.0.0] — THE ARCANA 5.0 Commercial Edition (Vietnam Market · Corpus V5 · Intelligence V5 · Commerce & OWASP Hardening)
- **P0 Root Cause Fixes (`src/shared/inputLimits.ts`, `src/shared/intentRouter4.ts`, `src/shared/readingResponse4.ts`, `src/arcana/ArcanaApp.tsx`)**:
  - Removed frontend `maxLength={400}` silent truncation and synchronized single-source-of-truth Unicode NFC input validation (`2,500` chars) across question & follow-up inputs, UI counters, backend API, and prompt builders.
  - Resolved P0 `người mới` misclassification in `intentRouter4.ts` with clause-level weighting, Vietnamese colloquial/teen-code normalization, and 8-state `RelationshipEntityState` separation (`unmet_future_partner`, `new_person_present`, `new_person_talking`, `getting_to_know`, `current_crush`, `past_unrequited_crush`, `actual_ex_partner`, `current_partner`).
  - Strengthened `StructuredReading4` with card/orientation/position integrity verification (`verifyResponseCardIntegrity`), strict truncation/finish_reason detection, zero duplicate rendering, Offline multi-card Golden Insight promotion, and 1-card follow-up de-duplication.
- **Corpus 10K Deep Integration & V5 Expansion (`scripts/corpusPipeline.ts`, `server/corpus/corpusLoader.ts`, `server/corpus/derivedKnowledgeV5.ts`, `knowledge/`)**:
  - Imported immutable `ARCANA-KNOWLEDGE-CORPUS-10K-V3.1-RC2-HOTFIX.zip` once into dev (`knowledge/source-v3.1/`), fixed all 3 broken module extractors (`psychological_resonance`, `emotional_vocabulary`, `contextual_reasoning`) based on real V3.1 schemas (14/14 modules LOADED, 240/240 SHA-256 verified, 0 schema errors, 10/10 emotional granularity).
  - Created 960 curated, card-anchored V5 derived records across 16 real gap categories (10,960 total unique records) and compiled a server-side private runtime artifact (`knowledge/runtime/corpus-v5-runtime.json.gz`, 2.60 MB, strictly outside `public/`) gated at build time by `corpus:validate`, `corpus:compile`, and `corpus:verify`.
- **Intelligence V5, Multi-channel Retrieval & Token Budget (`src/shared/contextSnapshotV5.ts`, `server/corpus/hybridRetriever.ts`, `src/shared/tarotExpertKnowledge.ts`, `src/shared/promptRegistry4.ts`, `server/providers/tokenBudgetManager.ts`)**:
  - Built 11-field `ContextSnapshotV5` with Trie longest-valid-match Vietnamese phrase matching, clause/negation scope, entity & timeline tracking.
  - Upgraded retrieval to 8 channels + Reciprocal Rank Fusion (`RRF`, `k=60`) + Maximal Marginal Relevance (`MMR`) + hard pre-ranking eligibility gates.
  - Activated `v5.0-arcana-commercial` (`MASTER_SYSTEM_PROMPT_5`, ARCANA reader persona, anti-cliché & commercial ethics guards) with instant zero-downtime rollback to `v4.0-arcana-master` / `v3.0-hybrid-legacy`, plus `TokenBudgetManager` enforcing 1-request Hybrid architecture without truncating user questions or responses.
- **Mega Training Dataset (1,200), 240 Preference Pairs, Contrastive Suite & 5,000 `fast-check` QA (`server/training/*`, `server/qaMegaSuite.test.ts`)**:
  - Expanded dataset to 1,200 cases across 11 topics with group-isolated `720 dev / 240 val / 240 holdout` split (0 group/corpus overlap), 240 preference pairs across 24 real failure classes, adaptive 0/1/2 dev-only Dynamic Few-Shot (≤ 420 tokens), contrastive minimal pairs + IR metrics evaluation, 5,000 `fast-check` property runs, and 16-case live evaluation batch (`knowledge/evaluation/live-eval-batch-16.json`, `LIVE API NOT VERIFIED`).
- **Consumer Experience, Accounts, Monetization & Legal Pages (`src/arcana/ArcanaApp.tsx`, `src/components/CommercialPanels.tsx`, `src/lib/commercialClient.ts`, `src/shared/productCatalog.ts`)**:
  - Transformed consumer navigation to minimalist 5-item bar (`Trang chủ`, `Xem Tarot`, `Nhật ký`, `Gói dịch vụ`, `Tài khoản`) with zero Developer Lab, CKEY, Corpus Importer, or Mock Mode exposure to non-admin users; added adaptive 3D quality for mobile/weak devices, Privacy/Memory V1 opt-in controls (export/delete), 4 transparent non-recurring VND tiers (`FREE 0đ`, `MINI 9.000đ`, `PLUS 29.000đ`, `PREMIUM 59.000đ`), and 6 honest pre-launch legal pages.
- **PostgreSQL Commerce, PayOS, ACID Usage Ledger, OWASP Hardening & Cost Protection (`migrations/001_commercial_v5_init.sql`, `server/db/*`, `server/auth/*`, `server/commerce/*`, `server/security/*`, `server.ts`)**:
  - Added transactional PostgreSQL schema & atomic ACID store, `scrypt` + HttpOnly cookie + CSRF authentication, `@payos/node` + HMAC-SHA256 idempotent webhook verification (`payos_mock_staging` when `PAYOS_LIVE_ENABLED=false`), atomic reserve/settle/refund `UsageLedger` (double-click & failure-refund safe), Cost Protection (global daily/monthly budgets, per-user/IP rate limits, circuit breaker, kill switch), Responsible AI free crisis/violence/harm triage, and server-verified Admin RBAC across all 11 internal/dev routes (public `/api/admin/claim` disabled in production).
- **Production Deployment & Browser QA (`Dockerfile`, `.dockerignore`, `deploy/cloudrun.service.yaml`, `docs/DEPLOYMENT_RUNBOOK_V5.md`, `docs/PRODUCTION_READINESS_REPORT_V5.md`)**:
  - Verified Desktop (1280×800) & Mobile (390×844) production build in live browser with 0 console/page errors, fixed 5 discovered UI/UX issues, and verified `npm run test:all` (95/95 tests across 11 suites) + `npm run build` PASS.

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
