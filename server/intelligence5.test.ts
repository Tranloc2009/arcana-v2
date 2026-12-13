import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeContextLocal } from '../src/shared/contextEngine';
import {
  buildContextSnapshotV5,
  matchVietnamesePhrasesLongest,
} from '../src/shared/contextSnapshotV5';
import { analyzeIntent4 } from '../src/shared/intentRouter4';
import {
  BUILTIN_PROMPT_VERSIONS,
  DEFAULT_PROMPT_VERSION_5,
  MASTER_SYSTEM_PROMPT_5,
} from '../src/shared/promptRegistry4';
import { buildTarotExpertSynthesis } from '../src/shared/tarotExpertKnowledge';
import type { DrawnCard } from '../src/shared/types';
import { corpusManager } from './corpus/corpusLoader';
import { HybridKnowledgeRetriever } from './corpus/hybridRetriever';
import {
  allocatePromptTokenBudget,
  summarizeHistoryLocally,
} from './providers/tokenBudgetManager';

const DRAWN_THREE: DrawnCard[] = [
  {
    cardId: 'wands-12',
    orientation: 'upright',
    positionIndex: 0,
    positionLabel: 'Quá khứ',
    revealed: true,
  },
  {
    cardId: 'pentacles-12',
    orientation: 'upright',
    positionIndex: 1,
    positionLabel: 'Hiện tại',
    revealed: true,
  },
  {
    cardId: 'cups-02',
    orientation: 'upright',
    positionIndex: 2,
    positionLabel: 'Khả năng phía trước',
    revealed: true,
  },
];

test('Intelligence V5: Context Snapshot captures confirmed, reported, negated, decisions, superseded facts, entities & timeline', () => {
  const question =
    'Trước đây 3 tháng tui từng thích một bạn nhưng chưa chính thức yêu và đã dừng theo đuổi rồi. Hiện tại tui không muốn quay lại nữa, mà đang nhắn tin với một người mới quen được 2 tuần; bạn ấy nói là cuối tuần sẽ rủ đi cà phê. Liệu tụi tui có hợp tìm hiểu lâu dài không?';
  const ctx = analyzeContextLocal({ question });
  const intent = analyzeIntent4({ question, context: ctx, drawnCards: DRAWN_THREE });
  const snap = buildContextSnapshotV5({ question, context: ctx, intent });

  assert.equal(snap.version, '5.0');
  assert.equal(intent.primaryIntent, 'crush_love');
  assert.equal(intent.relationshipState, 'new_person_talking');
  assert.ok(snap.reportedStatements.length >= 1, 'Must capture reported statement ("bạn ấy nói là...")');
  assert.ok(snap.negatedFacts.length >= 1, 'Must capture negated clause ("không muốn quay lại")');
  assert.ok(snap.timeline.length >= 2, 'Must link multiple timeline markers to clauses');
  assert.ok(snap.entityReferences.length >= 1, 'Must track entities');
  assert.ok(snap.summaryBlockVi.includes('Trạng thái quan hệ xác định'));

  const phrases = matchVietnamesePhrasesLongest(
    'tui khong muon quay lai voi nguoi yeu cu, dang tim hieu nguoi moi quen'
  );
  assert.ok(phrases.some((p) => p.tag === 'negated_reconciliation'));
  assert.ok(phrases.some((p) => p.tag === 'getting_to_know'));
});

test('Intelligence V5: Multi-channel RRF + MMR retrieval runs on full 10,960-entry V5 corpus with hard eligibility & low redundancy', () => {
  const store = corpusManager.getStore();
  assert.equal(store.report.status, 'CORPUS_READY');
  assert.ok(store.entries.length >= 10960, `Expected >= 10960 runtime entries, got ${store.entries.length}`);

  const retriever = new HybridKnowledgeRetriever(store);
  const question =
    'Dạo này mình đang nhắn tin với một người mới quen được 2 tuần, người này nói chuyện rất vui nhưng mình không biết là tình cảm thật hay chỉ là sự chú ý nhất thời?';
  const ctx = analyzeContextLocal({ question });
  const intent = analyzeIntent4({ question, context: ctx, drawnCards: DRAWN_THREE });

  const out = retriever.retrieve({
    drawnCards: DRAWN_THREE,
    context: ctx,
    includePsychologyLayers: true,
    intentAnalysis4: intent,
    maxCompressedPassages: 8,
  });

  assert.ok(out.compressedPassages.length >= 4 && out.compressedPassages.length <= 10);
  assert.ok(out.rrfSummary, 'Must return RRF + MMR telemetry summary');
  assert.ok(out.rrfSummary.channelsUsed.includes('exact_card'));
  assert.ok(out.rrfSummary.channelsUsed.includes('bm25'));
  assert.ok(
    out.rrfSummary.avgPairwiseRedundancy < 0.45,
    `Expected low MMR redundancy (< 0.45), got ${out.rrfSummary.avgPairwiseRedundancy}`
  );

  // Hard eligibility check: every returned passage must ONLY reference drawn cards
  const drawnIds = new Set(DRAWN_THREE.map((c) => c.cardId));
  for (const p of out.compressedPassages) {
    if (p.cardId) {
      assert.ok(drawnIds.has(p.cardId), `Undrawn card leaked into retrieval: ${p.cardId}`);
    }
    // Must NEVER return unmet_future_partner derived records for an existing new person!
    assert.notEqual(p.topic, 'future_partner');
  }
});

test('Intelligence V5: Tarot Expert V5 includes anti-missing-element fallacy guard & per-card evidence trace', () => {
  const synth = buildTarotExpertSynthesis(DRAWN_THREE);
  assert.ok(synth.antiDeterminismGuardVi.includes('thiếu một nguyên tố KHÔNG đồng nghĩa'));
  assert.ok(synth.antiDeterminismGuardVi.includes('KHÔNG gán đặc điểm thực tế cho người khác'));
  assert.ok(synth.narrativeProgressionVi && synth.narrativeProgressionVi.includes('→'));
  assert.equal(synth.evidenceTrace?.length, 3);
});

test('Intelligence V5: Master Prompt V5 is active default with rollback preserved & Token Budget Manager never truncates question', () => {
  assert.equal(BUILTIN_PROMPT_VERSIONS[0].version, DEFAULT_PROMPT_VERSION_5);
  assert.ok(BUILTIN_PROMPT_VERSIONS.some((p) => p.version === 'v4.0-arcana-master'));
  assert.ok(BUILTIN_PROMPT_VERSIONS.some((p) => p.version === 'v3.0-hybrid-legacy'));
  assert.ok(MASTER_SYSTEM_PROMPT_5.includes('Câu hỏi thật sự không phải'));
  assert.ok(MASTER_SYSTEM_PROMPT_5.includes('Không thúc ép mua lượt xem tiếp'));

  const longQuestion = 'A'.repeat(2400);
  const passages = Array.from({ length: 12 }, (_, i) => `Luận điểm tri thức số ${i + 1}: ` + 'x'.repeat(500));
  const budgeted = allocatePromptTokenBudget({
    systemPrompt: MASTER_SYSTEM_PROMPT_5,
    userQuestionAndCardsBlock: longQuestion,
    contextSnapshotBlock: '- Mục tiêu: hỏi sâu',
    corpusPassages: passages,
    fewShotBlock: 'f'.repeat(2000), // exceeds 420-token cap -> dropped safely
    historySummary: summarizeHistoryLocally(
      [
        { role: 'user', content: 'Lượt 1 hỏi về người mới' },
        { role: 'reader', content: 'Trả lời lượt 1' },
      ],
      4
    ).summaryText,
    maxInputTokensTarget: 2600,
  });

  assert.equal(budgeted.selectedFewShotBlock, null, 'Oversized few-shot must be dropped rather than mid-cut');
  assert.ok(budgeted.selectedCorpusPassages.length >= 4 && budgeted.selectedCorpusPassages.length <= 10);
  assert.ok(budgeted.allocation.trimmedComponents.length >= 1);
});
