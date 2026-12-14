# THIRD-PARTY LICENSES & COMMERCIAL COMPLIANCE — THE ARCANA V7

Bản kê khai giấy phép này được đồng bộ trực tiếp với `knowledge/manifests/DATA_PROVENANCE_MANIFEST.json` và được kiểm tra tự động trong `npm run test:all` bằng `validateCommercialLicenseManifest()` (`src/shared/v7/licenseValidator.ts`).

## 1. Nguồn được phép trích dẫn khái niệm khoa học (Không sao chép dataset hạn chế)
- **SAMHSA TIP 35 (Chapter 3, NBK571068)** — Public Domain (U.S. Government Publication). Ghi công: SAMHSA (2019).
- **Kashdan, Barrett & McKnight (2015)**, DOI `10.1177/0963721414550708` — Published scientific theory (trích dẫn học thuật, không sao chép văn bản bài báo).
- **Canevello & Crocker (2010)** (`PMC2891543`), **Krueger & Forest (2022)** (`10.1111/pere.12447`), **Reis et al.** (`PMID 37515977`) — Published scientific theory.
- **APA Dictionary of Psychology — Barnum Effect** — Scientific reference.
- **GoEmotions** (Google Research, ACL 2020) — Code: Apache-2.0, Dataset: CC BY 4.0 (tham khảo taxonomy, không nhập nguyên bản Reddit tiếng Anh).
- **scikit-learn** — BSD-3-Clause (tham khảo toán học TF-IDF / Logistic Regression).
- **LightGBM** — MIT (tham khảo kiến trúc benchmark GBDT).

## 2. Nguồn bị CHẶN tuyệt đối khỏi training & mã nguồn thương mại
Các nguồn dưới đây được gắn cờ `commercialUseAllowed: false` trong manifest và bị validator chặn nếu bất kỳ script nào cố nhập dữ liệu:
- **`ricardo-tran/ViGoEmotions`** — `CC BY-NC-ND 4.0` (Cấm thương mại & cấm phái sinh).
- **`ngxtnhi/ViLexNorm`** — `CC BY-NC-SA 4.0` (Cấm thương mại).
- **`facebookresearch/EmpatheticDialogues`** — `CC BY-NC 4.0` (Cấm thương mại).
- **`behavioral-data/Empathy-Mental-Health`** — `Althoff Academic / NonCommercial Terms` (Chỉ tham khảo lý thuyết công bố tại EMNLP 2020, cấm dùng dataset/weights).
- **`behavioral-data/Human-AI-Collaboration-Empathy`** — Dataset nghiên cứu hạn chế thương mại.
- **`undertheseanlp/underthesea`** — `GPL-3.0` (Strong copyleft; không nhúng mã nguồn).
- **`vncorenlp/VnCoreNLP`** — Model huấn luyện trên tập nghiên cứu VLSP hạn chế + yêu cầu JVM.
- **`HaDung2002/visolex`** & **`AnhHoang0529/visonorm`** — Dataset/license chưa xác minh đủ điều kiện thương mại.

## 3. Tài sản dữ liệu huấn luyện thương mại của THE ARCANA V7
- Toàn bộ `pilotDatasetV7.ts`, `psychologicalKnowledgePack.ts` (72 cơ chế tâm lý), `emotionWeightsV7.ts`, và `ltrWeightsV7.ts` là **tài sản gốc biên soạn mới 100% (`ARCANA-V7-ORIGINAL`)** phục vụ riêng cho sản phẩm THE ARCANA, không chứa dữ liệu khách hàng chưa được đồng ý và không phái sinh từ dataset hạn chế bản quyền.
