# THE ARCANA V7 — PSYCHOLOGICAL RESEARCH FOUNDATION (`PSY-001` .. `PSY-005`)

Tài liệu này tổng hợp 5 trụ cột nghiên cứu khoa học bắt buộc được chuyển hóa thành thuật toán thực thi trong **ARCANA INTELLIGENCE V7 — THE PSYCHOLOGY OF TAROT**, kèm giới hạn ứng dụng có trách nhiệm.

## 1. PSY-001 — Motivational Interviewing & Reflective Listening
- **Nguồn gốc:** SAMHSA Treatment Improvement Protocol (TIP) 35, Chapter 3: *Motivational Interviewing as a Counseling Style*, NCBI Bookshelf ID **NBK571068** (2019).
- **Khái niệm lõi:**
  - **OARS Framework:** Open-ended questions, Affirmations, Reflective listening, Summaries.
  - **Simple vs. Complex Reflection:** Không lặp lại nguyên văn câu hỏi; phát hiện tầng ý nghĩa cảm xúc và mong muốn ngầm có căn cứ trực tiếp trong lời kể, diễn đạt dưới dạng **giả thuyết có thể kiểm chứng** (*"Có thể điều khiến bạn thấy hụt hẫng là..."*).
  - **Double-Sided Reflection (Phản ánh hai chiều cho Ambivalence):** Gọi tên đồng thời hai mong muốn đối lập cùng tồn tại (ví dụ: *vừa muốn giữ kết nối, vừa mệt mỏi vì chỉ một bên chủ động*) thay vì ép người dùng chọn một phía.
  - **Respect for Autonomy:** Tôn trọng tuyệt đối quyền tự quyết của người dùng; không ra lệnh hay thay người dùng quyết định.
- **Ánh xạ vào mã nguồn V7:** `src/shared/v7/hypothesisEngine.ts` (Ambivalence Detector + Complex/Double-Sided Reflection Generator), `src/shared/v7/responsePlannerV7.ts`.
- **Giới hạn an toàn:** THE ARCANA là không gian phản tư biểu tượng Tarot, **không** phải dịch vụ trị liệu tâm lý hay cai nghiện.

## 2. PSY-002 — Emotional Granularity (Emotion Differentiation)
- **Nguồn gốc:** Kashdan, T. B., Barrett, L. F., & McKnight, P. E. (2015). *Unpacking Emotion Differentiation: Transforming Unpleasant Experience by Perceiving Distinctions in Negativity*. **Current Directions in Psychological Science**, 24(1), 10–16. DOI: `10.1177/0963721414550708`.
- **Khái niệm lõi:**
  - Gọi tên chính xác sắc thái cảm xúc cụ thể (ví dụ phân biệt *nhớ nhung* vs *tiếc nuối*, *cô đơn* vs *sợ mất kết nối*, *mệt mỏi vì thiếu nhất quán* vs *cảm giác không được lựa chọn*) giúp giảm phản ứng bốc đồng và tăng khả năng điều tiết cảm xúc.
  - Hỗ trợ **đa nhãn (multi-label)**: một tình huống có thể đồng thời mang cảm xúc chính, cảm xúc phụ và mâu thuẫn cảm xúc.
- **Ánh xạ vào mã nguồn V7:** 15 nhãn cảm xúc chi tiết + trạng thái `insufficient_evidence` trong `src/shared/v7/emotionClassifierV7.ts` (huấn luyện bằng `scripts/trainV7Models.ts`, trọng số xuất tại `src/shared/v7/emotionWeightsV7.ts`).
- **Giới hạn an toàn:** Tuyệt đối không ép nhãn cảm xúc khi người dùng chỉ hỏi trung tính hoặc thiếu dấu hiệu cảm xúc (`insufficient_evidence`).

## 3. PSY-003 — Computational Empathy & Evidence Spans
- **Nguồn gốc:** Sharma, A., Miner, A. S., Atkins, D. C., & Althoff, T. (2020). *A Computational Approach to Understanding Empathy Expressed in Text-Based Mental Health Support*. **Proceedings of EMNLP 2020**, ACL Anthology `2020.emnlp-main.425`.
- **Khái niệm lõi:** Phân tách sự thấu cảm trong văn bản thành 3 cơ chế độc lập có thể kiểm định:
  1. **Emotional Reactions (ER):** Thể hiện sự ấm áp, ghi nhận cảm xúc mà không phán xét.
  2. **Interpretations (IP):** Diễn giải ý nghĩa hoặc trải nghiệm ngầm gắn trực tiếp với **evidence span** (đoạn trích bằng chứng) từ lời người dùng.
  3. **Explorations (EX):** Đặt câu hỏi mở giúp người dùng tự khám phá thêm khía cạnh chưa nói rõ.
- **Ánh xạ vào mã nguồn V7:** `src/shared/v7/empathyEvaluator.ts` và `src/shared/v7/goldenInsightV7.ts`.
- **Ghi chú bản quyền:** Chỉ áp dụng **khung lý thuyết khoa học 3 chiều** đã công bố trong bài báo EMNLP 2020; **không** sử dụng mã nguồn hay dataset Reddit có giấy phép Academic/NonCommercial của repo `Empathy-Mental-Health`.

## 4. PSY-004 — Perceived Partner Responsiveness & Relationship Dynamics
- **Nguồn gốc:**
  - Canevello, A., & Crocker, J. (2010). *Creating Good Relationships: Responsiveness, Relationship Quality, and Interpersonal Goals*. **Journal of Personality and Social Psychology**, PMCID: `PMC2891543`.
  - Krueger, K., & Forest, A. (2022). *Putting Responsiveness in Context: How a Partner's Responsiveness Baseline Shapes Perceived Responsiveness*. **Personal Relationships**, 29(4), 857–874. DOI: `10.1111/pere.12447`.
  - Reis, H. T. et al. — *Responsiveness in Romantic Partners' Interactions*, PMID: `37515977`.
- **Khái niệm lõi:** Đánh giá động lực quan hệ dựa trên các chiều quan sát được thay vì suy đoán nội tâm:
  - *Understanding* (mức độ thấu hiểu), *Validation* (mức độ tôn trọng cảm xúc), *Caring* (sự quan tâm nhất quán), *Reciprocity* (tính hai chiều trong chủ động), *Behavioral Consistency* (độ ổn định hành vi so với baseline ban đầu — ví dụ nóng/lạnh bất thường), *Expectations* (kỳ vọng đã nói hay chưa nói), *Self-disclosure*, *Communication Patterns*, và *Temporal Change*.
- **Ánh xạ vào mã nguồn V7:** `src/shared/v7/entityRelationshipGraph.ts`, `src/shared/v7/emotionalTimeline.ts`, `src/shared/v7/psychologicalKnowledgePack.ts` (nhóm `relationship`, `communication`, `expectation`).
- **Giới hạn an toàn:** Phân biệt rạch ròi hành vi quan sát được với suy đoán động cơ của người thứ ba; luôn sinh **Counterfactual Alternative Explanations** (nhiều cách giải thích hợp lý cho cùng một hành vi).

## 5. PSY-005 — Barnum Effect, Confirmation Bias & Cold Reading Defense
- **Nguồn gốc:** American Psychological Association (APA) — *APA Dictionary of Psychology: Barnum Effect (Forer Effect)*.
- **Khái niệm lõi:** Hiệu ứng Barnum xảy ra khi người đọc tin rằng một nhận định chung chung, mơ hồ, đúng với hầu hết mọi người lại mô tả chính xác riêng mình.
- **Ánh xạ vào mã nguồn V7:** `src/shared/v7/antiBarnumValidator.ts` tự động chấm điểm rủi ro Barnum và **hard-gate** các nhận định:
  - Sáo rỗng phổ quát (*"bạn có vẻ mạnh mẽ bên ngoài nhưng mềm yếu bên trong"*, *"vũ trụ đang gửi tín hiệu"*).
  - Nói nước đôi không thể kiểm chứng (*"vừa có duyên vừa có thử thách nên gì xảy ra cũng đúng"*).
  - Đọc suy nghĩ người thứ ba (*"người ấy chắc chắn vẫn còn yêu bạn"*).
  - Khai thác nỗi sợ/bất an hoặc thúc ép quay lại xem tiếp.

## 6. Nguyên tắc bổ trợ đã tích hợp
- **Narrative Psychology:** Cấu trúc hóa diễn biến theo nhân vật, bối cảnh ban đầu, bước ngoặt, thay đổi hành vi/cảm xúc và trạng thái hiện tại (`emotionalTimeline.ts`).
- **Cognitive Reframing & Counterfactual Reasoning:** Luôn đối chiếu nhiều cách giải thích thay thế hợp lý trước khi đề xuất góc nhìn mới, giữ nguyên dữ kiện và không phủ nhận cảm xúc người dùng.
- **Attachment-Informed Perspective (Non-Diagnostic):** Chỉ gợi mở góc nhìn về nhu cầu an toàn và ranh giới khi có đủ căn cứ hành vi lặp lại; tuyệt đối không dán nhãn chẩn đoán *"bạn/người ấy thuộc kiểu gắn bó lo âu/né tránh"*.
