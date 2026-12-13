import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import test from 'node:test';
import { GoogleIdTokenVerifier } from './auth/googleIdTokenVerifier';
import {
  calculateUsagePoints,
  DEFAULT_USAGE_FORMULA_CONFIG,
  estimateReservationPoints,
  FIVE_HOUR_WINDOW_MS,
  getQuotaBarSeverity,
  getVietnamWeekBounds,
  WELCOME_READING_TTL_MS,
} from '../src/shared/usageEconomy';
import { DEFAULT_PRODUCT_CATALOG } from '../src/shared/productCatalog';
import { UsageEconomyStore } from './economy/usageEconomyStore';
import {
  buildServerTrimmedWelcomePreview,
  buildStagingSymbolicWelcomeReading,
} from './economy/welcomePreviewBuilder';
import { CostProtectionGuard } from './security/costProtection';
import { createExpressApp } from '../server';
import type { DrawnCard } from '../src/shared/types';

const SAMPLE_CARDS: DrawnCard[] = [
  { cardId: 'wands-14', orientation: 'upright', positionIndex: 0, positionLabel: 'Hiện tại', revealed: true },
  { cardId: 'cups-02', orientation: 'upright', positionIndex: 1, positionLabel: 'Kết nối', revealed: true },
  { cardId: 'major-17', orientation: 'reversed', positionIndex: 2, positionLabel: 'Hướng tới', revealed: true },
];

test('§1 & §2 Token-Based Usage Formula & Product Catalog V2: exact math, no double-count reasoning, longer > shorter, no topic penalty', () => {
  // 1. Verify exact Product Catalog V2 specs
  const byCode = Object.fromEntries(DEFAULT_PRODUCT_CATALOG.map((p) => [p.code, p]));
  assert.equal(byCode.FREE.priceVnd, 0);
  assert.equal(byCode.FREE.durationDays, null);
  assert.equal(byCode.FREE.fiveHourLimit, 150);
  assert.equal(byCode.FREE.weeklyLimit, 200);

  assert.equal(byCode.MINI.priceVnd, 19000);
  assert.equal(byCode.MINI.durationDays, 30);
  assert.equal(byCode.MINI.fiveHourLimit, 400);
  assert.equal(byCode.MINI.weeklyLimit, 1000);

  assert.equal(byCode.PLUS.priceVnd, 39000);
  assert.equal(byCode.PLUS.durationDays, 30);
  assert.equal(byCode.PLUS.fiveHourLimit, 800);
  assert.equal(byCode.PLUS.weeklyLimit, 2500);
  assert.equal(byCode.PLUS.recommended, true);

  assert.equal(byCode.PREMIUM.priceVnd, 69000);
  assert.equal(byCode.PREMIUM.durationDays, 30);
  assert.equal(byCode.PREMIUM.fiveHourLimit, 1500);
  assert.equal(byCode.PREMIUM.weeklyLimit, 6000);

  // 2. Reference formula example (§2): 2,400 input + 900 output => (2400 + 4*900)/60 = 100 points!
  const ref = calculateUsagePoints({ inputTokens: 2400, outputTokens: 900 }, DEFAULT_USAGE_FORMULA_CONFIG);
  assert.equal(ref.weightedTokens, 6000);
  assert.equal(ref.usagePoints, 100);
  assert.equal(ref.usageSource, 'provider');

  // 3. Reasoning tokens already inside outputTokens MUST NOT be double-counted!
  const noDouble = calculateUsagePoints(
    {
      inputTokens: 2400,
      outputTokens: 900,
      billableReasoningTokens: 300,
      reasoningAlreadyInOutput: true,
    },
    DEFAULT_USAGE_FORMULA_CONFIG
  );
  assert.equal(noDouble.billableReasoningTokens, 0);
  assert.equal(noDouble.usagePoints, 100);

  // Separate billable reasoning tokens (when NOT in outputTokens) ARE counted cleanly
  const separateReasoning = calculateUsagePoints(
    {
      inputTokens: 2400,
      outputTokens: 600,
      billableReasoningTokens: 300,
      reasoningAlreadyInOutput: false,
    },
    DEFAULT_USAGE_FORMULA_CONFIG
  );
  assert.equal(separateReasoning.effectiveOutputTokens, 900);
  assert.equal(separateReasoning.usagePoints, 100);

  // 4. Missing provider usage -> bounded conservative estimate labeled 'estimated'
  const est = calculateUsagePoints({ fallbackPromptChars: 3000, fallbackResponseChars: 1200 });
  assert.equal(est.usageSource, 'estimated');
  assert.ok(est.usagePoints >= 5 && est.usagePoints <= 450);

  // 5. Longer request consumes strictly more points than shorter request
  const shortReq = calculateUsagePoints({ inputTokens: 1100, outputTokens: 300 });
  const longReq = calculateUsagePoints({ inputTokens: 3200, outputTokens: 1400 });
  assert.ok(longReq.usagePoints > shortReq.usagePoints, 'Long request must cost more AI Usage Points than short request');

  // 6. Adaptive budget reservation scales fast < standard < deep (NO emotional-topic surcharge!)
  const fastEst = estimateReservationPoints({ mode: 'fast', questionChars: 200, cardCount: 3 });
  const stdEst = estimateReservationPoints({ mode: 'standard', questionChars: 200, cardCount: 3 });
  const deepEst = estimateReservationPoints({ mode: 'deep', questionChars: 200, cardCount: 3 });
  assert.ok(fastEst.usagePoints < stdEst.usagePoints && stdEst.usagePoints < deepEst.usagePoints);

  // 7. UI bar severity thresholds (§12)
  assert.equal(getQuotaBarSeverity(0), 'normal');
  assert.equal(getQuotaBarSeverity(69), 'normal');
  assert.equal(getQuotaBarSeverity(70), 'warning');
  assert.equal(getQuotaBarSeverity(89), 'warning');
  assert.equal(getQuotaBarSeverity(90), 'critical');
  assert.equal(getQuotaBarSeverity(100), 'critical');
});

test('§3, §4, §14 Dual Limits (5H Rolling + Monday 00:00 ICT Weekly), Settlement Refund, Upgrade Preservation & 30-Day Expiry', async () => {
  const economy = new UsageEconomyStore();
  const userId = 'u-dual-limits-1';

  // Exact Vietnam Monday 00:00 ICT reset boundary test:
  // Sunday 2026-12-13 23:59:59+07:00 == 2026-12-13T16:59:59Z
  const sunBeforeMidnightMs = Date.parse('2026-12-13T16:59:59.000Z');
  const monAtMidnightMs = Date.parse('2026-12-13T17:00:00.000Z');
  const sunBounds = getVietnamWeekBounds(sunBeforeMidnightMs);
  const monBounds = getVietnamWeekBounds(monAtMidnightMs);
  assert.equal(sunBounds.weekKey, '2026-12-07');
  assert.equal(monBounds.weekKey, '2026-12-14');
  assert.equal(sunBounds.weekEndMs, monBounds.weekStartMs);

  // 1. First valid usage starts the 5-hour rolling window
  const t0 = Date.parse('2026-12-13T10:00:00.000Z');
  const snapBefore = await economy.getQuotaSnapshot(userId, t0);
  assert.equal(snapBefore.fiveHour.windowStartAt, null, '5H window must not start before first valid AI use');

  const res1 = await economy.reserveQuotaAtomic({
    userId,
    idempotencyKey: 'k-short-1',
    actionType: 'READING',
    budgetMode: 'standard',
    questionChars: 120,
    cardCount: 3,
    overrideReservePoints: 100,
    nowMs: t0,
  });
  assert.equal(res1.ok, true);
  assert.equal(res1.quota?.fiveHour.windowStartAt, new Date(t0).toISOString());
  assert.equal(res1.quota?.fiveHour.resetAt, new Date(t0 + FIVE_HOUR_WINDOW_MS).toISOString());

  // Settle with actual smaller usage (60 pts) -> 40 over-reserved points refunded immediately!
  const settle1 = await economy.settleQuotaAtomic({
    reservationId: res1.reservation!.id,
    inputTokens: 1200,
    outputTokens: 600, // (1200 + 2400)/60 = 60 pts
    nowMs: t0 + 2000,
  });
  assert.equal(settle1.reservation?.actualPoints, 60);
  assert.equal(settle1.refundedExcessPoints, 40);
  assert.equal(settle1.quota?.fiveHour.used, 60);
  assert.equal(settle1.quota?.fiveHour.remaining, 90);
  assert.equal(settle1.quota?.weekly.used, 60);
  assert.equal(settle1.quota?.weekly.remaining, 140);

  // 2. Requesting Deep (~142 pts) when only 90 pts remain returns QUOTA_INSUFFICIENT_FOR_MODE + suggested lighter modes!
  const tooHeavy = await economy.reserveQuotaAtomic({
    userId,
    idempotencyKey: 'k-heavy-1',
    actionType: 'READING',
    budgetMode: 'deep',
    questionChars: 400,
    cardCount: 3,
    nowMs: t0 + 5000,
  });
  assert.equal(tooHeavy.ok, false);
  assert.equal(tooHeavy.errorCode, 'QUOTA_INSUFFICIENT_FOR_MODE');
  assert.ok((tooHeavy.suggestedModes ?? []).some((m) => m.mode === 'fast'));

  // 3. Consume remaining 90 pts in 5H window -> 5H exhausted (150/150), Weekly still at 150/200
  const res2 = await economy.reserveQuotaAtomic({
    userId,
    idempotencyKey: 'k-fill-5h',
    actionType: 'READING',
    budgetMode: 'fast',
    questionChars: 100,
    cardCount: 3,
    overrideReservePoints: 90,
    nowMs: t0 + 10_000,
  });
  assert.equal(res2.ok, true);
  await economy.settleQuotaAtomic({
    reservationId: res2.reservation!.id,
    inputTokens: 1800,
    outputTokens: 900, // (1800+3600)/60 = 90 pts
    nowMs: t0 + 12_000,
  });
  const blocked5h = await economy.reserveQuotaAtomic({
    userId,
    idempotencyKey: 'k-blocked-5h',
    actionType: 'READING',
    budgetMode: 'fast',
    questionChars: 50,
    cardCount: 1,
    nowMs: t0 + 20_000,
  });
  assert.equal(blocked5h.ok, false);
  assert.equal(blocked5h.errorCode, 'QUOTA_EXCEEDED_5H');

  // 4. Upgrade FREE -> MINI (400/1000) while 150 pts already used:
  //    CRITICAL (§14): preserves 150 used points, immediately raises ceiling to 400/1000!
  const upgraded = await economy.activatePaidPlanAtomic({
    userId,
    packageId: 'arcana_mini',
    nowMs: t0 + 30_000,
  });
  assert.equal(upgraded.planId, 'arcana_mini');
  assert.equal(upgraded.fiveHour.used, 150, 'Upgrading MUST preserve already-used 5H points');
  assert.equal(upgraded.fiveHour.limit, 400);
  assert.equal(upgraded.fiveHour.remaining, 250);
  assert.equal(upgraded.weekly.used, 150, 'Upgrading MUST preserve already-used weekly points');
  assert.equal(upgraded.weekly.limit, 1000);
  assert.equal(upgraded.weekly.remaining, 850);

  // 5. After 5 hours pass -> 5H window resets cleanly, while Weekly usage persists until Monday 00:00 ICT!
  const after5hMs = t0 + FIVE_HOUR_WINDOW_MS + 1000;
  const snap5hReset = await economy.getQuotaSnapshot(userId, after5hMs);
  assert.equal(snap5hReset.fiveHour.used, 0);
  assert.equal(snap5hReset.fiveHour.remaining, 400);
  assert.equal(snap5hReset.weekly.used, 150, 'Weekly usage must NOT reset before Monday 00:00 ICT');

  // 6. Crossing Monday 00:00 ICT -> Weekly resets to 0 with NO rollover!
  const snapMonday = await economy.getQuotaSnapshot(userId, monAtMidnightMs + 1000);
  assert.equal(snapMonday.weekly.used, 0);
  assert.equal(snapMonday.weekly.remaining, 1000);

  // 7. After 30-day expiry -> automatically reverts back to ARCANA FREE (150/200) without auto-renewal!
  const after31DaysMs = t0 + 31 * 24 * 60 * 60 * 1000;
  const snapExpired = await economy.getQuotaSnapshot(userId, after31DaysMs);
  assert.equal(snapExpired.planId, 'arcana_free');
  assert.equal(snapExpired.isPaidActive, false);
  assert.equal(snapExpired.fiveHour.limit, 150);
  assert.equal(snapExpired.weekly.limit, 200);
});

test('§7–§10 Welcome Reading Security: Server-Trimmed Preview (zero full leak), Zero-Cost Unlock, Cross-Guest Block, 60-Min TTL & IP Spam Guard', async () => {
  const economy = new UsageEconomyStore();
  const t0 = Date.now();

  const guestA = await economy.createOrResolveGuestSession({ clientIp: '10.0.0.11', nowMs: t0 });
  const guestB = await economy.createOrResolveGuestSession({ clientIp: '10.0.0.22', nowMs: t0 });

  const staging = buildStagingSymbolicWelcomeReading({
    question: 'Mình và người mới quen có nên gặp mặt trực tiếp cuối tuần này không?',
    spreadType: 'three',
    drawnCards: SAMPLE_CARDS,
  });
  const secretGoldenMarker = 'SECRET_LOCKED_GOLDEN_INSIGHT_NEVER_LEAK_TO_GUEST_999';
  if (staging.structured.v4) {
    staging.structured.v4.goldenInsights = [
      { type: 'synthesis', title: 'Golden Insight', text: secretGoldenMarker, source: 'synthesis' },
    ];
  }

  const previewDraft = buildServerTrimmedWelcomePreview({
    structured: staging.structured,
    drawnCards: SAMPLE_CARDS,
    providerMode: 'staging_symbolic_preview',
    stagingNoticeVi: staging.stagingNoticeVi,
  });

  // Assert preview NEVER leaks locked Golden Insight text!
  const serializedPreview = JSON.stringify(previewDraft);
  assert.ok(!serializedPreview.includes(secretGoldenMarker), 'Guest preview MUST NOT leak locked Golden Insight');
  assert.ok(previewDraft.previewPoints.length >= 2 && previewDraft.previewPoints.length <= 3);

  const slot = await economy.acquireWelcomeSlot({
    guestSessionId: guestA.session.id,
    clientIp: '10.0.0.11',
    idempotencyKey: 'welcome-idemp-a',
    nowMs: t0,
  });
  assert.equal(slot.ok, true);
  if (!slot.ok) return;

  const stored = await economy.storeWelcomeReading({
    guestSessionId: guestA.session.id,
    idempotencyKey: 'welcome-idemp-a',
    question: 'Mình và người mới quen có nên gặp mặt trực tiếp cuối tuần này không?',
    spreadType: 'three',
    cards: previewDraft.cards,
    fullResponse: { structured: staging.structured },
    preview: previewDraft,
    inputTokens: 2100,
    outputTokens: 850,
    usageSource: 'estimated',
    nowMs: t0,
  });
  slot.release();

  // Replaying same idempotencyKey returns cached preview with ZERO extra AI calls
  const replay = await economy.acquireWelcomeSlot({
    guestSessionId: guestA.session.id,
    clientIp: '10.0.0.11',
    idempotencyKey: 'welcome-idemp-a',
    nowMs: t0 + 1000,
  });
  assert.equal(replay.ok, true);
  assert.equal(replay.ok && replay.replayReading?.id, stored.id);

  // Guest B trying to steal Guest A's Welcome Reading MUST be blocked!
  const theftPreview = await economy.getWelcomePreviewForGuest({
    welcomeId: stored.id,
    guestSessionId: guestB.session.id,
    nowMs: t0 + 2000,
  });
  assert.equal(theftPreview.ok, false);

  const theftUnlock = await economy.unlockWelcomeReadingForUser({
    welcomeId: stored.id,
    userId: 'user-attacker',
    guestSessionId: guestB.session.id,
    nowMs: t0 + 2000,
  });
  assert.equal(theftUnlock.ok, false);
  assert.equal(theftUnlock.errorCode, 'WELCOME_OWNERSHIP_MISMATCH');

  // Expired after 60 minutes TTL MUST be rejected!
  const expiredUnlock = await economy.unlockWelcomeReadingForUser({
    welcomeId: stored.id,
    userId: 'user-owner',
    guestSessionId: guestA.session.id,
    nowMs: t0 + WELCOME_READING_TTL_MS + 5000,
  });
  assert.equal(expiredUnlock.ok, false);
  assert.equal(expiredUnlock.errorCode, 'WELCOME_EXPIRED');

  // Fresh Welcome Reading unlocked by owner before 60-min TTL: ZERO API calls & ZERO Free quota deducted!
  const guestC = await economy.createOrResolveGuestSession({ clientIp: '10.0.0.33', nowMs: t0 });
  const storedC = await economy.storeWelcomeReading({
    guestSessionId: guestC.session.id,
    question: 'Mình có nên đổi công việc sang môi trường mới không?',
    spreadType: 'three',
    cards: previewDraft.cards,
    fullResponse: { structured: staging.structured },
    preview: previewDraft,
    inputTokens: 2000,
    outputTokens: 800,
    usageSource: 'estimated',
    nowMs: t0,
  });
  const unlockOk = await economy.unlockWelcomeReadingForUser({
    welcomeId: storedC.id,
    userId: 'user-owner-c',
    guestSessionId: guestC.session.id,
    nowMs: t0 + 60_000,
  });
  assert.equal(unlockOk.ok, true);
  assert.ok(JSON.stringify(unlockOk.reading?.fullResponse).includes(secretGoldenMarker));
  assert.equal(unlockOk.quota?.fiveHour.used, 0, 'Welcome unlock MUST NOT deduct Free 5H quota');
  assert.equal(unlockOk.quota?.weekly.used, 0, 'Welcome unlock MUST NOT deduct Free weekly quota');
  assert.equal(unlockOk.quota?.welcomeClaimed, true);

  // Spam protection: > 4 guest sessions from same IP within 1 hour triggers rate limit & challenge!
  for (let i = 0; i < 4; i++) {
    const g = await economy.createOrResolveGuestSession({ clientIp: '198.51.100.77', nowMs: t0 + i * 100 });
    const s = await economy.acquireWelcomeSlot({
      guestSessionId: g.session.id,
      clientIp: '198.51.100.77',
      nowMs: t0 + i * 100,
    });
    assert.equal(s.ok, true);
    if (s.ok) s.release();
  }
  const spamGuest = await economy.createOrResolveGuestSession({ clientIp: '198.51.100.77', nowMs: t0 + 1000 });
  const spamBlocked = await economy.acquireWelcomeSlot({
    guestSessionId: spamGuest.session.id,
    clientIp: '198.51.100.77',
    nowMs: t0 + 1000,
  });
  assert.equal(spamBlocked.ok, false);
  if (!spamBlocked.ok) {
    assert.equal(spamBlocked.errorCode, 'WELCOME_IP_RATE_LIMITED');
    assert.equal(spamBlocked.challengeRequired, true);
    assert.equal(spamBlocked.allowOfflineFallback, true);
  }
});

test('§17 E2E HTTP Flow: Guest Welcome Preview -> Google One-Tap Login -> Zero-Cost Unlock -> Upgrade -> Admin Economy RBAC & Zero Secret Leak', async () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const testClientId = 'econ-e2e-client.apps.googleusercontent.com';
  const verifier = new GoogleIdTokenVerifier({
    staticPublicKeys: new Map([['econ-kid', publicKey]]),
  });
  const signGoogleJwt = (sub: string, email: string, name: string) => {
    const b64 = (v: unknown) => Buffer.from(JSON.stringify(v), 'utf8').toString('base64url');
    const now = Math.floor(Date.now() / 1000);
    const body = `${b64({ alg: 'RS256', typ: 'JWT', kid: 'econ-kid' })}.${b64({
      iss: 'https://accounts.google.com',
      aud: testClientId,
      sub,
      email,
      email_verified: true,
      name,
      iat: now,
      exp: now + 3600,
    })}`;
    const sig = crypto.sign('RSA-SHA256', Buffer.from(body, 'utf8'), privateKey).toString('base64url');
    return `${body}.${sig}`;
  };

  const app = await createExpressApp({
    enableViteDev: false,
    googleVerifier: verifier,
    googleClientId: testClientId,
  });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. Public config & catalog V2 expose ZERO API keys and exact VND plans
    const cfgRes = await fetch(`${baseUrl}/api/public/config`);
    assert.equal(cfgRes.status, 200);
    const cfgText = await cfgRes.text();
    assert.ok(!cfgText.includes('CKEY_API_KEY') && !cfgText.includes('PAYOS_CHECKSUM_KEY'));
    const cfg = JSON.parse(cfgText) as { catalog: Array<{ id: string; priceVnd: number; fiveHourLimit: number }> };
    assert.equal(cfg.catalog.find((p) => p.id === 'arcana_plus')?.priceVnd, 39000);
    assert.equal(cfg.catalog.find((p) => p.id === 'arcana_plus')?.fiveHourLimit, 800);

    // 2. Guest requests Welcome Reading WITHOUT login!
    const wRes = await fetch(`${baseUrl}/api/welcome/reading`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-IDEMPOTENCY-KEY': `e2e-w-${Date.now()}` },
      body: JSON.stringify({
        question: 'Mình đang phân vân chuyện chuyển việc cuối năm, trải bài cho góc nhìn nào?',
        spreadType: 'three',
        drawnCards: SAMPLE_CARDS,
        style: 'gentle',
      }),
    });
    assert.equal(wRes.status, 200);
    const guestCookie = (wRes.headers.get('set-cookie') ?? '').split(';')[0];
    assert.ok(guestCookie.startsWith('arcana_guest='), 'Must mint signed HttpOnly guest cookie');
    const wBody = (await wRes.json()) as {
      ok: boolean;
      preview: { welcomeId: string; previewPoints: string[]; lockedSectionCount: number };
      fullResponse?: unknown;
    };
    assert.equal(wBody.ok, true);
    assert.equal(wBody.fullResponse, undefined, 'Guest preview HTTP response MUST NOT include fullResponse');
    assert.ok(wBody.preview.previewPoints.length >= 2);
    assert.ok(wBody.preview.lockedSectionCount >= 2);

    // 3. Another anonymous guest (no cookie) trying to unlock or fetch preview gets 403/401!
    const otherPreview = await fetch(`${baseUrl}/api/welcome/${wBody.preview.welcomeId}/preview`);
    assert.equal(otherPreview.status, 403);

    // 4. Guest signs in via Google One-Tap -> immediately unlocks Welcome Reading at ZERO API cost & ZERO quota used!
    const regRes = await fetch(`${baseUrl}/api/auth/google/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: guestCookie },
      body: JSON.stringify({
        credential: signGoogleJwt(
          `sub_welcome_${Date.now()}`,
          `welcome_${Date.now()}@arcana.vn`,
          'Khách Mới'
        ),
      }),
    });
    assert.equal(regRes.status, 200);
    const authCookie = (regRes.headers.get('set-cookie') ?? '').split(';')[0];
    const regBody = (await regRes.json()) as {
      csrfToken: string;
      quota: { planId: string; fiveHour: { limit: number; used: number }; weekly: { limit: number; used: number } };
    };
    assert.equal(regBody.quota.planId, 'arcana_free');
    assert.equal(regBody.quota.fiveHour.limit, 150);
    assert.equal(regBody.quota.weekly.limit, 200);

    const combinedCookie = `${guestCookie}; ${authCookie}`;
    const unlockRes = await fetch(`${baseUrl}/api/welcome/${wBody.preview.welcomeId}/unlock`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: combinedCookie,
        'X-ARCANA-CSRF': regBody.csrfToken,
      },
      body: JSON.stringify({}),
    });
    assert.equal(unlockRes.status, 200);
    const unlockBody = (await unlockRes.json()) as {
      ok: boolean;
      zeroApiCostUnlocked: boolean;
      zeroQuotaDeducted: boolean;
      reading: { fullResponse: { structured: { v4?: { goldenInsights: unknown[] } } } };
      quota: { fiveHour: { used: number }; weekly: { used: number } };
    };
    assert.equal(unlockBody.ok, true);
    assert.equal(unlockBody.zeroApiCostUnlocked, true);
    assert.equal(unlockBody.zeroQuotaDeducted, true);
    assert.equal(unlockBody.quota.fiveHour.used, 0);
    assert.equal(unlockBody.quota.weekly.used, 0);
    assert.ok((unlockBody.reading.fullResponse.structured.v4?.goldenInsights?.length ?? 0) >= 1);

    // 5. Upgrade to ARCANA PLUS (39,000đ) via Staging PayOS webhook -> 800/2500 activated!
    const ordRes = await fetch(`${baseUrl}/api/payments/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: combinedCookie,
        'X-ARCANA-CSRF': regBody.csrfToken,
      },
      body: JSON.stringify({ packageId: 'arcana_plus' }),
    });
    assert.equal(ordRes.status, 201);
    const ordBody = (await ordRes.json()) as { order: { orderCode: number; amountVnd: number } };
    assert.equal(ordBody.order.amountVnd, 39000);

    const whRes = await fetch(`${baseUrl}/api/payments/staging/simulate-webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: combinedCookie,
        'X-ARCANA-CSRF': regBody.csrfToken,
      },
      body: JSON.stringify({ orderCode: ordBody.order.orderCode }),
    });
    assert.equal(whRes.status, 200);
    const whBody = (await whRes.json()) as {
      ok: boolean;
      quota: { planId: string; fiveHour: { limit: number }; weekly: { limit: number } };
    };
    assert.equal(whBody.ok, true);
    assert.equal(whBody.quota.planId, 'arcana_plus');
    assert.equal(whBody.quota.fiveHour.limit, 800);
    assert.equal(whBody.quota.weekly.limit, 2500);

    // 6. Regular user CANNOT access Admin Economy Overview (403)
    const nonAdminEcon = await fetch(`${baseUrl}/api/admin/economy/overview`, {
      headers: { Cookie: combinedCookie },
    });
    assert.equal(nonAdminEcon.status, 403);

    // 7. Global budget cap enforcement verified in CostProtectionGuard
    const guard = new CostProtectionGuard({ globalDailyUsdCap: 0.0001 });
    const s1 = guard.acquirePaidAiSlot({ userId: 'u1', rawIp: '1.1.1.1', requestFingerprint: 'fp-cap-1' });
    assert.equal(s1.allowed, true);
    // Even failed billed API call counts against operational USD cap (§4)!
    guard.releasePaidAiSlot({
      userId: 'u1',
      requestFingerprint: 'fp-cap-1',
      succeeded: false,
      providerFailure: true,
      inputTokens: 2000,
      outputTokens: 500,
    });
    const s2 = guard.acquirePaidAiSlot({ userId: 'u2', rawIp: '1.1.1.2', requestFingerprint: 'fp-cap-2' });
    assert.equal(s2.allowed, false);
    assert.equal(s2.errorCode, 'GLOBAL_DAILY_BUDGET_REACHED');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
