import assert from 'node:assert/strict';
import test from 'node:test';
import {
  countUnicodeChars,
  MAX_QUESTION_LENGTH,
  normalizeUnicodeInput,
  validateFollowUpInput,
  validateQuestionInput,
} from './inputLimits';
import { analyzeIntent4, classifyRelationshipEntityState } from './intentRouter4';
import { buildMasterReadingPrompt4 } from './promptRegistry4';
import {
  detectResponseTruncation,
  parseMarkdownOrJsonToStructured4,
  verifyResponseCardIntegrity,
} from './readingResponse4';
import { analyzeContextLocal, analyzeSpreadKnowledgeGraph } from './contextEngine';
import { validateAndSanitizeReading } from './tarotEngine';
import { buildTarotExpertSynthesis } from './tarotExpertKnowledge';
import type { DrawnCard } from './types';

const SAMPLE_CARDS: DrawnCard[] = [
  {
    cardId: 'wands-14',
    orientation: 'upright',
    positionIndex: 0,
    positionLabel: 'Quá khứ',
    revealed: true,
  },
  {
    cardId: 'cups-12',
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

function makeVietnameseSentenceOfExactLength(targetLen: number): string {
  const unit = 'Mình đang tìm hiểu một người mới quen gần đây và muốn hiểu rõ tín hiệu thực tế. ';
  let built = '';
  while (Array.from(built).length < targetLen) {
    built += unit;
  }
  const exact = Array.from(built).slice(0, targetLen).join('');
  // Ensure no leading/trailing spaces so .trim() keeps exact targetLen
  return exact.replace(/^\s/, 'M').replace(/\s$/, '!');
}

test('P0 Input Truncation: validates exact lengths 399, 400, 401, 1000, 2499, 2500 (valid) and 2501 (rejected without silent truncation)', () => {
  assert.equal(MAX_QUESTION_LENGTH, 2500);

  for (const len of [399, 400, 401, 1000, 2499, 2500]) {
    const q = makeVietnameseSentenceOfExactLength(len);
    assert.equal(countUnicodeChars(q), len, `Expected exact length ${len}`);
    const check = validateQuestionInput(q);
    assert.equal(check.valid, true, `Length ${len} must be valid`);
    assert.equal(check.length, len);
    assert.equal(check.normalized, q.normalize('NFC'), `Length ${len} must NOT be truncated`);

    // Verify full question reaches Intent Router and Prompt Builder untouched
    const intent = analyzeIntent4({ question: check.normalized, drawnCards: SAMPLE_CARDS });
    const ctx = analyzeContextLocal({ question: check.normalized });
    const graph = analyzeSpreadKnowledgeGraph(SAMPLE_CARDS, []);
    const expert = buildTarotExpertSynthesis(SAMPLE_CARDS, intent);
    const prompt = buildMasterReadingPrompt4({
      question: check.normalized,
      spreadType: 'three',
      drawnCards: SAMPLE_CARDS,
      style: 'gentle',
      intent,
      context: ctx,
      graph,
      tarotExpert: expert,
      corpusPassages: [],
      psychFrames: [],
      signatureExcerpts: [],
    });
    assert.ok(
      prompt.includes(check.normalized),
      `Full ${len}-char question must be forwarded verbatim into prompt builder`
    );
  }

  // 2,501 characters must fail explicitly without silently chopping
  const over = makeVietnameseSentenceOfExactLength(2501);
  const checkOver = validateQuestionInput(over);
  assert.equal(checkOver.valid, false);
  assert.equal(checkOver.errorCode, 'TOO_LONG');
  assert.equal(checkOver.length, 2501);
  assert.equal(checkOver.overflow, 1);
  assert.equal(Array.from(checkOver.normalized).length, 2501);

  // Follow-up sync (up to 2,500 chars)
  assert.equal(validateFollowUpInput(makeVietnameseSentenceOfExactLength(2500)).valid, true);
  assert.equal(validateFollowUpInput(makeVietnameseSentenceOfExactLength(2501)).valid, false);
});

test('P0 Input Unicode: NFD Vietnamese diacritics normalize cleanly to NFC without losing characters', () => {
  const nfc = 'Người yêu tương lai của mình có thực sự hợp với nhịp sống hiện tại không?';
  const nfd = nfc.normalize('NFD');
  assert.notEqual(nfc.length, nfd.length);
  assert.equal(normalizeUnicodeInput(nfd), nfc);
  assert.equal(countUnicodeChars(nfd), countUnicodeChars(nfc));
  const check = validateQuestionInput(nfd);
  assert.equal(check.valid, true);
  assert.equal(check.normalized, nfc);
});

test('P0 Intent Misclassification: distinguishes all 8 relationship states and never lets bare "người mới" hijack future_partner', () => {
  const cases: Array<{
    label: string;
    question: string;
    expectedIntent: string;
    expectedState: string;
    expectNeverEx?: boolean;
  }> = [
    {
      label: '1. Người yêu tương lai chưa xuất hiện',
      question:
        'Trước đây mình từng thích đơn phương một bạn nhưng đã dừng theo đuổi. Bây giờ mình tò mò người yêu tương lai của mình là người thế nào?',
      expectedIntent: 'future_partner',
      expectedState: 'unmet_future_partner',
      expectNeverEx: true,
    },
    {
      label: '2. Người mới đã xuất hiện',
      question:
        'Mình vừa gặp một người mới ở công ty và đang rất có cảm tình với người mới này, tụi mình có duyên tiến xa không?',
      expectedIntent: 'crush_love',
      expectedState: 'new_person_present',
    },
    {
      label: '3. Người mới đang trò chuyện',
      question:
        'Dạo này tui đang nhắn tin và nói chuyện mỗi tối với một người mới quen, người mới này có thật lòng không?',
      expectedIntent: 'crush_love',
      expectedState: 'new_person_talking',
    },
    {
      label: '4. Người đang tìm hiểu / chưa chính thức',
      question:
        'Mình và một người mới đang tìm hiểu nhau được 1 tháng nhưng vẫn hơi mập mờ chưa chính thức yêu, chuyện này sẽ đi đến đâu?',
      expectedIntent: 'crush_love',
      expectedState: 'getting_to_know',
      expectNeverEx: true,
    },
    {
      label: '5. Crush hiện tại',
      question:
        'Tui đang thích thầm crush cùng lớp, bạn ấy thỉnh thoảng hay bật đèn xanh nhưng không rõ có thích tui thật không?',
      expectedIntent: 'crush_love',
      expectedState: 'current_crush',
      expectNeverEx: true,
    },
    {
      label: '6. Người từng thích nhưng chưa chính thức yêu',
      question:
        'Mình từng thích một người nhưng chưa chính thức yêu nhau bao giờ, giờ tự dưng nhớ lại thì có nên nhắn tin không?',
      expectedIntent: 'crush_love',
      expectedState: 'past_unrequited_crush',
      expectNeverEx: true,
    },
    {
      label: '7. Người yêu cũ thực sự',
      question:
        'Mình và người yêu cũ đã chia tay 5 tháng sau 2 năm chính thức yêu nhau, liệu còn cơ hội quay lại không?',
      expectedIntent: 'ex_partner',
      expectedState: 'actual_ex_partner',
      expectNeverEx: false,
    },
    {
      label: '8. Người yêu hiện tại',
      question:
        'Mình và bạn trai hiện tại yêu nhau được 1 năm nhưng gần đây hay lệch nhịp giao tiếp, tụi mình nên điều chỉnh gì?',
      expectedIntent: 'current_love',
      expectedState: 'current_partner',
    },
    {
      label: '9. Người yêu cũ có người mới (KHÔNG phải future_partner)',
      question:
        'Người yêu cũ của mình vừa có người mới rồi, mình thấy hụt hẫng quá, trải bài khuyên mình bước qua thế nào?',
      expectedIntent: 'ex_partner',
      expectedState: 'actual_ex_partner',
    },
    {
      label: '10. Phủ định người yêu cũ, hỏi về người mới đang nhắn tin',
      question:
        'Mình không muốn quay lại với người yêu cũ nữa. Hiện tại mình đang nhắn tin với một người mới quen và muốn biết hai đứa có hợp tìm hiểu không?',
      expectedIntent: 'crush_love',
      expectedState: 'new_person_talking',
    },
  ];

  for (const tc of cases) {
    const intent = analyzeIntent4({ question: tc.question, drawnCards: SAMPLE_CARDS });
    assert.equal(
      intent.primaryIntent,
      tc.expectedIntent,
      `[${tc.label}] expected intent=${tc.expectedIntent}, got ${intent.primaryIntent} (state=${intent.relationshipState})`
    );
    assert.equal(
      intent.relationshipState,
      tc.expectedState,
      `[${tc.label}] expected state=${tc.expectedState}, got ${intent.relationshipState}`
    );
    if (tc.expectNeverEx !== undefined) {
      assert.equal(
        intent.neverLabelAsExPartner,
        tc.expectNeverEx,
        `[${tc.label}] expected neverLabelAsExPartner=${tc.expectNeverEx}`
      );
    }
  }

  // Verify teen code & Southern colloquialisms
  const teen = classifyRelationshipEntityState(
    'tui ko muon qlai vs nyc nua, gio dang nt vs 1 ng moi quen, b ay co qtam tui that ko?',
    'tui ko muon qlai vs nyc nua, gio dang nt vs 1 ng moi quen, b ay co qtam tui that ko?'
  );
  assert.equal(teen.state, 'new_person_talking');
});

test('P0 Response Integrity: catches truncation, parser errors, duplicate headings, wrong card/orientation/position', () => {
  // 1. Truncated outputs must NEVER report isComplete=true
  assert.equal(detectResponseTruncation('Một đoạn văn hoàn chỉnh kết thúc bằng dấu chấm.', 'length').isComplete, false);
  assert.equal(detectResponseTruncation('Một đoạn văn bình thường.', 'content_filter').isComplete, false);
  assert.equal(detectResponseTruncation('{"directAnswer": "bị cắt dở giữa chừng', 'stop').isComplete, false);
  assert.equal(
    detectResponseTruncation('## Tổng quan\nNội dung đủ dài để kiểm tra độ hoàn chỉnh của phản hồi.\n## Gợi ý thực tế', 'stop').isComplete,
    false
  );
  assert.equal(
    detectResponseTruncation('Quá ngắn.', 'stop').isComplete,
    false
  );

  // 2. Card / orientation / position integrity verification
  const badProse =
    '## Tổng quan\nLá The Tower xuất hiện rõ rệt cùng với King of Wands (Ngược) cho thấy thay đổi mạnh.\n## Điểm sáng cốt lõi\nHãy bình tĩnh quan sát từng tín hiệu thực tế trước khi chốt quyết định.';
  const integrityIssues = verifyResponseCardIntegrity({
    rawText: badProse,
    drawnCards: SAMPLE_CARDS,
    cardInterpretations: [
      {
        cardId: 'wands-14',
        cardNameVi: 'King of Wands',
        positionLabel: 'Sai vị trí',
        orientation: 'reversed',
        interpretation: 'Sai chiều và vị trí.',
      },
    ],
  });
  assert.ok(
    integrityIssues.some((i) => i.includes('The Tower')),
    'Must detect undrawn card name in prose'
  );
  assert.ok(
    integrityIssues.some((i) => i.includes('Sai chiều')),
    'Must detect wrong orientation attributed to King of Wands'
  );
  assert.ok(
    integrityIssues.some((i) => i.includes('Sai vị trí')),
    'Must detect wrong spread position'
  );

  // 3. Duplicate custom heading & broken ** markdown are collapsed cleanly so each content renders once
  const dupRaw = `## Tổng quan
Bức tranh hiện tại cho thấy sự hào hứng cần đi kèm quan sát chậm rãi qua King of Wands (Xuôi) và The Star (Xuôi).

## Điểm cần quan sát
- **Nhịp tương tác:** Đừng vội đồng nhất sự thú vị lúc mới quen với cam kết dài lâu.
- **Nhịp tương tác:** Đừng vội đồng nhất sự thú vị lúc mới quen với cam kết dài lâu.

## Điểm cần quan sát
- **Ranh giới rõ ràng:** Quan sát cách đối phương giữ lời hứa qua nhiều tuần liên tiếp.

## Điểm sáng cốt lõi
**Sự rõ ràng bền vững luôn đến từ hành động đều đặn chứ không chỉ lời nhắn ngọt ngào.`;

  const parsed = parseMarkdownOrJsonToStructured4({
    rawContent: dupRaw,
    drawnCards: SAMPLE_CARDS,
    question: 'Người mới mình đang nhắn tin có nghiêm túc không?',
    finishReason: 'stop',
    tokenUsage: { inputTokens: 820, outputTokens: 210, totalTokens: 1030, usageReportedByApi: true },
  });

  assert.ok(parsed.v4);
  const matchingHeadings = parsed.v4.sections.filter((s) => s.title === 'Điểm cần quan sát');
  assert.equal(matchingHeadings.length, 1, 'Duplicate heading must be merged and rendered once');
  assert.equal(matchingHeadings[0].items.length, 2, 'Duplicate bullet must be removed');
  assert.equal(parsed.v4.markdownValid, true, 'Broken orphan ** must be cleaned');
  assert.equal(parsed.v4.completeness.tokenUsage?.totalTokens, 1030);

  // 4. validateAndSanitizeReading catches position & card-name drift and preserves completeness=false
  const truncatedParsed = parseMarkdownOrJsonToStructured4({
    rawContent: '## Tổng quan\nNội dung đang viết dở dang và',
    drawnCards: SAMPLE_CARDS,
    question: 'Câu hỏi kiểm tra cắt ngắn',
    finishReason: 'length',
  });
  const { sanitized, report } = validateAndSanitizeReading(
    {
      ...truncatedParsed,
      cardInterpretations: [
        {
          cardId: 'wands-14',
          cardNameVi: 'Wrong Name',
          positionLabel: 'Vị trí sai',
          orientation: 'reversed',
          interpretation: 'Test',
        },
      ],
    },
    SAMPLE_CARDS
  );
  assert.equal(sanitized.v4?.completeness.isComplete, false, 'Must NEVER flip incomplete reading to complete');
  assert.ok(report.issues.some((x) => x.includes('chuẩn hóa vị trí')));
  assert.ok(report.issues.some((x) => x.includes('chuẩn hóa tên lá bài')));

  // 5. Offline multi-paragraph prose promotes 1 Golden Insight without duplicating body, and 1-card follow-up never self-compares
  const offlineProse = [
    'Trải bài ba lá cho thấy nhịp chậm rãi ở hiện tại khi bạn đang cân bằng giữa kỳ vọng và sự thận trọng.',
    'Lá Vua Gậy cho thấy động lực chủ động rõ ràng, trong khi Hai Ly nhắc về sự tương hỗ tự nhiên giữa hai phía.',
    'Ngôi Sao ở vị trí hướng tới mở ra khoảng lặng hồi phục để bạn quan sát sự nhất quán thay vì vội vàng kết luận.',
    'Điều đáng quan sát lúc này không phải tốc độ trả lời tin nhắn, mà là cảm giác bình yên khi hai bạn trò chuyện thật lòng.',
  ].join('\n\n');
  const offlineParsed = parseMarkdownOrJsonToStructured4({
    rawContent: offlineProse,
    drawnCards: SAMPLE_CARDS,
    question: 'Mình nên quan sát điều gì với người mới quen?',
  });
  assert.equal(offlineParsed.v4?.goldenInsights.length, 1, 'Offline 3-card reading should promote 1 Golden Insight');
  assert.ok(
    !offlineParsed.v4?.overview.includes('Điều đáng quan sát lúc này'),
    'Promoted Golden Insight must NOT remain duplicated inside overview'
  );

  const singleCardParsed = parseMarkdownOrJsonToStructured4({
    rawContent: 'Lá Vua Gậy cho thấy nguồn năng lượng chủ động và rõ ràng trong tuần này.',
    drawnCards: [SAMPLE_CARDS[0]],
    question: 'Hôm nay mình nên tập trung vào điều gì?',
  });
  assert.ok(
    !(singleCardParsed.v4?.followUpSuggestions ?? []).some((s) => /giữa\s+(.+)\s+và\s+\1/i.test(s)),
    '1-card reading must NEVER suggest comparing the same card to itself'
  );
});
