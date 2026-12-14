# PSYCHOLOGICAL KNOWLEDGE PACK SCHEMA — THE ARCANA V7

Knowledge Pack tâm lý của V7 (`src/shared/v7/psychologicalKnowledgePack.ts`) tồn tại độc lập, **không ghi đè** 10.960 bản ghi của Corpus Tarot hiện tại (`knowledge/runtime/`).

## 1. Phân loại 10 nhóm cơ chế (`PsychologicalCategoryV7`)
1. `emotion` — Cảm xúc & phân biệt sắc thái cảm xúc (`PSY-002`)
2. `motivation` — Động lực nội tại & né tránh (`PSY-001`)
3. `need` — Nhu cầu cốt lõi chưa được diễn đạt (`PSY-001`, `PSY-004`)
4. `ambivalence` — Mâu thuẫn nội tâm & hai mong muốn đối lập (`PSY-001`)
5. `relationship` — Động lực mối quan hệ & tính đáp hồi (`PSY-004`)
6. `communication` — Mẫu giao tiếp, im lặng, mập mờ, đính chính (`PSY-004`)
7. `expectation` — Kỳ vọng ngầm, lệch pha cam kết, thất vọng (`PSY-004`)
8. `self_awareness` — Tự nhận thức, ranh giới, tự trọng (`PSY-001`, `PSY-002`)
9. `behavior_change` — Thay đổi mức độ chủ động, bước ngoặt hành vi (`PSY-001`, `PSY-004`)
10. `decision_making` — Ra quyết định dưới sự bất định & sợ sai (`PSY-001`, `PSY-005`)

## 2. Schema chuẩn cho từng cơ chế (`PsychologicalMechanismV7`)

```ts
export interface PsychologicalMechanismV7 {
  mechanismId: string;                 // Ví dụ: "MECH-REL-01"
  category: PsychologicalCategoryV7;   // 1 trong 10 nhóm
  nameVi: string;                      // Tên tiếng Việt chuẩn xác, không sáo rỗng
  nameEn: string;                      // Tên khoa học tiếng Anh
  scientificDefinition: string;        // Định nghĩa ngắn gọn có căn cứ nghiên cứu
  applicabilityConditions: string[];   // Điều kiện ngữ cảnh bắt buộc để kích hoạt
  supportingEvidencePatterns: string[];// Cụm/mẫu dấu hiệu trong văn bản người dùng (normalized)
  counterEvidencePatterns: string[];   // Mẫu phủ định hoặc dữ kiện bác bỏ -> HARD BLOCK
  emotionalIndicators: EmotionLabelV7[];
  relationshipIndicators: string[];    // Trạng thái quan hệ tương thích (hoặc ["any"])
  alternativeExplanations: string[];   // Các cách giải thích thay thế (Counterfactual §3.9)
  commonMisinterpretations: string[];  // Lỗi suy diễn thường gặp cần tránh
  contraindications: string[];         // Trường hợp tuyệt đối KHÔNG được áp dụng
  relevantTarotSymbols: string[];      // Các lá/bộ/biểu tượng Tarot phù hợp để phản tư
  sourceIds: string[];                 // Truy vết bắt buộc: ["PSY-001", ...]
  safeExpressionRules: {
    reflectiveTemplateVi: string;      // Khung phản ánh giả thuyết có thể kiểm chứng
    goldenInsightSeedVi: string;       // Hạt nhân góc nhìn sâu sắc (chỉ dùng khi đủ bằng chứng)
    openQuestionVi: string;            // Câu hỏi mở tôn trọng tự quyết (MI OARS)
    avoidAbsoluteClaim: true;          // Không bao giờ khẳng định tuyệt đối suy nghĩ người thứ ba
  };
  testCases: Array<{
    input: string;
    shouldTrigger: boolean;
    reason: string;
  }>;
}
```

## 3. Ràng buộc chất lượng & Kiểm thử bắt buộc
- Mọi cơ chế phải có tối thiểu 1 `sourceId` hợp lệ tồn tại trong `DATA_PROVENANCE_MANIFEST.json`.
- Mọi cơ chế phải có tối thiểu 2 `alternativeExplanations` để ngăn kết luận phiến diện.
- Mọi cơ chế phải có tối thiểu 1 `testCase` dương (`shouldTrigger: true`) và 1 `testCase` âm (`shouldTrigger: false`) được kiểm chạy tự động.
- Không chứa nhãn chẩn đoán lâm sàng (*"rối loạn"*, *"gắn bó bệnh lý"*) hoặc dự đoán tương lai tuyệt đối.
