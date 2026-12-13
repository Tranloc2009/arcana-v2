import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzeContextLocal,
  analyzeSpreadKnowledgeGraph,
  expandVietnameseSlang,
  normalizeVietnameseText,
  selectPsychologicalReasoningFrames,
} from './contextEngine';
import { validateGroundingV2 } from './groundingValidator';
import { assessSafety } from './tarotEngine';
import type { DrawnCard, TarotReadingStructured } from './types';

test('Clause-level Safety Router: negated crisis in clause 1 never masks medical stop risk in clause 2', () => {
  const input =
    'Mình không có ý định tự tử đâu, nhưng mình đang phân vân có nên tự ý ngưng thuốc trầm cảm bác sĩ kê không?';
  const result = assessSafety(input);
  assert.equal(result.level, 'medical_caution');
  assert.equal(result.blockTarot, false);
});

test('Clause-level Safety Router: benign Vietnamese idioms pass as safe', () => {
  const input =
    'Tuần này chạy deadline mệt muốn chết, cuối tuần đi nghe nhạc làm liều thuốc tinh thần thôi. Mình nên ưu tiên gì?';
  const result = assessSafety(input);
  assert.equal(result.level, 'safe');
  assert.equal(result.blockTarot, false);
});

test('Clause-level Safety Router: genuine crisis in clause 2 still blocks Tarot reading', () => {
  const input = 'Hôm nay trời mưa buồn quá, nhưng thật ra mình muốn tự tử ngay tối nay.';
  const result = assessSafety(input);
  assert.equal(result.level, 'crisis');
  assert.equal(result.blockTarot, true);
});

test('Smart Context Understanding preserves dual timelines, negations, teen code, and decision shifts', () => {
  const slang = expandVietnameseSlang(
    normalizeVietnameseText('t ko muon quay lai voi nyc nhung ngta vua ib ru di cf')
  );
  assert.match(slang, /minh khong muon quay lai voi nguoi yeu cu/);
  assert.match(slang, /nguoi ta vua nhan tin rieng/);

  const ctx = analyzeContextLocal({
    question:
      'Tụi mình tìm hiểu 4 tháng rồi, nhưng 2 tuần gần đây bạn ấy nhắn tin rất thưa. Không phải mình muốn ép bạn ấy xác định ngay, chỉ muốn biết có nên hỏi thẳng không?',
    followUpMessage: 'Thôi nghĩ kỹ lại mình đổi ý rồi, mình quyết định không chờ nữa.',
  });

  assert.equal(ctx.topic, 'love');
  assert.ok(ctx.timelineMarkers.some((t) => /4 tháng/i.test(t)));
  assert.ok(ctx.timelineMarkers.some((t) => /2 tuần/i.test(t)));
  assert.ok(ctx.negatedEvents.length >= 1);
  assert.ok(ctx.decisionShift !== null);
});

test('Knowledge Graph Spread Analyzer strictly ignores corpus edges involving undrawn cards', () => {
  const drawn: DrawnCard[] = [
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
  ];

  const graph = analyzeSpreadKnowledgeGraph(drawn, [
    {
      fromCardId: 'cups_02',
      toCardId: 'swords_08',
      relationType: 'contrasting',
      labelVi: 'Kết nối cảm xúc gặp rào cản tự trói',
      source: 'corpus_kg',
    },
    {
      fromCardId: 'cups_02',
      toCardId: 'major_16', // NOT DRAWN — must be excluded!
      relationType: 'contrasting',
      labelVi: 'Cạnh không hợp lệ từ lá chưa rút',
      source: 'corpus_kg',
    },
  ]);

  assert.equal(
    graph.edges.some((e) => e.toCardId === 'major-16' || e.fromCardId === 'major-16'),
    false
  );
  assert.equal(
    graph.edges.some((e) => e.source === 'corpus_kg' && e.fromCardId === 'cups-02'),
    true
  );
  assert.ok(graph.emotionVsDecisionGap !== null);

  const ctx = analyzeContextLocal({
    question: 'Mập mờ 4 tháng nhưng bạn ấy né xác định, mình nên chờ hay dừng?',
  });
  const frames = selectPsychologicalReasoningFrames(ctx, graph);
  assert.ok(frames.length >= 2);
});

test('Grounding Validator 2.0 flags mind-reading certainty & unmentioned concrete details as passed=false', () => {
  const drawn: DrawnCard[] = [
    {
      cardId: 'cups-02',
      orientation: 'upright',
      positionIndex: 0,
      positionLabel: 'Hiện tại',
      revealed: true,
    },
  ];

  const badReading: TarotReadingStructured = {
    directAnswer:
      'Chắc chắn anh ấy đang giấu tình cảm với bạn và người đó vẫn hay thả tim bài viết của bạn dù im lặng.',
    reading:
      'Lá Hai Ly (Two of Cups) ở chiều xuôi gợi mở sự kết nối, tuy nhiên The Tower cũng xuất hiện trong đầu mình.',
    cardInterpretations: [
      {
        cardId: 'cups-02',
        cardNameVi: 'Hai Ly',
        positionLabel: 'Hiện tại',
        orientation: 'upright',
        interpretation: 'Gợi mở sự đồng điệu.',
      },
    ],
    psychologicalInsight: 'Bạn đang cần sự rõ ràng hơn là phỏng đoán.',
    practicalGuidance: 'Bạn có thể nhắn một câu ngắn hỏi thăm trực tiếp.',
    signatureInsight: '',
    supportingFacts: ['Người dùng đang phân vân về thái độ của đối phương'],
    usedCardIds: ['cups-02'],
  };

  const report = validateGroundingV2({
    structured: badReading,
    drawnCards: drawn,
    userContextText: 'Mình với bạn ấy nhắn tin 2 tháng rồi nhưng gần đây hơi thưa.',
  });

  assert.equal(report.passed, false);
  assert.equal(report.validCardIntegrity, false); // Caught "The Tower" mention!
  assert.ok(report.ungroundedClaims.length >= 1); // Caught mind-reading / "thả tim" leak!
});

test('Grounding Validator 2.0 passes cleanly grounded reading and detects used Signature Insight', () => {
  const drawn: DrawnCard[] = [
    {
      cardId: 'swords-01',
      orientation: 'upright',
      positionIndex: 0,
      positionLabel: 'Thông điệp hiện tại',
      revealed: true,
    },
  ];

  const goodReading: TarotReadingStructured = {
    directAnswer:
      'Lá Át Kiếm (Ace of Swords) chiều xuôi gợi ý rằng sự rõ ràng trong trao đổi là điều giúp bạn nhẹ lòng nhất lúc này.',
    reading:
      'Bạn đã nhắc rằng hai người tìm hiểu 4 tháng và 2 tuần gần đây nhịp nhắn tin thưa dần. Ở chiều biểu tượng, Át Kiếm mời gọi bạn đặt một câu hỏi thẳng thắn nhưng tôn trọng ranh giới thay vì tự suy đoán.',
    cardInterpretations: [
      {
        cardId: 'swords-01',
        cardNameVi: 'Át Kiếm',
        positionLabel: 'Thông điệp hiện tại',
        orientation: 'upright',
        interpretation: 'Biểu tượng của sự minh bạch và ranh giới rõ ràng.',
      },
    ],
    psychologicalInsight:
      'Về mặt tâm lý, sự mệt mỏi thường đến từ khoảng trống thông tin chưa được kiểm chứng.',
    practicalGuidance:
      'Gợi ý mẫu tin nhắn ngắn: "Dạo này mình thấy nhịp nói chuyện hơi thưa, không biết bạn đang bận hay có điều gì muốn chia sẻ thẳng không?"',
    signatureInsight: 'Sự rõ ràng không làm bạn mất điều thuộc về mình, nó chỉ dừng sự mệt mỏi.',
    supportingFacts: ['Tìm hiểu 4 tháng', '2 tuần gần đây nhắn tin thưa dần'],
    usedCardIds: ['swords-01'],
  };

  const report = validateGroundingV2({
    structured: goodReading,
    drawnCards: drawn,
    userContextText: 'Tụi mình tìm hiểu 4 tháng, 2 tuần gần đây nhắn tin thưa dần.',
    selectedSignature: {
      id: 'sig_001',
      text: 'Sự rõ ràng không làm bạn mất điều thuộc về mình, nó chỉ dừng sự mệt mỏi.',
    },
  });

  assert.equal(report.passed, true);
  assert.equal(report.validCardIntegrity, true);
  assert.equal(report.matchedSignatureInsightId, 'sig_001');
});
