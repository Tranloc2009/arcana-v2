import assert from 'node:assert/strict';
import test from 'node:test';
import { cards as arcanaCards } from '../arcana/cards';
import { TAROT_DECK_MAP } from '../shared/deck';
import {
  arcanaIndexToCardId,
  buildConversationHistoryFromSession,
  buildHonestEngineBadge,
  cardIdToArcanaIndex,
  executeAdaptedReading,
  formatStructuredReadingForArcana,
  mapArcanaDrawToDrawnCards,
  mapArcanaSpreadToSpreadType,
  resolveEffectiveEngineMode,
  type ArcanaSessionLike,
} from './readingEngineAdapter';

const SAMPLE_SESSION: ArcanaSessionLike = {
  id: 'sess-test-1',
  question: 'Mình đang phân vân có nên chuyển việc sang công ty mới tháng sau không?',
  spread: 'Ba lá',
  picked: [
    { id: 0, rev: false }, // The Fool (major-00)
    { id: 36, rev: true }, // Ace of Pentacles (pentacles-01)
    { id: 64, rev: false }, // Ace of Wands (wands-01)
  ],
  roles: ['Quá khứ', 'Hiện tại', 'Khả năng phía trước'],
  messages: [],
  style: 0,
  depth: 1,
  daily: false,
  topic: 'Sự nghiệp',
};

test('all 78 THE ARCANA card indices map 1-to-1 with exact English names and suits in TAROT_DECK_MAP', () => {
  assert.equal(arcanaCards.length, 78);
  const seen = new Set<string>();

  for (let i = 0; i < 78; i += 1) {
    const cardId = arcanaIndexToCardId(i);
    assert.ok(!seen.has(cardId), `Duplicate mapped cardId ${cardId}`);
    seen.add(cardId);

    const roundTrip = cardIdToArcanaIndex(cardId);
    assert.equal(roundTrip, i, `Round-trip mismatch for ${i} -> ${cardId}`);

    const miniCard = TAROT_DECK_MAP[cardId];
    assert.ok(miniCard, `Missing ${cardId} in TAROT_DECK_MAP`);
    assert.equal(
      miniCard.nameEn.toLowerCase(),
      arcanaCards[i].en.toLowerCase(),
      `Card mismatch at index ${i}: expected "${arcanaCards[i].en}", got "${miniCard.nameEn}" (${cardId})`,
    );
  }
});

test('mapArcanaDrawToDrawnCards preserves exact card IDs, orientations, order, and position labels', () => {
  const drawn = mapArcanaDrawToDrawnCards(SAMPLE_SESSION.picked, SAMPLE_SESSION.roles);
  assert.equal(drawn.length, 3);
  assert.deepEqual(
    drawn.map((c) => ({
      cardId: c.cardId,
      orientation: c.orientation,
      positionLabel: c.positionLabel,
    })),
    [
      { cardId: 'major-00', orientation: 'upright', positionLabel: 'Quá khứ' },
      { cardId: 'pentacles-01', orientation: 'reversed', positionLabel: 'Hiện tại' },
      { cardId: 'wands-01', orientation: 'upright', positionLabel: 'Khả năng phía trước' },
    ],
  );
});

test('mapArcanaSpreadToSpreadType routes standard spreads and custom/Celtic Cross spreads accurately', () => {
  assert.equal(mapArcanaSpreadToSpreadType('Một lá', 1), 'one');
  assert.equal(mapArcanaSpreadToSpreadType('Ba lá', 3), 'three');
  assert.equal(mapArcanaSpreadToSpreadType('Tình yêu', 4), 'four_love');
  assert.equal(mapArcanaSpreadToSpreadType('Celtic Cross', 10), 'custom');
  assert.equal(mapArcanaSpreadToSpreadType('Tự do', 2), 'custom');
  assert.equal(mapArcanaSpreadToSpreadType('Ba lá', 4), 'custom'); // + Rút thêm clarifier
});

test('Private Session strictly forces OFFLINE local execution and sends ZERO network requests', async () => {
  const resolved = resolveEffectiveEngineMode('hybrid_ai', true);
  assert.equal(resolved.effectiveMode, 'offline');
  assert.equal(resolved.forcedByPrivacy, true);

  let apiCalled = false;
  let offlineAllowMemory: boolean | undefined;

  const outcome = await executeAdaptedReading(
    {
      session: SAMPLE_SESSION,
      followUpText: '',
      isClarifierUpdate: false,
      privateMode: true,
      engineSettings: {
        engineMode: 'hybrid_ai',
        provider: 'gemini',
        model: 'gemini-4-hydrogen',
        hybridDepth: 'fast',
      },
    },
    {
      runOffline: async ({ allowMemory }) => {
        offlineAllowMemory = allowMemory;
        return { text: 'Nội dung cục bộ ngoại tuyến', used: ['local-1'] };
      },
      callReadingApi: async () => {
        apiCalled = true;
        throw new Error('Network call MUST NEVER happen in Private Session');
      },
      callFollowUpApi: async () => {
        apiCalled = true;
        throw new Error('Network call MUST NEVER happen in Private Session');
      },
    },
  );

  assert.equal(apiCalled, false);
  assert.equal(offlineAllowMemory, false);
  assert.equal(outcome.ok, true);
  if (outcome.ok) {
    assert.equal(outcome.turnMeta.forcedByPrivacy, true);
    assert.equal(outcome.turnMeta.isOffline, true);
    assert.match(buildHonestEngineBadge(outcome.turnMeta), /Riêng tư · Offline/);
  }
});

test('HYBRID_AI and AI_ONLY route to correct experiment arms and preserve Deck Engine cards', async () => {
  const capturedPayloads: Array<{ intelligenceMode?: string; experimentArm?: string; cardIds: string[] }> = [];

  const stubApi = async (payload: Parameters<typeof import('../lib/apiClient').requestTarotReading>[0]) => {
    capturedPayloads.push({
      intelligenceMode: payload.intelligenceMode,
      experimentArm: payload.experimentArm,
      cardIds: payload.drawnCards.map((c) => c.cardId),
    });
    return {
      blockedBySafety: false,
      structured: {
        directAnswer: 'Câu trả lời trực diện.',
        reading: 'Bài giải tổng hợp gắn với Kẻ Khờ, Át Tiền ngược và Át Gậy.',
        cardInterpretations: payload.drawnCards.map((c) => ({
          cardId: c.cardId,
          cardNameVi: TAROT_DECK_MAP[c.cardId].nameVi,
          positionLabel: c.positionLabel,
          orientation: c.orientation,
          interpretation: 'Ý nghĩa gắn hoàn cảnh.',
        })),
        psychologicalInsight: 'Phân biệt hào hứng ban đầu và nền tảng thực tế.',
        practicalGuidance: 'Đối chiếu đãi ngộ và lộ trình thử việc trước khi chốt.',
        signatureInsight: 'Cơ hội mới sáng nhất khi đứng trên nền đất vững.',
        supportingFacts: ['Đang cân nhắc chuyển việc tháng sau'],
        usedCardIds: payload.drawnCards.map((c) => c.cardId),
      },
      meta: {
        provider: 'mock' as const,
        isMock: true,
        model: 'mock-tarot-reader-v1',
        style: payload.style,
        retrievalMode: payload.retrievalMode ?? 'ai_only',
        intelligenceMode: payload.intelligenceMode,
        experimentArm: payload.experimentArm,
        apiVerified: false,
        inputTokens: 0,
        outputTokens: 0,
        responseTimeMs: 12,
        validation: { valid: true, issues: [], strippedUnauthorizedIds: [] },
      },
      telemetry: {
        provider: 'mock' as const,
        model: 'mock-tarot-reader-v1',
        connectionStatus: 'MOCK_READY' as const,
        apiVerified: false,
        apiKeyConfigured: false,
        requestCount: 1,
        inputTokens: 0,
        outputTokens: 0,
        responseTimeMs: 12,
        errorStatus: null,
        availableModels: [],
        lastUpdatedAt: new Date().toISOString(),
      },
    };
  };

  for (const mode of ['ai_only', 'hybrid_ai'] as const) {
    const res = await executeAdaptedReading(
      {
        session: SAMPLE_SESSION,
        followUpText: '',
        isClarifierUpdate: false,
        privateMode: false,
        engineSettings: {
          engineMode: mode,
          provider: 'mock',
          model: 'gemini-4-hydrogen',
          hybridDepth: 'fast',
        },
      },
      {
        runOffline: async () => {
          throw new Error('Should not run offline in AI modes');
        },
        callReadingApi: stubApi,
      },
    );
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.turnMeta.isMock, true);
      assert.match(res.turnMeta.providerLabel, /Mock Mode/);
      assert.ok(res.text.includes('✦ Cơ hội mới sáng nhất'));
    }
  }

  assert.equal(capturedPayloads[0].experimentArm, 'A_ai_only');
  assert.equal(capturedPayloads[1].experimentArm, 'C_full_hybrid');
  assert.deepEqual(capturedPayloads[0].cardIds, ['major-00', 'pentacles-01', 'wands-01']);
  assert.deepEqual(capturedPayloads[1].cardIds, ['major-00', 'pentacles-01', 'wands-01']);
});

test('API failure returns clean fallback metadata without throwing or losing spread context', async () => {
  const outcome = await executeAdaptedReading(
    {
      session: SAMPLE_SESSION,
      followUpText: '',
      isClarifierUpdate: false,
      privateMode: false,
      engineSettings: {
        engineMode: 'hybrid_ai',
        provider: 'gemini',
        model: 'gemini-4-hydrogen',
        hybridDepth: 'fast',
      },
    },
    {
      runOffline: async () => ({ text: 'offline', used: [] }),
      callReadingApi: async () => {
        throw new Error('Gemini API đang vượt hạn mức (429).');
      },
    },
  );

  assert.equal(outcome.ok, false);
  if (!outcome.ok) {
    assert.equal(outcome.canFallbackOffline, true);
    assert.equal(outcome.aborted, false);
    assert.match(outcome.error, /429/);
  }
});

test('buildConversationHistoryFromSession preserves multi-turn alternation and formatting avoids JSON noise', () => {
  const history = buildConversationHistoryFromSession({
    ...SAMPLE_SESSION,
    messages: ['Bài giải đầu tiên', 'Nếu lương thấp hơn 10% thì sao?', 'Phản hồi lượt 2'],
  });
  assert.deepEqual(
    history.map((t) => t.role),
    ['user', 'reader', 'user', 'reader'],
  );

  const prose = formatStructuredReadingForArcana(
    {
      directAnswer: 'Trả lời thẳng.',
      reading: 'Mạch phân tích.',
      cardInterpretations: [],
      psychologicalInsight: 'Nhận thức cảm xúc.',
      practicalGuidance: 'Hành động cụ thể.',
      signatureInsight: '',
      supportingFacts: ['Dữ kiện'],
      usedCardIds: ['major-00'],
    },
    true,
  );
  assert.ok(!prose.includes('{') && !prose.includes('cardId'));
});

test('DEFAULT_HYBRID_ENGINE_SETTINGS defaults to OFFLINE INTELLIGENCE with DeepSeek CKEY pre-selected', async () => {
  const { DEFAULT_HYBRID_ENGINE_SETTINGS } = await import('./readingEngineAdapter');
  assert.equal(DEFAULT_HYBRID_ENGINE_SETTINGS.engineMode, 'offline');
  assert.equal(DEFAULT_HYBRID_ENGINE_SETTINGS.provider, 'deepseek_ckey');
  assert.equal(DEFAULT_HYBRID_ENGINE_SETTINGS.model, 'deepseek-v4.1-flash');
  assert.equal(DEFAULT_HYBRID_ENGINE_SETTINGS.hybridDepth, 'fast');
});

test('DeepSeek CKEY forwards adminToken, enforces fast 1-call depth, and formats honest badges', async () => {
  let receivedToken: string | null | undefined;
  let receivedDepth: string | undefined;

  const outcome = await executeAdaptedReading(
    {
      session: SAMPLE_SESSION,
      followUpText: '',
      isClarifierUpdate: false,
      privateMode: false,
      adminToken: 'in-memory-admin-token-xyz',
      engineSettings: {
        engineMode: 'hybrid_ai',
        provider: 'deepseek_ckey',
        model: 'deepseek-v4.1-flash',
        hybridDepth: 'deep',
      },
    },
    {
      runOffline: async () => {
        throw new Error('Should not run offline when DEEPSEEK HYBRID is active');
      },
      callReadingApi: async (payload, _signal, adminToken) => {
        receivedToken = adminToken;
        receivedDepth = payload.hybridDepth;
        return {
          blockedBySafety: false,
          structured: {
            directAnswer: 'Câu trả lời DeepSeek Hybrid.',
            reading: 'Luận giải mượt mà bằng tiếng Việt tự nhiên.',
            cardInterpretations: [],
            psychologicalInsight: 'Góc nhìn tâm lý thực tế.',
            practicalGuidance: 'Gợi ý bước tiếp theo rõ ràng.',
            signatureInsight: 'Điểm chạm sâu sắc.',
            supportingFacts: ['Đang phân vân chuyển việc'],
            usedCardIds: payload.drawnCards.map((c) => c.cardId),
          },
          meta: {
            provider: 'deepseek_ckey',
            isMock: false,
            model: 'deepseek-v4.1-flash',
            style: payload.style,
            retrievalMode: 'hybrid_rag',
            intelligenceMode: 'hybrid_ai',
            hybridDepth: 'fast',
            experimentArm: 'C_full_hybrid',
            apiVerified: true,
            inputTokens: 210,
            outputTokens: 165,
            responseTimeMs: 850,
            validation: { valid: true, issues: [], strippedUnauthorizedIds: [] },
          },
          telemetry: {
            provider: 'deepseek_ckey',
            model: 'deepseek-v4.1-flash',
            connectionStatus: 'DEEPSEEK_CONNECTED',
            apiVerified: true,
            apiKeyConfigured: true,
            requestCount: 1,
            inputTokens: 210,
            outputTokens: 165,
            responseTimeMs: 850,
            errorStatus: null,
            availableModels: [],
            lastUpdatedAt: new Date().toISOString(),
          },
        };
      },
    },
  );

  assert.equal(receivedToken, 'in-memory-admin-token-xyz');
  assert.equal(receivedDepth, 'fast');
  assert.equal(outcome.ok, true);
  if (outcome.ok) {
    assert.equal(outcome.turnMeta.apiVerified, true);
    assert.match(outcome.turnMeta.providerLabel, /DeepSeek \(deepseek-v4\.1-flash\) · DEEPSEEK HYBRID/);
  }
});

