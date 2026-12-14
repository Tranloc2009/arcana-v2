# TRAINING V7 REPORT — SUMMARY OF REAL TRAINING & ARTIFACTS

> **Tuyên bố minh bạch (§25):** Toàn bộ quá trình huấn luyện của ARCANA V7 được thực hiện trên các mô hình nhẹ chạy cục bộ bằng TypeScript/Node.js (Multi-Label Emotion Logistic Regression & 4-family Learning-to-Rank), kết hợp 72 cơ chế tâm lý có trích dẫn khoa học (`PSY-001`..`PSY-005`) và nâng cấp ngữ cảnh tiếng Việt. **Dự án KHÔNG thực hiện fine-tuning trọng số của mô hình DeepSeek.**

## 1. Quy trình tái lập (Reproducible Commands)
- Huấn luyện lại từ đầu (seeded, deterministic `RANDOM_SEED = 20260707`): `npm run v7:train`
- Chạy đánh giá Holdout + Ablation + Counterfactual + Benchmark RAM 256 MiB: `npm run v7:eval`
- Kiểm thử toàn bộ hồi quy (15 bộ test): `npm run test:all`

## 2. Danh sách Artifact Production đã xuất
| Artifact | Đường dẫn | Kích thước | Chi phí RAM Production | Chạy ở đâu |
|---|---|---:|---|---|
| Emotion OvR Logistic Regression Weights | `src/shared/v7/emotionWeightsV7.ts` | `44.67 KB` | `< 0.5 MB` | Server + Offline Web Worker |
| Learning-to-Rank Weights (Linear + 18 GBDT Stumps) | `src/shared/v7/ltrWeightsV7.ts` | `4.13 KB` | `< 0.1 MB` | Server + Offline Web Worker |
| Psychological Knowledge Pack (72 Mechanisms) | `src/shared/v7/psychologicalKnowledgePack.ts` | ~68 KB | `< 1.0 MB` | Server + Offline Web Worker |
| Training & Evaluation Telemetry JSON | `knowledge/evaluation/v7-*.json` | ~15 KB | Không nạp vào runtime khách hàng | Dev / Admin Lab |

## 3. Kiểm soát chất lượng huấn luyện (§34)
- **Kiểm định bản quyền tự động trước training:** PASS (`17` nguồn kiểm toán, `9` nguồn hạn chế thương mại bị chặn cứng).
- **Cách ly `scenarioGroupId`:** `zeroGroupLeakage = true` giữa `train` (26 nhóm), `validation` (6 nhóm) và `holdout` (8 nhóm).
- **Không nhìn trộm holdout:** Ngưỡng phân loại cảm xúc và việc chọn họ mô hình LTR (`pairwise_ranknet_linear_v7`) đều chốt hoàn toàn trên `validation`.
