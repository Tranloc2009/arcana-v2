# THE ARCANA — TAROT READER INTELLIGENCE 4.0 REPORT

## 1. Kiến trúc nâng cấp đã triển khai (8 Giai đoạn)
1. **Phase 1 — Single Source of Truth Parser & Response Normalizer (`src/shared/readingResponse4.ts`):**
   - Khắc phục tận gốc lỗi lặp mục (`Góc nhìn tâm lý` 2×, `Gợi ý thực tế` 3×), loại bỏ ký hiệu `**` mồ côi, loại bỏ lặp tên lá/chiều xuôi-ngược.
   - Bổ sung kiểm tra cắt cụt trung thực (`finish_reason === 'length'` và câu dang dở) mà không tự động retry gây tốn phí.
   - Nâng `DEFAULT_CKEY_MAX_TOKENS` từ `1000` lên `1600` (giữ mục tiêu độ dài gọn 260–440 từ trong prompt để vừa tiết kiệm token vừa không bị cắt giữa từ).
2. **Phase 2 — Premium Reading Interface 4.0 & `GoldenInsightCard`:**
   - Thiết kế lại riêng khu vực luận giải (`src/components/PremiumReadingView.tsx`, `src/components/GoldenInsightCard.tsx`), bảo toàn 100% phòng 3D, Deck Engine, âm thanh, Memory V1.0 và Cài đặt CKEY.
   - Hỗ trợ Smart Bullet Points (`• Từ khóa: giải thích`), 1–3 thẻ vàng champagne `GoldenInsightCard` (chống trùng thân bài), mục Giới hạn trung thực, cảnh báo cắt ngắn và 2–3 nút gợi ý câu hỏi tiếp nối bấm trực tiếp.
3. **Phase 3 — Intent Understanding 4.0 & Cấu trúc thích ứng (`src/shared/intentRouter4.ts`):**
   - Phân tách Primary/Secondary Intent, Curiosity Focus, Personal Facts, Timeline Markers, Decisions Made, Excluded Topics, Answer Requirements.
   - Ràng buộc bảo vệ thực thể & tâm lý: không gọi người từng thích đơn phương là "người yêu cũ", không giảng chữa lành/hoàn thiện bản thân khi người xem đã từ chối.
4. **Phase 4 — Tarot Expert Knowledge & Hybrid Retrieval 4.0 (`src/shared/tarotExpertKnowledge.ts`, `server/corpus/hybridRetriever.ts`):**
   - Tổng hợp chuẩn Rider-Waite-Smith: tỷ lệ Major/Minor, 4 Nguyên tố, Court Cards, Số học, tương tác đối lập liên lá (như King xuôi ↔ Knight ngược) kèm nguyên tắc chống phán cứng định mệnh.
   - Phân loại truy xuất 8 nhóm A–H và tự động kìm lớp tâm lý khi người hỏi cần đọc biểu tượng thuần.
5. **Phase 5 — Master System Prompt 4.0 & Prompt Registry (`src/shared/promptRegistry4.ts`):**
   - Quản lý phiên bản prompt (`v4.0-arcana-master`, `v3.0-hybrid-legacy`) hỗ trợ tạo bản mới, kích hoạt và rollback tức thì.
6. **Phase 6 — Golden Training Dataset 300 mẫu tổng hợp & 12 Preference Pairs (`server/training/`):**
   - Đúng 300 mẫu giả lập (`200 dev / 50 validation / 50 holdout`) phân bổ chính xác `60/50/40/30/30/30/20/20/20`, hoàn toàn tách biệt với Corpus 10K và không chứa dữ liệu cá nhân người dùng thật.
   - 12 Preference Pairs bao phủ đủ 12 dạng lỗi trọng yếu để hiệu chỉnh prompt, few-shot và bộ chấm điểm (không tuyên bố fine-tuning hay weight-level DPO).
7. **Phase 7 — Dynamic Few-Shot Engine & Training Lab 4.0:**
   - Chọn cục bộ 1–2 mẫu trong giới hạn ~420 token, tuyệt đối chỉ lấy từ `split === 'dev'` (cấm rò rỉ `validation` & `holdout`), có ranh giới chống chép sự kiện sang câu hỏi người dùng.
   - Tích hợp tab **Training Lab 4.0** ngay trong Developer Lab (bộ lọc 300 mẫu, thêm/xóa ví dụ dev, 12 Preference Pairs, quản lý phiên bản prompt + rollback, so sánh 4 nhánh A/B/C/D miễn phí cục bộ và xuất JSON đã lọc bảo mật).
8. **Phase 8 — Bộ chấm điểm chất lượng cục bộ 100 điểm (`src/shared/qualityEvaluator4.ts`):**
   - Đánh giá đủ 10 tiêu chí (tổng 100 điểm), tách minh bạch nhóm tiêu chí đo tự động (`80/100`) và nhóm cần con người rà soát thêm (`Chiều sâu insight` 10đ, `Ngôn ngữ tự nhiên` 10đ).

## 2. Trạng thái Kiểm thử & Chi phí API (Trung thực)
- **Chi phí API DeepSeek trong quá trình phát triển & kiểm thử:** `$0.00` (0 lượt gọi trả phí — `CKEY_API_KEY` chưa được gắn trong môi trường container; toàn bộ bài test chạy cục bộ với Mock/Fixture).
- **Giới hạn chi phí vận hành khi người vận hành nạp key DeepSeek thật:**
  - Tối đa `1` request DeepSeek cho mỗi lượt luận giải chính và `1` request cho mỗi lượt hỏi tiếp nối.
  - Không tự động retry khi gặp lỗi hoặc chạm giới hạn độ dài; không chạy batch tự động 300 mẫu lên API trả phí.
- **Trạng thái kiểm định DeepSeek thực tế:** Chưa xác minh live trên key CKEY thật trong môi trường này — cần người vận hành nhập key CKEY trong Cài đặt và thực hiện 1 lượt Test Connection + 1 lượt đọc thử nghiệm thực tế.

## 3. Known Issues & Giới hạn hiện tại
- **Corpus 10K trên đĩa container:** Thư mục `data/corpus` mặc định trống (`CORPUS_NOT_AVAILABLE`) cho tới khi người vận hành tải lên file ZIP `ARCANA-KNOWLEDGE-CORPUS-10K` trong Developer Lab → Corpus 10K.
- **Đánh giá cảm nhận văn phong tự nhiên & độ sâu cảm xúc:** Bộ chấm điểm cục bộ 100 điểm phát hiện tốt lỗi cấu trúc, lỗi thực thể, lỗi lá bài, lặp mục, sáo rỗng và cắt ngắn, nhưng 20 điểm thuộc `Chiều sâu insight` và `Ngôn ngữ tự nhiên` vẫn cần người biên tập Tarot đánh giá bổ sung trên phản hồi DeepSeek thật.
