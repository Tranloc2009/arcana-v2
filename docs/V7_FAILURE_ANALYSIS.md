# V7 FAILURE ANALYSIS — HONEST AUDIT OF REMAINING EDGE CASES

Tài liệu ghi nhận **trung thực** các trường hợp hệ thống V7 vẫn còn phân loại lệch hoặc cần tiếp tục cải thiện sau vòng đánh giá `v7:eval` trên Locked Holdout và Full Pilot:

## 1. Các lỗi còn lại trên Locked Holdout (5 lỗi chi tiết trong 16 bản ghi)
1. **Phân biệt tinh giữa các nhánh phụ của "người mới" khi xuất hiện cùng "người cũ" (`HOLD-TWO-OPTIONS-EX-VS-NEW-01/02`):**
   - *Input:* *"Mình đang phân vân giữa hai người: người yêu cũ bất ngờ quay lại và người mới đang tìm hiểu khá hợp."*
   - *Thực tế:* Hệ thống dự đoán đúng `intent = decision`, đúng thực thể `ex_partner` + `new_person`, nhưng gắn `relationshipState = getting_to_know` / `new_person_present` thay vì `new_person_talking`.
   - *Đánh giá:* Không gây lỗi nghiêm trọng (không nhầm sang người yêu cũ hay tương lai), nhưng cho thấy cần một trạng thái quan hệ đa thực thể (`multi_entity_choice`) trong các phiên bản sau.
2. **Giao thoa đa chủ đề `career` vs `self_direction` (`HOLD-SOCIAL-COMPARISON-SELF-01`):**
   - *Input:* *"Thấy bạn bè ai cũng ổn định lương cao còn mình vẫn tụt lại, tự thấy thua kém và tự ti trước phỏng vấn mới."*
   - *Thực tế:* Router phân loại `career` (vì có "lương cao", "phỏng vấn mới") thay vì `self_direction`.
   - *Hướng cải thiện:* Hỗ trợ `secondaryIntent` rõ ràng ở tầng Response Plan để vừa xử lý tâm lý so sánh đồng trang lứa vừa giải tỏa lo âu phỏng vấn.
3. **Đại từ mơ hồ "người ta" trong ngữ cảnh phi tình cảm (`HOLD-SOCIAL-COMPARISON-SELF-02`):**
   - *Input:* *"Nhìn người ta đã thành công hết làm mình áp lực so sánh và sợ không đủ năng lực."*
   - *Thực tế:* Sau khi chặn gán nhầm `crush`, hệ thống chưa tự ánh xạ cụm "người ta đã thành công" sang thực thể `friend` / nhóm đồng trang lứa.
4. **Câu hỏi hằng ngày có nhắc từ "công việc" (`HOLD-NEUTRAL-MORNING-02`):**
   - *Input:* *"Hôm nay mình nên giữ tinh thần thế nào cho công việc hằng ngày?"*
   - *Thực tế:* Phân loại `career` thay vì `general` (một giao thoa hợp lý nhưng cần giữ giọng điệu nhẹ nhàng như thông điệp ngày mới).

## 2. Chênh lệch giữa Holdout và Full Pilot (`fullPilotMetrics`)
- Trên toàn bộ `124` bản ghi pilot (bao gồm cả nhóm `train` có nhiều câu ngắn/đa ý định), `intentAccuracy = 63.71%` và `relationshipAccuracy = 73.39%` chủ yếu do:
  - Một số mẫu trong `train` pha trộn chủ đề gia đình + học tập (`decision` vs `study`), hoặc câu mô tả tâm lý chung không nêu rõ danh từ đối tượng (`getting_to_know` vs `current_crush`).
  - Mục tiêu nghiên cứu `97% intent / 95% relationship` (§21) **chưa đạt ở bản pilot đầu tiên** và được báo cáo trung thực tại đây thay vì thổi phồng số liệu.

## 3. Lỗi còn lại của Emotion Classifier (`Micro-F1 = 0.6667`, `Macro-F1 = 0.6341`)
- Nhãn hiếm trong tập pilot (ví dụ `jealousy`, `need_for_recognition`) còn ít mẫu huấn luyện độc lập nên recall chưa cao khi gặp từ diễn đạt hoàn toàn mới.
- **Kế hoạch cải thiện tiếp theo:** Mở rộng pilot dataset theo từng failure class cụ thể và thu thập phản hồi có kiểm duyệt qua `/api/feedback` trước khi huấn luyện lại `npm run v7:train`.
