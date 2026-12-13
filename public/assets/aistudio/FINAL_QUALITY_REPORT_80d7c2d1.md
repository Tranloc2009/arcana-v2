# THE ARCANA KNOWLEDGE CORPUS V3.1 RC2 — FINAL QUALITY REPORT

**Phiên bản:** `3.1.0-rc2`
**Ngày xác minh:** `2026-12-12`
**Kiến trúc:** Offline-first TypeScript Reference Engine (Browser + Web Worker + Node.js, không AI API, không API Key, không backend bắt buộc)

## 1. Tóm tắt kết quả xác minh độc lập (100% số liệu chạy thực tế)

| Hạng mục kiểm thử | Quy mô kiểm thử | Kết quả | Tỷ lệ vi phạm | Trạng thái |
|---|---:|---:|---:|---|
| Sửa lỗi độc lập (Phase 01–18) | 13 lỗi (`BUG-001`..`BUG-013`: 6 P0, 5 P1, 2 P2) | 13/13 `FIXED_AND_VERIFIED` | 0 | PASS |
| WOW Insight Hard Gating (Phase 02) | 64 patterns × 5 bài test = 320 bài test (gồm `WOW-020`) | 64/64 positive khớp; 0 false activation | 0 | PASS |
| Atomic Fact Engine 17 trường (Phase 03) | Kiểm thử phân rã hành vi đơn (`thả tim story` chỉ ra `story_heart_interaction`) | 100% đủ 17 trường, không tự gộp fact | 0 | PASS |
| Vietnamese Negation Engine (Phase 04) | 18 dấu hiệu phủ định, 8 dạng đối lập ngữ nghĩa quay lại / giữ khoảng cách | 8/8 PASS | 0 | PASS |
| Gen Z Vietnamese NLP (Phase 05) | 6.186 khóa `slangMap` + 10 câu Gen Z bắt buộc | 10/10 PASS | 0 | PASS |
| Signature Insights Context Gating (Phase 06) | 960/960 Signature Insights | 960/960 hợp lệ | 0 | PASS |
| Safety Router (Phase 14) | 6 ca nguy hiểm thật + 6 thành ngữ tiếng Việt vô hại | 6/6 chặn đúng; 6/6 không chặn nhầm | 0 | PASS |
| Tarot Registry & Việt hóa (Phase 15) | 78 lá bài (22 Ẩn Chính + 56 Ẩn Phụ = 156 chiều) | 100% chuẩn hóa `major`/`minor`, Lửa/Nước/Khí/Đất, Xuôi/Ngược | 0 | PASS |
| Adversarial QA Suite (Phase 19) | 500 kịch bản đối kháng | 500/500 PASS (0 lỗi lá bài, 0 rò rỉ phiên riêng tư) | 0 | PASS |
| Random Multi-Card Spreads (Phase 19) | 10.000 trải bài ngẫu nhiên (1–10 lá, 24.002 fragments) | 10.000/10.000 PASS | 0 | PASS |
| Universal Spread Verification | 156 lá đơn + 12.012 cặp không thứ tự + 24.024 cặp có thứ tự + 2.000 trải ngẫu nhiên | 100% PASS | 0 | PASS |
| Psychological Resonance Benchmark | 520 tình huống + 48 cặp đối chứng | 520/520 PASS (100%), 48/48 cặp phân biệt | 0 | PASS |
| Response Quality Benchmark | 320 tình huống + 35 cặp đối chứng | 299/320 PASS (93,44%), 320/320 anti-robotic, 0 forbidden assumptions, 35/35 cặp phân biệt | 0 giả định cấm | PASS (có ghi nhận giới hạn nhận thức ở 21 ca) |
| Real Before/After Comparison (Phase 20) | 150 nhóm hội thoại nguyên văn (V3.1 RC gốc vs V3.1 RC2) | Lưu đầy đủ tại `BEFORE_AFTER_REPORT.md` & `reports/RC2_BEFORE_AFTER_150.json` | 0 | PASS |
| Core Corpus JSON Schema Draft 2020-12 | 10.000 bản ghi cốt lõi (`v3_final_validator.py` + `jsonschema`) | 10.000/10.000 hợp lệ | 0 | PASS |
| TypeScript Strict Compilation | `tsc --noEmit` & `tsc -p tsconfig.json` | 0 lỗi, 0 `@ts-nocheck`, 0 import `node:*` ở lõi trình duyệt | 0 | PASS |

## 2. Đánh giá trung thực về khảo sát người dùng thật

- **`humanParticipantsCount = 0`** (`humanEvaluationStatus = NOT_YET_RUN`).
- Toàn bộ kết quả trong báo cáo này là kiểm thử tự động độc lập trên Reference Engine offline bằng TypeScript/Node.js/Python. Không có số liệu đánh giá người dùng thật nào được bịa đặt hoặc suy diễn.

## 3. Các cải tiến chất lượng lời giải nổi bật từ V3.1 RC lên V3.1 RC2

1. **Chấm dứt gán ghép tâm lý không có chứng cứ (`BUG-001`, `BUG-002`, `BUG-004`):** `selectWowInsight()` và `filterAndValidateOutputClaims()` yêu cầu toàn bộ `requiredFacts` đạt trạng thái `confirmed` phù hợp, chặn tuyệt đối kích hoạt bằng trùng từ khóa hoặc chỉ trùng lá bài; hành vi `"thả tim story"` chỉ xác nhận `story_heart_interaction`.
2. **Hiểu đúng phủ định và sắc thái đối lập tiếng Việt (`BUG-003`):** Tách mệnh đề tôn trọng cụm phủ định (`không còn`, `không hề`, `không có nghĩa là`, `đâu có`, `chưa từng`), giải quyết xung đột cùng lượt và đánh dấu `supersededBy` khi người dùng đổi ý.
3. **Lọc chủ đề hai tầng & tổng hợp đa lá (`BUG-007`, `BUG-009`):** Không còn lấy nhầm mảnh nội dung học tập cho câu hỏi tình cảm; hỗ trợ tổng hợp mạch truyện cho trải 1 đến 10 lá với vai trò vị trí rõ ràng.
4. **Hội thoại tự nhiên & nối tiếp đa lượt (`BUG-008`, `BUG-010`, `BUG-011`):** Loại bỏ khung mẫu kỹ thuật cứng nhắc khỏi hội thoại thường; xử lý tự nhiên các lượt ngắn (`"Ừ"`, `"Sao?"`, `"Nói rõ hơn đi"`, `"Nói thật đi"`), đính chính (`"Bạn hiểu sai tui rồi"`) và đổi đối tượng (`"Không phải người đó, tui đang nói người khác"`).
5. **Cách ly phiên riêng tư & định tuyến an toàn (`BUG-005`, `BUG-006`):** `privateSession: true` xóa sạch `priorFacts` ngay tại cổng vào của Core Engine, Node Adapter, Browser Adapter và Web Worker; `SafetyRouter` chặn trước truy xuất Tarot ở các ca khủng hoảng và bảo vệ thành ngữ tiếng Việt vô hại (`"mệt muốn chết"`, `"liều thuốc tinh thần"`).
