# THE ARCANA 5.0 — COMMERCIAL EDITION · PROGRESS & AUDIT LOG

## 1. Repository Audit & Baseline Checkpoint (Phase 0)

- **Repository:** `https://github.com/Tranloc2009/arcana-v2`
- **Verified Base Commit SHA (`main`):** `18ed5f6da1a89c28a3f915add3669840fd7ce3a7` (`2026-12-13T12:22:58Z` — `feat: Initialize ARCANA MINI AI Tarot Lab application`)
- **Working Branch:** `feature/arcana-commercial-v5` (main preserved intact, no force push)
- **Runtime Toolchain Verified:** Node `v26.15.0`, npm `11.21.3`, TypeScript `tsc --noEmit` (`0` errors), baseline unit tests `76 / 76` passing.
- **Source Corpus Archive Verified:** `ARCANA-KNOWLEDGE-CORPUS-10K-V3.1-RC2-HOTFIX.zip` (23.44 MB, 241 files, 10,000 core entries + Neon psychology/WOW/KG/NLP/conversation modules).

### Confirmed Root Causes & Commercial Gaps Found During Source Audit

1. **P0 — Frontend Input Truncation (`src/arcana/ArcanaApp.tsx`):**
   - Question `<textarea>` hardcoded `maxLength={400}` and `<small>{q.length}/400</small>`, silently truncating valid Vietnamese questions even though backend `/api/reading` supports up to `2,500` characters.
   - Follow-up `<input>` had no synced maxLength indicator or validation aligned with backend (`2,000` / `2,500` chars).
   - Offline `src/arcana/engine.ts` / `question.ts` & prompt builders must be verified not to truncate valid long inputs.
2. **P0 — Intent Misclassification (`src/shared/intentRouter4.ts`):**
   - Line 320 matched literal `nguoi moi` inside `future_partner` (+10 score) AND lines 346-349 suppressed `crush_love` to `<= 3` and zeroed `ex_partner`, misclassifying queries about a new person already present/talking/crushing ("người mới đang tìm hiểu", "người mới nhắn tin", "thích người mới") as `future_partner` (unmet future partner).
   - Needs nuanced entity/relationship-state classification distinguishing: unmet future partner, new person already present/talking, getting-to-know/situationship, current crush, past unrequited crush, actual ex-partner, current partner.
3. **P0 — Response Integrity (`src/shared/readingResponse4.ts`, `src/shared/groundingValidator.ts`):**
   - Good baseline in `StructuredReading4`, needs hardening for card/orientation/position mismatch verification, zero duplicate rendering, explicit `finish_reason` + token usage + parser error tracking, and strict rejection of incomplete readings being marked complete.
4. **Corpus Packaging (`server/corpus/corpusLoader.ts`):**
   - `data/corpus/` excluded in `.gitignore` and absent on fresh checkout (`CORPUS_NOT_AVAILABLE`).
   - Needs one-time dev import from `ARCANA-KNOWLEDGE-CORPUS-10K-V3.1-RC2-HOTFIX.zip` into immutable `knowledge/source-v3.1/` + `knowledge/derived-v5/` + `knowledge/runtime/` + `knowledge/manifests/` + `knowledge/evaluation/`, with build-time `corpus:validate`, `corpus:compile`, `corpus:verify` scripts and high-quality V5 derived knowledge expansion (up to 1,500 gap-filling records).
5. **Security & Public Dev Endpoints (`server.ts`, `server/providers/ckeyConfigStore.ts`):**
   - `/api/corpus/import-zip`, `/api/corpus/reload`, `/api/corpus/report`, `/api/benchmark/abc`, `/api/training/*`, `/api/provider/*`, `/api/admin/claim`, `/api/models`, `/api/verify-gemini` are publicly reachable or allow public first-claim admin takeover.
   - Must disable public admin claim in production, enforce server-side RBAC/session auth, CSRF/CORS/CSP/XSS/rate-limiting, IDOR isolation, and strict cost protection (global daily/monthly budgets, per-user/IP rate limits, circuit breaker, emergency kill switch, idempotency).
6. **Consumer UX vs Developer Lab (`src/arcana/ArcanaApp.tsx`):**
   - Currently exposes CKEY settings, Corpus 10K status, Mock Mode fallback button, Hybrid Telemetry `<details>`, and Developer Lab launcher directly in consumer Settings and Reading aside.
   - Must transform into a clean Vietnamese consumer Tarot product (Trang chủ · Xem Tarot · Nhật ký · Gói dịch vụ · Tài khoản + Legal pages), moving Developer/Admin Lab strictly behind server-verified Admin/dev routes.
7. **Commerce, Accounts & Usage Ledger:**
   - Needs real User Account / Auth system, transactional storage layer (PostgreSQL adapter + SQLite/transactional local DB for zero-config local dev & tests), Server-side Product Catalog (FREE / MINI 9.000đ / PLUS 29.000đ / PREMIUM 59.000đ), PayOS (`@payos/node`) integration with HMAC webhook verification & mock staging provider, atomic Usage Ledger (reserve → settle / refund with idempotency), and Privacy/Memory/Safety controls.

### Existing Modules Audited & Retained for Reuse

| Module | Status | Reuse Plan |
|---|---|---|
| `server.ts` | Working baseline | Refactor & harden with auth, commerce, ledger, cost guard, admin RBAC |
| `server/corpus/corpusLoader.ts` | Working (0 schema errors on hotfix) | Extend to load compiled `knowledge/` runtime + V5 derived layer |
| `server/corpus/hybridRetriever.ts` | Working BM25 + 6-stage WOW | Upgrade to V5 Multi-channel + RRF + MMR + hard eligibility |
| `server/providers/ckeyConfigStore.ts` | Working encrypted store | Harden admin bootstrap (disable public claim), add global budgets & kill switch |
| `server/providers/deepseekProvider.ts` | Working OpenAI-compat CKEY | Add Token Budget Manager, timeout/circuit breaker, exact usage accounting |
| `server/providers/hybridOrchestrator.ts` | Working 1-call architecture | Upgrade to V5 context snapshot, RRF retrieval, V5 master prompt & safety |
| `server/training/*` | Working 300 cases / 12 pairs | Expand to 1,200 cases (720/240/240), 240 preference pairs, contrastive suite, dynamic few-shot V5 |
| `src/shared/intentRouter4.ts` | P0 bug (`nguoi moi`) | Fix P0 + upgrade to Vietnamese Intelligence V5 & 8-state relationship distinction |
| `src/shared/contextEngine.ts` | Working local NLP | Upgrade with Context Snapshot V5, clause/negation scope, entity/timeline tracking |
| `src/shared/groundingValidator.ts` | Working V2 validator | Strengthen card/orientation/position & epistemic/safety guards |
| `src/shared/promptRegistry4.ts` | Working registry + rollback | Add Master System Prompt V5 (ARCANA persona) & keep rollback |
| `src/shared/qualityEvaluator4.ts` | Working 100-pt evaluator | Align with V5 acceptance & failure taxonomy |
| `src/shared/readingResponse4.ts` | Working parser/normalizer | Harden deduplication, markdown validity, completeness & card-integrity verification |
| `src/shared/tarotExpertKnowledge.ts` | Working RWS expert engine | Expand V5 cross-card contrast, symbolism, anti-determinism & epistemic provenance |
| `src/components/PremiumReadingView.tsx` & `GoldenInsightCard.tsx` | Working champagne UI | Upgrade Golden Insight V5 & hide dev telemetry from consumer view |
| `src/arcana/ArcanaApp.tsx` & `Scene.tsx` | Working 3D room & offline engine | Keep 3D room/ASMR/Offline; fix P0 input limit; upgrade to Commercial Consumer UX |
| `src/hybrid/readingEngineAdapter.ts` | Working bridge | Connect authenticated hybrid readings, entitlement checks, idempotency & offline fallback |

---

## 2. Phase Execution Tracker

| Phase | Scope | Status | Verification Summary |
|---|---|---|---|
| **PHASE 0** | Repository audit, branch `feature/arcana-commercial-v5`, baseline test & progress doc | `DONE` | Base SHA `18ed5f6da1a89c28a3f915add3669840fd7ce3a7`; `tsc` 0 errors; 76/76 baseline tests pass |
| **PHASE 1** | Fix P0 input truncation (2,500 chars), P0 intent misclassification (`nguoi moi` & 8 states), P0 response integrity | `DONE` | 80/80 tests pass (`phase1P0.test.ts`: 399..2501 boundary, NFC Unicode, 8 relationship states, card/orientation/position & truncation guards) |
| **PHASE 2** | Import Corpus 10K V3.1 RC2-HOTFIX, build `knowledge/` pipeline (`corpus:validate/compile/verify`), add V5 derived expansion (up to 1,500 records) | `DONE` | 240/240 SHA-256 verified, 14/14 modules LOADED (0 schema errors, 10/10 emotional granularity, 534 emotional expressions, 46 resonance mechanisms, 103 contextual reasoning), +960 curated V5 derived records (10,960 total), 2.60 MB private runtime bundle verified |
| **PHASE 3** | Intelligence V5: Multi-channel Retrieval + RRF + MMR, Vietnamese Context Snapshot V5, Tarot Expert V5, Emotional Resonance V5, Master Prompt V5, Token Budget Manager | `DONE` | 84/84 tests pass (`intelligence5.test.ts`: ContextSnapshotV5, 8-channel RRF+MMR on 10,960 entries, low redundancy <0.45, anti-missing-element guard, Master Prompt V5 + rollback, Token Budget Manager) |
| **PHASE 4** | Mega Training Dataset (1,200 cases 720/240/240), 240 Preference Pairs, Contrastive Training + fast-check (5,000 property cases), Dynamic Few-Shot V5, Automated QA Suite | `DONE` | 1,200 cases (720/240/240, 0 group/corpus overlap), 240 pairs (24 classes), Holdout intent >= 95% (0 `người mới` misses), IR metrics on 10,960 entries (100% eligibility, MRR >= 0.90, nDCG >= 0.80), 5,000 fast-check cases PASS, 16-case live eval batch prepared (`LIVE API NOT VERIFIED`) |
| **PHASE 5** | Consumer UI (Trang chủ, Xem Tarot, Nhật ký, Gói dịch vụ, Tài khoản, Legal pages), Adaptive 3D mobile quality, Privacy/Memory V1 controls, Admin Lab gated | `DONE` | Clean 5-item consumer nav, zero dev/CKEY/Corpus/Mock UI in consumer DOM, `PricingPanel` (4 VND tiers + VietQR + staging webhook), `AccountPanel` (auth/Memory opt-in/export/delete/orders/ledger), `LegalPanel` (6 legal tabs), adaptive 3D light mode, `tsc` 0 errors, `vite build` 933ms, 95/95 tests PASS |
| **PHASE 6** | PostgreSQL/Transactional DB schema & migrations, Auth/Accounts, Product Catalog (VND), PayOS (`@payos/node`) + Mock Staging, Idempotent Usage Ledger | `DONE` | PostgreSQL migration `001`, atomic transactional store, scrypt Auth+CSRF, authoritative VND catalog, `@payos/node` + HMAC webhook verifier, idempotent atomic reserve/settle/refund ledger (`commerceAndSecurity.test.ts` PASS) |
| **PHASE 7** | OWASP Security Hardening (RBAC, disable public admin claim, CSRF/CORS/CSP/XSS/IDOR), Cost Protection (daily/monthly budgets, rate limits, circuit breaker, kill switch), Responsible AI Safety | `DONE` | All 11 admin/dev routes RBAC-gated (403), prod public admin claim disabled, IDOR & CSRF verified, CSP/HSTS/XSS headers active, kill switch & circuit breaker tested, free crisis/violence/harm triage verified |
| **PHASE 8** | Browser QA (Desktop/Mobile/Offline/Reload/Error/Payment return), Full regression & Production Build verification | `DONE` | Verified live on production build (`http://localhost:3005`) at Desktop 1280×800 & Mobile 390×844: 0 console/page errors, 0 Developer UI leaks, 2,501-char overflow guard + 469-char Vietnamese Unicode intact, full Offline 3-card reading & follow-up without popups, account register + PayOS mock webhook (`0 -> 3 lượt`) + reload HttpOnly cookie persistence, Hybrid 403/401 graceful Offline fallback with 0 turn loss, all 6 Legal tabs verified; fixed all 5 browser-discovered UI/UX bugs (`div[role="status"]` scoping, Desktop header gap +12px/+12px, high-contrast `Thử lại`, Mobile `.resume` above footer, Offline Golden Insight + 1-card follow-up); `test:all` 95/95 PASS + `vite build` PASS |
| **PHASE 9** | Docker/Cloud Run deployment config, health/readiness endpoints, backup/restore/rollback runbooks, Legal & Launch Readiness Report | `DONE` | Created `Dockerfile` (multi-stage non-root + build-time `corpus:verify` gate), `.dockerignore`, `deploy/cloudrun.service.yaml`, `.env.example`, `docs/DEPLOYMENT_RUNBOOK_V5.md`, `docs/PRODUCTION_READINESS_REPORT_V5.md`, updated `CHANGELOG.md`; final `npm run test:all` + `npm run build` verified |
| **SMART USAGE ECONOMY (V5.1)** | Replace fixed turns with Token-Based AI Usage Points, Dual Limits (5H + Weekly ICT), Adaptive Budget (Nhanh/Tiêu chuẩn/Chuyên sâu), Guest-First Welcome Preview + Zero-Cost Unlock, Usage Dashboard & Admin Revenue/Cost Control | `DONE` | `migrations/002_smart_usage_economy.sql`, `src/shared/productCatalog.ts` V2, `src/shared/usageEconomy.ts`, `server/economy/*`, `WelcomePreviewCard.tsx`, `UsageDashboard.tsx`, `AdminEconomyPanel.tsx`, `docs/COST_ANALYSIS_AND_ECONOMY_V5.md`; **99/99 tests PASS** across 12 suites + Desktop 1280×800 & Mobile 390×844 Browser QA PASS (0 console errors) |

---

## 3. Known Blockers & Honest Pre-Launch Constraints

- **LIVE API NOT VERIFIED:** `CKEY_API_KEY` is not provisioned in this local environment; zero paid DeepSeek API calls are made automatically. Live verification requires operator-approved budget and key + commercial ToS confirmation for `deepseek-v4.1-flash` on `api.xah.io/v1`.
- **PAYMENT NOT VERIFIED:** Real PayOS merchant credentials (`PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`) are not configured; staging uses a deterministic mock PayOS provider with identical signature verification and transactional ledger flows.
- **LEGAL REVIEW REQUIRED:** Business entity registration, tax compliance, Vietnamese e-commerce / personal data protection (PDPD), asset licensing, and upstream AI commercial rights must be verified by the project owner before accepting real VND payments.
