# EMOTION MODEL TRAINING REPORT — ARCANA V7 (`PSY-002`)

## 1. Cấu hình huấn luyện thực tế (`scripts/trainV7Models.ts`)
- **Kiến trúc:** One-vs-Rest L2-Regularized Logistic Regression trên 15 nhãn cảm xúc chi tiết (`ALL_EMOTION_LABELS_V7`) + cơ chế từ chối gán nhãn (`insufficientEvidence: true`) cho câu hỏi trung tính.
- **Đặc trưng đầu vào:** Word unigrams + Word bigrams + Negation-scoped tokens (`neg:<word>`, `negb:<bi>`) + Semantic emotion cues có kiểm tra phủ định tiền tố + Character 4-grams (`df >= 3`), chuẩn hóa TF-IDF + L2-norm.
- **Siêu tham số:** `randomSeed = 20260707`, `epochs = 65`, `lr0 = 0.72` (linear decay), `l2 = 0.0055`, class imbalance weighting `posWeight <= 4.2`, cắt tỉa top 48 trọng số có giá trị tuyệt đối lớn nhất mỗi nhãn.
- **Ngưỡng phân loại:** Tinh chỉnh **chỉ trên tập `validation`**, bảo vệ chống gán nhãn cảm xúc lên câu hỏi trung tính.
- **Artifact xuất cho Production TypeScript:** `src/shared/v7/emotionWeightsV7.ts` (**44.67 KB**, `0` phụ thuộc Python/PyTorch, chạy trực tiếp trong Node.js và Browser Web Worker).

## 2. Kết quả Benchmark thực đo trên Locked Holdout (16 bản ghi / 8 nhóm tình huống chưa từng thấy)

| Mô hình | Micro Precision | Micro Recall | Micro F1 | Macro F1 | Hamming Loss |
|---|---:|---:|---:|---:|---:|
| Baseline Keyword/Rule | `0.9000` | `0.2647` | `0.4091` | `0.4265` | `0.1083` |
| **V7 Trained OvR LogReg (Pruned TS)** | **`0.7241`** | **`0.6176`** | **`0.6667`** | **`0.6341`** | **`0.0875`** |
| **Thay đổi** | `-0.1759` | **`+0.3529`** | **`+0.2576`** | **`+0.2076`** | **`-0.0208` (-19.2%)** |

## 3. Ghi chú trung thực & Giới hạn
- Trên tập `holdout` thô chưa bật guard trung tính, `neutralAbstentionRate` đạt `0.50` (1/2 câu trung tính chứa từ "công việc hằng ngày" có điểm biên thấp cho `insecurity`). Do đó ở tầng runtime `src/shared/v7/emotionClassifierV7.ts`, hệ thống bổ sung **Neutral Abstention Guard** khi gặp câu hỏi tổng quan ngắn không có tín hiệu cảm xúc — đã được kiểm chứng đạt PASS trong unit test (`server/v7PsychologicalEngine.test.ts`).
- Mô hình là bộ phân loại tuyến tính nhẹ huấn luyện trên dữ liệu gốc tiếng Việt của ARCANA, **không** phải fine-tuning DeepSeek và **không** sử dụng dữ liệu bị hạn chế thương mại (`ViGoEmotions` / `ViLexNorm`).
