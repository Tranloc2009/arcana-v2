import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { analyzeContextLocal } from '../../src/shared/contextEngine';
import type { DrawnCard, SafetyAssessment } from '../../src/shared/types';
import { executeReadingPipeline } from '../providers/hybridOrchestrator';
import { ArcanaCorpusManager, type LoadedCorpusStore } from './corpusLoader';
import { HybridKnowledgeRetriever } from './hybridRetriever';
import { extractZipBufferSafely } from './zipExtractor';

const SAFE_ASSESSMENT: SafetyAssessment = {
  level: 'safe',
  reasonVi: '',
  guidanceVi: '',
  blockTarot: false,
};

test('ArcanaCorpusManager honestly reports CORPUS_NOT_AVAILABLE with zero unit conflation when corpus directory is empty', () => {
  const manager = new ArcanaCorpusManager(process.cwd(), '/tmp/arcana-nonexistent-corpus-dir');
  const report = manager.getReport();

  assert.equal(report.manifestName, 'ARCANA-KNOWLEDGE-CORPUS-10K-V3.1-RC2-HOTFIX');
  assert.equal(report.expectedCoreEntries, 10000);
  assert.equal(report.totalManifestFiles, 240);
  assert.equal(report.loadedCoreEntries, 0);
  assert.equal(report.status, 'CORPUS_NOT_AVAILABLE');
  assert.ok(report.missingManifestFilesCount > 200);

  // Verify separated Files vs Records accounting (never 605/1 or 22/3!)
  const kgMod = report.modules.find((m) => m.key === 'knowledge_graph');
  assert.ok(kgMod);
  assert.equal(kgMod.expectedCount, 605);
  assert.ok(kgMod.expectedFiles >= 1);

  const nlpMod = report.modules.find((m) => m.key === 'nlp_and_atomic_facts');
  assert.ok(nlpMod);
  assert.equal(nlpMod.expectedCount, null);
  assert.equal(nlpMod.expectedFiles, 22);
});

test('Conversation examples (420-style multi-turn + holdout) validate cleanly with 0 schema errors while broken core records emit full SchemaValidationIssue', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'arcana-schema-hotfix-'));
  try {
    fs.mkdirSync(path.join(tmpDir, 'interpretations'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, 'conversation'), { recursive: true });

    // Valid core entry
    fs.writeFileSync(
      path.join(tmpDir, 'interpretations', 'major_arcana.jsonl'),
      [
        JSON.stringify({
          id: 'core_001',
          cardId: 'major_00',
          orientation: 'upright',
          topic: 'love',
          text: 'Khởi đầu mới cần sự tỉnh táo trước khi đặt trọn kỳ vọng.',
        }),
      ].join('\n')
    );

    // 4 multi-turn conversation examples (2 dev + 2 holdout) — previously caused 420 false schema errors!
    fs.writeFileSync(
      path.join(tmpDir, 'conversation', 'conversation_examples.jsonl'),
      [
        JSON.stringify({
          id: 'conv_dev_001',
          topic: 'love',
          split: 'dev',
          turns: [
            { role: 'user', text: 'Tụi mình mập mờ 3 tháng rồi.' },
            { role: 'assistant', text: 'Hãy tách giữa sự ấm áp nhất thời và cam kết rõ ràng.' },
          ],
        }),
        JSON.stringify({
          id: 'conv_dev_002',
          topic: 'career',
          split: 'dev',
          messages: [
            { role: 'user', content: 'Mình nên nghỉ việc không?' },
            { role: 'assistant', content: 'Đặt 3 tiêu chí tài chính và năng lượng lên bàn cân.' },
          ],
        }),
        JSON.stringify({
          id: 'conv_holdout_001',
          topic: 'love',
          evaluation_only_do_not_serve_verbatim: true,
          turns: [{ role: 'user', text: 'Người cũ nhắn lại.' }],
        }),
        JSON.stringify({
          id: 'conv_holdout_002',
          topic: 'study',
          split: 'holdout',
          turns: [{ role: 'user', text: 'Áp lực thi cử.' }],
        }),
      ].join('\n')
    );

    fs.writeFileSync(
      path.join(tmpDir, 'conversation', 'clarification_rules.json'),
      JSON.stringify({ rules: [{ id: 'clar_01', trigger: 'vague_pronoun', prompt: 'Bạn đang hỏi về ai?' }] })
    );

    const cleanManager = new ArcanaCorpusManager(process.cwd(), tmpDir);
    const cleanReport = cleanManager.getReport();
    assert.equal(cleanReport.schemaErrorsCount, 0);
    assert.equal(cleanReport.loadedCoreEntries, 1);
    assert.equal(cleanReport.auxiliaryRecordsValidated?.conversationExamples, 4);
    assert.equal(cleanReport.auxiliaryRecordsValidated?.conversationHoldoutCount, 2);
    assert.equal(cleanReport.auxiliaryRecordsValidated?.clarificationRules, 1);

    // Now inject one genuinely broken core record to verify schema validation is still strictly active
    fs.appendFileSync(
      path.join(tmpDir, 'interpretations', 'major_arcana.jsonl'),
      `\n${JSON.stringify({ id: 'core_broken_missing_text', cardId: 'major_01', topic: 'love' })}`
    );

    const brokenManager = new ArcanaCorpusManager(process.cwd(), tmpDir);
    const brokenReport = brokenManager.getReport();
    assert.equal(brokenReport.schemaErrorsCount, 1);
    assert.ok(brokenReport.schemaDiagnostics && brokenReport.schemaDiagnostics.length === 1);
    const issue = brokenReport.schemaDiagnostics[0];
    assert.equal(issue.recordId, 'core_broken_missing_text');
    assert.equal(issue.schemaUsed, 'corpus_entry.schema.json');
    assert.ok(issue.filePath.includes('interpretations/major_arcana.jsonl'));
    assert.ok(issue.field.length > 0);
    assert.ok(issue.actualType.length > 0);
    assert.ok(issue.expectedType.length > 0);
    assert.ok(issue.reason.length > 0);
    assert.ok(issue.resolution.length > 0);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('ArcanaCorpusManager decodes nested V3.1 RC2-HOTFIX compact shards, WOW Patterns, all Neon Psychology modules, KG, and structured Gen Z NLP with 0 schema errors', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'arcana-v31-full-fixture-'));
  try {
    for (const dir of [
      'runtime_dataset/shards',
      'psychological_resonance',
      'psychology',
      'reasoning',
      'narrative',
      'relationships',
      'knowledge_graph',
      'nlp',
      'atomic_facts',
    ]) {
      fs.mkdirSync(path.join(tmpDir, dir), { recursive: true });
    }

    fs.writeFileSync(
      path.join(tmpDir, 'runtime_dataset', 'string_tables.json'),
      JSON.stringify({
        category: ['combinations'],
        card: ['cups_02', 'swords_08'],
        topic: ['love'],
        position: ['Hiện tại'],
        theme: ['emotional_ambiguity'],
        context: ['situationship'],
      })
    );
    fs.writeFileSync(
      path.join(tmpDir, 'runtime_dataset', 'shards', 'shard_001.json'),
      JSON.stringify({
        entries: [
          {
            i: 'v31_shard_entry_01',
            c: 0,
            cc: [
              [0, 0],
              [1, 0],
            ],
            t: [0],
            pr: [0],
            th: [0],
            rc: [0],
            ec: [],
            tx: 'Hai lá cho thấy sự kết nối có thật nhưng đang bị chững lại bởi nỗi ngại hỏi thẳng.',
          },
        ],
      })
    );

    // Nested category-grouped WOW Insight Patterns (real Neon V3.1 structure)
    fs.writeFileSync(
      path.join(tmpDir, 'psychological_resonance', 'wow_insight_patterns.json'),
      JSON.stringify({
        version: '3.1.0',
        categories: [
          {
            category: 'situationship_clarity',
            patterns: [
              {
                id: 'WOW-001',
                titleVi: 'Giữ ấm áp tạm thời thay vì hỏi thẳng',
                linkedCards: ['cups_02', 'swords_08'],
                topic: 'relationship',
                coreProposition:
                  'Bạn không thiếu tín hiệu để nhận ra sự mập mờ; điều khiến bạn chần chừ là sợ mất cảm giác ấm áp hiện tại.',
                naturalExpressionTemplates: [
                  'Điều làm bạn ngại hỏi thẳng lúc này thường không phải vì thiếu tín hiệu, mà vì bạn sợ câu trả lời rõ ràng sẽ làm mất đi cảm giác ấm áp đang có.',
                ],
                requiredFacts: ['situationship'],
                minFacts: 1,
                counterEvidence: ['da chia tay han', 'hai ben da xac nhan yeu nhau'],
              },
            ],
          },
        ],
      })
    );

    // Nested Psychological Insight Rules + Emotional Granularity
    fs.writeFileSync(
      path.join(tmpDir, 'psychology', 'psychological_insight_rules.json'),
      JSON.stringify({
        tensions: [
          {
            tensionCategory: 'emotional_ambiguity',
            rules: [
              {
                id: 'PSY-001',
                titleVi: 'Trì hoãn hỏi thẳng để bảo vệ hy vọng',
                primaryInterpretation:
                  'Né đối thoại trực tiếp giúp tránh hụt hẫng tức thì nhưng kéo dài trạng thái mệt mỏi vì suy đoán.',
                cognitiveReframe:
                  'Hỏi rõ ranh giới không phá vỡ kết nối thật; nó chỉ bộc lộ sớm điều vốn đã có thật hay chưa.',
                naturalExpressionGuide: 'Diễn đạt nhẹ nhàng, tách cảm xúc mong chờ khỏi bằng chứng hành động.',
                supportingSignals: ['situationship', 'map mo'],
                counterEvidence: ['da xac dinh moi quan he'],
              },
            ],
          },
        ],
      })
    );
    fs.writeFileSync(
      path.join(tmpDir, 'psychology', 'emotional_granularity.json'),
      JSON.stringify({
        pairs: [
          {
            id: 'GRAN-001',
            title: 'Hy vọng vs. Lo âu bám víu',
            difference: 'Hy vọng đi cùng quan sát thực tế, còn lo âu bám víu khiến bạn tìm lý do bào chữa cho sự im lặng.',
          },
        ],
      })
    );

    // Resonance, Emotions, Symbolic Connections, Reasoning, Narrative, Relationships, KG, Gen Z NLP & Atomic Facts
    fs.writeFileSync(
      path.join(tmpDir, 'psychological_resonance', 'human_needs.json'),
      JSON.stringify({
        mechanisms: [
          {
            id: 'HN-01',
            name: 'Nhu cầu chắc chắn cảm xúc',
            kind: 'constructive',
            guidanceVi: 'Gọi tên nhu cầu được rõ ràng thay vì tự trách mình nhạy cảm.',
            triggers: ['map mo'],
          },
          {
            id: 'HN-GUARD-01',
            name: 'Anti-Barnum Guardrail',
            kind: 'falsification_guardrail',
            guidanceVi: 'Không khẳng định nội tâm người khác khi thiếu hành động xác nhận.',
          },
        ],
      })
    );
    fs.writeFileSync(
      path.join(tmpDir, 'psychological_resonance', 'emotional_vocabulary.json'),
      JSON.stringify({
        emotions: [
          {
            id: 'EMO-01',
            emotion: 'lo âu mập mờ',
            nuancePair: 'chờ đợi vs. cạn năng lượng',
            expressions: ['lưng chừng khó gọi tên', 'mệt vì cứ phải tự đoán ý'],
            avoidCliches: ['hãy suy nghĩ tích cực'],
          },
        ],
      })
    );
    fs.writeFileSync(
      path.join(tmpDir, 'psychological_resonance', 'symbolic_connections.json'),
      JSON.stringify({
        cups_02: {
          visualBridgeVi: 'Hai chiếc cốc trao ngang tầm nhắc tới sự tương hỗ hai chiều.',
          metaphorVi: 'Kết nối bền vững cần cả hai cùng bước ra giữa cầu.',
          reflectionQuestionsVi: ['Điều gì đang khiến bạn ngại đặt câu hỏi trực diện nhất?'],
        },
      })
    );
    fs.writeFileSync(
      path.join(tmpDir, 'reasoning', 'card_conflicts.json'),
      JSON.stringify({
        rules: [
          {
            id: 'RSN-01',
            title: 'Cups kết hợp Swords tự trói',
            guidanceVi: 'Cảm xúc có thiện cảm nhưng lý trí đang tự bó tay vì sợ kết quả xấu.',
            triggers: ['map mo'],
          },
        ],
      })
    );
    fs.writeFileSync(
      path.join(tmpDir, 'narrative', 'narrative_arcs.json'),
      JSON.stringify({
        strategies: [
          {
            id: 'NAR-01',
            title: 'Arc 3 lá chuyển từ mập mờ sang ranh giới',
            guidanceVi: 'Mở bằng xác nhận thực tế, nối xung đột giữa hai lá, chốt bằng hành động kiểm chứng.',
          },
        ],
      })
    );
    fs.writeFileSync(
      path.join(tmpDir, 'relationships', 'relationship_intelligence.json'),
      JSON.stringify({
        states: [
          {
            id: 'REL-01',
            stateName: 'Situationship kéo dài',
            descriptionVi: 'Có sự gần gũi cảm xúc nhưng thiếu cam kết hoặc định danh rõ ràng.',
            behavioralSignals: ['map mo', 'chua xac dinh'],
            guidanceVi: 'Tách giữa cảm giác dễ chịu hiện tại và tiêu chí bạn cần cho một mối quan hệ dài lâu.',
          },
        ],
      })
    );
    fs.writeFileSync(
      path.join(tmpDir, 'knowledge_graph', 'relationships.json'),
      JSON.stringify({
        relationships: [
          {
            from: 'cups_02',
            to: 'swords_08',
            type: 'contrasting',
            labelVi: 'Thiện cảm chân thành nhưng tự trói trong nỗi ngại hỏi thẳng.',
          },
        ],
      })
    );
    fs.writeFileSync(
      path.join(tmpDir, 'nlp', 'slang_genz.json'),
      JSON.stringify({
        entries: [
          {
            originalTerm: 'mập mờ',
            normalizedVariants: ['map mo', 'mập mờ'],
            possibleMeanings: [{ normalizedForm: 'situationship không rõ ranh giới' }],
          },
        ],
      })
    );
    fs.writeFileSync(
      path.join(tmpDir, 'atomic_facts', 'fact_types.json'),
      JSON.stringify({
        factTypes: [{ id: 'situationship', label: 'Mối quan hệ chưa định danh' }],
      })
    );

    const fixtureManager = new ArcanaCorpusManager(process.cwd(), tmpDir);
    const store = fixtureManager.getStore();
    const report = store.report;

    assert.equal(report.schemaErrorsCount, 0);
    assert.equal(store.entries.length, 1);
    assert.deepEqual(store.entries[0].cardIds, ['cups-02', 'swords-08']);
    assert.equal(store.wowPatterns.length, 1);
    assert.equal(store.wowPatterns[0].id, 'WOW-001');
    assert.equal(store.wowPatterns[0].topic, 'love');
    assert.equal(store.psychologyRules.length, 2); // 1 core + 1 granularity
    assert.equal(store.psychologicalMechanisms.length, 2);
    assert.equal(store.emotionalExpressions.length, 1);
    assert.equal(store.symbolicConnections.size, 1);
    assert.equal(store.contextualReasoningRules.length, 1);
    assert.equal(store.narrativeStrategies.length, 1);
    assert.equal(store.relationshipStates.length, 1);
    assert.equal(store.knowledgeGraphEdges.length, 1);
    assert.ok(Object.keys(store.genZNlpLexicon).length >= 1);

    // Check 4-stage lifecycle booleans on loaded modules
    const wowMod = report.modules.find((m) => m.key === 'wow_patterns');
    assert.ok(wowMod);
    assert.equal(wowMod.lifecycle.fileExists, true);
    assert.equal(wowMod.lifecycle.fileReadable, true);
    assert.equal(wowMod.lifecycle.schemaValid, true);
    assert.equal(wowMod.lifecycle.indexed, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('6-Stage WOW Insight Engine & Neon Psychology pipeline activates end-to-end when eligible and strictly blocks on counter-evidence or unconfirmed details', async () => {
  const fixtureStore: LoadedCorpusStore = {
    report: {
      manifestName: 'UNIT_TEST_FIXTURE',
      manifestVersion: 'test',
      status: 'CORPUS_READY',
      corpusDir: '/tmp/test',
      totalManifestFiles: 1,
      verifiedManifestFiles: 1,
      checksumMismatchFiles: 0,
      missingManifestFilesCount: 0,
      expectedCoreEntries: 4,
      loadedCoreEntries: 4,
      duplicateIdsCount: 0,
      schemaErrorsCount: 0,
      modules: [],
      missingDirectories: [],
      verifiedFilesSample: [],
      missingFilesSample: [],
      loadedAt: new Date().toISOString(),
      honestNoticeVi: 'test',
    },
    entries: [
      {
        id: 'ent_valid_pair',
        cardIds: ['cups-02', 'swords-08'],
        originalCardIds: ['cups_02', 'swords_08'],
        orientation: 'any',
        topic: 'love',
        position: 'Hiện tại',
        layer: 'combinations',
        content: 'Sự kết nối trong mối quan hệ mập mờ đang bị kìm lại bởi nỗi lo tự dựng nên.',
        requiredFacts: ['situationship'],
        excludedContexts: [],
        counterEvidence: [],
        keywords: ['map mo', 'ranh gioi', 'hoi thang'],
        metadata: {},
      },
      {
        id: 'ent_duplicate_like',
        cardIds: ['cups-02'],
        originalCardIds: ['cups_02'],
        orientation: 'upright',
        topic: 'love',
        layer: 'interpretations',
        content: 'Sự kết nối trong mối quan hệ mập mờ đang bị kìm lại bởi nỗi lo tự dựng nên.',
        requiredFacts: [],
        excludedContexts: [],
        counterEvidence: [],
        keywords: ['map mo', 'ranh gioi', 'hoi thang'],
        metadata: {},
      },
      {
        id: 'ent_undrawn_card_forbidden',
        cardIds: ['major-16'], // NOT DRAWN
        originalCardIds: ['major_16'],
        orientation: 'upright',
        topic: 'love',
        layer: 'interpretations',
        content: 'Biến cố đổ vỡ đột ngột trong tình cảm.',
        requiredFacts: [],
        excludedContexts: [],
        counterEvidence: [],
        keywords: ['map mo'],
        metadata: {},
      },
      {
        id: 'ent_wrong_orientation',
        cardIds: ['cups-02'],
        originalCardIds: ['cups_02'],
        orientation: 'reversed', // Drawn card is upright
        topic: 'love',
        layer: 'interpretations',
        content: 'Sự lệch nhịp cảm xúc hoàn toàn ở chiều ngược.',
        requiredFacts: [],
        excludedContexts: [],
        counterEvidence: [],
        keywords: ['map mo'],
        metadata: {},
      },
    ],
    signatureInsights: [
      {
        id: 'sig_valid',
        cardIds: ['cups-02'],
        orientation: 'upright',
        topic: 'love',
        text: 'Được quan tâm trong cuộc trò chuyện không tự động đồng nghĩa với việc được lựa chọn rõ ràng.',
        requiredFacts: ['situationship'],
        excludedContexts: [],
        counterEvidence: [],
      },
      {
        id: 'sig_wrong_topic',
        cardIds: ['cups-02'],
        orientation: 'upright',
        topic: 'career',
        text: 'Hợp tác công việc thuận lợi.',
        requiredFacts: [],
        excludedContexts: [],
        counterEvidence: [],
      },
    ],
    wowPatterns: [
      {
        id: 'wow_unconfirmed_detail_must_block',
        category: 'situationship',
        cardIds: ['cups-02'],
        topic: 'love',
        patternText: 'Họ vẫn hay thả tim và xem story của bạn nhưng né trả lời.',
        expressionTemplates: ['Họ vẫn hay thả tim và xem story của bạn nhưng né trả lời.'],
        requiredFacts: ['situationship'],
        minFacts: 1,
        excludedContexts: [],
        counterEvidence: [],
        detailTokens: ['tha tim', 'xem story'], // User NEVER mentioned thả tim or xem story!
      },
      {
        id: 'wow_valid_confirmed',
        category: 'situationship',
        cardIds: ['cups-02', 'swords-08'],
        topic: 'love',
        patternText:
          'Bạn không thiếu tín hiệu để nhận ra sự mập mờ; bạn chỉ đang ngại đánh đổi cảm giác ấm áp tạm thời lấy một câu trả lời rõ ràng.',
        expressionTemplates: [
          'Bạn không thiếu tín hiệu để nhận ra sự mập mờ; bạn chỉ đang ngại đánh đổi cảm giác ấm áp tạm thời lấy một câu trả lời rõ ràng.',
        ],
        requiredFacts: ['situationship'],
        minFacts: 1,
        excludedContexts: [],
        counterEvidence: ['da chia tay han'],
        detailTokens: [],
      },
    ],
    psychologyRules: [
      {
        id: 'PSY-AMBIG-01',
        principle: 'Trì hoãn hỏi thẳng để giữ sự dễ chịu ngắn hạn',
        topic: 'love',
        tensionCategory: 'emotional_ambiguity',
        guidanceVi: 'Sự im lặng dễ chịu ngắn hạn thường kéo dài cảm giác mệt mỏi khi bạn tự đoán.',
        cognitiveReframeVi: 'Hỏi rõ ranh giới là bảo vệ năng lượng của cả hai.',
        triggers: ['situationship', 'map mo'],
        counterEvidence: ['da xac nhan yeu nhau'],
        sourceModule: 'psychological_insight_rules',
      },
    ],
    emotionalGranularity: [],
    psychologicalMechanisms: [
      {
        id: 'MECH-01',
        name: 'Emotional Clarity Need',
        kind: 'constructive',
        descriptionVi: 'Nhu cầu rõ ràng cảm xúc',
        guidanceVi: 'Xác nhận nhu cầu được rõ ràng là hoàn toàn chính đáng.',
        triggers: ['map mo'],
        sourceFile: 'psychological_resonance/human_needs.json',
      },
      {
        id: 'MECH-GUARD-01',
        name: 'Anti-Mind-Reading Guardrail',
        kind: 'falsification_guardrail',
        descriptionVi: 'Không khẳng định suy nghĩ người khác',
        guidanceVi: 'Chỉ bám sát tín hiệu thực tế đã được người hỏi kể.',
        triggers: [],
        sourceFile: 'psychological_resonance/grounding_rules.json',
      },
    ],
    emotionalExpressions: [
      {
        id: 'EMO-01',
        emotion: 'lo âu mập mờ',
        expressions: ['lưng chừng khó gọi tên', 'mệt vì tự đoán'],
        avoidCliches: ['hãy suy nghĩ tích cực'],
      },
    ],
    symbolicConnections: new Map([
      [
        'cups-02',
        {
          cardId: 'cups-02',
          originalCardId: 'cups_02',
          visualBridgeVi: 'Hai chiếc cốc ngang tầm gợi nhắc sự tương hỗ rõ ràng từ hai phía.',
          metaphorVi: 'Một mối quan hệ rõ ràng cần cả hai cùng bước về phía nhau.',
          reflectionQuestionsVi: ['Bạn đang cần sự chắc chắn hay sự ấm áp nhất lúc này?'],
        },
      ],
    ]),
    contextualReasoningRules: [
      {
        id: 'RSN-01',
        category: 'card_conflicts',
        title: 'Cups và Swords giằng co',
        guidanceVi: 'Cảm xúc mở lòng nhưng lý trí đang tự giới hạn vì sợ câu trả lời không như ý.',
        triggers: ['map mo'],
        counterEvidence: [],
        sourceFile: 'reasoning/card_conflicts.json',
      },
    ],
    narrativeStrategies: [
      {
        id: 'NAR-01',
        category: 'spread',
        title: 'Mạch nối từ thực tế sang ranh giới',
        guidanceVi: 'Nối biểu tượng lá bài trực tiếp với hành động kiểm chứng thực tế.',
        examplesVi: [],
        sourceFile: 'narrative/narrative_arcs.json',
      },
    ],
    relationshipStates: [
      {
        id: 'REL-01',
        stateName: 'Situationship kéo dài',
        descriptionVi: 'Gần gũi nhưng thiếu định danh.',
        behavioralSignals: ['map mo', 'chua xac dinh'],
        guidanceVi: 'Đặt rõ tiêu chí để không tiêu hao năng lượng trong trạng thái lơ lửng.',
      },
    ],
    conversationExamples: [],
    knowledgeGraphEdges: [],
    genZNlpLexicon: { 'map mo': 'situationship khong ro rang' },
  };

  const drawnCards: DrawnCard[] = [
    {
      cardId: 'cups-02',
      orientation: 'upright',
      positionIndex: 0,
      positionLabel: 'Hiện tại',
      revealed: true,
    },
    {
      cardId: 'swords-08',
      orientation: 'upright',
      positionIndex: 1,
      positionLabel: 'Trở ngại',
      revealed: true,
    },
  ];

  // 1. Direct Retriever verification
  const retriever = new HybridKnowledgeRetriever(fixtureStore);
  const ctxPositive = analyzeContextLocal({
    question: 'Tụi mình mập mờ 4 tháng rồi chưa xác định rõ ràng, mình nên hỏi thẳng không?',
  });

  const out = retriever.retrieve({
    drawnCards,
    context: ctxPositive,
    includePsychologyLayers: true,
  });

  // Layer 1 blocked undrawn major-16 and reversed cups-02
  assert.equal(out.candidateCountAfterLayer1, 3); // ent_valid_pair, ent_duplicate_like, ent_wrong_orientation
  assert.equal(out.eligibleCountAfterLayer1, 2); // ent_valid_pair, ent_duplicate_like
  assert.equal(out.usedCorpusIds.includes('ent_undrawn_card_forbidden'), false);
  assert.equal(out.usedCorpusIds.includes('ent_wrong_orientation'), false);
  // Layer 3 ranked multi-card pair highest & Layer 4 deduplicated identical text
  assert.equal(out.usedCorpusIds[0], 'ent_valid_pair');
  assert.equal(out.usedCorpusIds.includes('ent_duplicate_like'), false);
  // Signature selected only matching topic & facts
  assert.equal(out.signatureEligibleCount, 1);
  assert.equal(out.signatureSelected[0].id, 'sig_valid');
  // WOW 6-stage hard-gating blocked unconfirmed detail ("thả tim"/"xem story") and selected confirmed pattern
  assert.equal(out.wowPipeline.indexedPatternsCount, 2);
  assert.equal(out.wowPipeline.candidateCount, 2);
  assert.equal(out.wowPipeline.eligibleAfterContextCount, 1);
  assert.equal(out.wowPipeline.eligibleAfterCounterEvidenceCount, 1);
  assert.equal(out.wowSelected?.id, 'wow_valid_confirmed');
  assert.ok(out.wowPipeline.blockedReasonsSample.some((r) => r.includes('tha tim')));
  // Neon psychological subsystems retrieved cleanly
  assert.equal(out.psychologyRulesSelected[0]?.id, 'PSY-AMBIG-01');
  assert.equal(out.symbolicConnectionsSelected[0]?.cardId, 'cups-02');
  assert.equal(out.relationshipStateSelected?.stateName, 'Situationship kéo dài');

  // 2. End-to-End Orchestrator POSITIVE test (Stages 1 -> 6)
  const positiveRun = await executeReadingPipeline({
    question: 'Tụi mình mập mờ 4 tháng rồi chưa xác định rõ ràng, mình nên hỏi thẳng không?',
    spreadType: 'three',
    drawnCards,
    style: 'gentle',
    providerMode: 'mock',
    model: 'mock-tarot-simulator-v1',
    experimentArm: 'C_full_hybrid',
    safety: SAFE_ASSESSMENT,
    storeOverride: fixtureStore,
  });

  assert.equal(positiveRun.grounding.passed, true);
  assert.equal(positiveRun.hybrid.wowPatternSelectedId, 'wow_valid_confirmed');
  assert.equal(positiveRun.hybrid.wowPatternUsedId, 'wow_valid_confirmed');
  assert.equal(positiveRun.hybrid.wowPipeline?.usedInFinalResponseId, 'wow_valid_confirmed');
  assert.deepEqual(positiveRun.hybrid.psychologySummary?.rulesRetrievedIds, ['PSY-AMBIG-01']);
  assert.deepEqual(positiveRun.hybrid.psychologySummary?.symbolicCardsMatched, ['cups-02']);

  // 3. End-to-End Orchestrator NEGATIVE test (Counter-Evidence blocks WOW activation!)
  const counterEvidenceRun = await executeReadingPipeline({
    question: 'Trước tụi mình có mập mờ nhưng đã chia tay hẳn tháng trước rồi, giờ mình nên tập trung gì?',
    spreadType: 'three',
    drawnCards,
    style: 'direct',
    providerMode: 'mock',
    model: 'mock-tarot-simulator-v1',
    experimentArm: 'C_full_hybrid',
    safety: SAFE_ASSESSMENT,
    storeOverride: fixtureStore,
  });

  assert.equal(counterEvidenceRun.grounding.passed, true);
  assert.equal(counterEvidenceRun.hybrid.wowPatternSelectedId, null);
  assert.equal(counterEvidenceRun.hybrid.wowPatternUsedId, null);
  assert.equal(counterEvidenceRun.hybrid.wowPipeline?.eligibleAfterCounterEvidenceCount, 0);
  assert.ok(
    counterEvidenceRun.hybrid.wowPipeline?.blockedReasonsSample.some((r) =>
      r.includes('counter-evidence')
    )
  );
});

test('Safe ZIP extractor rejects invalid non-ZIP buffers cleanly', () => {
  assert.throws(
    () => extractZipBufferSafely(Buffer.from('not a valid zip file content'), '/tmp/arcana-test-zip'),
    /không phải ZIP hợp lệ/
  );
});
