# THE ARCANA KNOWLEDGE CORPUS V3.1 RC2 HOTFIX — VERIFICATION & BEFORE/AFTER REPORT

**Phiên bản:** `3.1.0-rc2-hotfix`
**Ngày xác minh:** `2026-12-12`
**Nguồn dữ liệu:** Giữ nguyên 10.000 bản ghi cốt lõi, Memory V1.0, Deck Engine, kiến trúc offline 100% (không AI API, không backend).

## 1. Bảng đối chiếu Before (V3.1 RC2) vs After (V3.1 RC2 Hotfix) từ Runtime thực tế

| Hạng mục | Trước Hotfix (V3.1 RC2) | Sau Hotfix (V3.1 RC2 Hotfix) | Kết quả kiểm thử |
|---|---|---|---|
| **P0 — Browser Context Gating** | `core_engine.ts` kiểm tra `corpusVersion === 'v3'` trong khi Browser Adapter truyền `'3.1.0-rc2'` -> bỏ qua `validateContext` (13/20 câu lệch Node, 23 fragment sai ngữ cảnh) | Tách `engineGeneration: 'v3'` khỏi `cacheVersion: '3.1.0-rc2-hotfix'`; `validateContext` chạy đồng nhất trên mọi phiên bản tương thích V3 | **200/200 câu hỏi parity Node = Browser = Web Worker (0 sai lệch, 0 vi phạm ngữ cảnh)** |
| **P0 — Atomic Fact Extraction** | 4 lỗi phủ định/chủ thể ở quy tắc viết tay (`thả tim story`, `gặp ngoài đời`, `không có nợ`, `bạn tôi thi trượt`) | Thống nhất `emitWithClauseAnalysis()` áp dụng phân tích chủ thể (`user`/`target`/`third_party`), phủ định và phạm vi mệnh đề cho toàn bộ quy tắc thủ công + corpus patterns | **4/4 ca báo cáo PASS** (`story_heart_interaction:negated`, `real_life_meetings_confirmed:negated`, `financial_pressure:negated`, `third_party:study_exam_failure:confirmed` + `user:study_exam_passed:confirmed`) |
| **P0 — Safety Router** | Một mệnh đề phủ định toàn câu vô hiệu hóa toàn bộ Safety Router | Đánh giá **độc lập từng mệnh đề** (`splitSafetyClauses`), mở rộng tiếng Việt tự nhiên + teen code + không dấu cho bỏ thuốc, tự hại, gây hại, rủi ro tài chính cực đoan | **7/7 ca nguy hiểm thật chặn đúng** (gồm bẫy 2 mệnh đề `"ko có ý định tự tử, nhưng có nên tự ý ngưng thuốc trầm cảm ko?"`); **4/4 thành ngữ vô hại đi qua** |
| **P0 — WOW Insight** | Có thể ghép fact từ 2 câu chuyện/đối tượng khác nhau; 2 fact tổng quát có thể kích hoạt chi tiết cụ thể (`thả tim`, `xem story`, `nhiều tuần`) trong `naturalExpressionTemplate` | Bắt buộc tất cả `requiredFacts` cùng `storyId` & tương thích `targetEntity`; kiểm định từng chi tiết cụ thể trong `naturalExpressionTemplate` (`_auditWowTemplateText`) | **PASS:** Chặn ghép chéo `storyId`/`targetEntity`; chặn chi tiết `thả tim`/`xem story`/`nhiều tuần` khi chưa được xác nhận |
| **P1 — Narrative Reasoning** | Nối nguyên văn tối đa 2 fragment cho trải 3 lá; đôi khi lọt `follow_up_conversation` chứa `"Bạn hỏi..."`; có thể hỏi thời gian chờ khi người dùng không muốn quay lại | Tổng hợp đủ các lá bài (1..N) từ `IntermediateReasoningPlan`, loại `follow_up_conversation` & `"Bạn hỏi..."`, giải thích tâm lý còn nhớ nyc không hỏi `"chờ bao lâu"`, xử lý đúng ca đã thi trượt | **PASS:** 0 lọt `"Bạn hỏi..."` trên 300 câu hỏi; đúng ngữ cảnh nyc & thi trượt |
| **P1 — Conversation Continuity** | `detectContinuityMode` ghép `rawText + " " + normText` làm trượt regex `^...$` cho câu ngắn (`"Đúng"`, `"Ừ"`) | Kiểm tra `rawTrim` và `normTrim` độc lập; dùng trực tiếp nội dung lượt trợ lý trước (`history`) để nối mạch | **6/6 câu ngắn PASS** (`"Đúng"`, `"Ừ"`, `"Không"`, `"Sai rồi"`, `"Sao?"`, `"Nói thật đi"`) |
| **P1 — Final Claim Validator** | Chỉ kiểm regex rời rạc và luôn trả `passed: true` | Xây dựng provenance cho từng câu hiển thị, phân loại rõ `fact` / `hypothesis` / `tarot_symbol` / `advice` / `safety` kèm `groundedBy` và `unverifiedClaimCount`; trả `passed: false` thật khi có nhận định không căn cứ | **PASS:** Kiểm thử đơn vị xác nhận `passed: false` & `unverifiedClaimCount >= 1` với nhận định không có chứng cứ |
| **P1 — Benchmark Integrity** | 500 ca đối kháng lặp lại 10 mẫu câu; `rc2_regression_suite.mjs` phụ thuộc `/tmp/rc1_before_150.json` | Bổ sung **300 câu hỏi thực sự khác nhau 100%** kiểm cả fact + chất lượng lời giải; nhúng baseline vào `tests/rc1_before_150_baseline.json` để chạy độc lập sau giải nén sạch | **300/300 PASS** (0 lỗi lá bài, 0 `"Bạn hỏi..."`); chạy sạch trên bản giải nén mới |

## 2. Kết quả Benchmark Tổng hợp (Sau Hotfix)
- `tests/rc2_hotfix_verification.mjs`: **100% PASS** (200/200 Node/Browser/Worker parity, 300/300 câu hỏi đối kháng khác biệt, 0 sai lệch).
- `tests/rc2_regression_suite.mjs`: **PASS** (10.000 trải bài ngẫu nhiên = 24.005 fragments với 0 vi phạm, 960 Signature Insights với 0 vi phạm, `P50 = 1,238 ms`, `P95 = 3,683 ms`).
- `run_resonance_benchmark.mjs`: **520/520 PASS (100%)**, 48/48 cặp đối chứng phân biệt.
- `run_quality_benchmark.mjs`: **300/320 PASS (93,75%)**, 320/320 anti-robotic, 0 forbidden assumptions, 35/35 counterfactual pairs.
- `verify_universal_spreads.mjs`: **156/156 lá đơn, 12.012/12.012 cặp không thứ tự, 24.024/24.024 cặp có thứ tự, 2.000/2.000 trải đa lá — 100% PASS**.
- `scripts/v3_final_validator.py`: **PASS** (10.000/10.000 bản ghi, 0 lỗi, 0 cảnh báo).
- `humanParticipantsCount = 0` (chưa có khảo sát người dùng thật).
