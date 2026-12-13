# THE ARCANA 5.0 — DEPLOYMENT, BACKUP, RESTORE & ROLLBACK RUNBOOK

> **Kiến trúc bắt buộc:** THE ARCANA 5.0 là ứng dụng **Full-stack Node.js + Express + React/Vite + Managed PostgreSQL**.  
> **KHÔNG** deploy lên static hosting thuần (như GitHub Pages / static bucket) rồi tuyên bố toàn bộ chức năng đã chạy, vì Authentication, Product Catalog, PayOS Webhook, Usage Ledger ACID, Cost Protection và Private Corpus V5 runtime đều chạy phía server.

---

## 1. Kiến trúc Production Đề xuất

| Thành phần | Dịch vụ đề xuất | Vai trò |
|---|---|---|
| **App Runtime** | Google Cloud Run (Container Node 22) | Chạy Express + phục vụ `dist/` + API + Private Corpus V5 runtime (`2.60 MB` gzip nằm trong container, ngoài `public/`) |
| **Database** | Cloud SQL for PostgreSQL 15/16 (Managed, HA + PITR) | Lưu `users`, `auth_sessions`, `reading_sessions`, `entitlements`, `orders`, `webhook_events`, `usage_ledger`, `audit_logs` với giao dịch ACID |
| **Secrets** | Google Secret Manager | Lưu trữ mã hóa `DATABASE_URL`, `CKEY_API_KEY`, `ARCANA_ADMIN_*`, `PAYOS_*` |
| **TLS / Ingress** | Cloud Run Managed HTTPS + Custom Domain | Bắt buộc HTTPS cho `Secure` HttpOnly cookie, HSTS và PayOS webhook |
| **Backup Storage** | Cloud SQL Automated Backups + GCS Bucket (versioned) | Sao lưu tự động hàng ngày + Point-in-Time Recovery (7–30 ngày) |

---

## 2. Secret Configuration Checklist

Trước khi deploy Staging hoặc Production, tạo các secret sau trong Secret Manager (tuyệt đối không commit vào Git):

- [ ] `arcana-database-url` → `DATABASE_URL` (PostgreSQL TLS connection string, quyền least-privilege chỉ truy cập schema ứng dụng)
- [ ] `arcana-admin-email` → `ARCANA_ADMIN_EMAIL` (email quản trị viên bootstrap an toàn)
- [ ] `arcana-admin-password` → `ARCANA_ADMIN_PASSWORD` (mật khẩu mạnh ≥ 16 ký tự; `/api/admin/claim` công khai bị vô hiệu hóa ở production)
- [ ] `arcana-ckey-api-key` → `CKEY_API_KEY` (chỉ nạp sau khi xác minh điều khoản thương mại và hoạt động thực tế của `deepseek-v4.1-flash` trên `https://api.xah.io/v1`)
- [ ] `arcana-payos-client-id` → `PAYOS_CLIENT_ID` (để trống trong Staging khi `PAYOS_LIVE_ENABLED="false"`)
- [ ] `arcana-payos-api-key` → `PAYOS_API_KEY`
- [ ] `arcana-payos-checksum-key` → `PAYOS_CHECKSUM_KEY`
- [ ] Kiểm tra biến thường trong `deploy/cloudrun.service.yaml`:
  - `NODE_ENV="production"`
  - `APP_URL="https://<your-domain>"`
  - `CORS_ALLOWLIST="https://<your-domain>"`
  - `PAYOS_LIVE_ENABLED="false"` (chỉ đổi sang `"true"` sau khi hoàn tất toàn bộ Checklist Pháp lý & Merchant)
  - `ARCANA_AI_KILL_SWITCH="false"`
  - `ARCANA_GLOBAL_DAILY_BUDGET_USD` / `ARCANA_GLOBAL_MONTHLY_BUDGET_USD` đã đặt hạn mức an toàn

---

## 3. Quy trình Build & Migration có thể Tái lập

### Bước 1: Kiểm định Corpus & Full Zero-Cost Regression tại CI/Local
```bash
npm ci --legacy-peer-deps
npm run test:all
npm run build
```
> Lệnh `npm run build` tự động chạy `npm run corpus:verify && vite build`. Nếu thiếu `knowledge/runtime/corpus-v5-runtime.json.gz` hoặc sai SHA-256 so với `knowledge/manifests/corpus-v5-manifest.json`, build sẽ **dừng ngay với mã lỗi** (`CORPUS_NOT_AVAILABLE`). Khách hàng và quản trị viên **không bao giờ** phải upload lại ZIP khi deploy.

### Bước 2: Chạy Database Migrations (Idempotent)
```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f migrations/001_commercial_v5_init.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f migrations/002_smart_usage_economy.sql
```
Xác nhận các bảng đã tạo:
```bash
psql "$DATABASE_URL" -c "\dt"
```
Phải có đủ các bảng cốt lõi (`users`, `auth_sessions`, `reading_sessions`, `entitlements`, `orders`, `webhook_events`, `usage_ledger`, `audit_logs`) và các bảng Smart Usage Economy (`economy_runtime_config`, `user_subscriptions`, `user_usage_windows`, `quota_reservations`, `guest_sessions`, `welcome_readings`, `ai_cost_events`, `analytics_counters`).

### Bước 3: Build & Đẩy Container Image (Ví dụ Google Cloud Artifact Registry)
```bash
docker build -t REGION-docker.pkg.dev/PROJECT_ID/arcana/the-arcana-v5:v5.0.0 .
docker push REGION-docker.pkg.dev/PROJECT_ID/arcana/the-arcana-v5:v5.0.0
```

### Bước 4: Deploy Staging trên Cloud Run
```bash
gcloud run services replace deploy/cloudrun.service.yaml --region REGION
```

### Bước 5: Kiểm tra Health & Readiness Endpoints
- **Liveness (`/healthz`):** `GET https://<domain>/healthz` → kỳ vọng HTTP `200`, `status: "ok"`.
- **Readiness (`/readyz`):** `GET https://<domain>/readyz` → kỳ vọng HTTP `200`, `corpus.status === "CORPUS_READY"`, `database.healthy === true`, `database.backend === "postgres"`.
- **Public Config (`/api/public/config`):** kiểm tra `payment.livePaymentEnabled` đúng trạng thái mong muốn (`false` ở Staging), tuyệt đối không lộ `CKEY_API_KEY` hay thông tin nội bộ.

---

## 4. Quy trình Sao lưu (Backup Procedure)

### 4.1. Sao lưu tự động PostgreSQL (Cloud SQL)
1. Bật **Automated Daily Backups** (cửa sổ 02:00–06:00 giờ Việt Nam, lưu giữ tối thiểu 30 bản).
2. Bật **Point-in-Time Recovery (PITR)** với transaction log retention ≥ 7 ngày.
3. Cấu hình job sao lưu logic hàng tuần sang GCS Bucket có Object Versioning + mã hóa KMS:
```bash
TIMESTAMP=$(date -u +%Y%m%dT%H%M%SZ)
pg_dump "$DATABASE_URL" --format=custom --no-owner --no-privileges \
  -f "/tmp/arcana_pg_${TIMESTAMP}.dump"
sha256sum "/tmp/arcana_pg_${TIMESTAMP}.dump" > "/tmp/arcana_pg_${TIMESTAMP}.sha256"
gsutil cp "/tmp/arcana_pg_${TIMESTAMP}.dump" "/tmp/arcana_pg_${TIMESTAMP}.sha256" \
  "gs://PROJECT_ID-arcana-backups/postgres/"
rm -f "/tmp/arcana_pg_${TIMESTAMP}.dump" "/tmp/arcana_pg_${TIMESTAMP}.sha256"
```

### 4.2. Sao lưu Corpus V5 & Manifest
- Private runtime artifact `knowledge/runtime/corpus-v5-runtime.json.gz`, `knowledge/derived-v5/derived_knowledge_v5.json`, và `knowledge/manifests/corpus-v5-manifest.json` được version hóa trong private repository / Artifact Registry.
- File ZIP nguồn gốc (`ARCANA-KNOWLEDGE-CORPUS-10K-V3.1-RC2-HOTFIX.zip`) cần lưu kho lạnh (private archive bucket) của chủ dự án kèm checksum SHA-256 để tái tạo pipeline khi cần (`npm run corpus:compile`).

---

## 5. Quy trình Khôi phục (Restore Procedure)

> **Nguyên tắc:** Luôn thử khôi phục vào database Staging trước khi áp dụng cho Production.

1. **Kích hoạt chế độ bảo vệ (nếu sự cố dữ liệu nghiêm trọng):**
   - Đặt `ARCANA_AI_KILL_SWITCH="true"` để dừng trừ lượt AI mới (chế độ Offline vẫn hoạt động bình thường).
2. **Xác minh checksum file dump:**
   ```bash
   gsutil cp gs://PROJECT_ID-arcana-backups/postgres/arcana_pg_<TS>.dump .
   gsutil cp gs://PROJECT_ID-arcana-backups/postgres/arcana_pg_<TS>.sha256 .
   sha256sum -c arcana_pg_<TS>.sha256
   ```
3. **Khôi phục bằng `pg_restore` (hoặc Cloud SQL PITR clone):**
   ```bash
   pg_restore --dbname="$TARGET_DATABASE_URL" --clean --if-exists --no-owner --no-privileges \
     arcana_pg_<TS>.dump
   ```
4. **Đối soát tính toàn vẹn Usage Ledger & Đơn hàng sau khôi phục:**
   - Kiểm tra số lượt `entitlements.remaining_turns` khớp với tổng biến động trong `usage_ledger`.
   - Đối chiếu các đơn `orders.status = 'PAID'` với sao kê giao dịch PayOS và bảng `webhook_events` để bảo đảm không thất lạc lượt đã thanh toán của khách hàng.
5. Xác nhận `/readyz` trả HTTP `200`, sau đó tắt `ARCANA_AI_KILL_SWITCH="false"`.

---

## 6. Quy trình Rollback (Ứng dụng, Prompt & Chi phí)

### 6.1. Rollback Prompt tức thì (0-Downtime, không cần deploy lại Frontend)
Khi phát hiện phiên bản prompt `v5.0-arcana-commercial` gặp vấn đề chất lượng trên model live:
1. Đăng nhập tài khoản Admin đã xác thực server-side (HttpOnly cookie + `X-ARCANA-CSRF`).
2. Gọi endpoint quản trị:
   ```http
   POST /api/training/prompts/activate
   Content-Type: application/json
   X-ARCANA-CSRF: <csrfToken>

   { "versionId": "v4.0-arcana-master" }
   ```
3. Prompt sẽ lập tức quay về `v4.0-arcana-master` (hoặc `v3.0-hybrid-legacy`) cho mọi request kế tiếp mà không ảnh hưởng frontend hay database.

### 6.2. Ngắt khẩn cấp Cloud AI (Emergency Kill Switch)
Nếu phát hiện chi phí CKEY tăng bất thường hoặc nhà cung cấp upstream gặp lỗi:
- Cập nhật biến môi trường Cloud Run `ARCANA_AI_KILL_SWITCH="true"` (hoặc bật qua Admin Cost Protection control).
- Hệ thống lập tức chặn mọi request tới CKEY, giữ nguyên số lượt đã mua của khách hàng và tự động cho phép chuyển sang chế độ **Offline miễn phí**.

### 6.3. Rollback Revision Container trên Cloud Run
```bash
gcloud run revisions list --service the-arcana-commercial-v5 --region REGION
gcloud run services update-traffic the-arcana-commercial-v5 \
  --region REGION \
  --to-revisions PREVIOUS_STABLE_REVISION=100
```
> Vì migration `001_commercial_v5_init.sql` chỉ mang tính bổ sung (`CREATE TABLE IF NOT EXISTS`), rollback ứng dụng giữa các bản vá 5.0.x an toàn mà không mất dữ liệu đơn hàng hay lượt sử dụng.
