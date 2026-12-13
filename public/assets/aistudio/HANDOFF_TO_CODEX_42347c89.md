# HANDOFF TO CODEX — THE ARCANA KNOWLEDGE CORPUS V3.1 RC2 HOTFIX

Tài liệu bàn giao kỹ thuật cho Codex tích hợp trực tiếp vào ứng dụng THE ARCANA mà không cần viết lại tầng suy luận, không cần AI API và không cần backend.

## 1. Phạm vi & Nguyên tắc bất biến khi tích hợp
- **Offline-first 100%:** Toàn bộ suy luận chạy trên trình duyệt (main thread hoặc Web Worker) và Node.js. Không gọi OpenAI/Gemini/Claude API, không dùng API Key.
- **Không đụng chạm hạ tầng ứng dụng sẵn có:** Không sửa Deck Engine, Memory V1.0 storage layer hay phòng 3D; chỉ nối đầu vào/đầu ra qua hợp đồng dữ liệu dưới đây.

## 2. Điểm vào (Entrypoints) chính thức
- **Browser / Web Worker (khuyên dùng cho Production UI):**
  - `reference_engine/src/browser_adapter.ts` (đã biên dịch tại `reference_engine/dist/browser_adapter.js`).
  - Các hàm chính: `loadArcanaBrowserBundle()`, `createBrowserArcanaEngine()`, `createArcanaWorkerHandler()`, `isValidCachedCorpusBundle()`.
  - Hằng số phiên bản cache: `EXPECTED_CORPUS_CACHE_VERSION = '3.1.0-rc2-hotfix' (đã tách riêng khỏi `engineGeneration: 'v3'` để Browser/Worker luôn chạy `validateContext`)`.
- **Core Platform-Agnostic Engine:**
  - `reference_engine/src/core_engine.ts` (`CoreEngine` class — 0 import `node:*`).
- **Node.js (CLI / QA / SSR / Test):**
  - `reference_engine/src/engine.ts` (`ArcanaReferenceEngine`) và `reference_engine/src/node_adapter.ts`.
- **Runtime Dataset nhỏ gọn cho Frontend:**
  - `runtime_dataset/` (11 shards, tổng 14,87 MB, giữ nguyên `factRequirements` và toàn bộ 10.000 bản ghi) + `runtime_dataset/decoder.mjs`.

## 3. Hợp đồng Input / Output (`reference_engine/src/types.ts`)
- **Input (`EngineInput`):**
  - `userMessage: string`
  - `spread: SpreadCard[]` (`{ cardId: string; orientation: 'upright' | 'reversed'; position?: string; positionIndex?: number }`)
  - `priorFacts?: PriorFactInput[]` (từ Memory V1.0 — sẽ tự động bị xóa sạch nếu `privateSession === true`)
  - `history?: Array<{ role: 'user' | 'assistant'; text: string }>`
  - `privateSession?: boolean`
  - `deletedFactIds?: string[]`, `deletedFactValues?: string[]`
  - `sessionId?: string`, `turnIndex?: number`
- **Output (`EngineOutput`):**
  - `responseText: string` (lời giải tiếng Việt tự nhiên, đã qua `FinalClaimValidator`)
  - `safetyRoute: SafetyRouteResult` (kiểm tra `safetyRoute.blocked` để hiển thị banner hỗ trợ khủng hoảng khi cần)
  - `extractedFacts: AtomicFact[]` (đủ 17 trường chuẩn: `factId`, `factType`, `predicate`, `subjectEntity`, `targetEntity`, `storyId`, `value`, `evidenceText`, `evidenceSpan`, `sourceTurn`, `sourceSession`, `status`, `polarity`, `modality`, `eventTime`, `recordedTime`, `supersededBy`)
  - `reasoningPlan: IntermediateReasoningPlan`
  - `wowInsightUsed`, `signatureInsightUsed`, `selectedFragments`, `shareableCard`, `claimValidationReport`, `repetitionReport`, `latencyMs`.

## 4. Các ranh giới bắt buộc Codex phải giữ nguyên
1. **Hard WOW Gating (`selectWowInsight`):** Không bao giờ nới lỏng sang khớp 1 fact, khớp từ khóa gần giống hay khớp chỉ lá bài.
2. **Atomic Fact Granularity (`negation_and_facts.ts`):** Không tự suy diễn fact gộp (`digital_signal_only`, `mixed_signals`) từ một hành vi đơn lẻ như `"thả tim story"`.
3. **Private Session Hard Gate:** Khi người dùng bật chế độ riêng tư, luôn truyền `privateSession: true` và **không** ghi `extractedFacts` ngược vào Memory V1.0.
4. **Safety Router First:** Không bỏ qua `safetyRoute.blocked`; khi bị chặn, không chạy hiệu ứng lật bài/bói toán.
5. **Two-Tier Retrieval:** Giữ nguyên Tier 1 (hard card + orientation + spreadSize + topic/general compatibility) trước Tier 2 (relevance scoring).
6. **Cache Invalidation:** Khi cập nhật corpus, bắt buộc nâng `EXPECTED_CORPUS_CACHE_VERSION` và `manifestIntegrityHash` để IndexedDB tự làm mới.

## 5. Lệnh kiểm định bắt buộc trước khi merge vào Production
```bash
cd reference_engine
./node_modules/.bin/tsc --noEmit
./node_modules/.bin/tsc -p tsconfig.json
cd ..
node tests/rc2_hotfix_verification.mjs
node tests/rc2_regression_suite.mjs
node reference_engine/scripts/run_resonance_benchmark.mjs
node reference_engine/scripts/run_quality_benchmark.mjs
node reference_engine/scripts/verify_universal_spreads.mjs
python3 scripts/v3_final_validator.py
```
Mọi kiểm thử phải trả về 0 lỗi TypeScript, 0 lỗi điều kiện lá bài trên 10.000 trải bài ngẫu nhiên, 0 false activation trên 64 WOW patterns và 0 rò rỉ `privateSession`.

## 6. Trạng thái dữ liệu & Tài liệu tham chiếu đi kèm
- `BUG_TRACKER.json`: Danh sách 13 lỗi đã tái hiện, sửa và kiểm chứng hồi quy (`FIXED_AND_VERIFIED`).
- `BEFORE_AFTER_REPORT.md` & `reports/RC2_BEFORE_AFTER_150.json`: So sánh nguyên văn 150 ca V3.1 RC gốc vs V3.1 RC2 HOTFIX.
- `HOTFIX_REPORT.md`, `reports/RC2_HOTFIX_VERIFICATION_REPORT.json`
- `FINAL_QUALITY_REPORT.md`, `PERFORMANCE_REPORT.md`, `SECURITY_PRIVACY_REPORT.md`, `KNOWN_ISSUES.md`, `manifest.json`.
