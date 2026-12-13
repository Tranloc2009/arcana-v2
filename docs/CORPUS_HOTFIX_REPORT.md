# CORPUS INTEGRATION HOTFIX REPORT — ARCANA KNOWLEDGE CORPUS 10K V3.1 RC2-HOTFIX

## 1. Tóm tắt các vấn đề phát hiện qua Developer Lab & nguyên nhân gốc

| Hạng mục Developer Lab trước Hotfix | Giá trị trước Hotfix | Nguyên nhân gốc xác minh từ `manifest.json` (240 tệp) & `CHANGELOG.md` | Trạng thái sau Hotfix |
| :--- | :--- | :--- | :--- |
| **Schema errors** | `420` | Bộ importer cũ áp nhầm `corpus_entry.schema.json` cho toàn bộ thư mục `conversation/`, trong đó `conversation/conversation_examples.jsonl` chứa đúng **420 ví dụ hội thoại nhiều lượt** (`300 dev + 120 holdout` gắn nhãn `evaluation_only_do_not_serve_verbatim`) dùng cấu trúc mảng `turns`/`messages` thay vì `text`/`content` đơn. | **Đã khắc phục (`0` lỗi schema)** — tách riêng `ConversationExample` validator và bảo toàn đủ 420 bản ghi + giữ nguyên cờ holdout. Không xóa dữ liệu, không tắt schema validation. |
| **WOW Insight Patterns** | `0 / 64` | `psychological_resonance/wow_insight_patterns.json` (136 KB, 64 mẫu chia 8 nhóm) dùng cấu trúc lồng theo nhóm (`categories[].patterns` / `naturalExpressionTemplates` / `coreInsight`) không khớp với bộ trích mảng phẳng 4 khóa cũ (`extractArrayFromJson`). | **Đã khôi phục (`64 / 64` khi nạp ZIP)** kèm bộ giải nén cấu trúc sâu `extractStructuredRecords()` và **Pipeline 6 tầng** (`Semantic Understanding → Candidate Retrieval → Context Eligibility → Counter Evidence Check → AI Composition → Validation`). |
| **Psychological Reasoning Rules** | `MISSING` | `psychology/psychological_insight_rules.json` (42 quy tắc trên 14 trục xung đột) không khớp cấu trúc phẳng cũ; đồng thời loader cũ chưa nạp các phân hệ tâm lý thực tế khác trong bộ dữ liệu Neon (`emotional_granularity.json`, `human_needs.json`, `resonance_rules.json`, `grounding_rules.json`, `memory_context_rules.json`, `emotional_vocabulary.json`, `symbolic_connections.json`, `reasoning/*.json`, `narrative/*.json`, `relationships/relationship_intelligence.json`). | **Đã khôi phục toàn bộ phân hệ tâm lý Neon** kèm chỉ mục hóa, truy xuất có chọn lọc theo ngữ cảnh và hiển thị minh bạch trong Developer Lab. |
| **Knowledge Graph** | `605 / 1` | Lỗi trộn đơn vị: `expectedCount` ghi cứng `1` (số tệp) trong khi `loadedCount` đếm `605` (số quan hệ đồ thị). | **Đã tách rõ cột Tệp (`2/2 tệp`) và Bản ghi (`605 / 605 quan hệ đồ thị`)**. |
| **Vietnamese Gen Z NLP & Atomic Facts** | `22 / 3` | Lỗi trộn đơn vị: `expectedCount` ghi cứng `3` (tệp `atomic_facts`) trong khi `loadedCount` cộng `19 + 3 = 22` tệp; chưa đọc định dạng V3.1 có cấu trúc (`originalTerm`, `normalizedVariants`, `possibleMeanings[].normalizedForm`). | **Đã tách rõ cột Tệp (`22/22 tệp`) và Số lượng từ khóa/quy tắc**, đồng thời áp dụng từ điển Gen Z NLP vào bước mở rộng truy vấn BM25. |

---

## 2. Báo cáo chi tiết điều tra 420 lỗi Schema

| Đường dẫn tệp | Record ID (phạm vi) | Schema bị áp nhầm trước đây | Trường báo lỗi | Kiểu thực tế | Kiểu mong đợi | Nguyên nhân | Phương án xử lý |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `conversation/conversation_examples.jsonl` | 420 bản ghi (`300 dev` + `120 holdout`) | `corpus_entry.schema.json` | `text` / `content` | `undefined` (bản ghi dùng `turns: Array<{role, text}>` hoặc `messages: Array<{role, content}>`) | `non-empty string` | Importer cũ quét mọi tệp `.jsonl` trong `conversation/` vào luồng nạp Core 10K (`mapRawToCorpusEntry`), không phân tách dữ liệu hội thoại nhiều lượt với `follow_up_responses.jsonl`. | Định tuyến riêng `conversation/conversation_examples.jsonl` sang bộ kiểm định `conversation_example.schema` (`loadConversationExamples()`), bảo toàn 100% 420 bản ghi cùng cờ `isHoldout` (`evaluation_only_do_not_serve_verbatim`), đồng thời vẫn giữ nguyên `SchemaValidationIssue[]` chi tiết cho mọi bản ghi hỏng thực sự. |

---

## 3. Phân tách 6 giai đoạn vòng đời dữ liệu (Lifecycle Audit)

Hệ thống và giao diện Developer Lab hiện tách bạch rõ ràng từng giai đoạn:

1. **File tồn tại (`fileExists`)** — đối chiếu đường dẫn thực tế trên đĩa với danh sách 240 tệp trong `manifest.json` (`existingFiles / expectedFiles`).
2. **File đọc được (`fileReadable`)** — xác nhận đọc JSON/JSONL không lỗi cú pháp (`readableFiles`).
3. **Schema hợp lệ (`schemaValid`)** — kiểm định theo đúng schema từng loại tài nguyên (`schemaErrorCount === 0`), xuất `schemaDiagnostics` 8 cột khi có lỗi thực sự.
4. **Dữ liệu đã index (`indexed`)** — số bản ghi thực sự vào chỉ mục bộ nhớ (`loadedCount` theo đúng đơn vị `unitLabelVi`).
5. **Dữ liệu được truy xuất** — phễu trực tiếp trong từng phiên đọc (`candidateCount → eligibleCount → compressedCount` và `WOW Pipeline: indexed → candidate → contextEligible → counterEvidenceEligible → selected`).
6. **Dữ liệu được sử dụng trong lời giải cuối** — xác minh qua Grounding Validator 2.0 (`usedCorpusIds`, `signatureInsightUsedId`, `wowPatternUsedId` / `wowPipeline.usedInFinalResponseId`).

---

## 4. Pipeline 6 tầng cho WOW Insight Engine

1. **Semantic Understanding** (`analyzeContextLocal` + tùy chọn `gemini_deep`): tách mệnh đề theo `storyId`, `targetEntity`, `modality`, `confirmedFacts`, `negatedEvents`, `corrections`.
2. **Candidate Retrieval**: lọc các WOW pattern khớp lá bài đã rút và chủ đề (chuẩn hóa bí danh `relationship → love`, `work → career`).
3. **Context Eligibility**: kiểm tra đồng thời `requiredFacts` trong cùng `storyId`, `minFacts`, `excludedContexts`, và danh sách `detailTokens` cụ thể (chặn tuyệt đối các chi tiết như `"thả tim"`, `"xem story"`, `"block"` nếu người hỏi chưa từng xác nhận).
4. **Counter Evidence Check**: loại bỏ ngay pattern khi `counterEvidence` hoặc `negatedEvents` của người hỏi mâu thuẫn với giả định của pattern, ghi nhận lý do chặn minh bạch vào `blockedReasonsSample`.
5. **AI Composition**: truyền thông điệp cốt lõi vào prompt với chỉ thị tổng hợp tự nhiên (cấm chép nguyên văn).
6. **Validation**: `validateGroundingV2()` kiểm tra tính toàn vẹn lá bài, chống bịa chi tiết / mind-reading, và đối chiếu xem WOW insight đã thực sự xuất hiện tự nhiên trong lời giải cuối chưa (`usedInFinalResponseId`).

---

## 5. Bảo toàn nguyên vẹn hệ thống hiện hành

- Không thay đổi API provider, không tự ý đổi model (`gemini-4-hydrogen`, `gemini-3.5-flash-lite`, Mock Mode), giữ nguyên `GEMINI_API_KEY` ở server-side.
- Không chỉnh sửa nội dung gốc của Corpus 10K, không tăng phiên bản Corpus lên V4, không tạo dữ liệu giả lập khi chưa tải ZIP.
- Giữ nguyên giao diện gốc **THE ARCANA**, chế độ Private Session (`OFFLINE`, 0 request mạng ngoài), và Snapshot V1.0 Baseline (`data/baseline-v1.json`).
