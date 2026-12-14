# DATASET V7 REPORT — PILOT DATASET & PROVENANCE

- **Phiên bản:** `7.0.0-pilot` (`server/training/v7/pilotDatasetV7.ts`)
- **Checksum SHA-256:** `ae9083c7bd5d431c...` (tính động từ nội dung chuẩn hóa qua `computePilotDatasetChecksumV7()`, ghi đầy đủ trong `knowledge/evaluation/v7-training-metrics.json`)
- **Provenance:** `ARCANA-V7-ORIGINAL` (100% biên soạn gốc phục vụ thương mại; **0** dòng dữ liệu sao chép, dịch hay diễn đạt lại từ `ViGoEmotions`, `ViLexNorm`, `EmpatheticDialogues`, `Empathy-Mental-Health` hay dữ liệu riêng tư của khách hàng).
- **Tách dữ liệu theo Scenario Group (`zeroGroupLeakage: true`):**

| Split | Số bản ghi | Số nhóm tình huống (`scenarioGroupId`) | Mục đích sử dụng |
|---|---:|---:|---|
| `train` | 94 | 26 | Huấn luyện TF-IDF + Logistic Regression cảm xúc & 4 họ mô hình LTR |
| `validation` | 14 | 6 | Tinh chỉnh ngưỡng xác suất cảm xúc & chọn họ mô hình LTR (không nhìn holdout) |
| `holdout` (locked) | 16 | 8 | Đánh giá khách quan out-of-group (tuyệt đối không dùng để chỉnh trọng số) |
| **Tổng Pilot V7** | **124** | **40** | + **10 cặp Contrastive/Counterfactual (`CF-01`..`CF-10`)** |

## Phân bổ theo nhóm chủ đề
- `love_relationship`: 24 · `psychology_emotion`: 33 · `unspoken_need`: 15 · `inner_ambivalence`: 19 · `multi_turn_dialogue`: 5 · `tarot_psychology`: 16 · `neutral_daily`: 12.

## Mở rộng có kiểm soát hướng tới quy mô 12.500 trường hợp (§12)
Theo đúng nguyên tắc pilot-first (§12 & §36), bản V7.0 bắt đầu bằng tập pilot chất lượng cao có đủ 20 trường chú thích (bao gồm `explicitConstraints`, `confirmedFacts`, `unknownFacts`, `expectedMechanismIds`, `forbiddenMechanismIds`, `fixedTarotCards`, `highQualityExample`, `lowQualityExample`, `failureLabels`), không nhân bản hàng loạt bằng cách đổi tên nhân vật. Bước mở rộng tiếp theo sẽ bổ sung dữ liệu trực tiếp từ các lớp lỗi đã ghi nhận trong `V7_FAILURE_ANALYSIS.md` và hàng đợi phản hồi đã kiểm duyệt từ `/api/feedback`.
