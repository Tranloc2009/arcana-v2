# ARCANA INTELLIGENCE V7 — THE PSYCHOLOGY OF TAROT (ARCHITECTURE)

## 1. Kiểm kê V5/V6 trước khi nâng cấp V7
| Thành phần hiện có | Đang chạy Production? | Trạng thái & Điểm cần nâng cấp ở V7 |
|---|---|---|
| Corpus 10.960 bản ghi (`corpusLoader.ts` + `hybridRetriever.ts`) | Có (Server Hybrid) | Đã tối ưu 256 MiB heap (`41.3 MB` post-GC). Giữ nguyên 100%, tích hợp thêm kết quả phân tích V7 làm context & rerank signal. |
| Intent Router 4.0 & Context Snapshot V5 (`intentRouter4.ts`, `contextSnapshotV5.ts`) | Có (Server Hybrid) | Tốt cho 8 trạng thái quan hệ cơ bản; V7 bổ sung teencode sâu (`ẻm`, `nx`, `r`, `nt rủ đi ăn`), câu thiếu chủ ngữ, mỉa mai, giới hạn tường minh. |
| Emotional Granularity (`emotionalGranularity.ts`) | Có (Server + Offline) | Có 10 gia đình từ corpus; V7 mở rộng lên **15 nhãn đa nhãn** có mô hình ML nhẹ (`emotionWeightsV7.ts`) + trạng thái `insufficient_evidence`. |
| Offline Engine (`src/arcana/worker.ts`, `composer.ts`, `synthesis.ts`) | Có (Browser Web Worker) | Phụ thuộc nhiều vào `pathways[]` cố định. **Ưu tiên số 1 của V7:** chạy trực tiếp pipeline tâm lý V7 thuần TypeScript ngay trong Offline Worker (0 API call). |
| Training Lab (`trainingStore.ts`, `megaDataset1200.ts`, `preferencePairs240.ts`, `contrastiveSuite.ts`) | Chỉ ở Dev / Admin Lab | Giữ nguyên và mở rộng thêm V7 Inspector, Counterfactual Runner, Feedback Learning Store & Model Weight Versioning. |

## 2. Kiến trúc 16 tầng thống nhất (`runArcanaIntelligenceV7`)

```
User Input (+ Conversation History / Follow-up)
  1. Vietnamese Language Understanding   -> vietnameseDeepContext.ts (giữ nguyên bản gốc + chuẩn hóa teencode/không dấu/phủ định/giả định/mỉa mai/constraints)
  2. Intent & Constraint Analysis        -> vietnameseDeepContext.ts + intentRouter4.ts
  3. Entity Resolution                   -> entityRelationshipGraph.ts (định danh thực thể duy nhất: self, crush, ex, current_partner, new_person, family, friend, colleague, third_party)
  4. Relationship Graph                  -> entityRelationshipGraph.ts (xác nhận vs chưa xác định, hành vi vs lời kể, cập nhật & ghi đè khi người dùng đính chính)
  5. Temporal Reasoning                  -> emotionalTimeline.ts (ban đầu -> diễn biến -> đổi hành vi -> đổi cảm xúc -> hiện tại -> mong muốn; tách quá khứ/hiện tại/tương lai/giả định)
  6. Multi-Label Emotional Analysis      -> emotionClassifierV7.ts (trọng số Logistic Regression TF-IDF + char n-gram nhẹ + negation scope + abstention)
  7. Ambivalence Detection               -> hypothesisEngine.ts (phát hiện 2 mong muốn đối lập cho Double-Sided Reflection PSY-001)
  8. Psychological Hypothesis Generation -> hypothesisEngine.ts + psychologicalKnowledgePack.ts (72 cơ chế tâm lý, Counterfactual Alternatives, Relationship Responsiveness PSY-004)
  9. Evidence Validation & Hard-Gating   -> hypothesisEngine.ts (tách Dữ kiện / Suy luận / Biểu tượng / Chưa biết; loại bỏ cơ chế có counter-evidence)
 10. Tarot Knowledge Retrieval           -> hybridRetriever.ts (Server 10.960 bản ghi) / local cards knowledge (Offline)
 11. Cross-Card Reasoning Graph          -> crossCardReasoningV7.ts (củng cố, biến đổi, hai nhu cầu đối lập, giải thích trở ngại, chủ đề chung)
 12. Learning-to-Rank Reranking          -> ltrRankerV7.ts (hard-gate trước + 12 features + trọng số huấn luyện từ scripts/trainV7Models.ts)
 13. Golden Insight Selection            -> goldenInsightV7.ts (25% specificity + 30% grounding + 20% emotion + 15% novelty + 10% tarot + Anti-Barnum gate + abstention)
 14. Response Planning                   -> responsePlannerV7.ts (kế hoạch phản hồi phân biệt rõ theo từng cặp tương phản & tôn trọng constraints)
 15. Natural Vietnamese Generation       -> Offline: responsePlannerV7.ts (proposition synthesis) | Hybrid: 1 request DeepSeek CKEY duy nhất với V7 context plan
 16. Quality, Empathy & Anti-Barnum Gate -> antiBarnumValidator.ts + empathyEvaluator.ts + groundingValidator.ts
```

## 3. Ràng buộc Production (Render Free 256 MiB & Mobile 3D)
- **Zero Python / Zero PyTorch / Zero Local LLM / Zero Paid Embedding API.**
- Training scripts (`scripts/trainV7Models.ts`) và pilot dataset (`server/training/v7/pilotDatasetV7.ts`) chỉ chạy ở dev/CLI; production chỉ nạp `emotionWeightsV7.ts` + `ltrWeightsV7.ts` + `psychologicalKnowledgePack.ts` (tổng footprint < 2 MB RAM).
- Offline chạy trong Web Worker (0 network call, không chạm main thread 3D WebGL).
- Hybrid gọi tối đa **1** CKEY DeepSeek API request mỗi lượt.
