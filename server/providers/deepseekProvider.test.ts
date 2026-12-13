import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { assessSafety } from '../../src/shared/tarotEngine';
import type { DrawnCard } from '../../src/shared/types';
import {
  CkeyConfigStore,
  DEFAULT_CKEY_BASE_URL,
  DEFAULT_CKEY_MODEL,
  validateSafeBaseUrl,
} from './ckeyConfigStore';
import {
  classifyUpstreamHttpError,
  DeepSeekProviderError,
  DeepSeekTarotProvider,
  extractOpenAIChatCompletion,
  parseDeepSeekTarotContent,
  verifyDeepSeekConnection,
  type FetchLike,
} from './deepseekProvider';
import { executeReadingPipeline } from './hybridOrchestrator';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function makeJsonResponse(status: number, body: unknown): Response {
  const payload = typeof body === 'string' ? body : JSON.stringify(body);
  return new Response(payload, {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const TEST_CARDS: DrawnCard[] = [
  {
    cardId: 'major-02',
    orientation: 'upright',
    positionIndex: 0,
    positionLabel: 'Quá khứ',
    revealed: true,
  },
  {
    cardId: 'cups-02',
    orientation: 'reversed',
    positionIndex: 1,
    positionLabel: 'Hiện tại',
    revealed: true,
  },
  {
    cardId: 'swords-02',
    orientation: 'upright',
    positionIndex: 2,
    positionLabel: 'Hướng phía trước',
    revealed: true,
  },
];

const VALID_NATURAL_PROSE = `Trả lời trực diện:
Khoảng lặng hiện tại khiến bạn dễ dao động, nhưng trải bài cho thấy điều cần nhất lúc này là giữ sự tỉnh táo và quan sát thay vì vội kết luận.

Luận giải trải bài:
Ở vị trí Quá khứ, Nữ Tu Sĩ Tối Cao (xuôi) cho thấy sự nhạy cảm và những cảm nhận giữ kín từ trước. Sang Hiện tại, Hai Cốc ngược phản ánh nhịp kết nối đang lệch pha, cần đối thoại rõ ràng thay vì đoán ý. Hướng phía trước với Hai Kiếm xuôi nhấn mạnh trạng thái đang cân nhắc và cần thêm thông tin thực tế trước khi quyết định.

Góc nhìn tâm lý:
Khi thiếu phản hồi rõ ràng, tâm trí thường có xu hướng tự lấp đầy khoảng trống bằng suy đoán; việc tách riêng cảm xúc mong đợi và dữ kiện đang có sẽ giúp bạn nhẹ lòng hơn.

Gợi ý thực tế:
Bạn có thể chọn một khung thời gian cụ thể để trò chuyện thẳng thắn về kỳ vọng của hai người, đồng thời giữ nhịp sinh hoạt riêng ổn định.

Điểm chạm sâu sắc:
Sự rõ ràng luôn bắt đầu từ một câu hỏi chân thành thay vì những giả định thầm lặng.`;

test('validateSafeBaseUrl enforces HTTPS + host allowlist and blocks SSRF/private targets', () => {
  const ok = validateSafeBaseUrl('https://api.xah.io/v1/');
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.normalized, 'https://api.xah.io/v1');

  for (const bad of [
    'http://api.xah.io/v1',
    'https://localhost:3000/v1',
    'https://127.0.0.1/v1',
    'https://169.254.169.254/latest/meta-data',
    'https://192.168.1.10/v1',
    'https://evil.example.com/v1',
    'https://user:pass@api.xah.io/v1',
  ]) {
    const res = validateSafeBaseUrl(bad);
    assert.equal(res.ok, false, `Expected Base URL to be rejected: ${bad}`);
  }
});

test('CkeyConfigStore persists encrypted API key across restarts, enforces Admin Gate and budget limits', () => {
  const dir = makeTempDir('arcana-ckey-store-');
  try {
    const store1 = new CkeyConfigStore(dir);
    assert.equal(store1.getSnapshot().baseUrl, DEFAULT_CKEY_BASE_URL);
    assert.equal(store1.getSnapshot().model, DEFAULT_CKEY_MODEL);
    assert.equal(store1.getSnapshot().apiKeyConfigured, false);

    // Admin Gate: initially unclaimed -> blocked
    const deniedBeforeClaim = store1.checkAdminAccess(null, true);
    assert.equal(deniedBeforeClaim.ok, false);

    // Claim admin passcode
    const claim = store1.claimAdminPasscode('secret-admin-2026');
    assert.equal(claim.ok, true);
    if (!claim.ok) throw new Error('Claim failed');
    assert.equal(store1.verifyAdminToken(claim.token), true);

    // Wrong passcode rejected
    const badUnlock = store1.unlockAdmin('wrong-pass');
    assert.equal(badUnlock.ok, false);

    // Save API key + limits
    const updated = store1.updateConfig({
      apiKey: 'sk-test-ckey-999988887777',
      sessionLimit: 2,
      dailyLimit: 5,
    });
    assert.equal(updated.ok, true);
    if (!updated.ok) throw new Error('Update failed');
    assert.equal(updated.snapshot.apiKeyConfigured, true);
    assert.equal(updated.snapshot.apiKeySource, 'server_secret');
    assert.equal(updated.snapshot.apiKeyMasked, 'sk-••••••7777');

    // Verify encrypted on disk (plaintext key must NEVER appear in file)
    const rawFile = fs.readFileSync(path.join(dir, '.ckey-runtime-state.json'), 'utf8');
    assert.ok(!rawFile.includes('sk-test-ckey-999988887777'));

    // Restart simulation: fresh CkeyConfigStore instance decrypts key & verifies admin hash
    const store2 = new CkeyConfigStore(dir);
    assert.equal(store2.getResolvedApiKey().key, 'sk-test-ckey-999988887777');
    const unlock2 = store2.unlockAdmin('secret-admin-2026');
    assert.equal(unlock2.ok, true);

    // Deduplication & session budget guard
    const slot1 = store2.reservePaidCallSlot('fp-same');
    assert.equal(slot1.ok, true);
    const dupSlot = store2.reservePaidCallSlot('fp-same');
    assert.equal(dupSlot.ok, false);
    if (!dupSlot.ok) assert.equal(dupSlot.code, 'DUPLICATE_IN_FLIGHT');
    store2.releasePaidCallSlot('fp-same');

    store2.recordSuccess({
      inputTokens: 10,
      outputTokens: 5,
      totalTokens: 15,
      usageReported: true,
      latencyMs: 120,
      verified: true,
    });
    store2.recordSuccess({
      inputTokens: 10,
      outputTokens: 5,
      totalTokens: 15,
      usageReported: true,
      latencyMs: 120,
      verified: true,
    });

    const overSession = store2.reservePaidCallSlot('fp-third');
    assert.equal(overSession.ok, false);
    if (!overSession.ok) assert.equal(overSession.code, 'SESSION_LIMIT_REACHED');

    // Clear API key
    const cleared = store2.clearApiKey();
    assert.equal(cleared.apiKeyConfigured, false);
    assert.equal(store2.getResolvedApiKey().key, null);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('extractOpenAIChatCompletion reads ONLY choices[0].message.content and NEVER mistakes reasoning_content', () => {
  // 1. reasoning_content only, empty content -> must throw EMPTY_CONTENT_REASONING_ONLY
  assert.throws(
    () =>
      extractOpenAIChatCompletion(
        {
          model: 'deepseek-v4.1-flash',
          choices: [
            {
              message: {
                role: 'assistant',
                content: '',
                reasoning_content: 'Internal chain of thought should never be shown...',
              },
            },
          ],
        },
        'deepseek-v4.1-flash'
      ),
    (err: unknown) =>
      err instanceof DeepSeekProviderError &&
      err.category === 'parser_error' &&
      err.code === 'EMPTY_CONTENT_REASONING_ONLY'
  );

  // 2. Both reasoning_content and content present -> returns ONLY content + real usage tokens
  const extracted = extractOpenAIChatCompletion(
    {
      model: 'deepseek-v4.1-flash',
      choices: [
        {
          message: {
            role: 'assistant',
            content: 'OK',
            reasoning_content: 'Secret internal reasoning',
          },
          finish_reason: 'stop',
        },
      ],
      usage: { prompt_tokens: 14, completion_tokens: 2, total_tokens: 16 },
    },
    'deepseek-v4.1-flash'
  );
  assert.equal(extracted.content, 'OK');
  assert.equal(extracted.reasoningContentPresent, true);
  assert.equal(extracted.inputTokens, 14);
  assert.equal(extracted.outputTokens, 2);
  assert.equal(extracted.totalTokens, 16);
  assert.equal(extracted.usageReported, true);
});

test('Error classification cleanly handles all required HTTP, balance, timeout, empty, and format errors', async () => {
  const httpCases: Array<{ status: number; body: unknown; expectedCode: string }> = [
    { status: 400, body: { error: { message: 'Invalid parameter' } }, expectedCode: 'BAD_REQUEST' },
    { status: 401, body: { error: { message: 'Invalid API key' } }, expectedCode: 'UNAUTHORIZED_API_KEY' },
    { status: 402, body: { error: { message: 'Payment required' } }, expectedCode: 'INSUFFICIENT_BALANCE' },
    { status: 403, body: { error: { message: 'Forbidden model' } }, expectedCode: 'FORBIDDEN' },
    { status: 429, body: { error: { message: 'Rate limit exceeded' } }, expectedCode: 'RATE_LIMITED' },
    { status: 500, body: { error: { message: 'Internal error' } }, expectedCode: 'UPSTREAM_SERVER_ERROR' },
    { status: 400, body: { error: { message: 'Insufficient balance on account' } }, expectedCode: 'INSUFFICIENT_BALANCE' },
  ];

  for (const c of httpCases) {
    const err = classifyUpstreamHttpError(c.status, JSON.stringify(c.body));
    assert.equal(err.category, 'api_error');
    assert.equal(err.code, c.expectedCode);
  }

  const dir = makeTempDir('arcana-ckey-errors-');
  try {
    const store = new CkeyConfigStore(dir);
    store.updateConfig({ apiKey: 'sk-mock-error-testing-1234' });

    // Empty body -> parser_error / EMPTY_RESPONSE (0 retries!)
    let calls = 0;
    const emptyFetch: FetchLike = async () => {
      calls += 1;
      return new Response('', { status: 200 });
    };
    const rEmpty = await verifyDeepSeekConnection({ store, fetchFn: emptyFetch });
    assert.equal(rEmpty.verified, false);
    assert.equal(rEmpty.errorCategory, 'parser_error');
    assert.equal(rEmpty.errorCode, 'EMPTY_RESPONSE');
    assert.equal(calls, 1);

    // Invalid JSON -> parser_error / INVALID_RESPONSE_FORMAT (0 retries!)
    calls = 0;
    const badJsonFetch: FetchLike = async () => {
      calls += 1;
      return new Response('<html>502 Bad Gateway</html>', { status: 200 });
    };
    // Wait out fingerprint or use different modelOverride so dedupe doesn't mask the test
    const rBad = await verifyDeepSeekConnection({
      store,
      fetchFn: badJsonFetch,
      modelOverride: 'deepseek-v4.1-flash-badjson',
    });
    assert.equal(rBad.verified, false);
    assert.equal(rBad.errorCategory, 'parser_error');
    assert.equal(rBad.errorCode, 'INVALID_RESPONSE_FORMAT');
    assert.equal(calls, 1);

    // Timeout / AbortError -> api_error / REQUEST_TIMEOUT
    const timeoutFetch: FetchLike = async () => {
      const abortErr = new Error('The operation was aborted');
      abortErr.name = 'AbortError';
      throw abortErr;
    };
    const rTimeout = await verifyDeepSeekConnection({
      store,
      fetchFn: timeoutFetch,
      modelOverride: 'deepseek-v4.1-flash-timeout',
    });
    assert.equal(rTimeout.verified, false);
    assert.equal(rTimeout.errorCategory, 'api_error');
    assert.equal(rTimeout.errorCode, 'REQUEST_TIMEOUT');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('parseDeepSeekTarotContent parses natural Vietnamese prose (NO JSON mode) and optional JSON cleanly', () => {
  const parsed = parseDeepSeekTarotContent(
    VALID_NATURAL_PROSE,
    TEST_CARDS,
    'Mình nên chờ hay hỏi thẳng người ấy?'
  );
  assert.match(parsed.directAnswer, /Khoảng lặng hiện tại/);
  assert.match(parsed.reading, /Nữ Tu Sĩ Tối Cao/);
  assert.match(parsed.psychologicalInsight, /suy đoán/);
  assert.match(parsed.practicalGuidance, /trò chuyện thẳng thắn/);
  assert.match(parsed.signatureInsight, /Sự rõ ràng/);

  const jsonParsed = parseDeepSeekTarotContent(
    JSON.stringify({
      directAnswer: 'Trả lời JSON ngắn.',
      reading: 'Luận giải từ JSON.',
      psychologicalInsight: 'Tâm lý rõ ràng.',
      practicalGuidance: 'Hành động cụ thể.',
      signatureInsight: 'Câu đúc kết.',
    }),
    TEST_CARDS,
    'Câu hỏi test'
  );
  assert.equal(jsonParsed.directAnswer, 'Trả lời JSON ngắn.');
  assert.equal(jsonParsed.reading, 'Luận giải từ JSON.');
});

test('End-to-end mocked DeepSeek Connection, AI Only, Hybrid (strictly 1 call!), and Validator mitigation', async () => {
  const dir = makeTempDir('arcana-ckey-e2e-');
  try {
    const store = new CkeyConfigStore(dir);
    store.updateConfig({
      apiKey: 'sk-mock-e2e-99887766',
      sessionLimit: 10,
      dailyLimit: 20,
    });

    const recordedRequests: Array<{
      url: string;
      auth: string | null;
      body: Record<string, unknown>;
    }> = [];

    const okFetch: FetchLike = async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const headers = new Headers(init?.headers);
      const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      recordedRequests.push({ url, auth: headers.get('Authorization'), body });

      const userMsg = String(
        (body.messages as Array<{ role: string; content: string }>)?.slice(-1)[0]?.content ?? ''
      );
      const replyContent = userMsg.includes('Reply with exactly one word: OK')
        ? 'OK'
        : VALID_NATURAL_PROSE;

      return makeJsonResponse(200, {
        model: 'deepseek-v4.1-flash',
        choices: [{ message: { role: 'assistant', content: replyContent }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 180, completion_tokens: 140, total_tokens: 320 },
      });
    };

    // TEST 1: Connection test
    const ping = await verifyDeepSeekConnection({ store, fetchFn: okFetch });
    assert.equal(ping.verified, true);
    assert.equal(ping.replyPreview, 'OK');
    assert.equal(recordedRequests[0].url, 'https://api.xah.io/v1/chat/completions');
    assert.equal(recordedRequests[0].auth, 'Bearer sk-mock-e2e-99887766');
    assert.equal(recordedRequests[0].body.stream, false);
    assert.equal(recordedRequests[0].body.model, 'deepseek-v4.1-flash');

    const mockProvider = new DeepSeekTarotProvider({ store, fetchFn: okFetch });
    const question = 'Người ấy im lặng mấy ngày nay, mình nên nhắn hỏi thẳng hay chờ thêm?';
    const safety = assessSafety(question);

    // TEST 2: DeepSeek AI Only (0 corpus passages, 1 call)
    const callsBeforeAiOnly = recordedRequests.length;
    const resAiOnly = await executeReadingPipeline({
      question,
      spreadType: 'three',
      drawnCards: TEST_CARDS,
      style: 'gentle',
      providerMode: 'deepseek_ckey',
      model: 'deepseek-v4.1-flash',
      experimentArm: 'A_ai_only',
      hybridDepth: 'deep', // Must still be forced to fast (1 call)!
      safety,
      providerOverride: mockProvider,
    });
    assert.equal(recordedRequests.length - callsBeforeAiOnly, 1);
    assert.equal(resAiOnly.meta.provider, 'deepseek_ckey');
    assert.equal(resAiOnly.meta.apiVerified, true);
    assert.equal(resAiOnly.hybrid.compressedCount, 0);
    assert.equal(resAiOnly.hybrid.apiCallsCount, 1);
    assert.equal(resAiOnly.grounding.passed, true);

    // TEST 3: DeepSeek Hybrid (Corpus 10K + Psychology retrieved locally, strictly 1 API call!)
    const callsBeforeHybrid = recordedRequests.length;
    const resHybrid = await executeReadingPipeline({
      question,
      spreadType: 'three',
      drawnCards: TEST_CARDS,
      style: 'gentle',
      providerMode: 'deepseek_ckey',
      model: 'deepseek-v4.1-flash',
      experimentArm: 'C_full_hybrid',
      hybridDepth: 'deep', // Must STILL be forced to fast (1 call) for paid DeepSeek!
      safety,
      providerOverride: mockProvider,
    });
    assert.equal(recordedRequests.length - callsBeforeHybrid, 1);
    assert.equal(resHybrid.hybrid.hybridDepth, 'fast');
    assert.equal(resHybrid.hybrid.apiCallsCount, 1);
    assert.equal(resHybrid.grounding.passed, true);

    // TEST 4: Local Validator mitigation strips 1 ungrounded mind-reading sentence with 0 paid retries
    let mitigationCalls = 0;
    const mindReadingFetch: FetchLike = async () => {
      mitigationCalls += 1;
      return makeJsonResponse(200, {
        model: 'deepseek-v4.1-flash',
        choices: [
          {
            message: {
              role: 'assistant',
              content: `${VALID_NATURAL_PROSE}\n\nChắc chắn anh ấy vẫn còn yêu bạn rất nhiều và sẽ quay lại ngay.`,
            },
          },
        ],
        usage: { prompt_tokens: 150, completion_tokens: 120, total_tokens: 270 },
      });
    };
    const mitProvider = new DeepSeekTarotProvider({ store, fetchFn: mindReadingFetch });
    const resMitigated = await executeReadingPipeline({
      question: 'Mình phân vân có nên nhắn tin trước sau vài ngày im lặng không?',
      spreadType: 'three',
      drawnCards: TEST_CARDS,
      style: 'gentle',
      providerMode: 'deepseek_ckey',
      model: 'deepseek-v4.1-flash',
      experimentArm: 'A_ai_only',
      safety,
      providerOverride: mitProvider,
    });
    assert.equal(mitigationCalls, 1, 'Validator mitigation must NEVER trigger a paid retry');
    assert.equal(resMitigated.grounding.passed, true);
    assert.ok((resMitigated.grounding.locallyMitigatedCount ?? 0) >= 1);

    // TEST 5: Totally ungrounded / hallucinated card response triggers clean VALIDATOR_REJECTED with 0 retries
    let rejectCalls = 0;
    const hallucinatingFetch: FetchLike = async () => {
      rejectCalls += 1;
      return makeJsonResponse(200, {
        model: 'deepseek-v4.1-flash',
        choices: [
          {
            message: {
              role: 'assistant',
              content:
                'Lá bài The Tower cho thấy chắc chắn anh ấy đang cố tình giấu bạn điều gì đó lớn lắm.',
            },
          },
        ],
      });
    };
    const rejProvider = new DeepSeekTarotProvider({ store, fetchFn: hallucinatingFetch });
    await assert.rejects(
      () =>
        executeReadingPipeline({
          question: 'Mình có nên tiếp tục chờ đợi mối quan hệ này không?',
          spreadType: 'three',
          drawnCards: TEST_CARDS,
          style: 'gentle',
          providerMode: 'deepseek_ckey',
          model: 'deepseek-v4.1-flash',
          experimentArm: 'A_ai_only',
          safety,
          providerOverride: rejProvider,
        }),
      (err: unknown) =>
        err instanceof DeepSeekProviderError &&
        err.category === 'validator_error' &&
        err.code === 'VALIDATOR_REJECTED'
    );
    assert.equal(rejectCalls, 1, 'Validator rejection must NEVER trigger a paid retry');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
