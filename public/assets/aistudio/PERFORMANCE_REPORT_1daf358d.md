# THE ARCANA KNOWLEDGE CORPUS V3.1 RC2 — PERFORMANCE REPORT

**Phiên bản:** `3.1.0-rc2`
**Môi trường đo:** Node.js `v18.20.4`, Linux x86_64 sandbox, chạy offline hoàn toàn (không gọi mạng, không AI API).

## 1. Chỉ số hiệu năng đo trực tiếp (V3.1 RC2)

| Chỉ số | Giá trị đo thực tế | Ghi chú |
|---|---:|---|
| Thời gian khởi động lạnh (Cold Start — nạp 10.000 bản ghi + NLP + KG + WOW + Signature) | **871,31 ms** (dao động 835–871 ms) | Bao gồm giải mã toàn bộ corpus và xây dựng `slangMap` 6.186 khóa |
| Độ trễ suy luận trung vị (`P50`) | **1,060 ms** | Đo trên chuỗi kịch bản RC2 + 10.000 trải bài ngẫu nhiên |
| Độ trễ suy luận phân vị 95 (`P95`) | **2,849 ms** | Đáp ứng mượt mà thời gian thực trên luồng giao diện/Web Worker |
| Thời gian chạy 10.000 trải bài ngẫu nhiên (1–10 lá, kiểm định 24.002 fragments) | **12.195,8 ms** (~1,22 ms/trải bài) | 0 vi phạm điều kiện lá bài/chiều bài |
| Thời gian chạy 520 tình huống Psychological Resonance | **1,492 ms/ca** trung bình | 520/520 PASS |
| Thời gian chạy 320 tình huống Response Quality | **1,944 ms/ca** trung bình | 320/320 anti-robotic |
| Bộ nhớ Heap đang sử dụng (`heapUsed`) sau chuỗi 10.000 trải bài | **184,82 MB** | Ổn định, không tăng tuyến tính theo lượt |
| Bộ nhớ tiến trình (`RSS`) sau chuỗi 10.000 trải bài | **256,86 MB** | Bao gồm toàn bộ 10.000 bản ghi trong RAM |

## 2. Dung lượng dữ liệu Runtime & Tính toàn vẹn

| Bộ dữ liệu | Dung lượng | Số bản ghi | Sai lệch ngữ nghĩa |
|---|---:|---:|---:|
| Authoring Core JSONL (`v3`) | 68,43 MB | 10.000 | — (nguồn gốc) |
| V3 Content Packs (8 gói) | 36,36 MB | 10.000 | 0 sai lệch |
| Compact Runtime Dataset (11 shards trong `runtime_dataset/`) | **14,87 MB** (giảm 78,27% so với bản gốc) | 10.000 | **0 sai lệch** (`factRequirements` được bảo toàn 100%) |

## 3. Tương thích Trình duyệt, IndexedDB & Web Worker (Phase 18)

- **Kiểm tra cache IndexedDB nghiêm ngặt (`reference_engine/src/browser_adapter.ts`):**
  - Xác thực `EXPECTED_CORPUS_CACHE_VERSION = '3.1.0-rc2'`, `manifestIntegrityHash`, và số lượng tối thiểu của từng module cốt lõi (`entries === 10000`, `cards === 78`, `wowPatterns >= 64`, `signatureInsights >= 960`).
  - Cache cũ hoặc thiếu trường/bản ghi tự động bị từ chối (`isValidCachedCorpusBundle() === false`) và nạp lại sạch từ `runtime_dataset/`.
- **Cách ly không phụ thuộc Node.js:** Toàn bộ các tệp lõi (`core_engine.ts`, `safety_router.ts`, `negation_and_facts.ts`, `narrative_planner.ts`, `runtime_decoder.ts`, `browser_adapter.ts`, `runtime_dataset/decoder.mjs`) có **0 import `node:*`**, chạy trực tiếp trên trình duyệt và Web Worker.
