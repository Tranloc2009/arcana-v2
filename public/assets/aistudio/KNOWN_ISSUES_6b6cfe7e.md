# KNOWN ISSUES & LIMITATIONS — THE ARCANA KNOWLEDGE CORPUS V3.1 RC2

Tài liệu này ghi nhận trung thực các giới hạn đã biết của phiên bản `3.1.0-rc2` để đội sản phẩm và Codex nắm rõ trước khi đưa ra người dùng thật.

## 1. Chưa có khảo sát đánh giá người dùng thật (`humanParticipantsCount = 0`)
- Toàn bộ kết quả kiểm định hiện tại (500 ca đối kháng, 320 bài test WOW, 10.000 trải bài ngẫu nhiên, 520 ca Psychological Resonance, 320 ca Response Quality, 150 cặp Before/After) đều là **kiểm thử tự động offline**.
- Cần tổ chức thử nghiệm mù với người dùng Việt Nam thật (đặc biệt nhóm Gen Z) để đo độ chạm cảm xúc chủ quan, tỷ lệ chia sẻ tự nhiên và mức độ hài lòng thực tế sau khi tích hợp UI.

## 2. 21/56 ca giới hạn nhận thức trong `response_quality_benchmark.jsonl`
- Trong bộ `run_quality_benchmark.mjs` (320 ca), tỷ lệ đạt chung là **299/320 (93,44%)**, với **320/320 anti-robotic**, **0 forbidden assumptions**, **35/35 counterfactual pairs phân biệt**.
- 21 ca chưa kích hoạt câu rào đón giới hạn nhận thức đều thuộc nhóm câu kể tình huống mập mờ không chứa từ khóa hỏi dự đoán hay đọc suy nghĩ trực tiếp (ví dụ chỉ mô tả sự việc mà không hỏi trực diện `"có chắc không"` hoặc `"có thích mình không"`). Có thể cân nhắc tinh chỉnh bổ sung sau khi quan sát phản hồi người dùng thật để tránh làm câu trả lời bị lặp rào đón máy móc.

## 3. Kiểm thử trình duyệt thật & hiệu năng thiết bị di động tầm trung
- `browser_adapter.ts` và Web Worker handler đã được xác minh về mặt cú pháp, không dùng API `node:*`, kiểm định logic cache IndexedDB và chạy mô phỏng E2E trong Node.js.
- Chưa đo thực địa độ trễ giải nén IndexedDB và mức tiêu thụ RAM trên trình duyệt Safari iOS / Chrome Android thiết bị tầm trung thật — Codex cần chạy kiểm thử khói (smoke test) trên thiết bị di động thật khi ghép vào app.

## 4. Khối lượng từ lóng mới phát sinh theo thời gian
- `slangMap` hiện chứa **6.186 khóa** từ 2.074 bản ghi từ vựng Gen Z. Từ lóng mạng xã hội thay đổi nhanh nên cần định kỳ bổ sung vào `nlp/` và chạy lại `tests/rc2_regression_suite.mjs` thay vì sửa cứng trong mã nguồn.

## 5. Giới hạn tự nhiên của hệ thống suy luận offline không dùng LLM
- Hệ thống đảm bảo độ an toàn, nhất quán, tốc độ (`P50 = 1,06 ms`) và không ảo giác dữ liệu, nhưng độ linh hoạt diễn đạt với các ẩn dụ cực kỳ hiếm hoặc câu chuyện đa tầng quá phức tạp vẫn bị giới hạn bởi kho 10.000 mảnh tri thức và bộ khung suy luận quy tắc.
