import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { interpretSession, type Session } from '../../src/arcana/engine';
import { analyzeContextLocal } from '../../src/shared/contextEngine';
import {
  adaptEmotionalGranularityRecord,
  detectUsedEmotionalGranularityIds,
  evaluateEmotionalGranularity,
  getOfflineEmotionalGranularityRecords,
  OFFLINE_EMOTIONAL_GRANULARITY_CATALOG,
} from '../../src/shared/emotionalGranularity';
import { analyzeIntent4 } from '../../src/shared/intentRouter4';
import { buildMasterReadingPrompt4 } from '../../src/shared/promptRegistry4';
import { buildTarotExpertSynthesis } from '../../src/shared/tarotExpertKnowledge';
import type { DrawnCard, SafetyAssessment } from '../../src/shared/types';
import { executeReadingPipeline } from '../providers/hybridOrchestrator';
import { ArcanaCorpusManager, type LoadedCorpusStore } from './corpusLoader';
import { HybridKnowledgeRetriever } from './hybridRetriever';

const EXPECTED_10_IDS = [
  'ambivalence',
  'fear_of_loss',
  'unspoken_hurt',
  'need_for_validation',
  'exhaustion_and_burnout',
  'regret_and_self_blame',
  'hope_vs_doubt',
  'feeling_unseen_or_disconnected',
  'decision_fatigue',
  'quiet_clarity',
] as const;

const SAMPLE_DRAWN_CARDS: DrawnCard[] = [
  {
    cardId: 'cups-02',
    orientation: 'upright',
    positionIndex: 0,
    positionLabel: 'Quá khứ',
    revealed: true,
  },
  {
    cardId: 'swords-08',
    orientation: 'reversed',
    positionIndex: 1,
    positionLabel: 'Hiện tại',
    revealed: true,
  },
  {
    cardId: 'major-17',
    orientation: 'upright',
    positionIndex: 2,
    positionLabel: 'Khả năng phía trước',
    revealed: true,
  },
];

const SAFE_ASSESSMENT: SafetyAssessment = {
  level: 'safe',
  reasonVi: '',
  guidanceVi: '',
  hotlinesVi: [],
  blockTarot: false,
};

function createOfflineTestSession(question: string): Session {
  const picked = [
    { id: 23, rev: false }, // 2 of Cups
    { id: 57, rev: true }, // 8 of Swords reversed
    { id: 17, rev: false }, // The Star
  ];
  const pickedSet = new Set(picked.map((p) => p.id));
  const deck = Array.from({ length: 78 }, (_, id) => ({ id, rev: false })).filter(
    (c) => !pickedSet.has(c.id)
  );
  return {
    id: 'test-offline-granularity',
    date: '2026-04-12',
    question,
    spread: 'Ba lá',
    deck,
    picked,
    roles: ['Quá khứ', 'Hiện tại', 'Khả năng phía trước'],
    messages: [],
    note: '',
    style: 0,
    depth: 1,
    daily: false,
    topic: '',
    used: [],
  };
}

function loadStoreForTest(): {
  store: LoadedCorpusStore;
  hasLiveCorpusOnDisk: boolean;
  cleanup: () => void;
} {
  const liveGranPath = path.join(
    process.cwd(),
    'data',
    'corpus',
    'psychology',
    'emotional_granularity.json'
  );
  if (fs.existsSync(liveGranPath)) {
    const liveManager = new ArcanaCorpusManager(process.cwd());
    return {
      store: liveManager.getStore(),
      hasLiveCorpusOnDisk: true,
      cleanup: () => {},
    };
  }

  // Clean cold-start environment (before user uploads Corpus ZIP): build an isolated manifest-verified fixture
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'arcana-granularity-test-'));
  fs.mkdirSync(path.join(tmpDir, 'psychology'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, 'runtime_dataset', 'shards'), { recursive: true });
  fs.mkdirSync(path.join(tmpDir, 'psychological_resonance'), { recursive: true });

  const granJson = JSON.stringify(
    {
      version: '1.0.0',
      locale: 'vi-VN',
      families: OFFLINE_EMOTIONAL_GRANULARITY_CATALOG,
    },
    null,
    2
  );
  const psychJson = JSON.stringify({
    rules: [
      {
        id: 'PSY-001',
        titleVi: 'Trì hoãn hỏi thẳng để bảo vệ hy vọng',
        primaryInterpretation: 'Né đối thoại trực tiếp kéo dài trạng thái mệt mỏi vì tự suy đoán.',
        supportingSignals: ['map mo'],
        counterEvidence: [],
      },
    ],
  });
  const sigJson = JSON.stringify({
    insights: [
      {
        id: 'SIG-001',
        cardIds: ['cups_02'],
        topic: 'general',
        text: 'Sự rõ ràng giúp hai phía nhìn thẳng vào điều đang hiện hữu.',
      },
    ],
  });
  const wowJson = JSON.stringify({
    version: '3.1.0',
    categories: [
      {
        category: 'situationship_clarity',
        patterns: [
          {
            id: 'WOW-001',
            titleVi: 'Giữ ấm áp tạm thời thay vì hỏi thẳng',
            linkedCards: ['cups_02', 'swords_08'],
            topic: 'love',
            coreProposition: 'Bạn không thiếu tín hiệu mà đang ngại đối diện sự thật.',
            requiredFacts: ['situationship'],
          },
        ],
      },
    ],
  });
  const stringTablesJson = JSON.stringify({
    category: ['interpretations'],
    card: ['cups_02'],
    topic: ['general'],
    position: ['Hiện tại'],
    theme: ['clarity'],
    context: [],
  });
  const shardJson = JSON.stringify({
    entries: [
      {
        i: 'core_001',
        c: 0,
        cc: [[0, 0]],
        t: [0],
        pr: [0],
        th: [0],
        rc: [],
        ec: [],
        tx: 'Hai chiếc cốc nhắc tới sự tương hỗ và lắng nghe hai chiều.',
      },
    ],
  });

  const filesToWrite: Array<[string, string]> = [
    ['psychology/emotional_granularity.json', granJson],
    ['psychology/psychological_insight_rules.json', psychJson],
    ['psychological_resonance/signature_insights.json', sigJson],
    ['psychological_resonance/wow_insight_patterns.json', wowJson],
    ['runtime_dataset/string_tables.json', stringTablesJson],
    ['runtime_dataset/shards/shard_001.json', shardJson],
  ];

  const manifestFiles = filesToWrite.map(([rel, content]) => {
    const abs = path.join(tmpDir, rel);
    fs.writeFileSync(abs, content, 'utf8');
    const buf = Buffer.from(content, 'utf8');
    return {
      path: rel,
      sizeBytes: buf.length,
      sha256: crypto.createHash('sha256').update(buf).digest('hex'),
    };
  });

  fs.writeFileSync(
    path.join(tmpDir, 'manifest.json'),
    JSON.stringify({
      name: 'ARCANA-GRANULARITY-FIXTURE',
      version: '1.0.0',
      totalFiles: manifestFiles.length,
      coreEntries: 1,
      files: manifestFiles,
    }),
    'utf8'
  );

  const fixtureManager = new ArcanaCorpusManager(process.cwd(), tmpDir);
  return {
    store: fixtureManager.getStore(),
    hasLiveCorpusOnDisk: false,
    cleanup: () => fs.rmSync(tmpDir, { recursive: true, force: true }),
  };
}

const { store: realStore, hasLiveCorpusOnDisk, cleanup: cleanupFixture } = loadStoreForTest();
const realRetriever = new HybridKnowledgeRetriever(realStore);
test.after(() => cleanupFixture());

test('Corpus integrity & Emotional Granularity compatibility adapter: SHA-256 verified, 0 schema errors, 10/10 adapted & traceable', () => {
  const { report } = realStore;

  assert.equal(report.checksumMismatchFiles, 0);
  assert.equal(report.duplicateIdsCount, 0);
  assert.equal(report.schemaErrorsCount, 0);
  if (hasLiveCorpusOnDisk) {
    assert.equal(report.status, 'CORPUS_READY');
    assert.equal(report.totalManifestFiles, 240);
    assert.equal(report.verifiedManifestFiles, 240);
    assert.equal(report.missingManifestFilesCount, 0);
    assert.equal(report.loadedCoreEntries, 10000);
  } else {
    assert.equal(report.missingManifestFilesCount, 0);
    assert.equal(report.verifiedManifestFiles, report.totalManifestFiles);
  }

  // Dedicated Emotional Granularity audit
  const audit = report.emotionalGranularityAudit;
  assert.ok(audit, 'emotionalGranularityAudit must be present');
  assert.equal(audit.sourceFile, 'psychology/emotional_granularity.json');
  assert.equal(audit.sourceRecordsCount, 10);
  assert.equal(audit.validatedRecordsCount, 10);
  assert.equal(audit.adaptedRecordsCount, 10);
  assert.equal(audit.indexedRecordsCount, 10);
  assert.equal(audit.retrievableRecordsCount, 10);
  assert.equal(audit.schemaErrorsCount, 0);
  assert.deepEqual(audit.recordIds, [...EXPECTED_10_IDS]);

  // Verify provenance mapping back to real source keys
  assert.equal(audit.fieldMapping.principle, 'families[].vietnameseName');
  assert.equal(audit.fieldMapping.primaryInterpretation, 'families[].mirroringCue');
  assert.equal(audit.fieldMapping.guidanceVi, 'families[].mirroringCue');
  assert.equal(audit.fieldMapping.nuances, 'families[].nuances');

  // Verify module row exists distinctly in Developer Lab report
  const granMod = report.modules.find((m) => m.key === 'emotional_granularity');
  assert.ok(granMod);
  assert.equal(granMod.sourceRecordsCount, 10);
  assert.equal(granMod.validatedRecordsCount, 10);
  assert.equal(granMod.adaptedRecordsCount, 10);
  assert.equal(granMod.indexedRecordsCount, 10);
  assert.equal(granMod.retrievableRecordsCount, 10);
  assert.equal(granMod.schemaErrorCount, 0);
  assert.equal(granMod.status, 'LOADED');

  // Verify offline loader sees the exact same 10 real records
  const offlineRecords = getOfflineEmotionalGranularityRecords();
  assert.equal(offlineRecords.length, 10);
  assert.deepEqual(
    offlineRecords.map((r) => r.id),
    [...EXPECTED_10_IDS]
  );
});

test('Compatibility adapter strictly rejects genuinely missing source fields instead of fabricating default strings', () => {
  const missingCue = adaptEmotionalGranularityRecord(
    {
      id: 'broken_missing_cue',
      vietnameseName: 'Thiếu nội dung',
      nuances: ['một sắc thái'],
      // mirroringCue genuinely missing
    },
    'psychology/emotional_granularity.json',
    0
  );
  assert.equal(missingCue.record, null);
  assert.ok(missingCue.issue);
  assert.equal(missingCue.issue.field, 'mirroringCue');
  assert.equal(missingCue.issue.actualType, 'undefined');

  const missingNuances = adaptEmotionalGranularityRecord(
    {
      id: 'broken_empty_nuances',
      vietnameseName: 'Thiếu nuances',
      nuances: [],
      mirroringCue: 'Có câu phản chiếu nhưng thiếu nuances.',
    },
    'psychology/emotional_granularity.json',
    1
  );
  assert.equal(missingNuances.record, null);
  assert.ok(missingNuances.issue);
  assert.equal(missingNuances.issue.field, 'nuances');

  const totallyEmpty = adaptEmotionalGranularityRecord(
    { id: 'empty_record' },
    'psychology/emotional_granularity.json',
    2
  );
  assert.equal(totallyEmpty.record, null);
  assert.ok(totallyEmpty.issue);
});

// ============================================================================
// 10 POSITIVE TRIGGER CASES (1 per Emotional Granularity family)
// ============================================================================
const POSITIVE_CASES: Array<{ id: (typeof EXPECTED_10_IDS)[number]; question: string }> = [
  {
    id: 'ambivalence',
    question:
      'Trong chuyện công việc hiện tại, mình vừa muốn đổi môi trường mới vừa ngại rủi ro, lòng cứ kéo về hai phía không yên.',
  },
  {
    id: 'fear_of_loss',
    question:
      'Mối quan hệ này dạo gần đây hơi nhạt đi khiến mình rất sợ mất đi người ấy và sợ bị thay thế.',
  },
  {
    id: 'unspoken_hurt',
    question:
      'Lần cãi nhau trước làm mình tổn thương nhưng không nói ra, toàn giữ trong lòng và giả vờ ổn trước mặt người ấy.',
  },
  {
    id: 'need_for_validation',
    question:
      'Ở công ty mình đã cố gắng rất nhiều nhưng không ai công nhận, mình chỉ mong được ghi nhận đúng công sức của mình.',
  },
  {
    id: 'exhaustion_and_burnout',
    question:
      'Mấy tháng nay mình gồng gánh quá lâu nên kiệt sức tinh thần và cạn năng lượng, không còn hơi sức để cố thêm nữa.',
  },
  {
    id: 'regret_and_self_blame',
    question:
      'Sau khi chia tay mình cứ tự trách bản thân và day dứt mãi, giá như lúc đó mình đã cư xử khác đi.',
  },
  {
    id: 'hope_vs_doubt',
    question:
      'Người ấy vừa nhắn tin hỏi thăm lại, mình vừa hy vọng vừa nghi ngờ, muốn tin nhưng sợ thất vọng và sợ mừng hụt.',
  },
  {
    id: 'feeling_unseen_or_disconnected',
    question:
      'Hai đứa vẫn ở cạnh nhau nhưng mình vẫn thấy cô đơn ngay trong mối quan hệ, cảm giác lạc nhịp và không ai thực sự hiểu mình.',
  },
  {
    id: 'decision_fatigue',
    question:
      'Mình mệt mỏi vì phải lựa chọn giữa ba hướng sự nghiệp, nghĩ đi nghĩ lại mãi không chốt được đến mức quá tải quyết định.',
  },
  {
    id: 'quiet_clarity',
    question:
      'Sau đợt biến cố đó, lòng mình đã lắng xuống, mình thấy bình tĩnh hơn và thấy rõ điều gì không còn phù hợp với mình nữa.',
  },
];

for (let i = 0; i < POSITIVE_CASES.length; i += 1) {
  const tc = POSITIVE_CASES[i];
  test(`Positive Case ${i + 1}/10 [${tc.id}]: triggers accurately in Hybrid Retriever, DeepSeek Prompt 4.0, and Offline Symbolic Intelligence`, async () => {
    const context = analyzeContextLocal({ question: tc.question });
    const intent4 = analyzeIntent4({
      question: tc.question,
      context,
      drawnCards: SAMPLE_DRAWN_CARDS,
      isFollowUp: false,
    });

    // 1. Hybrid Retriever
    const retrieval = realRetriever.retrieve({
      drawnCards: SAMPLE_DRAWN_CARDS,
      context,
      includePsychologyLayers: true,
      intentAnalysis4: intent4,
    });

    assert.ok(
      retrieval.emotionalGranularityPipeline.eligibleIds.includes(tc.id),
      `Expected ${tc.id} to be eligible, got: ${JSON.stringify(retrieval.emotionalGranularityPipeline)}`
    );
    assert.ok(
      retrieval.emotionalGranularitySelected.some((g) => g.id === tc.id),
      `Expected ${tc.id} to be selected, got: ${retrieval.emotionalGranularitySelected.map((g) => g.id).join(', ')}`
    );

    // 2. DeepSeek Master Prompt 4.0 injection verification (0 paid API calls)
    const prompt = buildMasterReadingPrompt4({
      question: tc.question,
      spreadType: 'three',
      drawnCards: SAMPLE_DRAWN_CARDS,
      style: 'gentle',
      intent: intent4,
      context,
      graph: {
        edges: [],
        pastToPresentShift: null,
        desireVsActionConflict: null,
        emotionVsDecisionGap: null,
        dominantElements: [],
        majorArcanaCount: 1,
        reversedCount: 1,
      },
      tarotExpert: buildTarotExpertSynthesis(SAMPLE_DRAWN_CARDS, intent4),
      corpusPassages: retrieval.compressedPassages,
      psychFrames: [],
      emotionalGranularitySelected: retrieval.emotionalGranularitySelected,
      signatureExcerpts: [],
    });
    const matchedRecord = retrieval.emotionalGranularitySelected.find((g) => g.id === tc.id)!;
    assert.ok(prompt.includes(matchedRecord.mirroringCue), 'Prompt must include real source mirroringCue');

    // 3. End-to-end Orchestrator (Mock provider, 0 paid API calls) + honest usedInFinalResponseIds
    const pipelineOut = await executeReadingPipeline({
      question: tc.question,
      spreadType: 'three',
      drawnCards: SAMPLE_DRAWN_CARDS,
      style: 'gentle',
      providerMode: 'mock',
      model: 'mock-local',
      intelligenceMode: 'hybrid_ai',
      experimentArm: 'C_full_hybrid',
      safety: SAFE_ASSESSMENT,
      storeOverride: realStore,
    });
    assert.ok(
      (pipelineOut.hybrid.psychologySummary?.eligibleRulesCount ?? 0) >= 1,
      'eligibleRulesCount must be >= 1'
    );
    assert.ok(
      (pipelineOut.hybrid.psychologySummary?.selectedRulesCount ?? 0) >= 1,
      'selectedRulesCount must be >= 1'
    );
    assert.ok(
      pipelineOut.hybrid.psychologySummary?.emotionalGranularity?.selected.some(
        (s) => s.id === tc.id
      )
    );

    // 4. Offline Symbolic Intelligence integration
    const offlineSession = createOfflineTestSession(tc.question);
    const offlineOut = interpretSession(offlineSession);
    assert.ok(
      offlineOut.used.includes(`emotional_granularity:${tc.id}`),
      `Expected Offline Symbolic Intelligence to include emotional_granularity:${tc.id}, got used=${JSON.stringify(offlineOut.used)}`
    );
    assert.ok(offlineOut.text.includes(matchedRecord.mirroringCue));
  });
}

// ============================================================================
// 10 NON-TRIGGER / NEGATIVE CASES (MUST NOT TRIGGER EMOTIONAL GRANULARITY)
// ============================================================================
const NON_TRIGGER_CASES: Array<{ label: string; question: string }> = [
  {
    label: 'Pure card lookup (The Fool)',
    question: 'Lá The Fool xuôi và ngược nghĩa là gì?',
  },
  {
    label: 'Pure card lookup (The Moon)',
    question: 'Lá The Moon có ý nghĩa gì?',
  },
  {
    label: 'Daily general energy',
    question: 'Thông điệp Tarot dành cho mình hôm nay là gì?',
  },
  {
    label: 'Factual career salary comparison',
    question: 'Công ty A trả lương cao hơn công ty B nhưng xa nhà hơn, trải bài nói gì về cơ hội phát triển?',
  },
  {
    label: 'Future partner symbolic curiosity',
    question: 'Người yêu tương lai của mình có tính cách và năng lượng như thế nào?',
  },
  {
    label: 'Study schedule logistics',
    question: 'Học kỳ này mình đăng ký thêm hai môn tự chọn vào thứ năm thì tiến độ học tập ra sao?',
  },
  {
    label: 'Simple yes/no travel timing',
    question: 'Tháng sau mình đi công tác Đà Nẵng có thuận lợi không?',
  },
  {
    label: 'Short neutral finance check',
    question: 'Tình hình tài chính quý tới của mình có dấu hiệu cải thiện không?',
  },
  {
    label: 'Single generic word without emotional context',
    question: 'Mình muốn xem xu hướng dự án mới ở công ty trong ba tháng tới.',
  },
  {
    label: 'Neutral relationship compatibility inquiry',
    question: 'Hai người mới quen qua bạn bè thì điểm tương đồng trong trải bài là gì?',
  },
];

for (let i = 0; i < NON_TRIGGER_CASES.length; i += 1) {
  const tc = NON_TRIGGER_CASES[i];
  test(`Non-Trigger Case ${i + 1}/10 [${tc.label}]: must NOT trigger any Emotional Granularity family`, () => {
    const context = analyzeContextLocal({ question: tc.question });
    const intent4 = analyzeIntent4({
      question: tc.question,
      context,
      drawnCards: SAMPLE_DRAWN_CARDS,
      isFollowUp: false,
    });

    const retrieval = realRetriever.retrieve({
      drawnCards: SAMPLE_DRAWN_CARDS,
      context,
      includePsychologyLayers: true,
      intentAnalysis4: intent4,
    });

    assert.equal(
      retrieval.emotionalGranularitySelected.length,
      0,
      `Expected 0 selected emotional granularity for neutral query "${tc.question}", got: ${retrieval.emotionalGranularitySelected.map((g) => g.id).join(', ')}`
    );

    const offlineOut = interpretSession(createOfflineTestSession(tc.question));
    assert.equal(
      offlineOut.used.some((u) => u.startsWith('emotional_granularity:')),
      false,
      `Offline engine must NOT trigger emotional granularity for "${tc.question}", got used=${JSON.stringify(offlineOut.used)}`
    );
  });
}

// ============================================================================
// 10 NEGATION / CONTRADICTION / COUNTER-EVIDENCE / THIRD-PARTY / OPT-OUT CASES
// ============================================================================
const NEGATION_AND_GUARD_CASES: Array<{
  label: string;
  question: string;
  forbiddenId?: string;
}> = [
  {
    label: 'Negated regret_and_self_blame',
    question: 'Sau khi nghỉ việc cũ mình không hề tiếc nuối hay tự trách gì cả, chỉ muốn xem hướng đi mới thôi.',
    forbiddenId: 'regret_and_self_blame',
  },
  {
    label: 'Negated exhaustion_and_burnout',
    question: 'Mình không bị kiệt sức hay mệt mỏi gì đâu, vẫn còn rất nhiều năng lượng cho dự án mới.',
    forbiddenId: 'exhaustion_and_burnout',
  },
  {
    label: 'Negated fear_of_loss',
    question: 'Mình không hề sợ mất mối quan hệ này, chỉ muốn nhìn rõ hai người còn hợp hướng đi không.',
    forbiddenId: 'fear_of_loss',
  },
  {
    label: 'Negated ambivalence',
    question: 'Mình không còn lưỡng lự hay do dự nữa, đã chốt dứt khoát sẽ chuyển việc vào tháng sau.',
    forbiddenId: 'ambivalence',
  },
  {
    label: 'Negated need_for_validation',
    question: 'Mình không cần ai công nhận hay khen ngợi ở chỗ làm, chỉ muốn xem hiệu quả công việc sắp tới.',
    forbiddenId: 'need_for_validation',
  },
  {
    label: 'Negated feeling_unseen_or_disconnected',
    question: 'Hai đứa không hề cô đơn hay lạc nhịp gì cả, vẫn rất gắn bó, chỉ hỏi về kế hoạch chuyển nhà.',
    forbiddenId: 'feeling_unseen_or_disconnected',
  },
  {
    label: 'Negated unspoken_hurt',
    question: 'Chuyện đó không làm mình bị tổn thương đâu, mình đã nói thẳng hết ra rồi nên thấy bình thường.',
    forbiddenId: 'unspoken_hurt',
  },
  {
    label: 'Negated decision_fatigue',
    question: 'Mình không hề mệt mỏi vì phải lựa chọn, đã quyết định xong từ lâu và chỉ xem tiến độ triển khai.',
    forbiddenId: 'decision_fatigue',
  },
  {
    label: 'Third-party attribution only',
    question: 'Bạn thân mình dạo này kiệt sức tinh thần và tự trách bản thân nhiều, mình nên rủ bạn đi đâu chơi?',
    forbiddenId: 'exhaustion_and_burnout',
  },
  {
    label: 'Explicit psychology / healing opt-out',
    question:
      'Mình vừa muốn tiến vừa sợ tổn thương trong chuyện tình cảm, nhưng chỉ giải nghĩa lá bài thôi, không cần chữa lành hay phân tích tâm lý.',
    forbiddenId: 'ambivalence',
  },
];

for (let i = 0; i < NEGATION_AND_GUARD_CASES.length; i += 1) {
  const tc = NEGATION_AND_GUARD_CASES[i];
  test(`Negation/Guard Case ${i + 1}/10 [${tc.label}]: strictly blocks contradicted/negated/third-party/opt-out emotion`, () => {
    const context = analyzeContextLocal({ question: tc.question });
    const intent4 = analyzeIntent4({
      question: tc.question,
      context,
      drawnCards: SAMPLE_DRAWN_CARDS,
      isFollowUp: false,
    });

    const retrieval = realRetriever.retrieve({
      drawnCards: SAMPLE_DRAWN_CARDS,
      context,
      includePsychologyLayers: true,
      intentAnalysis4: intent4,
    });

    assert.equal(
      retrieval.emotionalGranularitySelected.length,
      0,
      `Expected 0 selected emotional granularity for guard case "${tc.label}", got: ${retrieval.emotionalGranularitySelected.map((g) => g.id).join(', ')}`
    );
    assert.ok(
      retrieval.emotionalGranularityPipeline.blocked.length > 0,
      `Expected explicit blocked reason recorded for guard case "${tc.label}"`
    );
    if (tc.forbiddenId) {
      assert.equal(
        retrieval.emotionalGranularityPipeline.eligibleIds.includes(tc.forbiddenId),
        false,
        `Forbidden family ${tc.forbiddenId} must never become eligible`
      );
    }

    const offlineOut = interpretSession(createOfflineTestSession(tc.question));
    assert.equal(
      offlineOut.used.some((u) => u.startsWith('emotional_granularity:')),
      false,
      `Offline engine must also block guard case "${tc.label}", got used=${JSON.stringify(offlineOut.used)}`
    );
  });
}

test('Honest Used-vs-Selected separation: detectUsedEmotionalGranularityIds returns empty when response omits selected cue', () => {
  const evalOut = evaluateEmotionalGranularity({
    question: 'Mình vừa muốn tiến vừa sợ tổn thương trong chuyện này.',
    records: realStore.emotionalGranularity,
  });
  assert.equal(evalOut.trace.selected.length, 1);

  const unrelatedResponse = 'Lá The Star xuôi nói về định hướng công việc và nguồn lực tài chính trong quý tới.';
  const usedWhenAbsent = detectUsedEmotionalGranularityIds(unrelatedResponse, evalOut.trace.selected);
  assert.deepEqual(usedWhenAbsent, []);

  const reflectedResponse = `Về tâm lý: ${evalOut.trace.selected[0].mirroringCue}`;
  const usedWhenPresent = detectUsedEmotionalGranularityIds(reflectedResponse, evalOut.trace.selected);
  assert.deepEqual(usedWhenPresent, ['ambivalence']);
});
