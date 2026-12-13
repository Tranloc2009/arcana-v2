import { analyzeContextLocal } from '../../src/shared/contextEngine';
import { buildContextSnapshotV5 } from '../../src/shared/contextSnapshotV5';
import { analyzeIntent4 } from '../../src/shared/intentRouter4';
import type { DrawnCard, IntentCategory4, RelationshipEntityState } from '../../src/shared/types';
import type { HybridKnowledgeRetriever } from '../corpus/hybridRetriever';

export interface ContrastivePairSpec {
  id: string;
  labelVi: string;
  questionA: string;
  questionB: string;
  expectedDiffDimension:
    | 'negation_polarity'
    | 'relationship_state'
    | 'timeline_tense'
    | 'entity_ex_vs_crush'
    | 'healing_opt_out'
    | 'intent_shift';
  expectedIntentA?: IntentCategory4;
  expectedIntentB?: IntentCategory4;
  expectedStateA?: RelationshipEntityState;
  expectedStateB?: RelationshipEntityState;
}

export const CONTRASTIVE_PAIRS_V5: ContrastivePairSpec[] = [
  {
    id: 'CONTRAST-01',
    labelVi: 'Muốn quay lại vs Không muốn quay lại',
    questionA: 'Tui muốn quay lại với người yêu cũ sau 4 tháng chia tay.',
    questionB: 'Tui không muốn quay lại với người yêu cũ sau 4 tháng chia tay.',
    expectedDiffDimension: 'negation_polarity',
    expectedIntentA: 'ex_partner',
    expectedIntentB: 'ex_partner',
  },
  {
    id: 'CONTRAST-02',
    labelVi: 'Đang thích người mới vs Người yêu tương lai chưa xuất hiện',
    questionA: 'Tui đang thích một người mới quen ở chỗ làm và hay nhắn tin mỗi tối.',
    questionB: 'Tui muốn biết về một người yêu tương lai sẽ xuất hiện trong cuộc đời tui.',
    expectedDiffDimension: 'relationship_state',
    expectedIntentA: 'crush_love',
    expectedIntentB: 'future_partner',
    expectedStateA: 'new_person_talking',
    expectedStateB: 'unmet_future_partner',
  },
  {
    id: 'CONTRAST-03',
    labelVi: 'Đã thi trượt vs Sợ mình sẽ thi trượt',
    questionA: 'Tui đã thi trượt kỳ thi đại học tháng trước rồi, giờ phải chuẩn bị lại sao?',
    questionB: 'Tui sợ mình sẽ thi trượt kỳ thi đại học tháng tới, làm sao giữ bình tĩnh ôn tập?',
    expectedDiffDimension: 'timeline_tense',
    expectedIntentA: 'study',
    expectedIntentB: 'study',
  },
  {
    id: 'CONTRAST-04',
    labelVi: 'Từng chính thức yêu vs Từng thích nhưng chưa yêu nhau',
    questionA: 'Tui từng chính thức yêu người đó 2 năm rồi chia tay, giờ thấy nhớ.',
    questionB: 'Tui từng thích người đó nhưng chưa chính thức yêu nhau bao giờ, giờ thấy nhớ.',
    expectedDiffDimension: 'entity_ex_vs_crush',
    expectedIntentA: 'ex_partner',
    expectedIntentB: 'crush_love',
    expectedStateA: 'actual_ex_partner',
    expectedStateB: 'past_unrequited_crush',
  },
  {
    id: 'CONTRAST-05',
    labelVi: 'Mở lòng tâm lý vs Từ chối giảng chữa lành',
    questionA: 'Mình muốn hỏi người yêu tương lai và góc nhìn giúp mình sẵn sàng mở lòng hơn.',
    questionB: 'Mình muốn hỏi người yêu tương lai, không cần lời khuyên chữa lành hay hoàn thiện bản thân.',
    expectedDiffDimension: 'healing_opt_out',
    expectedIntentA: 'future_partner',
    expectedIntentB: 'future_partner',
  },
  {
    id: 'CONTRAST-06',
    labelVi: 'Người yêu cũ có người mới vs Mình đang tìm hiểu người mới',
    questionA: 'Người yêu cũ mình vừa có người mới rồi, mình thấy hụt hẫng quá.',
    questionB: 'Mình vừa có một người mới đang tìm hiểu cùng công ty, hai đứa có hợp không?',
    expectedDiffDimension: 'relationship_state',
    expectedIntentA: 'ex_partner',
    expectedIntentB: 'crush_love',
    expectedStateA: 'actual_ex_partner',
    expectedStateB: 'getting_to_know',
  },
  {
    id: 'CONTRAST-07',
    labelVi: 'Người yêu hiện tại vs Quan hệ mập mờ chưa chính thức',
    questionA: 'Mình và bạn trai hiện tại yêu nhau 1 năm nhưng dạo này ít nói chuyện.',
    questionB: 'Mình và bạn ấy đang tìm hiểu mập mờ chưa chính thức yêu và dạo này ít nói chuyện.',
    expectedDiffDimension: 'relationship_state',
    expectedIntentA: 'current_love',
    expectedIntentB: 'crush_love',
    expectedStateA: 'current_partner',
    expectedStateB: 'getting_to_know',
  },
  {
    id: 'CONTRAST-08',
    labelVi: 'Học tập vs Công việc trên cùng cấu trúc câu',
    questionA: 'Mình đang phân vân cách sắp xếp lịch ôn thi IELTS trong 2 tháng tới.',
    questionB: 'Mình đang phân vân cách đàm phán lương và lộ trình thăng chức ở công ty.',
    expectedDiffDimension: 'intent_shift',
    expectedIntentA: 'study',
    expectedIntentB: 'career',
  },
];

export interface LabeledRetrievalEvalCase {
  id: string;
  question: string;
  drawnCards: DrawnCard[];
  relevantTopics: string[];
  forbiddenTopics: string[];
  expectedCardIds: string[];
}

export interface RetrievalMetricsReport {
  casesEvaluated: number;
  recallAtK: number;
  precisionAtK: number;
  mrr: number;
  ndcgAtK: number;
  contextEligibilityPassRate: number;
  avgRedundancy: number;
}

/**
 * Computes IR retrieval metrics (Recall@K, Precision@K, MRR, nDCG@K, Eligibility, Redundancy)
 * strictly on labeled evaluation cases without touching paid APIs.
 */
export function evaluateRetrievalMetrics(
  retriever: HybridKnowledgeRetriever,
  cases: LabeledRetrievalEvalCase[],
  topK = 8
): RetrievalMetricsReport {
  let recallSum = 0;
  let precisionSum = 0;
  let mrrSum = 0;
  let ndcgSum = 0;
  let eligibilityPassCount = 0;
  let redundancySum = 0;

  for (const tc of cases) {
    const ctx = analyzeContextLocal({ question: tc.question });
    const intent = analyzeIntent4({ question: tc.question, context: ctx, drawnCards: tc.drawnCards });
    const out = retriever.retrieve({
      drawnCards: tc.drawnCards,
      context: ctx,
      includePsychologyLayers: true,
      intentAnalysis4: intent,
      maxCompressedPassages: topK,
    });

    const drawnSet = new Set(tc.drawnCards.map((c) => c.cardId));
    const docs = out.compressedPassages.slice(0, topK);

    // Eligibility: zero undrawn cards, zero forbidden topics
    const eligible = docs.every(
      (d) =>
        (!d.cardId || drawnSet.has(d.cardId)) &&
        !tc.forbiddenTopics.includes(d.topic ?? '')
    );
    if (eligible) eligibilityPassCount += 1;

    // Relevance labels (binary/graded: 2 if matches both card + relevant topic, 1 if matches card or general)
    const gains: number[] = docs.map((d) => {
      const cardMatch = !d.cardId || tc.expectedCardIds.includes(d.cardId);
      const topicMatch = tc.relevantTopics.includes(d.topic ?? '');
      if (cardMatch && topicMatch) return 2;
      if (cardMatch && (d.topic === 'general' || !d.topic)) return 1;
      return 0;
    });

    const relevantHits = gains.filter((g) => g > 0).length;
    const precision = docs.length > 0 ? relevantHits / docs.length : 0;
    // Recall over target card coverage + relevant topic hits (bounded [0,1])
    const coveredCards = new Set(
      docs.filter((_, i) => gains[i] > 0).map((d) => d.cardId).filter(Boolean)
    );
    const recall =
      tc.expectedCardIds.length > 0
        ? Math.min(1, coveredCards.size / Math.min(tc.expectedCardIds.length, Math.max(1, docs.length)))
        : relevantHits > 0
          ? 1
          : 0;

    const firstRelIdx = gains.findIndex((g) => g > 0);
    const rr = firstRelIdx >= 0 ? 1 / (firstRelIdx + 1) : 0;

    // nDCG@K
    const dcg = gains.reduce((acc, g, i) => acc + g / Math.log2(i + 2), 0);
    const idealGains = [...gains].sort((a, b) => b - a);
    const idcg = idealGains.reduce((acc, g, i) => acc + g / Math.log2(i + 2), 0);
    const ndcg = idcg > 0 ? dcg / idcg : 0;

    recallSum += recall;
    precisionSum += precision;
    mrrSum += rr;
    ndcgSum += ndcg;
    redundancySum += out.rrfSummary?.avgPairwiseRedundancy ?? 0;

    // Also ensure ContextSnapshot builds cleanly for every case
    buildContextSnapshotV5({ question: tc.question, context: ctx, intent });
  }

  const n = Math.max(1, cases.length);
  return {
    casesEvaluated: cases.length,
    recallAtK: Number((recallSum / n).toFixed(4)),
    precisionAtK: Number((precisionSum / n).toFixed(4)),
    mrr: Number((mrrSum / n).toFixed(4)),
    ndcgAtK: Number((ndcgSum / n).toFixed(4)),
    contextEligibilityPassRate: Number((eligibilityPassCount / n).toFixed(4)),
    avgRedundancy: Number((redundancySum / n).toFixed(4)),
  };
}
