# OFFLINE vs HYBRID INTELLIGENCE V7 COMPARISON

## 1. Kiến trúc dùng chung & Điểm khác biệt
Cả hai chế độ đều chạy chung **16 tầng phân tích tâm lý V7 (`src/shared/v7/pipelineV7.ts`)** không gọi mạng:

| Tiêu chí | Offline Intelligence V7 (Browser Web Worker) | Hybrid Intelligence V7 (Server + DeepSeek CKEY) |
|---|---|---|
| **Chi phí API** | **0 đ / 0 request** (chạy 100% trên thiết bị) | **Tối đa 1 API request** DeepSeek CKEY mỗi lượt |
| **Quyền riêng tư (Private Session)** | Tuyệt đối không gửi dữ liệu ra ngoài | Tuân thủ opt-in & chính sách bảo mật server |
| **Độ trễ phân tích V7** | **`1.02 ms` trung bình / `2.12 ms` P95** | **`1.02 ms`** phân tích cục bộ + Retrieval 10.960 bản ghi + 1 lượt CKEY |
| **Nguồn tri thức** | 78 lá Tarot + 72 cơ chế tâm lý V7 + trọng số Emotion & LTR + Emotional Granularity cục bộ | Toàn bộ tầng V7 + Corpus **10.960 bản ghi** + Knowledge Graph + Dynamic Few-Shot + DeepSeek diễn đạt |
| **Điểm đánh giá Holdout (Rubric 100)** | **`92.94 / 100`** (Production Composer) / **`96.50`** (V7 Realizer) | **`96.13 / 100`** (Hybrid Mock — 0 request trả phí) |
| **Tôn trọng đính chính & ràng buộc** | Có (`no_advice`, `only_listen`, đính chính người mới/người cũ, `no_reconciliation`) | Có (truyền thẳng vào `hybridPromptContextBlockVi` + kiểm định hậu kỳ Anti-Barnum & Grounding) |
| **Golden Insight V7** | Có (tự từ chối khi câu hỏi trung tính/quá ngắn) | Có (ưu tiên hạt nhân đã vượt Anti-Barnum & Grounding) |

## 2. Kết luận thực tế
- **Offline V7** đã có bước nhảy vọt từ phản hồi thiên về template cố định lên phản ánh hai chiều (ambivalence), phân tích tương phản hành vi, đưa ra giả thuyết thay thế (counterfactual) và Golden Insight V7 ngay trong Web Worker mà **không làm giật 3D mobile**.
- **Hybrid V7** tận dụng trọn vẹn phân tích cục bộ V7 + Corpus 10.960 bản ghi để cô đọng thành một prompt gọn giàu ngữ cảnh cho duy nhất 1 lượt DeepSeek CKEY, giữ chi phí thấp nhất có thể.
- *Lưu ý:* Điểm Hybrid trên được đo bằng **Mock Provider** (0 lượt trả phí); cần kiểm chứng thêm bằng mẫu thực tế khi có phê duyệt chạy DeepSeek CKEY thật.
