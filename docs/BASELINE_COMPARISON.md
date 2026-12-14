# BASELINE COMPARISON & ABLATION STUDY — V5/V6 vs V7

Dữ liệu đo thực tế từ `npm run v7:eval` (`knowledge/evaluation/v7-evaluation-report.json`) trên cùng bộ câu hỏi và trải bài cố định thuộc **Locked Holdout (16 trường hợp / 8 nhóm tình huống chưa từng thấy)**:

## 1. So sánh Tổng hợp Baseline vs ARCANA V7
| Chỉ số đánh giá | Baseline Offline (Generic) | V7 Production Offline Composer (Worker) | V7 Offline Realizer | V7 Hybrid Mock Pipeline |
|---|---:|---:|---:|---:|
| **Điểm Rubric 100 điểm (§20)** | `72.00 / 100` | **`92.94 / 100`** (`+20.94`) | **`96.50 / 100`** (`+24.50`) | **`96.13 / 100`** (`+24.13`) |
| **Hard-Fail Count** | — | **`0`** | **`0`** | **`0`** |
| **Grounding & Anti-Barnum Pass** | — | **`100%`** | **`100%`** | **`100%`** |
| **Intent Accuracy (Holdout)** | — | `87.50%` | `87.50%` | `87.50%` |
| **Relationship Accuracy (Holdout)** | — | `87.50%` | `87.50%` | `87.50%` |
| **Entity Resolution (Holdout)** | — | `93.75%` | `93.75%` | `93.75%` |
| **Counterfactual Sensitivity (10 cặp)** | — | **`10 / 10` (100%)** | **`10 / 10` (100%)** | **`10 / 10` (100%)** |
| **Số lượt gọi API trả phí** | `0` | **`0`** | **`0`** | **`0` (Mock) / tối đa `1` (Live)** |

## 2. Nghiên cứu Ablation trên Locked Holdout (§20)
Tắt từng module một cách độc lập để đo đóng góp thực sự:

| Biến thể Ablation | Điểm trung bình (/100) | Chênh lệch vs V7 Full | Tỷ lệ chọn Golden Insight | Empathy Pass Rate | Nhận xét khoa học |
|---|---:|---:|---:|---:|---|
| **`V7_Full`** | **`96.50`** | `0.00` | `62.5%` | `100.0%` | Cân bằng tốt nhất giữa độ sâu, tự nhiên và từ chối hợp lý trên câu ngắn |
| `No_CrossCard_Graph` | `90.63` | **`-5.87`** | `62.5%` | `93.8%` | Đóng góp lớn nhất cho tổng điểm rubric & mạch kết nối trải bài |
| `No_Emotion_ML` | `96.13` | `-0.37` | `68.8%` | `100.0%` | Thiếu Emotion ML làm giảm độ chọn lọc Golden Insight (gây chọn tràn hơn) và giảm chất lượng gương phản ánh cảm xúc |
| `No_Counterfactuals` | `96.13` | `-0.37` | `62.5%` | `100.0%` | Mất các giả thuyết thay thế cân bằng góc nhìn đối với hành vi người thứ ba |
| `Rule_Baseline_Instead_Of_LTR` | `96.75` | `+0.25` | `68.8%` | `100.0%` | Ở mức văn bản ngắn điểm rubric gần tương đương, nhưng ở đánh giá ranking thuần (`LEARNING_TO_RANK_REPORT.md`) LTR vượt trội rõ (`Top-1 100%` vs `81.25%`) |
