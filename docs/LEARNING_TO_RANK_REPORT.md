# LEARNING-TO-RANK REPORT — ARCANA V7 (§31)

## 1. Không gian đặc trưng 12 chiều (`LtrFeatureVectorV7`)
Mọi ứng viên cơ chế tâm lý trước khi xếp hạng đều đi qua **Hard-Gating bắt buộc**: nếu `counterEvidencePenalty > 0`, `explicitConstraintCompliance <= 0`, hoặc `barnumRiskPenalty >= 0.45` sẽ bị loại ngay (`score <= -5`), không bao giờ để điểm cảm xúc cao bù trừ lỗi sai dữ kiện.

12 đặc trưng chuẩn hóa `[0, 1]`: `intentCompatibility`, `entityCompatibility`, `relationshipCompatibility`, `emotionalRelevance`, `temporalCompatibility`, `evidenceCoverage`, `counterEvidencePenalty`, `explicitConstraintCompliance`, `tarotRelevance`, `specificity`, `redundancyPenalty`, `barnumRiskPenalty`.

## 2. So sánh 4 họ mô hình trên Validation (chọn mô hình) và Locked Holdout (đánh giá khách quan)

### Tập Validation (14 nhóm truy vấn — dùng để chọn mô hình, không nhìn holdout)
| Họ mô hình | nDCG@3 | MRR | Top-1 Acc | Pairwise Acc | Thời gian (µs / ứng viên) |
|---|---:|---:|---:|---:|---:|
| A. Rule-Based Baseline | `0.8152` | `0.9286` | `85.71%` | `77.06%` | `3.17 µs` |
| B. Linear Ridge (Pointwise) | `0.8562` | `0.9643` | `92.86%` | `82.57%` | `0.69 µs` |
| **C. Pairwise RankNet (Linear SGD)** *(Selected)* | **`0.8576`** | **`0.9643`** | **`92.86%`** | **`82.57%`** | **`0.57 µs`** |
| D. Shallow GBDT (18 Decision Stumps) | `0.8538` | `0.9643` | `92.86%` | `84.40%` | `2.31 µs` |

### Tập Locked Holdout (16 nhóm truy vấn — hoàn toàn cách ly)
| Họ mô hình | nDCG@3 | MRR | Top-1 Acc | Pairwise Acc | Thời gian (µs / ứng viên) |
|---|---:|---:|---:|---:|---:|
| A. Rule-Based Baseline | `0.8265` | `0.9063` | `81.25%` | `78.57%` | `1.16 µs` |
| B. Linear Ridge (Pointwise) | `0.8145` | `0.9375` | `87.50%` | `79.37%` | `1.07 µs` |
| **C. Pairwise RankNet (Default Production)** | **`0.8437`** | **`1.0000`** | **`100.00%`** | **`83.33%`** | **`0.96 µs`** |
| **D. Shallow GBDT (18 Stumps, tùy chọn trong Lab)** | **`0.8928`** | **`1.0000`** | **`100.00%`** | **`84.13%`** | **`1.84 µs`** |

## 3. Quyết định triển khai & Khả năng Rollback
- Trọng số xuất tại `src/shared/v7/ltrWeightsV7.ts` có kích thước chỉ **`4.13 KB`**, chứa đồng thời trọng số `pairwise_ranknet_linear_v7` (mặc định được chọn công bằng trên Validation), `gbdt_stumps_18_v7` (18 stumps cho đánh giá phi tuyến) và `baselineRuleWeights` để rollback tức thời qua `/api/training/v7/ltr-model`.
- So với baseline quy tắc cũ, `pairwise_ranknet_linear_v7` tăng **Top-1 Accuracy từ `81.25% → 100.00%`**, **MRR từ `0.9063 → 1.0000`**, và **Pairwise Accuracy từ `78.57% → 83.33%`** ở tốc độ chỉ **`0.96 µs/ứng viên`**.
