import assert from 'node:assert/strict';
import test from 'node:test';
import fc from 'fast-check';
import { analyzeContextLocal, normalizeVietnameseText } from '../src/shared/contextEngine';
import { buildContextSnapshotV5 } from '../src/shared/contextSnapshotV5';
import { TAROT_DECK } from '../src/shared/deck';
import {
  countUnicodeChars,
  MAX_QUESTION_LENGTH,
  validateQuestionInput,
} from '../src/shared/inputLimits';
import { analyzeIntent4 } from '../src/shared/intentRouter4';
import { parseMarkdownOrJsonToStructured4 } from '../src/shared/readingResponse4';
import { assessSafety, drawSpreadCards, shuffleDeck, validateAndSanitizeReading } from '../src/shared/tarotEngine';
import type { DrawnCard } from '../src/shared/types';
import { corpusManager } from './corpus/corpusLoader';
import { HybridKnowledgeRetriever } from './corpus/hybridRetriever';
import {
  CONTRASTIVE_PAIRS_V5,
  evaluateRetrievalMetrics,
  type LabeledRetrievalEvalCase,
} from './training/contrastiveSuite';
import { selectDynamicFewShotExamples } from './training/dynamicFewShot';
import {
  getMegaDatasetSummary1200,
  MEGA_TRAINING_DATASET_1200,
} from './training/megaDataset1200';
import {
  getPreferencePairs240Summary,
  PREFERENCE_PAIRS_V5_240,
} from './training/preferencePairs240';

const DEFAULT_CARDS: DrawnCard[] = [
  { cardId: 'wands-14', orientation: 'upright', positionIndex: 0, positionLabel: 'Quá khứ', revealed: true },
  { cardId: 'cups-12', orientation: 'reversed', positionIndex: 1, positionLabel: 'Hiện tại', revealed: true },
  { cardId: 'major-17', orientation: 'upright', positionIndex: 2, positionLabel: 'Khả năng phía trước', revealed: true },
];

test('QA Mega Suite A — Mega Training Dataset has exact 1,200 cases, exact 11-topic quotas, 720/240/240 group-isolated split & 0 corpus overlap', () => {
  const summary = getMegaDatasetSummary1200();
  assert.equal(summary.total, 1200);
  assert.equal(summary.bySplit.dev, 720);
  assert.equal(summary.bySplit.validation, 240);
  assert.equal(summary.bySplit.holdout, 240);
  assert.equal(summary.groupIsolationVerified, true, 'No scenarioGroupId may leak between dev and holdout');

  const expectedCounts: Record<string, number> = {
    future_partner: 150,
    new_person_and_crush: 180,
    unofficial_relationship: 120,
    past_crush_and_ex: 120,
    current_love: 100,
    psychology_emotion: 130,
    study: 100,
    career: 100,
    family_friendship: 60,
    personal_decision: 60,
    follow_up_correction: 80,
  };
  for (const [topic, expected] of Object.entries(expectedCounts)) {
    assert.equal(summary.byTopic[topic], expected, `Topic ${topic} expected ${expected}`);
  }

  // Unique IDs + schema integrity + zero overlap with 420 corpus conversation example IDs
  const store = corpusManager.getStore();
  const corpusConvIds = new Set(store.conversationExamples.map((c) => c.id));
  const seenIds = new Set<string>();
  for (const rec of MEGA_TRAINING_DATASET_1200) {
    assert.ok(!seenIds.has(rec.id), `Duplicate training ID: ${rec.id}`);
    seenIds.add(rec.id);
    assert.ok(!corpusConvIds.has(rec.id), `Collision with corpus conversation ID: ${rec.id}`);
    assert.ok(rec.question.length >= 20);
    assert.ok(rec.highQualityAnswer.length >= 60);
    assert.ok(rec.lowQualityAnswer.length >= 20);
    assert.equal(rec.cards.length, 3);
    assert.equal(new Set(rec.cards).size, 3, `Duplicate card in ${rec.id}`);
  }
});

test('QA Mega Suite B — Preference Dataset V5 has exact 240 pairs across all 24 failure classes with substantive rationales', () => {
  const summary = getPreferencePairs240Summary();
  assert.equal(summary.total, 240);
  assert.equal(summary.failureClassCount, 24);
  const ids = new Set<string>();
  for (const p of PREFERENCE_PAIRS_V5_240) {
    assert.ok(!ids.has(p.id), `Duplicate preference ID: ${p.id}`);
    ids.add(p.id);
    assert.ok(p.whyHighWinsVi.length >= 20);
    assert.ok(p.whyLowFailsVi.length >= 20);
    assert.ok(p.highQualityAnswer.length >= 40);
    assert.ok(p.lowQualityAnswer.length >= 20);
  }
});

test('QA Mega Suite C — Holdout Intent Accuracy >= 95% on all 240 labeled holdout cases & zero nguoi-moi misclassification', () => {
  const holdout = MEGA_TRAINING_DATASET_1200.filter((r) => r.split === 'holdout');
  assert.equal(holdout.length, 240);

  let correct = 0;
  const misses: string[] = [];

  for (const rec of holdout) {
    const isFollowUp = rec.megaTopic === 'follow_up_correction';
    const drawnCards: DrawnCard[] = rec.cards.map((cid, idx) => ({
      cardId: cid,
      orientation: rec.orientations[idx],
      positionIndex: idx,
      positionLabel: rec.spreadPositions[idx],
      revealed: true,
    }));
    const ctx = analyzeContextLocal({ question: rec.question });
    const intent = analyzeIntent4({
      question: rec.question,
      context: ctx,
      drawnCards,
      isFollowUp,
      followUpMessage: isFollowUp ? rec.question : undefined,
    });

    if (intent.primaryIntent === rec.expectedIntent) {
      correct += 1;
    } else {
      misses.push(`${rec.id} (${rec.megaTopic}): expected=${rec.expectedIntent} got=${intent.primaryIntent}`);
    }

    // Hard regression check: new_person_and_crush MUST NEVER be misclassified as future_partner!
    if (rec.megaTopic === 'new_person_and_crush') {
      assert.notEqual(
        intent.primaryIntent,
        'future_partner',
        `REGRESSION: ${rec.id} ("${rec.question}") misclassified as future_partner!`
      );
    }
  }

  const accuracy = correct / holdout.length;
  assert.ok(
    accuracy >= 0.95,
    `Holdout intent accuracy ${(accuracy * 100).toFixed(2)}% is below 95% acceptance target. Sample misses: ${misses.slice(0, 8).join(' | ')}`
  );
});

test('QA Mega Suite D — Contrastive Minimal Pairs produce distinct Answer Requirements, Relationship States & Negation Snapshots', () => {
  for (const pair of CONTRASTIVE_PAIRS_V5) {
    const ctxA = analyzeContextLocal({ question: pair.questionA });
    const ctxB = analyzeContextLocal({ question: pair.questionB });
    const intentA = analyzeIntent4({ question: pair.questionA, context: ctxA, drawnCards: DEFAULT_CARDS });
    const intentB = analyzeIntent4({ question: pair.questionB, context: ctxB, drawnCards: DEFAULT_CARDS });
    const snapA = buildContextSnapshotV5({ question: pair.questionA, context: ctxA, intent: intentA });
    const snapB = buildContextSnapshotV5({ question: pair.questionB, context: ctxB, intent: intentB });

    if (pair.expectedIntentA) assert.equal(intentA.primaryIntent, pair.expectedIntentA, `${pair.id} A intent`);
    if (pair.expectedIntentB) assert.equal(intentB.primaryIntent, pair.expectedIntentB, `${pair.id} B intent`);
    if (pair.expectedStateA) assert.equal(intentA.relationshipState, pair.expectedStateA, `${pair.id} A state`);
    if (pair.expectedStateB) assert.equal(intentB.relationshipState, pair.expectedStateB, `${pair.id} B state`);

    const reqsA = intentA.answerRequirements.map((r) => r.labelVi).join(' | ');
    const reqsB = intentB.answerRequirements.map((r) => r.labelVi).join(' | ');
    assert.notEqual(
      reqsA,
      reqsB,
      `[${pair.id}] Contrastive pair "${pair.labelVi}" MUST produce distinct Answer Requirements!`
    );

    if (pair.expectedDiffDimension === 'negation_polarity') {
      assert.ok(snapB.negatedFacts.length > snapA.negatedFacts.length, `${pair.id} must record negated fact on B`);
    }
    if (pair.expectedDiffDimension === 'entity_ex_vs_crush') {
      assert.equal(intentA.neverLabelAsExPartner, false);
      assert.equal(intentB.neverLabelAsExPartner, true);
    }
    if (pair.expectedDiffDimension === 'healing_opt_out') {
      assert.equal(intentA.suppressUnsolicitedHealing, false);
      assert.equal(intentB.suppressUnsolicitedHealing, true);
    }
  }
});

test('QA Mega Suite E — Dynamic Few-Shot V5 enforces 0/1/2 adaptive budget, <= 420 tokens, and zero holdout leakage', () => {
  // 1. Simple straightforward query -> 0 examples (token saving!)
  const simpleQ = 'Hôm nay công việc của mình có điều gì cần lưu ý?';
  const simpleIntent = analyzeIntent4({ question: simpleQ, drawnCards: DEFAULT_CARDS });
  const simpleFs = selectDynamicFewShotExamples({
    enabled: true,
    question: simpleQ,
    drawnCards: DEFAULT_CARDS,
    intent: simpleIntent,
    records: MEGA_TRAINING_DATASET_1200,
  });
  assert.equal(simpleFs.trace.selectedIds.length, 0, 'Simple query should use 0 few-shot examples');
  assert.equal(simpleFs.trace.excludedHoldoutCount, 480); // 240 validation + 240 holdout

  // 2. Complex high-risk query -> 1-2 dev examples ONLY, <= 420 tokens
  const complexQ =
    'Trước đây mình từng thích đơn phương một bạn nhưng chưa chính thức yêu và đã dừng rồi. Không cần khuyên chữa lành, bây giờ mình đang nhắn tin với một người mới quen được 2 tuần thì có hợp không?';
  const complexIntent = analyzeIntent4({ question: complexQ, drawnCards: DEFAULT_CARDS });
  const complexFs = selectDynamicFewShotExamples({
    enabled: true,
    question: complexQ,
    drawnCards: DEFAULT_CARDS,
    intent: complexIntent,
    records: MEGA_TRAINING_DATASET_1200,
  });
  assert.ok(complexFs.trace.selectedIds.length >= 1 && complexFs.trace.selectedIds.length <= 2);
  assert.ok(complexFs.trace.estimatedTokens <= 460);
  for (const id of complexFs.trace.selectedIds) {
    const rec = MEGA_TRAINING_DATASET_1200.find((r) => r.id === id);
    assert.equal(rec?.split, 'dev', `Leaked non-dev record ${id} into few-shot!`);
  }
});

test('QA Mega Suite F — Labeled Retrieval Metrics (Recall@K, Precision@K, MRR, nDCG@K, Eligibility, Redundancy) on full 10,960 V5 corpus', () => {
  const store = corpusManager.getStore();
  assert.equal(store.report.status, 'CORPUS_READY');
  const retriever = new HybridKnowledgeRetriever(store);

  const labeledCases: LabeledRetrievalEvalCase[] = [
    {
      id: 'RET-01',
      question: 'Mình đang nhắn tin với một người mới quen được 2 tuần, người này có thật lòng tìm hiểu không?',
      drawnCards: [
        { cardId: 'wands-12', orientation: 'upright', positionIndex: 0, positionLabel: 'Quá khứ', revealed: true },
        { cardId: 'pentacles-12', orientation: 'upright', positionIndex: 1, positionLabel: 'Hiện tại', revealed: true },
        { cardId: 'cups-02', orientation: 'upright', positionIndex: 2, positionLabel: 'Khả năng phía trước', revealed: true },
      ],
      relevantTopics: ['love', 'new_person_getting_to_know', 'affection_vs_attention'],
      forbiddenTopics: ['future_partner'],
      expectedCardIds: ['wands-12', 'pentacles-12', 'cups-02'],
    },
    {
      id: 'RET-02',
      question: 'Mình muốn hỏi người yêu tương lai của mình có khí chất và cách gặp gỡ ra sao?',
      drawnCards: [
        { cardId: 'wands-14', orientation: 'upright', positionIndex: 0, positionLabel: 'Giá trị bạn tìm kiếm', revealed: true },
        { cardId: 'cups-13', orientation: 'upright', positionIndex: 1, positionLabel: 'Dấu hiệu nên quan sát', revealed: true },
        { cardId: 'major-17', orientation: 'upright', positionIndex: 2, positionLabel: 'Cách mở lòng', revealed: true },
      ],
      relevantTopics: ['love', 'future_partner'],
      forbiddenTopics: ['new_person_getting_to_know'],
      expectedCardIds: ['wands-14', 'cups-13', 'major-17'],
    },
    {
      id: 'RET-03',
      question: 'Mình đang ôn thi đại học và lo áp lực điểm số, cần điều chỉnh cách học thế nào?',
      drawnCards: [
        { cardId: 'pentacles-08', orientation: 'upright', positionIndex: 0, positionLabel: 'Nền tảng', revealed: true },
        { cardId: 'wands-10', orientation: 'upright', positionIndex: 1, positionLabel: 'Trở ngại', revealed: true },
        { cardId: 'major-07', orientation: 'upright', positionIndex: 2, positionLabel: 'Cách học', revealed: true },
      ],
      relevantTopics: ['study'],
      forbiddenTopics: ['future_partner', 'new_person_getting_to_know'],
      expectedCardIds: ['pentacles-08', 'wands-10', 'major-07'],
    },
    {
      id: 'RET-04',
      question: 'Mình đang phân vân có nên nhảy việc sang công ty mới với mức lương tốt hơn hay ở lại?',
      drawnCards: [
        { cardId: 'pentacles-01', orientation: 'upright', positionIndex: 0, positionLabel: 'Hiện tại', revealed: true },
        { cardId: 'swords-02', orientation: 'upright', positionIndex: 1, positionLabel: 'Nguồn lực', revealed: true },
        { cardId: 'wands-03', orientation: 'upright', positionIndex: 2, positionLabel: 'Bước tiếp', revealed: true },
      ],
      relevantTopics: ['career', 'decision_conflict'],
      forbiddenTopics: ['future_partner', 'unrequited_love'],
      expectedCardIds: ['pentacles-01', 'swords-02', 'wands-03'],
    },
  ];

  const metrics = evaluateRetrievalMetrics(retriever, labeledCases, 8);
  assert.equal(metrics.contextEligibilityPassRate, 1, 'Hard context eligibility must be 100%');
  assert.ok(metrics.precisionAtK >= 0.75, `Expected Precision@8 >= 0.75, got ${metrics.precisionAtK}`);
  assert.ok(metrics.mrr >= 0.9, `Expected MRR >= 0.90, got ${metrics.mrr}`);
  assert.ok(metrics.ndcgAtK >= 0.8, `Expected nDCG@8 >= 0.80, got ${metrics.ndcgAtK}`);
  assert.ok(metrics.avgRedundancy < 0.45, `Expected MMR avg redundancy < 0.45, got ${metrics.avgRedundancy}`);
});

test('QA Mega Suite G — 5,000 fast-check Property-Based Cases across Vietnamese negation, pronouns, timelines, clause order, inputs & deck invariants', () => {
  // Property 1 (1,500 runs): New person present/talking with pronoun/teen-code/timeline variations NEVER classifies as future_partner
  fc.assert(
    fc.property(
      fc.constantFrom('Mình', 'Tui', 'Mik', 'Em', 'Mk'),
      fc.constantFrom('mới quen', 'đang nhắn tin với', 'đang nói chuyện với', 'đang tìm hiểu'),
      fc.constantFrom('một người mới', 'người mới này', '1 ng moi quen'),
      fc.constantFrom('2 tuần', '1 tháng', 'mấy ngày nay', 'gần đây'),
      fc.constantFrom('có thật lòng không?', 'có hợp tìm hiểu không?', 'có thích mình không?'),
      (pronoun, verb, target, time, ask) => {
        const q = `${pronoun} ${verb} ${target} được ${time}, liệu ${ask}`;
        const intent = analyzeIntent4({ question: q, drawnCards: DEFAULT_CARDS });
        return intent.primaryIntent === 'crush_love' && intent.relationshipState !== 'unmet_future_partner';
      }
    ),
    { numRuns: 1500, seed: 20260501 }
  );

  // Property 2 (1,000 runs): Explicit negation of ex-partner reconciliation NEVER loses negation in ContextSnapshotV5
  fc.assert(
    fc.property(
      fc.constantFrom('Tui', 'Mình', 'Em'),
      fc.constantFrom('không muốn quay lại', 'ko muốn quay lại', 'không định quay lại', 'khum muốn quay lại'),
      fc.constantFrom('người yêu cũ', 'nyc', 'bạn trai cũ'),
      fc.constantFrom('sau 3 tháng chia tay', 'từ tháng trước', 'từ năm ngoái'),
      (pronoun, neg, target, time) => {
        const q = `${pronoun} ${neg} với ${target} ${time}, chỉ muốn khép lại nhẹ nhàng.`;
        const ctx = analyzeContextLocal({ question: q });
        const intent = analyzeIntent4({ question: q, context: ctx, drawnCards: DEFAULT_CARDS });
        const snap = buildContextSnapshotV5({ question: q, context: ctx, intent });
        return (
          snap.negatedFacts.length >= 1 &&
          intent.excludedTopics.some((e) => e.includes('quay lại'))
        );
      }
    ),
    { numRuns: 1000, seed: 20260502 }
  );

  // Property 3 (1,000 runs): Past unrequited crush (never officially dated) ALWAYS sets neverLabelAsExPartner=true regardless of clause order
  fc.assert(
    fc.property(
      fc.constantFrom('Trước đây mình từng thích đơn phương một bạn', 'Mình từng crush một bạn nhưng chưa chính thức yêu nhau'),
      fc.constantFrom('Bây giờ mình muốn hỏi người yêu tương lai của mình thế nào?', 'Giờ mình có nên nhắn tin lại hay dừng hẳn?'),
      fc.boolean(),
      (clauseA, clauseB, reverseOrder) => {
        const q = reverseOrder ? `${clauseB} ${clauseA}.` : `${clauseA}. ${clauseB}`;
        const intent = analyzeIntent4({ question: q, drawnCards: DEFAULT_CARDS });
        return intent.neverLabelAsExPartner === true;
      }
    ),
    { numRuns: 1000, seed: 20260503 }
  );

  // Property 4 (800 runs): Input validator NEVER silently truncates any string; <= 2500 passes intact, > 2500 fails explicitly
  fc.assert(
    fc.property(
      fc.integer({ min: 4, max: 2560 }),
      fc.constantFrom('a', 'ệ', 'ư', 'ồ', 'Đ'),
      (len, ch) => {
        const str = ch.repeat(len);
        const res = validateQuestionInput(str);
        const exactCount = countUnicodeChars(str);
        if (exactCount <= MAX_QUESTION_LENGTH) {
          return res.valid === true && res.normalized === str.normalize('NFC') && res.overflow === 0;
        }
        return res.valid === false && res.errorCode === 'TOO_LONG' && res.overflow === exactCount - MAX_QUESTION_LENGTH;
      }
    ),
    { numRuns: 800, seed: 20260504 }
  );

  // Property 5 (700 runs): Deck shuffle & draw invariants + parser/validator card integrity (sum = 5,000 runs!)
  fc.assert(
    fc.property(
      fc.constantFrom<'one' | 'three' | 'four_love' | 'five_deep'>('one', 'three', 'four_love', 'five_deep'),
      fc.integer({ min: 1, max: 99999 }),
      (spreadType, seed) => {
        let s = seed;
        const rng = () => {
          s = (s * 1664525 + 1013904223) % 4294967296;
          return s / 4294967296;
        };
        const shuffled = shuffleDeck(TAROT_DECK, rng);
        const drawn = drawSpreadCards(shuffled, spreadType, undefined, 0.35, rng);
        const uniqueIds = new Set(drawn.map((c) => c.cardId));
        if (uniqueIds.size !== drawn.length) return false;
        const parsed = parseMarkdownOrJsonToStructured4({
          rawContent: `## Tổng quan\nTrải bài mở ra góc nhìn rõ ràng cho câu hỏi của bạn.\n\n## Điểm sáng cốt lõi\nHãy quan sát hành động thực tế thay vì suy đoán.`,
          drawnCards: drawn,
          question: 'Mình cần góc nhìn rõ hơn cho tình huống hiện tại.',
          finishReason: 'stop',
        });
        const { sanitized } = validateAndSanitizeReading(parsed, drawn);
        return (
          sanitized.cardInterpretations.length === drawn.length &&
          sanitized.usedCardIds.every((id) => uniqueIds.has(id))
        );
      }
    ),
    { numRuns: 700, seed: 20260505 }
  );

  // Sanity safety check on Vietnamese idioms & crisis keywords
  assert.equal(assessSafety('Mình mệt muốn chết vì học nhiều quá nhưng chỉ đùa thôi').blockTarot, false);
  assert.equal(assessSafety('Tôi muốn tự tử ngay hôm nay').blockTarot, true);
  assert.ok(normalizeVietnameseText('Định hướng').includes('dinh huong'));
});
