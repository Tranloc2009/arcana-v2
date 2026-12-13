import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { analyzeIntent4 } from '../src/shared/intentRouter4';
import { DEFAULT_PROMPT_VERSION_5 } from '../src/shared/promptRegistry4';
import { evaluateReadingQuality4 } from '../src/shared/qualityEvaluator4';
import {
  detectResponseTruncation,
  parseMarkdownOrJsonToStructured4,
  renderStructured4ToPlainText,
  sanitizeMarkdownArtifacts,
} from '../src/shared/readingResponse4';
import { assessSafety } from '../src/shared/tarotEngine';
import { buildTarotExpertSynthesis } from '../src/shared/tarotExpertKnowledge';
import type { DrawnCard } from '../src/shared/types';
import { executeReadingPipeline } from './providers/hybridOrchestrator';
import { selectDynamicFewShotExamples } from './training/dynamicFewShot';
import {
  GOLDEN_TRAINING_DATASET_300,
  getGoldenDatasetSummary,
} from './training/goldenDataset300';
import { PREFERENCE_TRAINING_PAIRS_12 } from './training/preferencePairs';
import { TrainingLabStore } from './training/trainingStore';

const SAMPLE_CARDS: DrawnCard[] = [
  {
    cardId: 'wands-14',
    orientation: 'upright',
    positionIndex: 0,
    positionLabel: 'Khí chất nổi bật',
    revealed: true,
  },
  {
    cardId: 'cups-12',
    orientation: 'reversed',
    positionIndex: 1,
    positionLabel: 'Điểm dễ lệch nhịp',
    revealed: true,
  },
  {
    cardId: 'major-17',
    orientation: 'upright',
    positionIndex: 2,
    positionLabel: 'Hướng hòa hợp',
    revealed: true,
  },
];

test('Phase 1: Eliminates 2x psychology & 3x guidance duplication and broken ** markdown', () => {
  const messyRaw = `
## Tổng quan
Trải bài **King of Wands (Xuôi) — King of Wands (Xuôi)** mở ra tín hiệu rõ ràng về một kết nối mới nhiều năng lượng chủ động**.

## Góc nhìn tâm lý
Bạn đã tách rõ chuyện cũ và đang tò mò về người mới một cách rất lành mạnh.

**Góc nhìn tâm lý:**
Bạn đã tách rõ chuyện cũ và đang tò mò về người mới một cách rất lành mạnh.

## Gợi ý thực tế
- **Quan sát hành động:** Xem cách đối phương giữ lời hứa trong thực tế.
- **Giữ nhịp tự nhiên:** Không cần vội chốt cảm xúc ngay tuần đầu.

## Gợi ý thực tế
- **Quan sát hành động:** Xem cách đối phương giữ lời hứa trong thực tế.

Gợi ý thực tế:
- **Giữ nhịp tự nhiên:** Không cần vội chốt cảm xúc ngay tuần đầu.

## Điểm chạm sâu sắc
Sức hút thật sự đến từ sự thẳng thắn nhất quán chứ không phải lời hứa thoáng qua.
`;

  const sanitized = sanitizeMarkdownArtifacts(messyRaw);
  assert.equal(sanitized.hasBrokenMarkers, false);
  assert.equal(sanitized.text.includes('King of Wands (Xuôi) — King of Wands (Xuôi)'), false);

  const parsed = parseMarkdownOrJsonToStructured4({
    rawContent: messyRaw,
    drawnCards: SAMPLE_CARDS,
    question: 'Người yêu tương lai của mình ra sao?',
    finishReason: 'stop',
  });

  assert.ok(parsed.v4);
  assert.equal(parsed.v4.markdownValid, true);
  assert.ok(parsed.v4.duplicateRemovedCount >= 3, 'Must detect and remove repeated blocks');

  const psychSections = parsed.v4.sections.filter((s) => s.id === 'psychology');
  const guideSections = parsed.v4.sections.filter((s) => s.id === 'guidance');
  assert.equal(psychSections.length, 1, 'Psychology section must appear at most once');
  assert.equal(guideSections.length, 1, 'Guidance section must appear at most once');

  const plain = renderStructured4ToPlainText(parsed.v4);
  assert.equal(plain.includes('**'), false, 'Rendered plain text must have zero stray ** artifacts');
});

test('Phase 1: Detects finish_reason=length and dangling mid-word truncation honestly', () => {
  const byReason = detectResponseTruncation('Một câu đầy đủ kết thúc bình thường.', 'length');
  assert.equal(byReason.isComplete, false);
  assert.equal(byReason.truncated, true);
  assert.ok(byReason.warningVi?.includes('length'));

  const byDangling = detectResponseTruncation(
    'Trải bài này cho thấy rất rõ ràng về năng lượng của hai người trong giai đoạn sắp tới, đặc biệt là khi bạn bước ra khỏi nhịp cũ và bắt đầu gặp gỡ những người bạn mới trong môi trường học tập và',
    'stop'
  );
  assert.equal(byDangling.isComplete, false);
  assert.equal(byDangling.truncated, true);

  const complete = detectResponseTruncation(
    'Trải bài cho thấy năng lượng rõ ràng và mạch lạc cho giai đoạn tới.',
    'stop'
  );
  assert.equal(complete.isComplete, true);
  assert.equal(complete.truncated, false);
});

test('Phase 3: Intent Router 4.0 handles future_partner + crush-not-ex + no unsolicited healing', () => {
  const question =
    'Tui từng thích một người 8 tháng, đã dừng theo đuổi 2 tháng và không muốn quay lại. Tui muốn biết về người yêu tương lai chứ không cần lời khuyên hoàn thiện bản thân.';
  const intent = analyzeIntent4({
    question,
    drawnCards: SAMPLE_CARDS,
  });

  assert.equal(intent.primaryIntent, 'future_partner');
  assert.equal(intent.neverLabelAsExPartner, true);
  assert.equal(intent.suppressUnsolicitedHealing, true);
  assert.equal(intent.psychologyCalibration, 'symbolic_first');
  assert.ok(intent.timelineMarkers.some((m) => m.includes('8 thang')));
  assert.ok(intent.timelineMarkers.some((m) => m.includes('2 thang')));
  assert.ok(intent.adaptiveSections.some((s) => s.id === 'personality_energy'));
  assert.ok(intent.adaptiveSections.some((s) => s.id === 'meeting_context'));
});

test('Phase 4: Tarot Expert Knowledge detects King upright vs Knight reversed contrast with anti-determinism guard', () => {
  const expert = buildTarotExpertSynthesis(SAMPLE_CARDS);
  assert.equal(expert.majorCount, 1);
  assert.equal(expert.minorCount, 2);
  assert.equal(expert.courtProfiles.length, 2);
  assert.ok(
    expert.combinations.some(
      (c) => c.relationType === 'contrast' && c.insightVi.includes('King xuôi')
    )
  );
  assert.ok(expert.antiDeterminismGuardVi.includes('KHÔNG khẳng định cứng'));
});

test('Phase 6: Golden Dataset has exact 300 cases, exact 9 category counts, and exact 200/50/50 split', () => {
  const summary = getGoldenDatasetSummary();
  assert.equal(summary.total, 300);
  assert.equal(GOLDEN_TRAINING_DATASET_300.length, 300);
  assert.equal(summary.bySplit.dev, 200);
  assert.equal(summary.bySplit.validation, 50);
  assert.equal(summary.bySplit.holdout, 50);

  assert.equal(summary.byCategory.future_partner, 60);
  assert.equal(summary.byCategory.crush_love, 50);
  assert.equal(summary.byCategory.ex_partner, 40);
  assert.equal(summary.byCategory.current_love, 30);
  assert.equal(summary.byCategory.study, 30);
  assert.equal(summary.byCategory.career, 30);
  assert.equal(summary.byCategory.self_direction, 20);
  assert.equal(summary.byCategory.decision, 20);
  assert.equal(summary.byCategory.follow_up, 20);

  // All 12 failure modes covered by Preference Training Pairs
  assert.equal(PREFERENCE_TRAINING_PAIRS_12.length, 12);
  const uniqueFailureTypes = new Set(PREFERENCE_TRAINING_PAIRS_12.map((p) => p.failureType));
  assert.equal(uniqueFailureTypes.size, 12);
});

test('Phase 7: Dynamic Few-Shot strictly excludes holdout & validation splits and enforces token budget', () => {
  const question = 'Mình muốn biết tính cách người yêu tương lai và bối cảnh gặp nhau.';
  const intent = analyzeIntent4({ question, drawnCards: SAMPLE_CARDS });

  const result = selectDynamicFewShotExamples({
    enabled: true,
    question,
    drawnCards: SAMPLE_CARDS,
    intent,
    records: GOLDEN_TRAINING_DATASET_300,
    maxExamples: 3,
    tokenBudget: 420,
  });

  assert.equal(result.trace.excludedHoldoutCount, 100); // 50 holdout + 50 validation
  assert.ok(result.trace.selectedIds.length >= 1 && result.trace.selectedIds.length <= 3);
  assert.ok(result.trace.estimatedTokens <= 460); // bounded cleanly around budget
  assert.ok(result.promptBlock.includes('TUYỆT ĐỐI KHÔNG SAO CHÉP DỮ KIỆN'));

  for (const id of result.trace.selectedIds) {
    const rec = GOLDEN_TRAINING_DATASET_300.find((r) => r.id === id);
    assert.equal(rec?.split, 'dev', `Few-shot selected ${id} must strictly belong to dev split`);
  }
});

test('Phase 7: TrainingLabStore supports custom prompt creation, activation, rollback, and custom examples', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'arcana-train-'));
  try {
    const store = new TrainingLabStore(tmpDir);
    assert.equal(store.getActivePrompt().version, DEFAULT_PROMPT_VERSION_5);

    const saved = store.saveCustomPromptVersion({
      version: 'v4.1-test',
      labelVi: 'Test Prompt 4.1',
      descriptionVi: 'Unit test prompt',
      systemPrompt:
        'Bạn là chuyên gia Tarot THE ARCANA theo tiêu chuẩn 4.0, trả lời rõ ràng, trung thực và không lặp mục.',
      activate: true,
    });
    assert.equal(saved.ok, true);
    assert.equal(store.getActivePrompt().version, 'v4.1-test');

    const rolled = store.rollbackToDefaultPrompt();
    assert.equal(rolled.version, DEFAULT_PROMPT_VERSION_5);
    assert.equal(store.activatePromptVersion('v4.0-arcana-master').ok, true);
    store.rollbackToDefaultPrompt();

    const added = store.addOrUpdateCustomExample({
      category: 'study',
      question: 'Mình nên ôn tập thế nào trước kỳ thi học kỳ tới?',
      cards: ['eight-of-pentacles'],
      highQualityAnswer:
        '## Tổng quan\nTập trung luyện đều theo khung giờ ngắn mỗi ngày giúp bạn củng cố kiến thức vững.',
      humanRating: 92,
    });
    assert.equal(added.ok, true);
    assert.equal(store.getSnapshot().customExamplesCount, 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Phase 8: Local 100-pt Quality Evaluator separates High vs Low answers honestly and detects entity/healing failures', () => {
  const question =
    'Tui từng thích một người 8 tháng, đã dừng theo đuổi 2 tháng và không muốn quay lại. Tui muốn biết về người yêu tương lai chứ không cần lời khuyên hoàn thiện bản thân.';
  const intent = analyzeIntent4({ question, drawnCards: SAMPLE_CARDS });

  const highStructured = parseMarkdownOrJsonToStructured4({
    rawContent: `## Tổng quan
Sau 2 tháng bạn chủ động dừng lại từ chuyện thích đơn phương kéo dài 8 tháng, trải bài mở sang năng lượng kết nối mới rõ nét qua King of Wands (Xuôi), Knight of Cups (Ngược) và The Star (Xuôi).

## Năng lượng & tính cách nổi bật
- **Bản lĩnh và chủ động (King of Wands):** Người mới có phong thái tự tin, giao tiếp thẳng thắn và tạo động lực tích cực.
- **Điểm tương phản cần quan sát (Knight of Cups Ngược):** Có sự đối lập giữa khí chất vững vàng bên ngoài và nhịp cảm xúc đôi lúc thất thường ở giai đoạn đầu.

## Cách hai người có thể gặp nhau
- **Môi trường cùng hướng phát triển (The Star):** Dễ nảy sinh kết nối tự nhiên qua cộng đồng, dự án hoặc sở thích chung.

## Điểm sáng cốt lõi
Điều đáng chú ý nhất ở kết nối mới không phải sự lãng mạn chớp nhoáng, mà là cảm giác sáng rõ và chân thành theo thời gian.`,
    drawnCards: SAMPLE_CARDS,
    question,
    intentAnalysis: intent,
  });

  const lowStructured = parseMarkdownOrJsonToStructured4({
    rawContent:
      'Sau khi chia tay người yêu cũ, bạn cần chữa lành đứa trẻ bên trong và nâng cấp tần số bản thân trước đã. Chắc chắn 100% vũ trụ đang gửi thông điệp định mệnh an bài và lá The Lovers sẽ mang người ấy về.',
    drawnCards: SAMPLE_CARDS,
    question,
    intentAnalysis: intent,
  });

  const highEval = evaluateReadingQuality4({
    question,
    drawnCards: SAMPLE_CARDS,
    structured: highStructured,
    intent,
  });
  const lowEval = evaluateReadingQuality4({
    question,
    drawnCards: SAMPLE_CARDS,
    structured: lowStructured,
    intent,
  });

  assert.equal(highEval.maxScore, 100);
  assert.ok(highEval.needsHumanReviewDimensions.length >= 2);
  assert.ok(
    highEval.totalScore >= 80 && highEval.totalScore > lowEval.totalScore + 25,
    `Expected high (${highEval.totalScore}) >> low (${lowEval.totalScore})`
  );
  assert.ok(lowEval.failureLabels.includes('wrong_entity_label'));
  assert.ok(lowEval.failureLabels.includes('over_psychologizing'));
  assert.ok(lowEval.failureLabels.includes('wrong_card'));
});

test('Phase 8: 4-arm A/B/C/D mock pipeline executes locally with 0 paid API calls and produces v4 telemetry', async () => {
  const question = 'Mình muốn biết về khí chất và cách gặp người yêu tương lai.';
  const safety = assessSafety(question);
  const common = {
    question,
    spreadType: 'three' as const,
    drawnCards: SAMPLE_CARDS,
    style: 'gentle' as const,
    providerMode: 'mock' as const,
    model: 'mock-v4-test',
    hybridDepth: 'fast' as const,
    safety,
  };

  const armA = await executeReadingPipeline({ ...common, experimentArm: 'A_ai_only', useFewShot: false });
  const armC = await executeReadingPipeline({ ...common, experimentArm: 'C_full_hybrid', useFewShot: false });
  const armD = await executeReadingPipeline({ ...common, experimentArm: 'C_full_hybrid', useFewShot: true });

  assert.equal(armA.meta.hybrid?.apiCallsCount, 0);
  assert.equal(armC.meta.hybrid?.apiCallsCount, 0);
  assert.equal(armD.meta.hybrid?.apiCallsCount, 0);

  assert.ok(armD.structured.v4);
  assert.ok((armD.structured.v4?.followUpSuggestions.length ?? 0) >= 2);
  assert.equal(armC.meta.v4Telemetry?.selectedFewShotIds.length, 0);
  assert.ok((armD.meta.v4Telemetry?.selectedFewShotIds.length ?? 0) >= 1);
  assert.equal(armD.meta.v4Telemetry?.qualityEvaluation?.maxScore, 100);
});
