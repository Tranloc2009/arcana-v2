# THE ARCANA 5.0 — COMMERCIAL EDITION · PRODUCTION READINESS REPORT

- **Repository:** `Tranloc2009/arcana-v2`
- **Base Commit SHA (`main`):** `18ed5f6da1a89c28a3f915add3669840fd7ce3a7` (giữ nguyên vẹn, không merge tự động, không force push)
- **Working Branch:** `feature/arcana-commercial-v5`
- **Ngày hoàn tất kiểm thử cục bộ & trình duyệt:** `2026-12-13`

---

## 1. Bảng Trạng thái Thành thật theo Bằng chứng Thực tế

Chỉ sử dụng các trạng thái phản ánh đúng kiểm chứng thực tế:

| Hạng mục | Trạng thái | Bằng chứng kiểm chứng |
|---|---|---|
| Core P0 Fixes (2.500 chars, `người mới` & 8 states, Response Integrity) | `IMPLEMENTED` · `TESTED LOCALLY` · `VERIFIED IN BROWSER` | `src/shared/phase1P0.test.ts` (399..2501, NFC Unicode, 8+2 states) + Browser QA 469 & 2.501 ký tự |
| Corpus 10K V3.1 RC2-HOTFIX + V5 Derived Knowledge (+960 bản ghi) | `IMPLEMENTED` · `TESTED LOCALLY` | `npm run corpus:verify` PASS — 240/240 SHA-256, 14/14 modules LOADED, 0 lỗi schema, 10.960 bản ghi, gói runtime private `2.60 MB` |
| Intelligence V5 (ContextSnapshotV5, 8-channel RRF+MMR, Prompt V5, Token Budget) | `IMPLEMENTED` · `TESTED LOCALLY` | `server/intelligence5.test.ts` PASS, `server/qaMegaSuite.test.ts` IR metrics (100% eligibility, MRR ≥ 0.90, nDCG ≥ 0.80, redundancy < 0.45) |
| Mega Training Dataset (1.200) + 240 Preference Pairs + 5.000 `fast-check` | `IMPLEMENTED` · `TESTED LOCALLY` | `server/qaMegaSuite.test.ts` PASS — 720/240/240 tách theo group (0 overlap), Holdout Intent Accuracy ≥ 95%, 0 nhầm `người mới`, 5.000 property cases |
| Consumer UI (Guest-First, 3D Room, Welcome Preview + LoginUnlockCard, Usage Dashboard, 6 Trang Pháp lý) | `IMPLEMENTED` · `TESTED LOCALLY` · `VERIFIED IN BROWSER` | Desktop 1280×800 & Mobile 390×844 Browser QA PASS (0 lỗi console, xác minh đầy đủ luồng Guest → Welcome Preview không lộ full text → Đăng ký miễn phí & Mở khóa 0 chi phí → Usage Dashboard 0/150 & 0/200 → Nâng cấp ARCANA PLUS 39.000đ → 800/2.500) |
| Smart Usage Economy (Catalog V2, Token-Based Formula, 5H + Weekly ICT Dual Limits, Atomic Quota, Admin Economy) | `IMPLEMENTED` · `TESTED LOCALLY` · `VERIFIED IN BROWSER` | `migrations/002_smart_usage_economy.sql`, `server/smartUsageEconomy.test.ts` + `server/commerceAndSecurity.test.ts` (100/100 tests PASS, race-safe atomic reservation/settlement/refund, 13 Admin RBAC routes) |
| One-Tap Google Authentication & `/admin` CKEY Portal (`google_sub`, 30-day rotated HttpOnly sessions, Zero-Cost Welcome Unlock) | **`IMPLEMENTED` · `TESTED LOCALLY` · `GOOGLE OAUTH LIVE CLIENT ID REQUIRED`** | `migrations/003_google_one_tap_auth.sql`, `server/auth/googleIdTokenVerifier.ts`, `server/oneTapAuth.test.ts` (12/12 §9 scenarios PASS via real RS256 JWTs), `docs/GOOGLE_AUTH_SETUP_V5.md` (chủ dự án cần gắn `GOOGLE_CLIENT_ID` thật trên Google Cloud Console cho production) |
| DeepSeek Live Cloud AI (`deepseek-v4.1-flash` via `https://api.xah.io/v1`) | **`IMPLEMENTED` · `LIVE ROUTE VERIFIED (16/16)` · `HUMAN REVIEW PENDING`** | Đã kiểm chứng live (key nạp RAM, không lưu Git): probe `2.015 ms` (`usageReported=true`), **16/16 PASS**, 16/16 hoàn chỉnh, 16/16 Grounding PASS, avg `94.5/100`, avg `4.255 in / 1.090 out` (~`144` pts · ~`60đ`/lượt theo đơn giá tham chiếu). Xem [LIVE_API_EVALUATION_REPORT_V5.md](./LIVE_API_EVALUATION_REPORT_V5.md) |
| PayOS Live Real-Money Payment (`@payos/node`) | **`PAYMENT NOT VERIFIED`** | `PAYOS_LIVE_ENABLED="false"` (dùng `payos_mock_staging` có xác minh chữ ký HMAC-SHA256 và ACID ledger giống luồng thật; chưa chạy giao dịch tiền thật qua tài khoản merchant PayOS) |
| Pháp lý, Thuế, Điều khoản Thương mại & Bản quyền Tài nguyên | **`LEGAL REVIEW REQUIRED`** | Trang pháp lý đã triển khai minh bạch không bịa mã số thuế/pháp nhân; bắt buộc chủ dự án xác minh Checklist Mục 5 trước khi thu tiền thật |
| Tổng thể Môi trường Staging | **`READY FOR STAGING`** | Sẵn sàng deploy Staging với Cloud Run + Managed PostgreSQL + Mock PayOS (`PAYOS_LIVE_ENABLED=false`) |

---

## 2. Kết quả Kiểm định Tự động Zero-Cost (`npm run test:all`)

| Bộ kiểm thử | Kết quả | Chi tiết cốt lõi |
|---|---|---|
| `npm run corpus:verify` | **PASS** | SHA-256 verified · `10.000` source + `960` derived = `10.960` unique entries · `14/14` modules (`10/10` emotional granularity, `64` WOW, `52` psych rules, `46` mechanisms, `534` emotional expressions, `90` reasoning rules, `420` conversations) · `0` schema errors |
| `npm run lint` (`tsc --noEmit`) | **PASS** | `0` TypeScript errors toàn repository |
| Unit + Integration + QA Mega Suite (13 suites) | **100 / 100 PASS** | Bao gồm `phase1P0`, `tarotEngine`, `hybridV2`, `readingEngineAdapter`, `intelligence4`, `intelligence5`, `deepseekProvider`, `hybridRetriever`, `emotionalGranularity`, `qaMegaSuite`, `commerceAndSecurity`, `smartUsageEconomy`, `oneTapAuth` |
| Property-Based Testing (`fast-check`) | **5.000 / 5.000 PASS** | Biến thể phủ định, đại từ, teen code, mốc thời gian, thứ tự mệnh đề, đính chính |
| Holdout Intent Benchmark (240 cases độc lập) | **≥ 95% PASS** | `0` lỗi nhầm `người mới` thành `future_partner`, `0` rò rỉ group/corpus giữa dev & holdout |
| Production Build (`npm run build`) | **PASS** | `corpus:verify` PASS + Vite build thành công (`~2.1s`), font tiếng Việt cục bộ (`@fontsource`), `0` phụ thuộc CDN ngoài |
| Live DeepSeek CKEY Batch (16 tình huống đại diện) | **16 / 16 PASS** | Probe `2.015 ms`, 16/16 hoàn chỉnh (0 cắt ngắn), 16/16 Grounding PASS, 16/16 Markdown hợp lệ, avg `4.255 in / 1.090 out` (`144` điểm · tổng 17 calls ~`USD 0.0376` / `~958đ`). Chờ chủ dự án duyệt ngôn ngữ (**Human Review**) |

> **Lưu ý trung thực về chất lượng ngôn ngữ (§34):** Con số **≥ 95%** ở trên chỉ áp dụng cho **Intent Accuracy trên tập holdout có nhãn tự động**. Độ tự nhiên, chiều sâu Tarot và cảm giác đồng cảm của lời giải DeepSeek thực tế **CHƯA ĐƯỢC XÁC MINH** (`LIVE API NOT VERIFIED`) cho đến khi chủ dự án duyệt chạy batch 16 tình huống thật (`knowledge/evaluation/live-eval-batch-16.json`) và đánh giá bởi con người (human review).

---

## 3. Kiểm chứng Chấp nhận Chất lượng (§34)

- [x] Intent accuracy ≥ 95% trên holdout có nhãn (`240` cases tách theo nhóm tình huống gốc).
- [x] Không cắt câu hỏi hợp lệ lên tới `2.500` ký tự Unicode NFC (cả frontend, backend và prompt builder).
- [x] Không nhầm `người mới` thành `người yêu tương lai` trong toàn bộ bộ regression.
- [x] Không sử dụng sai lá bài / sai chiều / sai vị trí (`verifyResponseCardIntegrity` + `validateAndSanitizeReading`).
- [x] Không phát sinh lỗi trừ lượt lặp (double-click idempotency + atomic DB lock + hoàn lượt khi lỗi).
- [x] Không có quyền admin công khai (`/api/admin/claim` bị vô hiệu hóa ở production; 11 route admin/dev bảo vệ bởi `requireAdminAuth`).
- [x] Không lộ API key (secrets chỉ tồn tại ở server; không lưu raw prompt trong production logs).
- [x] Không có P0 security issues chưa xử lý (CSP, HSTS, XFO, nosniff, CORS allowlist, CSRF, IDOR isolation, XSS sanitization).
- [x] Không có lỗi schema chưa giải thích (`0` lỗi schema trên cả 14/14 module Corpus 10K V3.1 RC2-HOTFIX).
- [x] Không có lỗi nội dung lặp trong fixture (Single Source of Truth `StructuredReading4` deduplication).
- [x] Offline và Phiên riêng tư gọi **0** inference API request.
- [x] Hybrid reading / follow-up giới hạn tối đa **1** API request/lượt (0 auto-retry).
- [x] **ĐÃ KIỂM CHỨNG ROUTE & KỸ THUẬT (`LIVE ROUTE VERIFIED · HUMAN REVIEW PENDING`):** Đã chạy batch 16 tình huống thật trên `deepseek-v4.1-flash` (`https://api.xah.io/v1`) — 16/16 PASS, 16/16 không cắt ngắn, 16/16 Grounding PASS, avg `4.255 in / 1.090 out` (`~60đ`/lượt tham chiếu); chờ chủ dự án duyệt văn phong trong `docs/LIVE_API_EVALUATION_REPORT_V5.md` và xác nhận điều khoản thương mại CKEY.
- [ ] **CHƯA XÁC MINH (`PAYMENT NOT VERIFIED`):** Giao dịch VietQR thật qua tài khoản PayOS Merchant + đối soát webhook thực tế trên HTTPS Staging.

---

## 4. Vấn đề Đã biết & Hạn chế Minh bạch (Known Issues)

1. **Chế độ Offline trên trình duyệt:** Dữ liệu biểu tượng rút gọn dùng để chạy Offline trong bundle trình duyệt (như `src/arcana/knowledge.ts`) có thể bị người dùng có kỹ thuật đọc từ trình duyệt — đây là bản chất của ứng dụng client-side, hệ thống không tuyên bố mã hóa hay làm rối JavaScript để bảo mật tuyệt đối dữ liệu Offline. Toàn bộ Corpus V5 đầy đủ (`10.960` bản ghi, `2.60 MB` gzip) nằm riêng phía server ngoài thư mục `public/`.
2. **Cổng thanh toán thực tế chưa bật:** Mặc định `PAYOS_LIVE_ENABLED="false"` để tránh thu tiền thật trước khi có đủ hồ sơ merchant và pháp lý.
3. **Chưa kiểm thử PostgreSQL trên môi trường Cloud SQL thực:** Schema `migrations/001_commercial_v5_init.sql` và truy vấn `pg.Pool` (`BEGIN ... FOR UPDATE ... COMMIT`) đã được thiết kế chuẩn PostgreSQL, còn test cục bộ không cài Postgres chạy trên transactional store tương đương. Cần chạy `psql` migration + smoke test đơn hàng trên Managed PostgreSQL ở giai đoạn Staging.
4. **Cảnh báo kích thước chunk Vite (~1.26 MB chưa nén / ~357 KB gzip):** Do Three.js 3D Room được gộp chung bundle chính. Không ảnh hưởng chức năng và vẫn tải nhanh dưới gzip, có thể tách lazy-chunk Three.js ở bản tối ưu hiệu năng 5.1.
5. **Khả năng click bàn phím/screen-reader trên lá bài 3D (`<canvas>`):** WebGL `<canvas>` xử lý tương tác chuột/chạm mượt cho chọn lá bài; các nút hỗ trợ truy cập `Lá úp N` nằm dưới canvas cho keyboard focus (`:focus-visible` z-index 3).

---

## 5. Checklist Pháp lý & Thương mại Bắt buộc Trước Khi Thu Tiền Thật (§36 — `LEGAL REVIEW REQUIRED`)

Chủ dự án **BẮT BUỘC** tự xác minh hoặc tham vấn luật sư/kế toán trước khi chuyển `PAYOS_LIVE_ENABLED="true"`:

- [ ] **Tư cách pháp lý đơn vị kinh doanh:** Đăng ký Hộ kinh doanh cá thể hoặc Công ty hợp pháp tại Việt Nam; điền tên đơn vị, địa chỉ và mã số thuế thật vào trang Điều khoản & Liên hệ (`src/components/CommercialPanels.tsx`).
- [ ] **Điều kiện độ tuổi & tài khoản Merchant PayOS:** Chủ tài khoản ngân hàng và merchant PayOS đáp ứng đủ điều kiện pháp lý về độ tuổi và KYC của cổng thanh toán.
- [ ] **Quyền sử dụng thương mại của CKEY & DeepSeek upstream:** Xác minh bằng văn bản/điều khoản dịch vụ rằng route `deepseek-v4.1-flash` trên `https://api.xah.io/v1` còn hoạt động ổn định, cho phép mục đích thương mại và tuân thủ quy định xử lý/chuyển dữ liệu xuyên biên giới.
- [ ] **Bản quyền hình ảnh, âm thanh & font:** Xác nhận quyền thương mại của bộ 78 ảnh bài Rider–Waite–Smith (`public/cards/`), ảnh nền `public/room.webp`, âm thanh ASMR Web Audio, và font `@fontsource/cormorant-garamond` + `@fontsource/be-vietnam-pro` (SIL OFL).
- [ ] **Quy định thương mại điện tử (Nghị định 52/2013/NĐ-CP & 85/2021/NĐ-CP):** Kiểm tra nghĩa vụ thông báo website thương mại điện tử bán hàng với Bộ Công Thương (`online.gov.vn`) khi bật thanh toán trực tuyến.
- [ ] **Nghĩa vụ thuế & chứng từ điện tử:** Thiết lập kê khai thuế GTGT/TNCN/TNDN và phát hành hóa đơn điện tử phù hợp doanh thu thực tế.
- [ ] **Bảo vệ dữ liệu cá nhân (Nghị định 13/2023/NĐ-CP — PDPD):** Rà soát thông báo xử lý dữ liệu cá nhân, đồng ý opt-in của người dùng cho Hybrid AI và đánh giá tác động chuyển dữ liệu ra nước ngoài (nếu server AI đặt ngoài Việt Nam).
- [ ] **Chính sách khiếu nại & hoàn tiền:** Công bố email hỗ trợ chính thức, hotline/kênh tiếp nhận thực tế và quy trình hoàn tiền đối soát Usage Ledger.
- [ ] **Tính phù hợp pháp luật của dịch vụ Tarot có thu phí:** Bảo đảm định vị sản phẩm minh bạch là công cụ phản tư, suy ngẫm & giải trí lành mạnh, không cổ súy mê tín dị đoan, không chẩn đoán bệnh, không cam kết tiên đoán tương lai hay trục lợi tâm lý khủng hoảng.

---

## 6. Bước Tiếp theo Đề xuất cho Chủ dự án

1. **Review nhánh `feature/arcana-commercial-v5`** (giữ `main` sạch cho tới khi bạn duyệt merge).
2. **Deploy Staging** theo [`docs/DEPLOYMENT_RUNBOOK_V5.md`](./DEPLOYMENT_RUNBOOK_V5.md) với Cloud SQL PostgreSQL và `PAYOS_LIVE_ENABLED="false"` để kiểm thử thực tế trên HTTPS.
3. **Phê duyệt ngân sách nhỏ cho Live AI Verification:** Khi sẵn sàng, nạp `CKEY_API_KEY` trong Staging và chạy có kiểm soát 16 tình huống trong `knowledge/evaluation/live-eval-batch-16.json`, đo chi phí token thực tế và chấm điểm human review trước khi chốt giá bán.
4. **Hoàn tất Checklist Pháp lý (§5) & KYC PayOS Merchant** trước khi bật `PAYOS_LIVE_ENABLED="true"`.
