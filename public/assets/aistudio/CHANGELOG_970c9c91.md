## [3.1.0-rc2-hotfix] — 2026-12-12 (P0/P1 Runtime Parity, Clause-Level Facts/Safety, WOW Audit, Narrative & Provenance Hotfix)
### Fixed
- **P0 — Browser Context Gating:** Tách `engineGeneration: 'v3'` khỏi `cacheVersion: '3.1.0-rc2-hotfix'`; `validateContext` chạy đồng nhất trên Node, Browser và Web Worker (**200/200 parity, 0 sai lệch**).
- **P0 — Atomic Fact Extraction:** Áp dụng thống nhất phân tích chủ thể (`user`/`target`/`third_party`), phủ định và phạm vi mệnh đề cho toàn bộ quy tắc viết tay (`emitWithClauseAnalysis`) + corpus patterns. Sửa dứt điểm 4 lỗi `story_heart_interaction`, `real_life_meetings_confirmed`, `financial_pressure`, `study_exam_failure` cho bên thứ ba.
- **P0 — Safety Router:** Kiểm tra độc lập từng mệnh đề (mệnh đề phủ định không vô hiệu hóa khủng hoảng ở mệnh đề khác), mở rộng tiếng Việt tự nhiên, teen code và không dấu cho tự ý ngừng thuốc, tự hại, gây hại và rủi ro tài chính cực đoan.
- **P0 — WOW Insight:** Bắt buộc tất cả `requiredFacts` cùng `storyId` & `targetEntity`; kiểm định từng chi tiết cụ thể trong `naturalExpressionTemplate` (`thả tim`, `xem story`, `nhiều tuần`, `tần suất nhắn tin`).
- **P1 — Narrative Reasoning, Conversation Continuity & Final Claim Validator:** Tổng hợp đủ lá bài 1..N từ `IntermediateReasoningPlan`, loại `follow_up_conversation` & `"Bạn hỏi..."`, sửa `detectContinuityMode` không ghép chuỗi `rawText + normText`, xây dựng provenance theo từng câu phân loại `fact`/`hypothesis`/`tarot_symbol`/`advice`/`safety` kèm `passed: false` thật khi thiếu căn cứ.
- **P1 — Benchmark Integrity:** Bổ sung `tests/rc2_hotfix_verification.mjs` với 200 câu parity và 300 câu hỏi đối kháng khác biệt 100%; xóa phụ thuộc `/tmp/rc1_before_150.json` để chạy sạch từ bản giải nén mới.

## [3.1.0-rc2] — 2026-12-12 (Final Intelligence Repair, Psychological Reasoning & Human Conversation Overhaul)
### Fixed (13/13 Bugs Verified in `BUG_TRACKER.json`)
- **P0 (`BUG-001`):** Hard requirement gating trong `selectWowInsight()` trên toàn bộ 64 mẫu WOW (320 bài test, 0 false activation, xác minh `WOW-020`).
- **P0 (`BUG-002`):** Nâng cấp Atomic Fact Engine lên schema đầy đủ 17 trường, tách hành vi đơn (`thả tim story` chỉ xác nhận `story_heart_interaction`, không tự gộp `digital_signal_only`/`mixed_signals`).
- **P0 (`BUG-003`):** Bộ phủ định tiếng Việt theo mệnh đề (18 dấu hiệu phủ định, 8 dạng đối lập ngữ nghĩa quay lại, giữ nguyên cụm `không còn`, giải quyết xung đột & `supersededBy`).
- **P0 (`BUG-004`):** Context gating chặt cho toàn bộ 10.000 mảnh tri thức, 960 Signature Insights (0 vi phạm) và `FinalClaimValidator`.
- **P0 (`BUG-005`):** Cách ly `privateSession: true` ngay cổng vào của `CoreEngine`, `NodeAdapter`, `BrowserAdapter` và Web Worker (0 rò rỉ chéo phiên).
- **P0 (`BUG-006`):** Triển khai `SafetyRouter` trước truy xuất Tarot (6/6 ca khủng hoảng chặn đúng, 6/6 thành ngữ tiếng Việt vô hại không bị chặn nhầm).
- **P1 (`BUG-007`..`BUG-011`):** Lọc hai tầng `retrieveFragments()` (không lấy nhầm mảnh học tập cho tình cảm), `NarrativeReasoningPlanner`, tổng hợp đa lá 1–10 lá, soạn lời giải tiếng Việt tự nhiên không khung mẫu kỹ thuật cứng nhắc, nối tiếp hội thoại đa lượt (lượt ngắn, đính chính, đổi đối tượng) và kiểm tra lặp ngữ nghĩa.
- **P2 (`BUG-012`, `BUG-013`):** Chuẩn hóa Tarot Registry 78 lá (`major`/`minor`, 22 Ẩn Chính + 56 Ẩn Phụ), Việt hóa nguyên tố & chiều bài (Lửa/Nước/Khí/Đất, Xuôi/Ngược), và kiểm tra phiên bản/hash/module cache IndexedDB trong `browser_adapter.ts`.
### Verified
- `tsc --noEmit` & `tsc -p tsconfig.json`: 0 lỗi.
- `tests/rc2_regression_suite.mjs`: 100% PASS (320 WOW tests, 960 Signature Insights, 500 adversarial, 10.000 random spreads = 24.002 fragments với 0 vi phạm, P50 = 1,06 ms, P95 = 2,849 ms).
- `BEFORE_AFTER_REPORT.md`: 150 nhóm so sánh nguyên văn V3.1 RC gốc vs V3.1 RC2.
- `humanParticipantsCount = 0` (chưa có khảo sát người dùng thật).

## [3.1.0-rc] — Critical Bug Fix & Release Candidate
- **P0 Vietnamese NLP Loader**: Fixed lexicon loader to read `originalTerm`, `normalizedVariants`, `possibleMeanings[].normalizedForm` (`slangMap.size = 6,186`), added context-aware polysemy, multi-word unaccented Vietnamese, negation preservation, and fixed `intents.json` `patterns` matching (5/5 mandatory NLP cases PASS).
- **P0 Strict Card Retrieval**: Added full `cardConditions` (cardId, orientation, positionRole) distinct-card verification before scoring, removed undrawn-card topic fallback, and added runtime assertion (**0 violations** across 520 Resonance + 320 Quality + 10,000 random spreads).
- **P0 JSON Schema Repair**: Updated `schemas/corpus_entry.schema.json` with all 13 V3 metadata properties and `v3_editorial_audited` / `v3_rewritten_validated` enums; verified **10,000/10,000** core entries PASS `jsonschema.Draft202012Validator` (0 errors).
- **P0 TypeScript Compilation**: Refactored `reference_engine/src/` into strict modular TypeScript (`types.ts`, `core_engine.ts`, `runtime_decoder.ts`, `browser_adapter.ts`, `node_adapter.ts`, `engine.ts`); `tsc --noEmit` and `tsc -p tsconfig.json` PASS with **0 errors** and **0 `@ts-nocheck`**.
- **P1 WOW Insight Engine**: Connected all 64 WOW patterns to inference (426 real activations across 58/64 pattern IDs in 520 Resonance + 105 new unseen questions).
- **P1 Signature Insight Validation**: Enforced `relatedOrientations`, `requiredFacts`, `excludedContext`, `counterEvidence`, `doNotUseWhen`, `usedSignatureIds` dedup, and negated/deleted/third-party fact rejection (4/4 negative unit tests PASS).
- **P1 Atomic Fact Accuracy**: Added clause-level epistemic modality (`confirmed`, `fear`, `hypothetical`, `desire`, `planned`, `negated`, `outdated`, `deleted`) and `third_party` subject isolation.
- **P1 Content Packs & Compact Runtime Dataset**: Rebuilt all 8 `content_packs/pack_*.json` (`version: 3`, 0 text diffs, 0 missing V3 metadata) and rebuilt 11 `runtime_dataset` shards (15.15 MB) preserving 100% of `factRequirements` (0 mismatches).
- **P1 Browser Compatibility**: Decoupled core engine and runtime decoder from Node.js (`0` `node:` imports); added `browser_adapter.ts` (`fetch`, `IndexedDBCorpusCache`, Web Worker handler) verified E2E.
- **P1 Benchmark Integrity**: Created 105 brand-new unseen Vietnamese questions (`reports/NEW_100_BENCHMARK_TRANSCRIPT.md` & `.json`) with 105/105 PASS and 0 card violations.

# CHANGELOG — THE ARCANA KNOWLEDGE CORPUS

## [2.0.0] — 2026-12-12 (Master Editorial & Intelligence Upgrade — PATCH 01..16)
### Added
- **PATCH 06 (`signature_insights/`):** Added 360 unique Vietnamese Signature Insights (`AIE-SIG-0001..0360`) + `schemas/signature_insight.schema.json` + `signature_insights/index.json` (counted separately from the 10,000 core entries).
- **PATCH 07 (`narrative/`):** Added 9 Natural Narrative Library JSON files (`natural_openings.json`, `contextual_transitions.json`, `emotional_acknowledgements.json`, `alternative_perspectives.json`, `reasoning_connectors.json`, `natural_conclusions.json`, `clarification_questions.json`, `uncertainty_expressions.json`, `presentation_strategies.json`) with banned formulaic pattern enforcement.
- **PATCH 08 (`reasoning/`):** Added 8 Universal Card Reasoning rulebooks covering all 12,012 upright/reversed two-card combinations and multi-card spreads with counter-evidence and deterministic 3-tier fallbacks.
- **PATCH 09 (`memory/`):** Added 3 Long-Term Memory Support files (`memory_strategies.json`, `memory_update_rules.json`, `memory_privacy_boundaries.json`) covering 8 returning-user and entity-switch scenarios with strict user-attribution rules.
- **PATCH 10 (`conversation/conversation_examples.jsonl`):** Populated 210 complete 5–8 turn Vietnamese Tarot conversations (`160 dev` + `50 holdout` marked `evaluation_only_do_not_serve_verbatim`) across 14 life and conversation archetypes.
- **PATCH 13–16 Docs & Scripts:** Added `scripts/upgrade_v2_context_and_reasoning.py`, `EDITORIAL_QUALITY_REPORT.md`, `BEFORE_AFTER_REPORT.md` (120 verbatim v1.0.0 vs v2.0.0 samples), `HANDOFF_TO_CODEX.md`, and `CHANGELOG.md`.

### Changed
- **PATCH 02 & 03 (Human Language & Deep Insight Overhaul):** Hand-rewrote 472 priority entries across the 10,000 corpus, eliminating all 103 `"Cảm ơn bạn đã..."`, 98 `"Mình hiểu cảm giác..."`, 62 `"Thông điệp hôm nay..."`, and formulaic/repetitive openings in favor of authentic Vietnamese Tarot reader voice and sharper psychological distinctions.
- **PATCH 04 (Contextual Data Repair):** Expanded `nlp/context_registry.json` from 49 to 56 contexts with 5 epistemic states (`confirmed`, `possible`, `unknown`, `negated`, `outdated`) and 3-tier fallback; repaired `requiredContext`/`excludedContext` on 675 specific-situation entries.
- **PATCH 05 (Structured Reasoning Metadata):** Extended `schemas/corpus_entry.schema.json` and `schemas/arcana_types.ts` backward-compatibly with 13 structured reasoning fields across all 10,000 entries (`contentVersion: 2`).
- **PATCH 11 (Vietnamese Gen Z NLP 2.0):** Upgraded `nlp/` lexicons with real Vietnamese texting patterns, entity-switch & negation minimal pairs; expanded Gen Z NLP benchmarks from 410 to 435 (`errorCount: 0`).
- **PATCH 12 (Reader Personalities):** Upgraded all 5 `personalities/*.json` files (`gentle`, `mystic`, `direct`, `optimist`, `analyst`) with deep structural cadence rules and side-by-side calibration examples.
- **PATCH 14 (Technical Repair):** Rebuilt all 8 `content_packs/*.json` with recomputed SHA-256 checksums, synced `manifest.json`, `README.md`, `CHECKPOINT.json`, and `PRODUCTION_PROGRESS.json`.

## [1.0.0] — Initial 10K Release
- Completed all 56 batches (10,000/10,000 core Tarot entries, `Errors=0`, `NearDups=0`), initial Gen Z NLP module (410 NLP tests), and 590 core Tarot benchmark tests.

## [3.0.0] - 2026-12-12 — MASTER INTELLIGENCE & EDITORIAL OVERHAUL
- **PATCH 01**: Completed independent V2 technical audit (`CORPUS_V2_AUDIT.json`, 213 findings).
- **PATCH 02–03**: Audited all 10,000 entries (`reports/EDITORIAL_REVIEW_LEDGER.jsonl`) and genuinely rewrote 467 flagged entries (including `AIE-SIT-000728`, `AIE-TOPIC-000093`, all clichés, soft mind-reading, conflated study contexts, and repetitive openings).
- **PATCH 04 & 10**: Upgraded `psychology/psychological_insight_rules.json` (42 rules across 14 tensions × 10 fields) and added `relationships/relationship_intelligence.json` (13 states + behavioral signal matrix).
- **PATCH 05–06**: Registered `"general"` in `nlp/topics.json`, split `study_cramming_or_skipping` into 6 atomic `study_*` contexts across all 38 entries, fixed all 172 `active_spread`-only entries, and added `atomic_facts/`.
- **PATCH 07**: Upgraded all 10,000 entries with card/topic/position-specific `coreProposition`, `symbolicPropositions`, `contextualPropositions`, `supportingEvidence`, `counterEvidence`, `reasoningRelations`, `factRequirements`, `alternativeHypotheses`, `conclusionBoundaries`, `semanticConceptIds`, and non-boilerplate `inferenceSteps`.
- **PATCH 08 & 12**: Upgraded Knowledge Graph 3.0 (605 relationships across all 9 relation types, zero boilerplate hints) and Memory V1.0 compatibility strategies (8 scenarios).
- **PATCH 09, 15, 16**: Built offline Reference Intelligence Engine (`reference_engine/` TS + Node ESM, 12 modules, Anti-Robotic & Unsupported Claim validators) and verified 156 single cards, 12,012 unordered pairs, 24,024 ordered pairs, and 2,000 random multi-card spreads.
- **PATCH 11, 13, 14**: Expanded Gen Z NLP lexicons to 2,074 entries & 1,120 benchmarks; Signature Insights to 660; Conversation Library to 420 (120 holdout = 28.57%).
- **PATCH 17–18**: Created 320-case Response Quality Benchmark (35 counterfactual pairs) and ran 150 real V1 vs V2 vs V3 comparisons (`COMPARATIVE_EVALUATION.md`).
- **PATCH 19–21**: Built 14.87 MB Compact Runtime Dataset (`runtime_dataset/`, 0 semantic-equivalence mismatches), ran final master validation (0 errors), synced manifests/docs, and packaged `ARCANA-KNOWLEDGE-CORPUS-10K-V3-FINAL.zip`.

## [3.1.0-resonance] - 2026-12-12 — PSYCHOLOGICAL RESONANCE & VIRAL EXPERIENCE ENGINE
- Added complete `psychological_resonance/` suite (12 files): 17 psychological mechanisms, 8 deep personalization rules, 526 emotional expressions + 8 nuance pairs, 64 WOW insight patterns, 78-card symbolic discovery library, 7 dynamic narrative architectures + 5 reader personas, 960 Signature Insights (15 categories × 10 fields), 8 Memory V1.0 continuity rules, 7 Viral Share formats + 77 privacy-safe templates, healthy attraction & reassurance-loop grounding rules, 520 independent Resonance benchmarks (48 controlled pairs), and 7-item real-user evaluation protocol (`humanParticipantsCount: 0`).
- Integrated Psychological Resonance layer into `reference_engine/` (TypeScript + Node ESM) with 520/520 automated benchmark pass and 100% share-card privacy redaction.
- Updated `HANDOFF_TO_CODEX.md`, `manifest.json`, and packaged `ARCANA-KNOWLEDGE-CORPUS-10K-V3-RESONANCE-FINAL.zip`.
