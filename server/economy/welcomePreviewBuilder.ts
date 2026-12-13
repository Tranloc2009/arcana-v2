/**
 * THE ARCANA 5.0 — Welcome Reading Engine & Server-Trimmed Preview Builder (§7 & §8)
 *
 * Security & Quality Guarantees:
 * - NEVER returns full reading content inside the Guest Preview payload!
 * - Backend trims strictly to: drawn cards, title, overview, 2–3 valuable concrete points,
 *   unmasked safety notices (if any), and purely structural locked counts.
 * - Locked regions on the client render UI skeleton bars — ZERO CSS-blurred full text.
 * - When `CKEY_API_KEY` is configured, Welcome Reading executes `orchestrateHybridReading`
 *   with `WELCOME_PREMIUM_READING` highest verified Hybrid config (1 API call max).
 * - When `CKEY_API_KEY` is NOT configured in local/staging, `buildStagingSymbolicWelcomeReading`
 *   synthesizes a rich Corpus V5 + Tarot Expert reading at $0 API cost, explicitly labeled
 *   `staging_symbolic_preview` (`LIVE API NOT VERIFIED`).
 */

import { analyzeContextLocal, analyzeSpreadKnowledgeGraph } from '../../src/shared/contextEngine';
import { buildContextSnapshotV5 } from '../../src/shared/contextSnapshotV5';
import { analyzeIntent4 } from '../../src/shared/intentRouter4';
import { parseMarkdownOrJsonToStructured4 } from '../../src/shared/readingResponse4';
import { TAROT_DECK_MAP } from '../../src/shared/deck';
import { buildTarotExpertSynthesis } from '../../src/shared/tarotExpertKnowledge';
import type { DrawnCard, SafetyAssessment, SpreadType, TarotReadingStructured } from '../../src/shared/types';
import type { WelcomePreviewPayload } from '../../src/shared/usageEconomy';
import { corpusManager } from '../corpus/corpusLoader';
import { HybridKnowledgeRetriever } from '../corpus/hybridRetriever';

/**
 * Extracts ONLY the allowed guest preview subset from a completed Welcome Reading.
 * Strictly guarantees full detailed sections, Golden Insights, and per-card deep analyses
 * remain exclusively on the server until the owner logs in and unlocks.
 */
export function buildServerTrimmedWelcomePreview(params: {
  structured: TarotReadingStructured;
  drawnCards: DrawnCard[];
  safety?: SafetyAssessment;
  providerMode: WelcomePreviewPayload['providerMode'];
  stagingNoticeVi?: string;
}): Omit<WelcomePreviewPayload, 'welcomeId' | 'expiresAt'> {
  const v4 = params.structured.v4;

  const title = v4?.title?.trim() || 'Thông điệp từ trải bài của bạn';
  const overview =
    v4?.overview?.trim() ||
    params.structured.directAnswer?.trim() ||
    'Trải bài cho thấy những chuyển động biểu tượng đáng chú ý xoay quanh câu hỏi bạn vừa đặt ra.';

  // Extract 2–3 genuinely useful preview points from the first section or card synthesis
  const candidatePoints: string[] = [];
  if (v4?.sections?.length) {
    const firstSec = v4.sections[0];
    for (const item of firstSec.items) {
      const text = item.label ? `${item.label}: ${item.text}` : item.text;
      if (text.trim().length >= 20) candidatePoints.push(text.trim());
      if (candidatePoints.length >= 3) break;
    }
    if (candidatePoints.length < 2 && firstSec.summary && firstSec.summary.trim().length >= 20) {
      candidatePoints.unshift(firstSec.summary.trim());
    }
  }

  if (candidatePoints.length < 2 && params.structured.cardInterpretations?.length) {
    for (const c of params.structured.cardInterpretations.slice(0, 2)) {
      const snippet = c.interpretation.split(/(?<=[.!?])\s+/)[0]?.trim();
      if (snippet && snippet.length >= 20) {
        candidatePoints.push(`${c.positionLabel} (${c.cardNameVi}): ${snippet}`);
      }
      if (candidatePoints.length >= 3) break;
    }
  }

  const previewPoints = candidatePoints.slice(0, 3);
  if (previewPoints.length === 0) {
    previewPoints.push(
      'Các lá bài đã định hình trục chính cho câu hỏi hiện tại và chỉ ra điểm cần quan sát thực tế nhất.'
    );
  }

  const totalSections = v4?.sections?.length ?? 0;
  const lockedSectionCount = Math.max(2, totalSections > 1 ? totalSections - 1 : 2);
  const lockedGoldenInsightCount = Math.max(1, v4?.goldenInsights?.length ?? 1);
  const lockedCardBreakdownCount = Math.max(
    params.drawnCards.length,
    params.structured.cardInterpretations?.length ?? params.drawnCards.length
  );

  // CRITICAL (§8): Safety notices are NEVER hidden, trimmed, or blurred!
  const safetyNoticeVi =
    params.safety && params.safety.level !== 'safe' ? params.safety.guidanceVi : undefined;

  const cards: WelcomePreviewPayload['cards'] = params.drawnCards.map((dc) => {
    const meta = TAROT_DECK_MAP[dc.cardId];
    return {
      cardId: dc.cardId,
      cardNameVi: meta?.nameVi ?? dc.cardId,
      positionLabel: dc.positionLabel,
      orientation: dc.orientation,
    };
  });

  return {
    title,
    overview,
    previewPoints,
    ...(safetyNoticeVi ? { safetyNoticeVi } : {}),
    lockedSectionCount,
    lockedGoldenInsightCount,
    lockedCardBreakdownCount,
    cards,
    providerMode: params.providerMode,
    ...(params.stagingNoticeVi ? { stagingNoticeVi: params.stagingNoticeVi } : {}),
  };
}

/**
 * Zero-cost Corpus V5 + Tarot Expert symbolic Welcome Reading used ONLY in Staging/Local QA
 * when `CKEY_API_KEY` is unconfigured — transparently tagged `staging_symbolic_preview`
 * (`LIVE API NOT VERIFIED`) so the full Guest Preview -> Login -> Zero-Cost Unlock UX
 * can be verified end-to-end without spending API funds.
 */
export function buildStagingSymbolicWelcomeReading(params: {
  question: string;
  spreadType: SpreadType;
  drawnCards: DrawnCard[];
  safety?: SafetyAssessment;
}): {
  structured: TarotReadingStructured;
  estimatedInputTokens: number;
  estimatedOutputTokens: number;
  stagingNoticeVi: string;
} {
  const store = corpusManager.getStore();
  const context = analyzeContextLocal({ question: params.question });
  const intent = analyzeIntent4({
    question: params.question,
    context,
    drawnCards: params.drawnCards,
    isFollowUp: false,
  });
  const snapshot = buildContextSnapshotV5({
    question: params.question,
    context,
    intent,
  });
  const graph = analyzeSpreadKnowledgeGraph(params.drawnCards, store.knowledgeGraphEdges);
  const expert = buildTarotExpertSynthesis(params.drawnCards, intent);

  const retriever = new HybridKnowledgeRetriever(store);
  const retrieval = retriever.retrieve({
    drawnCards: params.drawnCards,
    context,
    includePsychologyLayers: !intent.suppressUnsolicitedHealing,
    intentAnalysis4: intent,
    maxCompressedPassages: 6,
  });

  const cardLines = params.drawnCards.map((dc, idx) => {
    const card = TAROT_DECK_MAP[dc.cardId];
    const orientVi = dc.orientation === 'reversed' ? 'Ngược' : 'Xuôi';
    const meaning =
      dc.orientation === 'reversed'
        ? card?.reversedMeaning ?? 'Năng lượng đang hướng vào bên trong hoặc cần chậm lại để điều chỉnh.'
        : card?.uprightMeaning ?? 'Dòng chảy thuận lợi khi giữ sự chủ động và tỉnh táo.';
    return {
      cardId: dc.cardId,
      cardNameVi: card?.nameVi ?? dc.cardId,
      positionLabel: dc.positionLabel || `Vị trí ${idx + 1}`,
      orientation: dc.orientation,
      interpretation: `${dc.positionLabel} — ${card?.nameVi ?? dc.cardId} (${orientVi}): ${meaning}`,
    };
  });

  const corpusExcerpt1 =
    retrieval.compressedPassages[0]?.excerpt ??
    'Các lá bài đang phản chiếu sự giao thoa giữa cảm nhận hiện tại và nhịp hành động thực tế của bạn.';
  const corpusExcerpt2 =
    retrieval.compressedPassages[1]?.excerpt ??
    'Điều quan trọng là phân tách rõ dữ kiện bạn đã thấy với những lo âu chưa được kiểm chứng.';
  const goldenText =
    retrieval.wowSelected?.patternText ??
    retrieval.signatureSelected[0]?.text ??
    'Trải bài gợi mở rằng sự rõ ràng không đến từ việc cố đoán hết tương lai, mà từ việc quan sát phản hồi nhất quán ngay trong hiện tại.';

  const rawMarkdown = [
    `## Tổng quan trải bài`,
    `Với câu hỏi của bạn, tổ hợp ${cardLines.map((c) => `${c.cardNameVi} (${c.orientation === 'reversed' ? 'Ngược' : 'Xuôi'})`).join(' · ')} khắc họa một mạch chuyển động rõ ràng giữa bối cảnh hiện tại và điều bạn cần cân nhắc tiếp theo. ${snapshot.confirmedFacts[0] ? `Dữ kiện cốt lõi được ghi nhận: ${snapshot.confirmedFacts[0]}.` : ''}`.trim(),
    ``,
    `## Những điểm nổi bật ban đầu`,
    `- **Trọng tâm hiện tại:** ${cardLines[0]?.interpretation ?? corpusExcerpt1}`,
    `- **Góc nhìn biểu tượng:** ${expert.dominantElementVi || corpusExcerpt1}`,
    `- **Điều cần quan sát thực tế:** ${corpusExcerpt2}`,
    ``,
    `## Phân tích chuyên sâu từng lá & tương tác trải bài`,
    ...cardLines.map((c) => `- **${c.positionLabel} · ${c.cardNameVi}:** ${c.interpretation}`),
    ...(graph.pastToPresentShift ? [`- **Chuyển dịch toàn trải bài:** ${graph.pastToPresentShift}`] : []),
    ``,
    `## Gợi ý hành động thực tế`,
    `- Tách riêng điều đã có bằng chứng thực tế khỏi điều bạn đang phỏng đoán trước khi đưa ra quyết định lớn.`,
    `- Quan sát sự nhất quán trong 1–2 tuần tới bằng một bước thử nhỏ, giữ quyền chủ động của chính bạn.`,
    ``,
    `## Golden Insight`,
    `- ${goldenText}`,
  ].join('\n');

  const parsed = parseMarkdownOrJsonToStructured4({
    rawContent: rawMarkdown,
    drawnCards: params.drawnCards,
    question: params.question,
    intentAnalysis: intent,
    goldenCandidate: {
      type: 'synthesis',
      title: 'Điểm chốt đáng ghi nhớ',
      text: goldenText,
      source: 'synthesis',
    },
    promptVersion: 'v5.0-staging-symbolic-preview',
  });

  parsed.cardInterpretations = cardLines;
  if (parsed.v4) {
    parsed.v4.cardInterpretations = cardLines;
  }

  return {
    structured: parsed,
    estimatedInputTokens: Math.ceil((params.question.length + 1800) / 3),
    estimatedOutputTokens: Math.ceil(rawMarkdown.length / 3),
    stagingNoticeVi:
      'Bản xem trước thử nghiệm sử dụng Corpus V5 cục bộ (LIVE API NOT VERIFIED — chưa nạp CKEY_API_KEY, 0 chi phí API).',
  };
}
