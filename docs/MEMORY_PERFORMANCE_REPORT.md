# MEMORY & PERFORMANCE REPORT — ARCANA V7 ON RENDER FREE (256 MiB HEAP)

Kiểm thử thực tế dưới cờ giới hạn bộ nhớ nghiêm ngặt:
`node --max-old-space-size=256 --expose-gc --import tsx scripts/evaluateV7Suite.ts`

## 1. Thông số RAM & Tốc độ thực đo (với đủ 10.960 bản ghi Corpus + V7 72 cơ chế + ML Weights)

| Chỉ số | Giá trị thực đo | Ngưỡng an toàn Render Free (512 MB / 256 MiB Heap) | Kết quả |
|---|---:|---|---|
| Corpus entries đang nạp | `10.960` | Giữ nguyên 100% không cắt giảm | **PASS** |
| Baseline `heapUsed` sau khởi tạo | `51.23 MB` | `< 120 MB` | **PASS** |
| **Peak `heapUsed`** (20 seq + 2×4 parallel Hybrid + 20 Offline) | **`79.81 MB`** | `< 220 MB` (trần 256 MiB) | **PASS** |
| **Post-GC `heapUsed`** | **`50.92 MB`** | Không tăng dần qua phiên (`<= baseline + 5 MB`) | **PASS (0 leak)** |
| **Peak RSS** | **`215.36 MB`** | `< 450 MB` (trần 512 MB Render Free) | **PASS** |
| Post-GC RSS | `213.95 MB` | Ổn định | **PASS** |
| Offline V7 Pipeline Avg / P95 | **`1.02 ms` / `2.12 ms`** | `< 15 ms` (không ảnh hưởng khung hình 3D) | **PASS** |
| Hybrid Mock 20 Sequential Avg / P95 | `190.33 ms` / `220.80 ms` | `< 500 ms` | **PASS** |
| Hybrid Mock 2×4 Parallel Batch Avg | `290.20 ms` | Không OOM, không nghẽn event loop | **PASS** |

## 2. Bảo toàn 3D Mobile & Web Worker
- Tập huấn luyện `pilotDatasetV7.ts` và script `trainV7Models.ts` **tách biệt hoàn toàn khỏi runtime production** (không bao giờ nạp vào RAM server hoặc browser).
- Tổng dung lượng trọng số ML V7 nhúng vào bundle chỉ là **`48.8 KB`** (`44.67 KB` Emotion + `4.13 KB` LTR).
- Offline V7 chạy trong **Web Worker** (`dist/assets/worker-*.js`) với độ trễ trung bình `1.02 ms`, hoàn toàn tách khỏi vòng `requestAnimationFrame` của GPU Instancing 3D V6.1.
