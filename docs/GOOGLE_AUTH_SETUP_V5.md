# THE ARCANA V5 — Hướng Dẫn Cấu Hình Google One-Tap Authentication (§8)

Tài liệu này hướng dẫn chủ dự án thiết lập **Google Identity Services (GIS)** trên **Google Cloud Console** để kích hoạt đăng nhập một chạm (**Google One Tap** & **Continue with Google**) trên `localhost`, **Staging**, và **Production**.

---

## 1. Kiến Trúc Bảo Mật Đã Triển Khai

- **Phương thức chính thức:** Google Identity Services (GIS) ID Token Flow (`https://accounts.google.com/gsi/client`).
- **Phạm vi dữ liệu tối thiểu (Minimal Scopes):** Chỉ sử dụng danh tính cơ bản (`sub`, `name`, `picture`, `email`, `email_verified`) — **KHÔNG** yêu cầu quyền Gmail, Google Drive hay Google Contacts.
- **Xác minh mật mã phía máy chủ:** `server/auth/googleIdTokenVerifier.ts` xác minh chữ ký **RS256** trực tiếp bằng khóa công khai JWKS chính thức của Google (`https://www.googleapis.com/oauth2/v3/certs`), kiểm tra chặt `alg`, `iss`, `aud === GOOGLE_CLIENT_ID`, `exp`, `sub`, và `email_verified === true`.
- **Khóa định danh duy nhất:** Dùng **Google Subject ID (`google_sub`)** — **không bao giờ** dùng `email` làm khóa chính hay tự động gộp tài khoản theo email trùng.
- **Quản lý phiên 30 ngày:** Cookie `arcana_sid` là `HttpOnly`, `SameSite=Lax`, bật `Secure` trên HTTPS, luân chuyển (session rotation) sau mỗi lần đăng nhập, hỗ trợ đăng xuất từng thiết bị hoặc thu hồi tất cả thiết bị (`POST /api/auth/sessions/revoke-all`). **Không bao giờ** lưu Google token hay session token trong `localStorage`.
- **Chống lạm dụng quota miễn phí:** Đăng ký email/mật khẩu công khai (`POST /api/auth/register`) đã bị vô hiệu hóa (`403 PUBLIC_EMAIL_REGISTRATION_DISABLED`).

---

## 2. Các Bước Chủ Dự Án Cần Thực Hiện Thủ Công Trên Google Cloud Console

### Bước 1: Tạo hoặc chọn Google Cloud Project
1. Truy cập [Google Cloud Console](https://console.cloud.google.com/).
2. Chọn project hiện có (ví dụ project Cloud Run đang triển khai THE ARCANA) hoặc tạo project mới (ví dụ: `the-arcana-prod`).

### Bước 2: Cấu hình OAuth Consent Screen (Google Auth Platform → Branding / Audience)
1. Vào **APIs & Services → OAuth consent screen** (hoặc **Google Auth Platform → Branding**).
2. Chọn **User Type: External**.
3. Điền thông tin ứng dụng:
   - **App name:** `THE ARCANA`
   - **User support email:** Email hỗ trợ chính thức của chủ dự án.
   - **App logo:** Logo THE ARCANA (tùy chọn).
   - **Application home page:** `https://<production-domain>`
   - **Privacy policy link:** `https://<production-domain>` (dẫn tới mục Chính sách bảo mật)
   - **Terms of service link:** `https://<production-domain>` (dẫn tới mục Điều khoản sử dụng)
   - **Authorized domains:** `<production-domain>` (và `<staging-domain>` nếu dùng domain riêng).
4. **Scopes (QUAN TRỌNG):**
   - Chỉ chọn 3 quyền mặc định không nhạy cảm: `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`.
   - **KHÔNG** thêm bất kỳ scope nhạy cảm/hạn chế nào (Gmail, Drive, Contacts, Calendar).
5. **Publishing status:**
   - Trong giai đoạn Staging/kiểm thử nội bộ: để **Testing** và thêm email thử nghiệm vào mục **Test users**.
   - Trước khi mở công khai cho người dùng Việt Nam: chuyển sang **In production** (Publish App). Vì chỉ dùng 3 scope cơ bản không nhạy cảm, Google không yêu cầu kiểm duyệt nhạy cảm kéo dài.

### Bước 3: Tạo OAuth 2.0 Web Client ID
1. Vào **APIs & Services → Credentials → Create Credentials → OAuth client ID**.
2. Chọn **Application type:** `Web application`.
3. Đặt tên: `THE ARCANA Web Client (Production)` (nên tách Client ID riêng cho Local/Staging và Production nếu muốn cô lập hoàn toàn).

### Bước 4: Khai báo Authorized JavaScript Origins (BẮT BUỘC cho Google One Tap & Nút Google)
Thêm chính xác các origin không có dấu `/` ở cuối:

| Môi trường | Authorized JavaScript Origins |
|---|---|
| **Localhost (phát triển)** | `http://localhost:3000`<br>`http://localhost` *(Google GIS yêu cầu cả `http://localhost` lẫn `http://localhost:<port>` khi test local)* |
| **Staging** | `https://staging.<ten-mien-cua-ban>.vn` *(hoặc URL Cloud Run staging `https://<service-staging>-xxxx.run.app`)* |
| **Production** | `https://<ten-mien-cua-ban>.vn`<br>`https://www.<ten-mien-cua-ban>.vn` *(nếu có redirect www)* |

### Bước 5: Khai báo Authorized Redirect URIs (Tùy chọn / Dự phòng OAuth Redirect)
Phương thức GIS ID Token One-Tap chủ yếu dùng Authorized JavaScript Origins. Nếu bật thêm luồng dự phòng `/api/auth/google`, khai báo thêm:

| Môi trường | Authorized Redirect URIs |
|---|---|
| **Localhost** | `http://localhost:3000/api/auth/google/callback` |
| **Staging** | `https://staging.<ten-mien-cua-ban>.vn/api/auth/google/callback` |
| **Production** | `https://<ten-mien-cua-ban>.vn/api/auth/google/callback` |

---

## 3. Cấu Hình Biến Môi Trường Phía Server & Database Migration

### Biến môi trường (Secret Manager / Cloud Run Env — KHÔNG commit lên GitHub)
```env
# Bắt buộc cho đăng nhập Google One-Tap thật (nhận từ Bước 3):
GOOGLE_CLIENT_ID="xxxxxxxxxxxx-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx.apps.googleusercontent.com"

# Tùy chọn — chỉ đặt phía backend (Secret Manager) nếu dùng thêm luồng OAuth code redirect:
GOOGLE_CLIENT_SECRET=""

# BẮT BUỘC đặt "false" trên Production!
ARCANA_GOOGLE_MOCK_STAGING="false"

# Khớp domain thật để cookie Secure & CORS hoạt động chuẩn:
NODE_ENV="production"
APP_URL="https://<ten-mien-cua-ban>.vn"
CORS_ALLOWLIST="https://<ten-mien-cua-ban>.vn"
```

### Chạy PostgreSQL Migration `003`
Chạy theo thứ tự cùng các migration trước khi mở traffic:
1. `migrations/001_commercial_v5_init.sql`
2. `migrations/002_smart_usage_economy.sql`
3. `migrations/003_google_one_tap_auth.sql` *(thêm `auth_provider`, `google_sub UNIQUE`, `avatar_url`, bỏ `users_email_key`, thêm `revoked_at` & `device_label` vào `auth_sessions`)*

---

## 4. Kiểm Tra Sau Khi Gắn `GOOGLE_CLIENT_ID` Thật

1. Mở `GET /api/public/config` → xác nhận:
   - `googleAuth.configured === true`
   - `googleAuth.oneTapEnabled === true`
   - `googleAuth.stagingMockEnabled === false`
2. Kiểm tra response headers:
   - `Cross-Origin-Opener-Policy: same-origin-allow-popups`
   - `Content-Security-Policy` có `https://accounts.google.com/gsi/client` và `https://accounts.google.com/gsi/`.
3. Thử trên trình duyệt ẩn danh (PC & Mobile):
   - Rút bài với tư cách khách → nhận Welcome Reading Preview → bấm **Tiếp tục với Google** → xác nhận lời giải mở khóa ngay tại chỗ, giữ nguyên lá bài, không gọi thêm DeepSeek, quota Free còn nguyên `0/150` & `0/200`.
   - Kiểm tra DevTools → Application → `localStorage`: **không** chứa token Google hay session token nhạy cảm.
   - Kiểm tra Cookies: `arcana_sid` có cờ `HttpOnly`, `SameSite=Lax`, `Secure` (trên HTTPS) và thời hạn 30 ngày.
