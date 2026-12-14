import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { analyzeContextLocal } from '../src/shared/contextEngine';
import { analyzeIntent4 } from '../src/shared/intentRouter4';
import { assessSafety } from '../src/shared/tarotEngine';
import type { DrawnCard, SpreadType } from '../src/shared/types';
import { corpusManager } from '../server/corpus/corpusLoader';
import { HybridKnowledgeRetriever } from '../server/corpus/hybridRetriever';
import { executeReadingPipeline } from '../server/providers/hybridOrchestrator';

interface BenchCase {
  id: string;
  question: string;
  spreadType: SpreadType;
  drawnCards: DrawnCard[];
}

const BENCH_CASES: BenchCase[] = [
  {
    id: 'new_person_3',
    question:
      'Người mới mình đang nhắn tin gần đây rất ấm áp nhưng chưa ngỏ lời, kết nối này có thật lòng không?',
    spreadType: 'three',
    drawnCards: [
      { cardId: 'cups-02', orientation: 'upright', positionIndex: 0, positionLabel: 'Quá khứ', revealed: true },
      { cardId: 'major-06', orientation: 'upright', positionIndex: 1, positionLabel: 'Hiện tại', revealed: true },
      { cardId: 'wands-12', orientation: 'reversed', positionIndex: 2, positionLabel: 'Khả năng phía trước', revealed: true },
    ],
  },
  {
    id: 'future_partner_3',
    question:
      'Mình độc thân đã lâu và muốn khám phá hình mẫu người yêu tương lai sẽ mang năng lượng gì?',
    spreadType: 'three',
    drawnCards: [
      { cardId: 'major-17', orientation: 'upright', positionIndex: 0, positionLabel: 'Giá trị bạn tìm kiếm', revealed: true },
      { cardId: 'cups-13', orientation: 'upright', positionIndex: 1, positionLabel: 'Dấu hiệu nên quan sát', revealed: true },
      { cardId: 'major-19', orientation: 'upright', positionIndex: 2, positionLabel: 'Cách mở lòng', revealed: true },
    ],
  },
  {
    id: 'negation_ex_3',
    question:
      'Mình KHÔNG muốn quay lại với người yêu cũ nữa, chỉ muốn hiểu bài học để đóng lại giai đoạn này.',
    spreadType: 'three',
    drawnCards: [
      { cardId: 'major-13', orientation: 'upright', positionIndex: 0, positionLabel: 'Quá khứ', revealed: true },
      { cardId: 'swords-06', orientation: 'upright', positionIndex: 1, positionLabel: 'Hiện tại', revealed: true },
      { cardId: 'major-21', orientation: 'upright', positionIndex: 2, positionLabel: 'Hướng đi', revealed: true },
    ],
  },
  {
    id: 'career_decision_4',
    question:
      'Mình đang mệt mỏi vì công việc hiện tại quá tải, phân vân giữa ở lại chờ thưởng cuối năm hay nghỉ chuyển ngành.',
    spreadType: 'four_love',
    drawnCards: [
      { cardId: 'wands-10', orientation: 'upright', positionIndex: 0, positionLabel: 'Hiện tại', revealed: true },
      { cardId: 'pentacles-08', orientation: 'upright', positionIndex: 1, positionLabel: 'Nguồn lực', revealed: true },
      { cardId: 'swords-02', orientation: 'reversed', positionIndex: 2, positionLabel: 'Trở ngại', revealed: true },
      { cardId: 'major-07', orientation: 'upright', positionIndex: 3, positionLabel: 'Lời khuyên', revealed: true },
    ],
  },
  {
    id: 'study_1',
    question: 'Kỳ thi đại học sắp tới mình rất lo lắng mất tập trung, cần điều chỉnh cách học thế nào?',
    spreadType: 'one',
    drawnCards: [
      { cardId: 'major-09', orientation: 'upright', positionIndex: 0, positionLabel: 'Trọng tâm', revealed: true },
    ],
  },
  {
    id: 'celtic_10',
    question: 'Toàn cảnh 6 tháng tới về công việc, tài chính và định hướng cá nhân của mình sẽ ra sao?',
    spreadType: 'custom',
    drawnCards: [
      { cardId: 'major-00', orientation: 'upright', positionIndex: 0, positionLabel: 'Hiện tại', revealed: true },
      { cardId: 'major-01', orientation: 'upright', positionIndex: 1, positionLabel: 'Trở ngại', revealed: true },
      { cardId: 'major-02', orientation: 'reversed', positionIndex: 2, positionLabel: 'Gốc rễ', revealed: true },
      { cardId: 'pentacles-01', orientation: 'upright', positionIndex: 3, positionLabel: 'Quá khứ', revealed: true },
      { cardId: 'wands-03', orientation: 'upright', positionIndex: 4, positionLabel: 'Mục tiêu', revealed: true },
      { cardId: 'cups-09', orientation: 'upright', positionIndex: 5, positionLabel: 'Khả năng phía trước', revealed: true },
      { cardId: 'swords-14', orientation: 'upright', positionIndex: 6, positionLabel: 'Bạn', revealed: true },
      { cardId: 'pentacles-03', orientation: 'upright', positionIndex: 7, positionLabel: 'Bối cảnh', revealed: true },
      { cardId: 'major-18', orientation: 'reversed', positionIndex: 8, positionLabel: 'Hy vọng và lo âu', revealed: true },
      { cardId: 'major-10', orientation: 'upright', positionIndex: 9, positionLabel: 'Kết quả tiềm năng', revealed: true },
    ],
  },
  {
    id: 'source_rich_love_3',
    question:
      'Mình và người yêu cũ đã chia tay 3 tháng trước, gần đây họ chủ động nhắn tin lại hỏi thăm nhưng mình vẫn còn lo lắng tổn thương cũ lặp lại.',
    spreadType: 'three',
    drawnCards: [
      { cardId: 'major-00', orientation: 'upright', positionIndex: 0, positionLabel: 'Quá khứ', revealed: true },
      { cardId: 'cups-02', orientation: 'reversed', positionIndex: 1, positionLabel: 'Hiện tại', revealed: true },
      { cardId: 'major-17', orientation: 'upright', positionIndex: 2, positionLabel: 'Khả năng phía trước', revealed: true },
    ],
  },
  {
    id: 'source_general_3',
    question: 'Thông điệp chung dành cho mình trong tuần này là gì?',
    spreadType: 'three',
    drawnCards: [
      { cardId: 'major-00', orientation: 'upright', positionIndex: 0, positionLabel: 'Quá khứ', revealed: true },
      { cardId: 'major-01', orientation: 'upright', positionIndex: 1, positionLabel: 'Hiện tại', revealed: true },
      { cardId: 'major-02', orientation: 'upright', positionIndex: 2, positionLabel: 'Khả năng phía trước', revealed: true },
    ],
  },
];

function memMb() {
  const m = process.memoryUsage();
  return {
    heapUsedMb: Number((m.heapUsed / 1024 / 1024).toFixed(2)),
    heapTotalMb: Number((m.heapTotal / 1024 / 1024).toFixed(2)),
    rssMb: Number((m.rss / 1024 / 1024).toFixed(2)),
    externalMb: Number((m.external / 1024 / 1024).toFixed(2)),
  };
}

async function main() {
  const mode = process.argv[2] ?? 'capture';
  const filePathArg = process.argv[3] ?? '';
  const comparePath = process.argv[4] ?? '';

  let peakRssMb = memMb().rssMb;
  let peakHeapMb = memMb().heapUsedMb;
  const samplePeak = () => {
    const cur = memMb();
    if (cur.rssMb > peakRssMb) peakRssMb = cur.rssMb;
    if (cur.heapUsedMb > peakHeapMb) peakHeapMb = cur.heapUsedMb;
    return cur;
  };

  const tCorpusStart = performance.now();
  const store = corpusManager.getStore();
  const corpusLoadMs = Number((performance.now() - tCorpusStart).toFixed(2));
  const afterCorpus = samplePeak();

  const tIndexStart = performance.now();
  const retriever = new HybridKnowledgeRetriever(store);
  const indexBuildMs = Number((performance.now() - tIndexStart).toFixed(2));
  const afterIndex = samplePeak();

  const fingerprints: Record<string, unknown> = {};
  const latencies: number[] = [];

  for (const c of BENCH_CASES) {
    const context = analyzeContextLocal({ question: c.question });
    const intent4 = analyzeIntent4({ question: c.question, drawnCards: c.drawnCards });
    const t0 = performance.now();
    const out = retriever.retrieve({
      drawnCards: c.drawnCards,
      context,
      includePsychologyLayers: true,
      intentAnalysis4: intent4,
    });
    latencies.push(Number((performance.now() - t0).toFixed(2)));
    samplePeak();

    fingerprints[c.id] = {
      candidateCountAfterLayer1: out.candidateCountAfterLayer1,
      eligibleCountAfterLayer1: out.eligibleCountAfterLayer1,
      retrievedCountAfterLayer2: out.retrievedCountAfterLayer2,
      usedCorpusIds: out.usedCorpusIds,
      passageScores: out.compressedPassages.map((p) => ({ id: p.id, score: p.score })),
      signatureSelectedIds: out.signatureSelected.map((s) => s.id),
      wowSelectedId: out.wowSelected?.id ?? null,
      psychRuleIds: out.psychologyRulesSelected.map((r) => r.id),
      granularityIds: out.emotionalGranularitySelected.map((g) => g.id),
      rrfSummary: out.rrfSummary,
    };
  }

  const sequentialMockMs: number[] = [];
  const parallelBatchesMs: number[] = [];

  if (mode === 'full') {
    for (let i = 0; i < 20; i += 1) {
      const c = BENCH_CASES[i % BENCH_CASES.length];
      const t0 = performance.now();
      await executeReadingPipeline({
        question: c.question,
        spreadType: c.spreadType,
        drawnCards: c.drawnCards,
        style: 'gentle',
        providerMode: 'mock',
        model: 'mock-tarot-simulator-v1',
        intelligenceMode: 'hybrid_ai',
        hybridDepth: 'fast',
        safety: assessSafety(c.question),
      });
      sequentialMockMs.push(Number((performance.now() - t0).toFixed(2)));
      samplePeak();
    }

    for (let group = 0; group < 2; group += 1) {
      const t0 = performance.now();
      await Promise.all(
        [0, 1, 2, 3].map((j) => {
          const c = BENCH_CASES[(group * 4 + j) % BENCH_CASES.length];
          return executeReadingPipeline({
            question: c.question,
            spreadType: c.spreadType,
            drawnCards: c.drawnCards,
            style: 'gentle',
            providerMode: 'mock',
            model: 'mock-tarot-simulator-v1',
            intelligenceMode: 'hybrid_ai',
            hybridDepth: 'fast',
            safety: assessSafety(c.question),
          });
        })
      );
      parallelBatchesMs.push(Number((performance.now() - t0).toFixed(2)));
      samplePeak();
    }
  }

  let afterGc = memMb();
  if (typeof global.gc === 'function') {
    global.gc();
    afterGc = memMb();
  }

  let fingerprintComparison: { identical: boolean; diffs: string[] } | null = null;
  if (comparePath && fs.existsSync(comparePath)) {
    const baseline = JSON.parse(fs.readFileSync(comparePath, 'utf8')) as {
      fingerprints: Record<string, unknown>;
    };
    const diffs: string[] = [];
    for (const c of BENCH_CASES) {
      const beforeJson = JSON.stringify(baseline.fingerprints[c.id]);
      const afterJson = JSON.stringify(fingerprints[c.id]);
      if (beforeJson !== afterJson) {
        diffs.push(`DIFF on ${c.id}: BEFORE=${beforeJson} AFTER=${afterJson}`);
      }
    }
    fingerprintComparison = { identical: diffs.length === 0, diffs };
  }

  const report = {
    mode,
    nodeVersion: process.version,
    corpusEntries: store.entries.length,
    corpusLoadMs,
    indexBuildMs,
    memory: {
      afterCorpus,
      afterIndex,
      afterGc,
      peakHeapMb,
      peakRssMb,
    },
    retrievalLatenciesMs: latencies,
    avgRetrievalLatencyMs: Number(
      (latencies.reduce((a, b) => a + b, 0) / Math.max(latencies.length, 1)).toFixed(2)
    ),
    sequential20AvgMs:
      sequentialMockMs.length > 0
        ? Number((sequentialMockMs.reduce((a, b) => a + b, 0) / sequentialMockMs.length).toFixed(2))
        : null,
    parallel2x4Ms: parallelBatchesMs,
    fingerprintComparison,
    fingerprints,
  };

  if (filePathArg) {
    fs.mkdirSync(path.dirname(filePathArg), { recursive: true });
    fs.writeFileSync(filePathArg, JSON.stringify(report, null, 2), 'utf8');
  }

  console.log(
    JSON.stringify(
      {
        mode: report.mode,
        nodeVersion: report.nodeVersion,
        corpusEntries: report.corpusEntries,
        indexBuildMs: report.indexBuildMs,
        memory: report.memory,
        avgRetrievalLatencyMs: report.avgRetrievalLatencyMs,
        retrievalLatenciesMs: report.retrievalLatenciesMs,
        sequential20AvgMs: report.sequential20AvgMs,
        parallel2x4Ms: report.parallel2x4Ms,
        fingerprintComparison: report.fingerprintComparison,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
