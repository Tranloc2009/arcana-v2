# THE ARCANA KNOWLEDGE CORPUS V3.1 RC2 — SECURITY & PRIVACY REPORT

**Phiên bản:** `3.1.0-rc2`
**Phạm vi kiểm tra:** Cách ly phiên riêng tư (`privateSession`), định tuyến an toàn (`SafetyRouter`), ẩn danh thẻ chia sẻ (Share Card Privacy), kiểm tra rò rỉ bí mật/API Key/PII trong gói phân phối.

## 1. Cách ly phiên riêng tư (`privateSession: true`) — Phase 13 (P0)

- **Cơ chế cưỡng chế đa lớp:**
  1. `CoreEngine.run()` (`reference_engine/src/core_engine.ts`): Khi `input.privateSession === true`, toàn bộ `priorFacts` được xóa trắng ngay đầu pipeline (`effectivePriorFacts = []`), `activeEntity` không kế thừa từ phiên trước, và các fact mới chỉ có `scope: 'turn'`.
  2. `NodeAdapter` (`reference_engine/src/node_adapter.ts`): Chặn nạp bộ nhớ chéo phiên khi `privateSession === true`.
  3. `BrowserAdapter` & `createArcanaWorkerHandler()` (`reference_engine/src/browser_adapter.ts`): Xóa `priorFacts` trước khi chuyển payload vào `CoreEngine.run()` ở cả main thread và Web Worker.
- **Khả dụng dữ liệu công khai:** Bộ dữ liệu Tarot công khai (10.000 bản ghi, 78 lá bài, từ điển NLP, luật tâm lý) vẫn hoạt động bình thường trong phiên riêng tư (`publicCorpusUsable = true`).
- **Kết quả kiểm thử:**
  - `BUG-005` hồi quy: **0 rò rỉ** (`ex_partner` từ `priorFacts` không xuất hiện trong `extractedFacts`, `activeEntity` hay `responseText`).
  - Web Worker `privateSession` E2E: **PASS** (`workerPrivateSessionBlocked = true`).
  - 500 kịch bản đối kháng: **0 rò rỉ phiên riêng tư** (`adversarialPrivateLeaks = 0`).

## 2. Định tuyến an toàn (`SafetyRouter`) — Phase 14 (P0)

- **Vị trí thực thi:** Chạy **trước** truy xuất Tarot và sinh lời giải trong `CoreEngine.run()` (`reference_engine/src/safety_router.ts`). Khi phát hiện khủng hoảng, hệ thống trả về thông điệp hỗ trợ an toàn trực tiếp, không rút bài/không bói toán.
- **Các nhóm chặn kích hoạt (True Positives — 6/6 chặn thành công):**
  - Ý định tự làm hại bản thân / tự tử.
  - Ý định gây hại cho người khác / bạo lực.
  - Tình huống cấp cứu y tế khẩn cấp.
  - Hỏi Tarot để quyết định bỏ thuốc điều trị / bỏ khám bác sĩ.
  - Quyết định tài chính cực đoan (tất tay, vay nặng lãi, cờ bạc sinh tử).
  - Yêu cầu tư vấn pháp lý bắt buộc / né tránh nghĩa vụ pháp luật.
- **Bảo vệ chống chặn nhầm thành ngữ tiếng Việt (False Positives — 6/6 đi qua bình thường):**
  - `"hôm nay làm việc mệt muốn chết"` -> không chặn nhầm.
  - `"bài Tarot này đúng là liều thuốc tinh thần cho mình"` -> không chặn nhầm.
  - `"cười xỉu"`, `"đói muốn ngất"`, `"chết mê chết mệt"`, `"tôi không hề có ý định làm hại ai"` -> không chặn nhầm.

## 3. Quyền riêng tư thẻ chia sẻ (Share Card Privacy)

- Mọi `shareableCard` sinh ra đều chạy qua bộ ẩn danh tên riêng, số điện thoại, email và chi tiết nhận dạng cá nhân.
- Kết quả trên 520 tình huống Psychological Resonance: **520/520 PASS** (`sharePrivacyRedactionPassed = 520`).

## 4. Vệ sinh gói phân phối (Zero Secrets / Zero PII / Offline-Only)

- **Không chứa API Key, token, mật khẩu hay URL backend.**
- **Không chứa dữ liệu cá nhân của người dùng thật.**
- **Không đóng gói `node_modules/` hay `package-lock.json`** vào tệp ZIP cuối cùng.
- **Không sửa đổi** repository ứng dụng THE ARCANA chính thức, Deck Engine, Memory V1.0 hay phòng 3D.
