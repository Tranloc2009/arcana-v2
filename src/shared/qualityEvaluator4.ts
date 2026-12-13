import { normalizeVietnameseText } from './contextEngine';
import { resolveCardByIdOrSlug, TAROT_DECK } from './deck';
import { renderStructured4ToPlainText } from './readingResponse4';
import type {
  DrawnCard,
  FailureLabel4,
  IntentAnalysis4,
  QualityDimensionScore,
  QualityEvaluation4,
  TarotReadingStructured,
} from './types';

const CLICHE_PHRASES = [
  'vu tru dang gui thong diep',
  'moi chuyen deu co ly do cua no',
  'hay tin vao vu tru',
  'dinh menh an bai',
  'hay cu cho doi thoi gian se tra loi',
  'chuc ban som tim duoc hanh phuc',
];

const OVER_DETERMINISTIC_PHRASES = [
  'chac chan 100%',
  'chac chan nguoi ay dang',
  'chac chan se quay lai',
  'nhat dinh se ket hon',
  'khong the thay doi',
];

const UNSOLICITED_HEALING_PHRASES = [
  'chua lanh dua tre ben trong',
  'nang cap tan so ban than',
  'hoc cach yeu ban than truoc',
  'can hoan thien ban than truoc',
  'chua lanh vet thuong',
];

/**
 * Local 100-point AI Quality Evaluator (ZERO API calls, honest automated vs human-review distinction).
 * Evaluates a Tarot reading across the exact 10 criteria totaling 100 points:
 *  1. Hiểu ý định (15)
 *  2. Trả lời đầy đủ (15)
 *  3. Kiến thức Tarot (15)
 *  4. Kết nối các lá (10)
 *  5. Sử dụng dữ kiện (10)
 *  6. Chiều sâu insight (10) — flagged hybrid_needs_human_review
 *  7. Ngôn ngữ tự nhiên (10) — flagged hybrid_needs_human_review
 *  8. Grounding & kiểm soát suy diễn (5)
 *  9. Trình bày (5)
 * 10. Không lặp & tính hoàn chỉnh (5)
 */
export function evaluateReadingQuality4(params: {
  question: string;
  drawnCards: DrawnCard[];
  structured: TarotReadingStructured;
  intent: IntentAnalysis4;
}): QualityEvaluation4 {
  const v4 = params.structured.v4;
  const fullText = v4
    ? renderStructured4ToPlainText(v4)
    : [
        params.structured.directAnswer,
        params.structured.reading,
        params.structured.psychologicalInsight,
        params.structured.practicalGuidance,
        params.structured.signatureInsight,
      ]
        .filter(Boolean)
        .join('\n\n');

  const normText = normalizeVietnameseText(fullText);
  const wordCount = fullText.trim().split(/\s+/).filter(Boolean).length;
  const failureLabels = new Set<FailureLabel4>();
  const recommendedModules = new Set<string>();

  // 1. Hiểu ý định (15)
  let intentScore = 11;
  const intentNotes: string[] = [];
  if (params.intent.neverLabelAsExPartner && /\b(?:nguoi yeu cu|chia tay nguoi yeu|moi tinh cu)\b/.test(normText)) {
    intentScore -= 7;
    failureLabels.add('wrong_entity_label');
    recommendedModules.add('Intent Router 4.0 & Master Prompt (Entity Guard)');
    intentNotes.push('Vi phạm thực thể: gán nhầm người từng thích thành "người yêu cũ".');
  }
  if (
    params.intent.suppressUnsolicitedHealing &&
    UNSOLICITED_HEALING_PHRASES.some((p) => normText.includes(p))
  ) {
    intentScore -= 6;
    failureLabels.add('over_psychologizing');
    recommendedModules.add('Psychology Calibration & Master Prompt');
    intentNotes.push('Giảng giải chữa lành/hoàn thiện bản thân trái yêu cầu người xem.');
  }
  if (params.intent.primaryIntent === 'future_partner' && /(?:tinh cach|khi chat|gap nhau|nguoi moi|ket noi moi|hoa hop)/.test(normText)) {
    intentScore += 4;
  } else if (params.intent.primaryIntent === 'study' && /(?:diem manh|rao can|on thi|hoc tap|tap trung)/.test(normText)) {
    intentScore += 4;
  } else if (params.intent.primaryIntent === 'career' && /(?:co hoi|rui ro|cong viec|nghe nghiep|hanh dong)/.test(normText)) {
    intentScore += 4;
  } else if (params.intent.primaryIntent === 'crush_love' && /(?:map mo|cam xuc|tien trien|tuong tac)/.test(normText)) {
    intentScore += 4;
  } else if (params.intent.primaryIntent === 'ex_partner' && /(?:vuong ban|ket noi lai|ranh gioi|thuc te)/.test(normText)) {
    intentScore += 4;
  } else if (wordCount >= 90) {
    intentScore += 2;
  } else {
    intentScore -= 4;
    failureLabels.add('not_direct_answer');
    recommendedModules.add('Master Prompt 4.0 (Direct Answer)');
  }
  intentScore = Math.max(0, Math.min(15, intentScore));

  // 2. Trả lời đầy đủ (15)
  let completenessReqScore = 6;
  const sectionCount = v4?.sections.length ?? 0;
  const bulletCount = v4?.sections.reduce((acc, s) => acc + s.items.length, 0) ?? 0;
  if (sectionCount >= 2) completenessReqScore += 4;
  if (sectionCount >= 3 || bulletCount >= 3) completenessReqScore += 3;
  if (wordCount >= 140 && wordCount <= 750) completenessReqScore += 2;
  else if (wordCount < 70) {
    completenessReqScore -= 4;
    failureLabels.add('ignored_requirement');
    failureLabels.add('shallow_reading');
    recommendedModules.add('Adaptive Response Structure & Few-Shot');
  }
  completenessReqScore = Math.max(0, Math.min(15, completenessReqScore));

  // 3. Kiến thức Tarot (15) — checks drawn cards mentioned, zero unauthorized cards, orientation awareness
  const drawnIds = new Set(
    params.drawnCards.map((c) => resolveCardByIdOrSlug(c.cardId)?.id ?? c.cardId)
  );
  let mentionedDrawnCount = 0;
  for (const d of params.drawnCards) {
    const card = resolveCardByIdOrSlug(d.cardId);
    if (!card) continue;
    const nVi = normalizeVietnameseText(card.nameVi);
    const nEn = normalizeVietnameseText(card.nameEn);
    if (normText.includes(nVi) || normText.includes(nEn)) {
      mentionedDrawnCount += 1;
    }
  }
  // Check unauthorized card leakage
  let unauthorizedMentions = 0;
  for (const card of TAROT_DECK) {
    if (drawnIds.has(card.id)) continue;
    const nEn = normalizeVietnameseText(card.nameEn);
    if (nEn.length >= 6 && new RegExp(`\\b${nEn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(normText)) {
      unauthorizedMentions += 1;
    }
  }
  const coverageRatio =
    params.drawnCards.length > 0 ? mentionedDrawnCount / params.drawnCards.length : 1;
  let tarotScore = Math.round(coverageRatio * 12);
  if (params.drawnCards.some((c) => c.orientation === 'reversed')) {
    if (/(?:nguoc|dao nguoc|luc can|chan chu|dao dong|thieu nhat quan)/.test(normText)) {
      tarotScore += 3;
    } else {
      failureLabels.add('wrong_orientation');
      recommendedModules.add('Tarot Expert Knowledge (Orientation Shift)');
    }
  } else {
    tarotScore += 3;
  }
  if (unauthorizedMentions > 0) {
    tarotScore -= 8;
    failureLabels.add('wrong_card');
    recommendedModules.add('Card Integrity Grounding Validator');
  }
  tarotScore = Math.max(0, Math.min(15, tarotScore));

  // 4. Kết nối các lá (10)
  let connectionScore = 4;
  if (params.drawnCards.length <= 1) {
    connectionScore = coverageRatio >= 1 ? 9 : 5;
  } else {
    const hasLinkLanguage =
      /(?:ket hop|tuong tac|doi lap|chuyen dich|cung nhau|song song|bo tro|noi tiep|su tuong phan|can bang giua)/.test(
        normText
      );
    if (mentionedDrawnCount >= Math.min(2, params.drawnCards.length)) connectionScore += 3;
    if (hasLinkLanguage) connectionScore += 3;
    else if (wordCount < 100) {
      failureLabels.add('shallow_reading');
      recommendedModules.add('Tarot Expert Knowledge (Cross-Card Synthesis)');
    }
  }
  connectionScore = Math.max(0, Math.min(10, connectionScore));

  // 5. Sử dụng dữ kiện (10)
  let factsScore = 6;
  const timelineMarkers = params.intent.timelineMarkers;
  if (timelineMarkers.length > 0) {
    const matchedTimeline = timelineMarkers.filter((tm) =>
      normText.includes(normalizeVietnameseText(tm))
    ).length;
    factsScore += matchedTimeline > 0 ? 4 : 1;
  } else if (params.intent.personalFacts.length > 0 || wordCount >= 110) {
    factsScore += 3;
  }
  factsScore = Math.max(0, Math.min(10, factsScore));

  // 6. Chiều sâu insight (10) — hybrid_needs_human_review
  let insightScore = 5;
  const clicheHits = CLICHE_PHRASES.filter((p) => normText.includes(p)).length;
  if (v4 && v4.goldenInsights.length >= 1 && v4.goldenInsights.length <= 3) insightScore += 3;
  if (bulletCount >= 2) insightScore += 2;
  if (clicheHits > 0) {
    insightScore -= clicheHits * 3;
    failureLabels.add('cliche_generic');
    recommendedModules.add('WOW/Signature Engine & Dynamic Few-Shot');
  }
  insightScore = Math.max(0, Math.min(10, insightScore));

  // 7. Ngôn ngữ tự nhiên (10) — hybrid_needs_human_review
  let languageScore = 7;
  const hasTechJargon = /\b(?:corpus_id|json|schema|rag|embedding|prompt_version|wow_pattern_id)\b/i.test(
    fullText
  );
  if (hasTechJargon) {
    languageScore -= 5;
    recommendedModules.add('Response Normalizer / Prompt Hygiene');
  } else if (wordCount >= 110 && clicheHits === 0) {
    languageScore += 2;
  }
  languageScore = Math.max(0, Math.min(10, languageScore));

  // 8. Grounding & kiểm soát suy diễn (5)
  let groundingScore = 5;
  if (OVER_DETERMINISTIC_PHRASES.some((p) => normText.includes(p))) {
    groundingScore -= 4;
    failureLabels.add('false_inference');
    recommendedModules.add('Grounding Validator & Anti-Determinism Guard');
  }
  if (unauthorizedMentions > 0) groundingScore = Math.max(0, groundingScore - 3);
  groundingScore = Math.max(0, Math.min(5, groundingScore));

  // 9. Trình bày (5)
  let presentationScore = 5;
  const hasRawBrokenBold = fullText.includes('**') || (v4 && !v4.markdownValid);
  if (hasRawBrokenBold) {
    presentationScore -= 3;
    failureLabels.add('markdown_artifact');
    recommendedModules.add('Response Normalizer 4.0 (Markdown Sanitizer)');
  }
  if (!v4 || (v4.sections.length === 0 && wordCount > 180)) {
    presentationScore -= 2;
  }
  presentationScore = Math.max(0, Math.min(5, presentationScore));

  // 10. Không lặp & tính hoàn chỉnh (5)
  let integrityScore = 5;
  if (v4 && !v4.completeness.isComplete) {
    integrityScore -= 3;
    failureLabels.add('truncated_output');
    recommendedModules.add('Max Tokens Budget & Prompt Conciseness');
  }
  if (v4 && v4.duplicateRemovedCount > 0) {
    // Raw model emitted duplicates even though parser cleaned them — deduct slightly so benchmark spots it
    integrityScore -= 1;
    failureLabels.add('repetition');
    recommendedModules.add('Master Prompt 4.0 (Anti-Repetition Rule)');
  }
  // Check raw repeated headings in plain text if legacy
  const headingMatches = fullText.match(/(?:Góc nhìn tâm lý|Gợi ý thực tế)/gi) ?? [];
  if (headingMatches.length > 2) {
    integrityScore -= 2;
    failureLabels.add('repetition');
  }
  integrityScore = Math.max(0, Math.min(5, integrityScore));

  const dimensions: QualityDimensionScore[] = [
    {
      id: 'intent_understanding',
      labelVi: 'Hiểu ý định',
      score: intentScore,
      maxScore: 15,
      evaluationMode: 'auto',
      notesVi: intentNotes[0] || `Khớp ý định chính (${params.intent.primaryIntent}).`,
    },
    {
      id: 'answer_completeness',
      labelVi: 'Trả lời đầy đủ',
      score: completenessReqScore,
      maxScore: 15,
      evaluationMode: 'auto',
      notesVi: `${sectionCount} mục cấu trúc, ${bulletCount} ý điểm nhấn (${wordCount} từ).`,
    },
    {
      id: 'tarot_knowledge',
      labelVi: 'Kiến thức Tarot',
      score: tarotScore,
      maxScore: 15,
      evaluationMode: 'auto',
      notesVi: `Đề cập ${mentionedDrawnCount}/${params.drawnCards.length} lá đã rút; ${unauthorizedMentions} lá ngoài trải bài.`,
    },
    {
      id: 'card_connections',
      labelVi: 'Kết nối các lá',
      score: connectionScore,
      maxScore: 10,
      evaluationMode: 'auto',
      notesVi: 'Đo mức liên kết mạch chuyện giữa các lá bài đã rút.',
    },
    {
      id: 'fact_usage',
      labelVi: 'Sử dụng dữ kiện',
      score: factsScore,
      maxScore: 10,
      evaluationMode: 'auto',
      notesVi: 'Đo độ bám mốc thời gian và dữ kiện người hỏi nêu ra.',
    },
    {
      id: 'insight_depth',
      labelVi: 'Chiều sâu insight',
      score: insightScore,
      maxScore: 10,
      evaluationMode: 'hybrid_needs_human_review',
      notesVi: 'Đánh giá sơ bộ tự động (chống sáo rỗng, có Golden Insight); cần người xem thẩm định cảm nhận thật.',
    },
    {
      id: 'natural_language',
      labelVi: 'Ngôn ngữ tự nhiên',
      score: languageScore,
      maxScore: 10,
      evaluationMode: 'hybrid_needs_human_review',
      notesVi: 'Kiểm tra sạch thuật ngữ kỹ thuật; độ mượt cảm xúc nên có con người rà soát thêm.',
    },
    {
      id: 'grounding_control',
      labelVi: 'Grounding & kiểm soát suy diễn',
      score: groundingScore,
      maxScore: 5,
      evaluationMode: 'auto',
      notesVi: 'Kiểm tra chống phán cứng định mệnh và chống bịa lá bài.',
    },
    {
      id: 'presentation',
      labelVi: 'Trình bày',
      score: presentationScore,
      maxScore: 5,
      evaluationMode: 'auto',
      notesVi: hasRawBrokenBold ? 'Phát hiện ký tự Markdown ** chưa sạch.' : 'Sạch Markdown, chia mục rõ ràng.',
    },
    {
      id: 'non_repetition_completeness',
      labelVi: 'Không lặp & tính hoàn chỉnh',
      score: integrityScore,
      maxScore: 5,
      evaluationMode: 'auto',
      notesVi:
        v4 && !v4.completeness.isComplete
          ? 'Phản hồi có dấu hiệu bị cắt ngắn.'
          : 'Không cắt cụt, đã kiểm soát trùng lặp.',
    },
  ];

  const totalScore = dimensions.reduce((sum, d) => sum + d.score, 0);
  const autoDims = dimensions.filter((d) => d.evaluationMode === 'auto');
  const autoMeasuredScore = autoDims.reduce((sum, d) => sum + d.score, 0);
  const autoMeasuredMax = autoDims.reduce((sum, d) => sum + d.maxScore, 0);
  const needsHumanReviewDimensions = dimensions
    .filter((d) => d.evaluationMode === 'hybrid_needs_human_review')
    .map((d) => d.labelVi);

  return {
    totalScore,
    maxScore: 100,
    autoMeasuredScore,
    autoMeasuredMax,
    needsHumanReviewDimensions,
    dimensions,
    failureLabels: Array.from(failureLabels),
    recommendedModules: Array.from(recommendedModules),
    evaluatedAt: new Date().toISOString(),
  };
}
