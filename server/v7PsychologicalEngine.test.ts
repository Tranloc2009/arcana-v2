import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  isSourceAllowedForCommercialTraining,
  validateCommercialLicenseManifest,
  type DataProvenanceEntry,
} from '../src/shared/v7/licenseValidator';
import {
  getPsychologicalPackSummaryV7,
  PSYCHOLOGICAL_KNOWLEDGE_PACK_V7,
} from '../src/shared/v7/psychologicalKnowledgePack';
import { analyzeVietnameseDeepContextV7 } from '../src/shared/v7/vietnameseDeepContext';
import { buildEntityRelationshipGraphV7 } from '../src/shared/v7/entityRelationshipGraph';
import { buildEmotionalTimelineV7 } from '../src/shared/v7/emotionalTimeline';
import { classifyEmotionsV7 } from '../src/shared/v7/emotionClassifierV7';
import { evaluateAntiBarnumV7 } from '../src/shared/v7/antiBarnumValidator';
import { evaluateComputationalEmpathyV7 } from '../src/shared/v7/empathyEvaluator';
import { buildCrossCardReasoningV7 } from '../src/shared/v7/crossCardReasoningV7';
import { runArcanaIntelligenceV7 } from '../src/shared/v7/pipelineV7';
import { scoreLtrFeatureVectorV7 } from '../src/shared/v7/ltrRankerV7';
import { compose } from '../src/arcana/narrative/composer';
import { cardIdToArcanaIndex } from '../src/hybrid/readingEngineAdapter';
import type { Session } from '../src/arcana/engine';
import type { DrawnCard } from '../src/shared/types';
import { assessSafety } from '../src/shared/tarotEngine';
import { executeReadingPipeline } from './providers/hybridOrchestrator';
import {
  CONTRASTIVE_PAIRS_V7,
  getPilotDatasetSummaryV7,
} from './training/v7/pilotDatasetV7';
import { feedbackAndV7LabStore } from './training/feedbackStore';

const SAMPLE_3_CARDS: DrawnCard[] = [
  { cardId: 'cups-11', orientation: 'upright', positionIndex: 0, positionLabel: 'Hiện tại', revealed: true },
  { cardId: 'major-18', orientation: 'reversed', positionIndex: 1, positionLabel: 'Trở ngại', revealed: true },
  { cardId: 'pentacles-06', orientation: 'upright', positionIndex: 2, positionLabel: 'Khả năng phía trước', revealed: true },
];

test('V7 Commercial License Validator blocks NonCommercial / GPL / Unknown sources and validates manifest', () => {
  const manifestPath = path.resolve(
    process.cwd(),
    'knowledge/manifests/DATA_PROVENANCE_MANIFEST.json'
  );
  const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
    sources: DataProvenanceEntry[];
  };
  const report = validateCommercialLicenseManifest(parsed.sources);
  assert.equal(report.valid, true, `Manifest violations: ${JSON.stringify(report.violations)}`);
  assert.equal(isSourceAllowedForCommercialTraining(parsed.sources, 'ARCANA-V7-ORIGINAL'), true);
  assert.equal(isSourceAllowedForCommercialTraining(parsed.sources, 'REPO-VIGOEMOTIONS'), false);
  assert.equal(isSourceAllowedForCommercialTraining(parsed.sources, 'REPO-VILEXNORM'), false);
  assert.equal(isSourceAllowedForCommercialTraining(parsed.sources, 'REPO-EMPATHETIC-DIALOGUES'), false);
  assert.equal(isSourceAllowedForCommercialTraining(parsed.sources, 'PSY-003'), false);

  // Validator MUST catch a misconfigured CC BY-NC dataset marked commercialUseAllowed=true
  const badManifest: DataProvenanceEntry[] = [
    {
      ...parsed.sources[0],
      sourceId: 'BAD-NC-TEST',
      datasetLicense: 'CC BY-NC-ND 4.0',
      commercialUseAllowed: true,
      approvedUsage: 'training_allowed_with_attribution',
    },
  ];
  const badReport = validateCommercialLicenseManifest(badManifest);
  assert.equal(badReport.valid, false);
});

test('V7 Psychological Knowledge Pack contains 72 mechanisms across all 10 categories with valid citations and >=2 counterfactuals', () => {
  const summary = getPsychologicalPackSummaryV7();
  assert.ok(summary.totalMechanisms >= 60 && summary.totalMechanisms <= 100);
  assert.equal(summary.totalMechanisms, 72);
  for (const [cat, count] of Object.entries(summary.byCategory)) {
    assert.ok(count >= 6, `Category ${cat} should have >= 6 mechanisms, got ${count}`);
  }
  for (const m of PSYCHOLOGICAL_KNOWLEDGE_PACK_V7) {
    assert.ok(m.sourceIds.length >= 1, `${m.mechanismId} missing sourceIds`);
    assert.ok(m.alternativeExplanations.length >= 2, `${m.mechanismId} needs >= 2 counterfactuals`);
    assert.ok(m.testCases.length >= 2, `${m.mechanismId} needs positive & negative testCases`);
    assert.equal(m.safeExpressionRules.avoidAbsoluteClaim, true);
  }
});

test('V7 Vietnamese Deep Context accurately unpacks Gen Z teencode story without turning crush into ex-partner', () => {
  const input =
    'tui thích ẻm 7 tháng r mà chưa tỏ tình, dạo này tui ko chủ động nx thì ẻm lại nt rủ đi ăn';
  const ctx = analyzeVietnameseDeepContextV7({ question: input, drawnCards: SAMPLE_3_CARDS });

  assert.equal(ctx.relationshipState, 'current_crush');
  assert.equal(ctx.intentCategory, 'crush_love');
  assert.ok(ctx.durationMarkers.some((d) => d.includes('7')));
  assert.ok(ctx.explicitConstraints.includes('never_officially_dated'));
  assert.ok(ctx.explicitConstraints.includes('already_stopped_pursuing'));

  const tags = ctx.extractedBehaviors.map((b) => b.actionTag);
  assert.ok(tags.includes('user_likes_other'));
  assert.ok(tags.includes('not_confessed'));
  assert.ok(tags.includes('user_reduced_initiative'));
  assert.ok(tags.includes('other_invited_out'));
  assert.ok(ctx.unknownFacts.length >= 1);

  const timeline = buildEmotionalTimelineV7(ctx);
  assert.ok(timeline.behavioralShifts.length >= 1);
  assert.equal(timeline.temporalOrderingValid, true);
});

test('V7 Entity & Relationship Graph supersedes ex-partner immediately on follow-up correction', () => {
  const history = [
    {
      id: 'u1',
      role: 'user' as const,
      content: 'Mình muốn xem về người yêu cũ gần đây hay nhắn tin.',
      timestamp: new Date().toISOString(),
    },
  ];
  const followUp = 'Không, ý tôi là người mới chứ không phải người cũ.';
  const ctx = analyzeVietnameseDeepContextV7({
    question: history[0].content,
    history,
    followUpMessage: followUp,
    drawnCards: SAMPLE_3_CARDS,
  });
  const graph = buildEntityRelationshipGraphV7({
    deepContext: ctx,
    history,
    followUpMessage: followUp,
  });

  assert.equal(ctx.relationshipState, 'new_person_talking');
  assert.ok(ctx.explicitConstraints.includes('focus_new_person_not_ex'));
  assert.ok(graph.supersededEntityIds.includes('ex_partner_1'));
  assert.equal(graph.primaryTargetEntityId, 'new_person_1');
  assert.ok(graph.contradictions.length >= 1);
});

test('V7 Multi-Label Emotion Classifier detects granular emotions and abstains on short neutral daily query', () => {
  const emotionalCtx = analyzeVietnameseDeepContextV7({
    question: 'Người ấy lúc quan tâm tôi rất nhiều, lúc lại lạnh nhạt làm tôi thấy hụt hẫng và mệt mỏi.',
    drawnCards: SAMPLE_3_CARDS,
  });
  const emoRes = classifyEmotionsV7(emotionalCtx);
  assert.equal(emoRes.insufficientEvidence, false);
  assert.ok(emoRes.primaryEmotions.length >= 1);

  const neutralCtx = analyzeVietnameseDeepContextV7({
    question: 'Rút một lá cho ngày mới sáng nay nhé.',
    drawnCards: [SAMPLE_3_CARDS[0]],
  });
  const neutralRes = classifyEmotionsV7(neutralCtx);
  assert.equal(neutralRes.insufficientEvidence, true);
  assert.equal(neutralRes.primaryEmotions.length, 0);
});

test('V7 Anti-Barnum Validator catches universal platitudes, mind-reading, deterministic future & banned clichés', () => {
  const badProse =
    'Vũ trụ đang gửi đến bạn thông điệp rằng bên ngoài mạnh mẽ nhưng bên trong mềm yếu. Chắc chắn anh ấy vẫn còn yêu bạn rất nhiều và bạn cần chữa lành.';
  const check = evaluateAntiBarnumV7(badProse);
  assert.equal(check.passed, false);
  assert.ok(check.barnumRiskScore >= 0.6);
  assert.ok(check.flaggedPatterns.some((f) => f.category === 'universal_platitude'));
  assert.ok(check.flaggedPatterns.some((f) => f.category === 'mind_reading_third_party'));
  assert.ok(check.flaggedPatterns.some((f) => f.category === 'banned_tarot_cliche'));

  const goodProse =
    'Điều bạn đang muốn thay đổi có thể không phải là tình cảm dành cho họ, mà là việc chỉ có một mình bạn phải cố gắng duy trì kết nối.';
  const cleanCheck = evaluateAntiBarnumV7(goodProse);
  assert.equal(cleanCheck.passed, true);
});

test('V7 LTR hard-gating strictly rejects counter-evidence regardless of high emotional score', () => {
  const score = scoreLtrFeatureVectorV7({
    intentCompatibility: 1,
    entityCompatibility: 1,
    relationshipCompatibility: 1,
    emotionalRelevance: 1,
    temporalCompatibility: 1,
    evidenceCoverage: 1,
    counterEvidencePenalty: 1, // Counter-evidence present!
    explicitConstraintCompliance: 1,
    tarotRelevance: 1,
    specificity: 1,
    redundancyPenalty: 0,
    barnumRiskPenalty: 0,
  });
  assert.ok(score <= -5, `Hard-gate must reject counter-evidence, got ${score}`);
});

test('V7 Golden Insight scores high on rich ambivalence story and abstains cleanly on ultra-short neutral prompt', () => {
  const rich = runArcanaIntelligenceV7({
    question: 'Tôi vẫn thích họ, nhưng tôi không muốn là người lúc nào cũng phải chủ động.',
    drawnCards: SAMPLE_3_CARDS,
  });
  assert.ok(rich.goldenInsight.selected !== null, 'Expected Golden Insight on rich ambivalence story');
  assert.ok(rich.goldenInsight.selected!.score.hardGatePassed);
  assert.ok(rich.goldenInsight.selected!.score.weightedTotal >= 62);
  assert.ok(rich.ambivalence.length >= 1);
  assert.ok(rich.empathyCheck.passed);

  const brief = runArcanaIntelligenceV7({
    question: 'Hôm nay thế nào?',
    drawnCards: [SAMPLE_3_CARDS[0]],
  });
  assert.equal(brief.goldenInsight.selected, null);
  assert.ok(brief.goldenInsight.abstainedReasonVi !== null);
});

test('V7 Cross-Card Reasoning connects multi-card spread into unified symbolic arc with reflective boundaries', () => {
  const cross = buildCrossCardReasoningV7(SAMPLE_3_CARDS);
  assert.ok(cross.edges.length >= 2);
  assert.ok(cross.unifiedArcVi.length > 40);
  assert.ok(cross.edges.every((e) => e.reflectiveBoundaryVi.includes('không phải bằng chứng chắc chắn')));
});

test('V7 Counterfactual Sensitivity: all 10 contrastive pairs shift answer plan or response when 1 decisive fact flips', () => {
  const datasetSummary = getPilotDatasetSummaryV7();
  assert.equal(datasetSummary.zeroGroupLeakage, true);

  for (const pair of CONTRASTIVE_PAIRS_V7) {
    const outA = runArcanaIntelligenceV7({ question: pair.inputA, drawnCards: pair.fixedCards });
    const outB = runArcanaIntelligenceV7({ question: pair.inputB, drawnCards: pair.fixedCards });
    const changed =
      outA.responsePlan.planId !== outB.responsePlan.planId ||
      outA.deepContext.relationshipState !== outB.deepContext.relationshipState ||
      outA.responsePlan.practicalGuidanceAllowed !== outB.responsePlan.practicalGuidanceAllowed ||
      outA.offlineRenderedTextVi !== outB.offlineRenderedTextVi;
    assert.equal(changed, true, `Context Insensitivity detected on ${pair.id} (${pair.labelVi})`);
  }
});

test('V7 Offline Composer and Hybrid Mock Pipeline run end-to-end with 0 paid API calls and preserve constraints', async () => {
  const picked = SAMPLE_3_CARDS.map((c) => ({
    id: cardIdToArcanaIndex(c.cardId),
    rev: c.orientation === 'reversed',
  }));
  const pickedSet = new Set(picked.map((p) => p.id));
  const deck = Array.from({ length: 78 }, (_, i) => i)
    .filter((id) => !pickedSet.has(id))
    .map((id) => ({ id, rev: false }));

  const session: Session = {
    id: 'test-v7-offline',
    date: new Date().toISOString(),
    question: 'Tôi vẫn thích họ, nhưng tôi không muốn là người lúc nào cũng phải chủ động.',
    spread: 'Ba lá',
    deck,
    picked,
    roles: SAMPLE_3_CARDS.map((c) => c.positionLabel),
    messages: [],
    note: '',
    style: 0,
    depth: 1,
    daily: false,
    topic: '',
    used: [],
  };

  const offlineOut = compose(session);
  assert.ok(offlineOut.text.length > 120);
  assert.ok(
    offlineOut.used.some((u) => u.startsWith('v7_')),
    `Expected V7 provenance tags in offline reading, got: ${offlineOut.used.join(',')}`
  );

  // Hybrid mock pipeline: 0 paid API calls, V7 principles merged into telemetry
  const hybridOut = await executeReadingPipeline({
    question: session.question,
    spreadType: 'three',
    drawnCards: SAMPLE_3_CARDS,
    style: 'gentle',
    providerMode: 'mock',
    model: 'mock-v7-unit',
    hybridDepth: 'fast',
    experimentArm: 'C_full_hybrid',
    safety: assessSafety(session.question),
  });
  assert.equal(hybridOut.meta.hybrid?.apiCallsCount, 0);
  assert.ok((hybridOut.meta.hybrid?.psychologicalPrinciples.length ?? 0) >= 1);

  // Voluntary feedback learning store records sanitized entry pending human moderation
  const fb = feedbackAndV7LabStore.recordVoluntaryFeedback({
    readingMode: 'offline',
    intentCategory: 'crush_love',
    tags: ['understood_context', 'helpful_perspective'],
  });
  assert.equal(fb.ok, true);
  if (fb.ok) {
    assert.equal(fb.entry.moderationStatus, 'pending_review');
  }
});
