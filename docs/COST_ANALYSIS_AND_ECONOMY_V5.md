# THE ARCANA 5.0 — SMART USAGE ECONOMY & COST ANALYSIS REPORT

> **Cập nhật số liệu thực đo Live DeepSeek (`deepseek-v4.1-flash` · `https://api.xah.io/v1` · 16 tình huống đại diện):**  
> - Upstream có trả đầy đủ `usage` (`usageReported = true`).  
> - Trung bình thực đo ở chế độ `Tiêu chuẩn`: **`4.255` input tokens / `1.090` output tokens** (độ trễ TB `11.5s`), tương đương **`144` AI Usage Points** theo công thức `(in + 4×out)/60` (follow-up `LIVE-16`: `97` điểm; bài dài 1.260 ký tự `LIVE-15`: `185` điểm).  
> - Tổng chi phí tham chiếu cho 17 calls (1 probe + 16 ca): **`USD 0.037572`** (~`958đ` tổng, ~`60đ`/trải bài ở mức giá tham chiếu `0.27 / 1.10 USD per 1M`).  
> - Đã hiệu chỉnh hệ số ước tính tiếng Việt (`~2.0 chars/token`) trong `tokenBudgetManager.ts` để giữ input gọn hơn ở chế độ `Tiêu chuẩn`. Chủ dự án vẫn có thể điều chỉnh `divisor` (ví dụ `60 -> 75`) hoặc `fiveHourLimit` trực tiếp trong Admin Dashboard nếu muốn Free user dùng được 2 trải bài `Tiêu chuẩn` trong cùng cửa sổ 5 giờ.

---

## 1. Kiến trúc Smart Usage Economy (Thay thế hoàn toàn bán lượt cố định)

| Gói | Giá VND | Thời hạn | Giới hạn 5 giờ | Giới hạn Tuần | Ước tính phiên Tiêu chuẩn / Tuần (~100đ/phiên) | Ước tính phiên Nhanh / Tuần (~50đ/phiên) |
|---|---:|---|---:|---:|---:|---:|
| **ARCANA FREE** | `0đ` | Không hết hạn | `150` điểm | `200` điểm | ~2 trải bài | ~4 trải bài / hỏi tiếp |
| **ARCANA MINI** | `19.000đ` | `30 ngày` | `400` điểm | `1.000` điểm | ~10 trải bài | ~20 trải bài / hỏi tiếp |
| **ARCANA PLUS** *(Đề xuất)* | `39.000đ` | `30 ngày` | `800` điểm | `2.500` điểm | ~25 trải bài | ~50 trải bài / hỏi tiếp |
| **ARCANA PREMIUM** | `69.000đ` | `30 ngày` | `1.500` điểm | `6.000` điểm | ~60 trải bài | ~120 trải bài / hỏi tiếp |

- Toàn bộ giá, thời hạn, giới hạn 5 giờ và giới hạn tuần đều **cấu hình động từ Admin Dashboard** (`/api/admin/economy/config`).
- Mọi thay đổi giá/quota chỉ áp dụng cho chu kỳ mua mới, **không cắt giảm giữa kỳ** quyền lợi của gói 30 ngày đã kích hoạt (`user_subscriptions` lưu snapshot giới hạn khi mua).
- Đơn vị nội bộ là **AI Usage Points** — không phải tiền tệ, không rút tiền, không chuyển nhượng.
- Không tự động gia hạn (`autoRenew: false`), hết 30 ngày tự động quay về **ARCANA FREE**.

---

## 2. Công thức Token-Based Usage (Versioned: `v2.0-deepseek-economy`)

$$\text{weightedTokens} = \text{inputTokens} + 4 \times \text{effectiveOutputTokens}$$

$$\text{usagePoints} = \left\lceil \frac{\text{weightedTokens}}{60} \right\rceil$$

- **Không tính trùng Reasoning Tokens:** Khi provider đã gộp reasoning tokens trong `outputTokens` (`reasoningIncludedInOutput = true`), hệ thống đặt `billableReasoningTokens = 0`.
- **Quyết toán theo `usage` thực từ provider:** Nếu provider không trả đủ `usage`, hệ thống dùng ước tính bảo thủ có chặn biên (`[5, 450]` điểm) và ghi rõ `usageSource: "estimated"`.
- **Hoàn điểm tự động khi lỗi / bị cắt ngắn:** Nếu API lỗi hoặc phản hồi bị cắt dang dở (`completeness.isComplete === false`), hệ thống hoàn **100%** điểm đã giữ cho người dùng nhưng **vẫn ghi nhận chi phí USD thực tế của request lỗi** vào ngân sách vận hành (`ai_cost_events` & `CostProtectionGuard`).

### Mức tiêu hao tham chiếu theo 3 Chế độ Adaptive Intelligence Budget

| Chế độ | Corpus Max | Few-Shot Cap | Input ước tính | Output ước tính | Điểm quy đổi | Chi phí ước tính / phiên (USD) | Chi phí ước tính / phiên (VND) |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Nhanh** (`fast`) | 3 đoạn | 0 tokens | ~1.300 | ~420 | **~50 điểm** | ~0.00081 USD | ~21đ |
| **Tiêu chuẩn** (`standard`, mặc định) | 6 đoạn | 260 tokens | ~2.400 | ~900 | **100 điểm** | ~0.00164 USD | ~42đ |
| **Chuyên sâu** (`deep`) | 10 đoạn | 420 tokens | ~3.300 | ~1.350 | **~145 điểm** | ~0.00238 USD | ~61đ |

---

## 3. Mô hình Biên lợi nhuận & Kiểm soát Rủi ro Chi phí CKEY (Ước tính Worst-Case)

Giả định 1 tháng (30 ngày ≈ 4.3 tuần) với **trường hợp sử dụng tối đa 100% hạn mức tuần** (worst-case heavy user) và phí cổng thanh toán dự kiến ~1.5%:

| Gói | Doanh thu ròng (sau 1.5% phí) | Tổng điểm tối đa 30 ngày (~4.3 tuần) | Chi phí AI Worst-Case (100% usage) | Chi phí AI Thực tế kỳ vọng (45% usage) | Biên an toàn Worst-Case |
|---|---:|---:|---:|---:|---:|
| **FREE** (`0đ`) | `0đ` | ~860 điểm | ~360đ / user / tháng | ~160đ / user / tháng | Kiểm soát bởi Daily/Monthly USD Cap & nút Pause Free Cloud AI |
| **MINI** (`19.000đ`) | `18.715đ` | ~4.300 điểm | ~1.800đ | ~810đ | **~90% biên gộp** |
| **PLUS** (`39.000đ`) | `38.415đ` | ~10.750 điểm | ~4.500đ | ~2.025đ | **~88% biên gộp** |
| **PREMIUM** (`69.000đ`) | `67.965đ` | ~25.800 điểm | ~10.800đ | ~4.860đ | **~84% biên gộp** |

> **Cảnh báo hiệu chỉnh trước Go-Live:** Nếu đơn giá thực tế trên CKEY `deepseek-v4.1-flash` cao hơn mức tham chiếu (ví dụ 3×–5×), quản trị viên chỉ cần chỉnh hệ số `outputWeight` / `divisor` hoặc hạn mức `fiveHourLimit` / `weeklyLimit` ngay trong **Admin Dashboard (`Kinh tế & Chi phí AI`)** mà không cần sửa code hay deploy lại!

---

## 4. Lớp Phòng vệ Ngân sách Welcome Reading & Anti-Abuse (§7–§10)

1. **Welcome Reading 1-Call & 0-Cost Unlock:** Khách mới gọi tối đa 1 lần khi gửi trải bài (không gọi khi vào trang hoặc đang gõ), kết quả đầy đủ lưu tạm trên server với TTL 60 phút, mở khóa sau đăng nhập bằng **0 request DeepSeek bổ sung** và **0 trừ quota Free**.
2. **Kiểm soát ngân sách Welcome riêng:** Mặc định `ARCANA_WELCOME_DAILY_BUDGET_USD = 2.00 USD/ngày` (~840–1.200 lượt Welcome/ngày ở mức giá tham chiếu) và `ARCANA_WELCOME_DAILY_MAX_REQUESTS = 200` lượt/ngày (cấu hình trực tiếp từ Admin Dashboard). Khi chạm ngưỡng, khách mới tự động chuyển mượt sang **Tarot Offline miễn phí** với thông báo rõ chế độ thực tế.
3. **Chống lạm dụng không xâm phạm quyền riêng tư:** Cookie `arcana_guest` ký HMAC-SHA256 + `HttpOnly`, giới hạn 1 Welcome Reading / phiên khách, 1 Welcome Reading / tài khoản khi liên kết, IP rate limit theo cửa sổ giờ (hash IP bằng salt tạm trong RAM, không dùng browser fingerprinting), giới hạn đồng thời (`ARCANA_MAX_CONCURRENT_WELCOME`) và idempotency key chống double-click.
