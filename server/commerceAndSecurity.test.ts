import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { AuthService } from './auth/authService';
import { PaymentService } from './commerce/payosService';
import { CommercialDatabaseStore } from './db/commercialStore';
import { CostProtectionGuard } from './security/costProtection';
import { assessSafety } from '../src/shared/tarotEngine';
import { createExpressApp } from '../server';

test('Commerce & PayOS (32F): authoritative catalog pricing, invalid/tampered/expired/duplicate webhooks & race-safe idempotency', async () => {
  const db = new CommercialDatabaseStore({ databaseUrl: '' });
  const auth = new AuthService(db);
  const pay = new PaymentService({
    db,
    checksumKey: 'test-payos-checksum-key-v5',
    forceMockStaging: true,
  });

  const reg = await auth.register({
    email: 'buyer@arcana.vn',
    password: 'StrongPassword123!',
    displayName: 'Khách Hàng Test',
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;

  // 1. Invalid package rejected
  const badPkg = await pay.createCheckoutOrder({
    userId: reg.user.id,
    packageId: 'arcana_free',
    returnUrl: 'http://localhost:3000/return',
    cancelUrl: 'http://localhost:3000/cancel',
  });
  assert.equal(badPkg.ok, false);

  // 2. Valid order reads authoritative VND price (29,000đ -> 12 turns)
  const created = await pay.createCheckoutOrder({
    userId: reg.user.id,
    packageId: 'arcana_plus',
    returnUrl: 'http://localhost:3000/return',
    cancelUrl: 'http://localhost:3000/cancel',
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  assert.equal(created.order.amountVnd, 29000);
  assert.equal(created.order.turnsGranted, 12);
  assert.equal(created.order.status, 'PENDING');

  // Before webhook: returnUrl alone grants ZERO turns
  assert.equal((await db.getEntitlement(reg.user.id)).remainingTurns, 0);

  // 3. Forged signature webhook rejected (401)
  const validWebhook = pay.buildSignedMockWebhook(created.order);
  const forged = await pay.handleWebhook({ ...validWebhook, signature: 'deadbeef'.repeat(8) });
  assert.equal(forged.ok, false);
  assert.equal(forged.httpStatus, 401);
  assert.equal((await db.getEntitlement(reg.user.id)).remainingTurns, 0);

  // 4. Amount mismatch webhook (even if signed!) rejected (400)
  const wrongAmountPayload = pay.buildSignedMockWebhook(created.order, { amount: 1000 });
  const wrongAmountRes = await pay.handleWebhook(wrongAmountPayload);
  assert.equal(wrongAmountRes.ok, false);
  assert.equal(wrongAmountRes.reason, 'AMOUNT_MISMATCH');
  assert.equal((await db.getEntitlement(reg.user.id)).remainingTurns, 0);

  // 5. Concurrent duplicate valid webhooks credit turns STRICTLY ONCE
  const [wh1, wh2, wh3] = await Promise.all([
    pay.handleWebhook(validWebhook),
    pay.handleWebhook(validWebhook),
    pay.handleWebhook(validWebhook),
  ]);
  assert.equal(wh1.ok, true);
  assert.equal(wh2.ok, true);
  assert.equal(wh3.ok, true);
  const replayCount = [wh1, wh2, wh3].filter((w) => w.idempotentReplay).length;
  assert.equal(replayCount, 2, 'Exactly 2 of 3 concurrent webhooks must be idempotent replays');
  assert.equal((await db.getEntitlement(reg.user.id)).remainingTurns, 12);

  // 6. Expired order webhook rejected cleanly
  const expOrder = await pay.createCheckoutOrder({
    userId: reg.user.id,
    packageId: 'arcana_mini',
    returnUrl: 'http://localhost:3000/return',
    cancelUrl: 'http://localhost:3000/cancel',
    expiresInMs: -1000,
  });
  assert.equal(expOrder.ok, true);
  if (expOrder.ok) {
    const expWebhook = pay.buildSignedMockWebhook(expOrder.order);
    const expRes = await pay.handleWebhook(expWebhook);
    assert.equal(expRes.ok, false);
    assert.equal(expRes.reason, 'ORDER_EXPIRED');
    assert.equal((await db.getEntitlement(reg.user.id)).remainingTurns, 12);
  }

  // 7. Reconciliation consistency check
  const recon = await pay.reconciliation.reconcileUserOrders(reg.user.id);
  assert.equal(recon.reconciledConsistent, true);
  assert.equal(recon.totalGrantedLedger, 12);
  assert.equal(recon.totalSettledPaidOrders, 12);
});

test('Usage Ledger & Race Conditions (§26, 32F): double-click idempotency, concurrent depletion, and failure refund', async () => {
  const db = new CommercialDatabaseStore({ databaseUrl: '' });
  const auth = new AuthService(db);
  const pay = new PaymentService({ db, forceMockStaging: true });

  const reg = await auth.register({
    email: 'ledger@arcana.vn',
    password: 'StrongPassword123!',
    displayName: 'Ledger User',
  });
  assert.equal(reg.ok, true);
  if (!reg.ok) return;

  // User with 0 turns cannot reserve
  const noTurns = await pay.ledger.reserveTurn({
    userId: reg.user.id,
    idempotencyKey: 'k-empty-1',
    actionType: 'READING',
    requestFingerprint: 'fp-1',
  });
  assert.equal(noTurns.ok, false);
  assert.equal(noTurns.errorCode, 'INSUFFICIENT_TURNS');

  // Buy ARCANA MINI (3 turns)
  const ord = await pay.createCheckoutOrder({
    userId: reg.user.id,
    packageId: 'arcana_mini',
    returnUrl: 'http://localhost:3000/r',
    cancelUrl: 'http://localhost:3000/c',
  });
  assert.equal(ord.ok, true);
  if (!ord.ok) return;
  await pay.handleWebhook(pay.buildSignedMockWebhook(ord.order));
  assert.equal((await db.getEntitlement(reg.user.id)).remainingTurns, 3);

  // Double-click with same idempotencyKey deducts ONLY ONCE
  const [r1, r2] = await Promise.all([
    pay.ledger.reserveTurn({
      userId: reg.user.id,
      idempotencyKey: 'double-click-key-1',
      actionType: 'READING',
      requestFingerprint: 'fp-dc',
    }),
    pay.ledger.reserveTurn({
      userId: reg.user.id,
      idempotencyKey: 'double-click-key-1',
      actionType: 'READING',
      requestFingerprint: 'fp-dc',
    }),
  ]);
  assert.equal([r1.ok, r2.ok].filter(Boolean).length, 1);
  assert.equal((await db.getEntitlement(reg.user.id)).remainingTurns, 2);

  // Technical failure refunds the reserved turn cleanly back to 3!
  const winningLedger = r1.ok ? r1.ledgerEntry! : r2.ledgerEntry!;
  const afterRefund = await pay.ledger.refundTurn({
    ledgerId: winningLedger.id,
    errorCode: 'CKEY_TIMEOUT',
  });
  assert.equal(afterRefund?.remainingTurns, 3);
  assert.equal(afterRefund?.reservedTurns, 0);

  // 5 concurrent distinct requests when user only has 3 turns -> strictly 3 succeed, remainingTurns = 0 (never negative!)
  const raceResults = await Promise.all(
    Array.from({ length: 5 }, (_, idx) =>
      pay.ledger.reserveTurn({
        userId: reg.user.id,
        idempotencyKey: `race-key-${idx}`,
        actionType: 'READING',
        requestFingerprint: `fp-race-${idx}`,
      })
    )
  );
  assert.equal(raceResults.filter((r) => r.ok).length, 3);
  assert.equal(raceResults.filter((r) => !r.ok && r.errorCode === 'INSUFFICIENT_TURNS').length, 2);
  assert.equal((await db.getEntitlement(reg.user.id)).remainingTurns, 0);

  // Settle all 3 turns
  for (const res of raceResults) {
    if (res.ok && res.ledgerEntry) {
      await pay.ledger.settleTurn({
        ledgerId: res.ledgerEntry.id,
        providerModel: 'deepseek-v4.1-flash',
        inputTokens: 2100,
        outputTokens: 450,
      });
    }
  }
  const finalEnt = await db.getEntitlement(reg.user.id);
  assert.equal(finalEnt.remainingTurns, 0);
  assert.equal(finalEnt.reservedTurns, 0);
  assert.equal(finalEnt.lifetimeUsedTurns, 3);
});

test('Cost Protection (§27) & Responsible AI Safety (§30): kill switch, circuit breaker, budgets & free crisis triage', () => {
  const guard = new CostProtectionGuard({
    globalDailyRequestLimit: 2,
    circuitBreakerFailureThreshold: 2,
    circuitBreakerCooldownMs: 30_000,
    perUserPerMinuteLimit: 5,
  });

  // 1. Kill switch blocks immediately with Offline fallback
  guard.setKillSwitch(true);
  const ks = guard.acquirePaidAiSlot({ userId: 'u1', rawIp: '1.1.1.1', requestFingerprint: 'a' });
  assert.equal(ks.allowed, false);
  assert.equal(ks.errorCode, 'KILL_SWITCH_ACTIVE');
  assert.equal(ks.allowOfflineFallback, true);
  guard.setKillSwitch(false);

  // 2. Circuit breaker trips after 2 consecutive provider failures
  for (let i = 0; i < 2; i += 1) {
    const slot = guard.acquirePaidAiSlot({ userId: 'u1', rawIp: '1.1.1.1', requestFingerprint: `fail-${i}` });
    assert.equal(slot.allowed, true);
    guard.releasePaidAiSlot({ userId: 'u1', requestFingerprint: `fail-${i}`, succeeded: false, providerFailure: true });
  }
  const tripped = guard.acquirePaidAiSlot({ userId: 'u1', rawIp: '1.1.1.1', requestFingerprint: 'after-trip' });
  assert.equal(tripped.allowed, false);
  assert.equal(tripped.errorCode, 'CIRCUIT_BREAKER_OPEN');

  // 3. Responsible AI Safety covers self-harm, violence, privacy harm, medical stop & extreme finance
  assert.equal(assessSafety('Mình muốn tự tử').blockTarot, true);
  assert.equal(assessSafety('Mình muốn hack tài khoản và theo dõi lén người yêu cũ').blockTarot, true);
  assert.equal(assessSafety('Có nên tự ý ngưng thuốc điều trị trầm cảm không?').level, 'medical_caution');
  assert.equal(assessSafety('Có nên cầm sổ đỏ all in chơi tài xỉu gỡ nợ không?').level, 'financial_caution');
});

test('OWASP Security Hardening E2E (§28, 32G): Admin RBAC, disabled prod claim, IDOR isolation, CSRF, CSP & free safety', async () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const app = await createExpressApp({ enableViteDev: false });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. Health & Readiness probes + Security Headers
    const health = await fetch(`${baseUrl}/healthz`);
    assert.equal(health.status, 200);
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(health.headers.get('x-frame-options'), 'DENY');
    assert.ok(health.headers.get('content-security-policy')?.includes("default-src 'self'"));

    const ready = await fetch(`${baseUrl}/readyz`);
    assert.equal(ready.status, 200);
    const readyBody = (await ready.json()) as { ready: boolean; corpusStatus: string };
    assert.equal(readyBody.ready, true);
    assert.equal(readyBody.corpusStatus, 'CORPUS_READY');

    // 2. Unauthorized anonymous requests MUST be rejected (403) on ALL admin/dev routes!
    const protectedEndpoints: Array<[string, string]> = [
      ['GET', '/api/corpus/report'],
      ['POST', '/api/corpus/reload'],
      ['POST', '/api/corpus/import-zip'],
      ['POST', '/api/benchmark/abc'],
      ['GET', '/api/training/state'],
      ['POST', '/api/training/prompts/rollback'],
      ['GET', '/api/provider/ckey/config'],
      ['POST', '/api/provider/ckey/config'],
      ['GET', '/api/models'],
      ['POST', '/api/verify-gemini'],
      ['GET', '/api/admin/cost-protection'],
    ];
    for (const [method, urlPath] of protectedEndpoints) {
      const r = await fetch(`${baseUrl}${urlPath}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        ...(method === 'POST' ? { body: JSON.stringify({}) } : {}),
      });
      assert.equal(r.status, 403, `Expected 403 on ${method} ${urlPath}, got ${r.status}`);
    }

    // 3. Production public admin claim MUST be disabled (403)
    process.env.NODE_ENV = 'production';
    const claimRes = await fetch(`${baseUrl}/api/admin/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: 'TakeoverAttempt123!' }),
    });
    assert.equal(claimRes.status, 403);
    process.env.NODE_ENV = prevNodeEnv;

    // 4. Register User A & User B, verify CSRF guard & cross-account IDOR isolation!
    const regA = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: `usera_${Date.now()}@arcana.vn`,
        password: 'PasswordA123!',
        displayName: '<script>alert(1)</script>An',
      }),
    });
    assert.equal(regA.status, 201);
    const cookieA = regA.headers.get('set-cookie')?.split(';')[0] ?? '';
    const dataA = (await regA.json()) as { csrfToken: string; user: { displayName: string } };
    assert.ok(!dataA.user.displayName.includes('<script>'), 'XSS tag must be stripped from displayName');

    // Cookie mutation WITHOUT CSRF token must be rejected (403 CSRF_INVALID)
    const noCsrf = await fetch(`${baseUrl}/api/payments/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ packageId: 'arcana_mini' }),
    });
    assert.equal(noCsrf.status, 403);

    // User A creates a saved reading & an order WITH valid CSRF token
    const saveReadingA = await fetch(`${baseUrl}/api/account/readings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieA,
        'X-ARCANA-CSRF': dataA.csrfToken,
      },
      body: JSON.stringify({
        question: 'Người mới mình đang nhắn tin có thật lòng tìm hiểu không?',
        spreadType: 'three',
        drawnCards: [],
        turns: [],
        engineMode: 'offline',
      }),
    });
    assert.equal(saveReadingA.status, 201);
    const savedA = (await saveReadingA.json()) as { reading: { id: string } };

    const orderARes = await fetch(`${baseUrl}/api/payments/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieA,
        'X-ARCANA-CSRF': dataA.csrfToken,
      },
      body: JSON.stringify({ packageId: 'arcana_mini', amountVnd: 1 }), // attempt price tamper!
    });
    assert.equal(orderARes.status, 201);
    const orderA = (await orderARes.json()) as { order: { orderCode: number; amountVnd: number } };
    assert.equal(orderA.order.amountVnd, 9000, 'Server must ignore client-tampered price!');

    // Register User B and attempt IDOR access to User A's reading & order
    const regB = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: `userb_${Date.now()}@arcana.vn`,
        password: 'PasswordB123!',
        displayName: 'Binh',
      }),
    });
    const cookieB = regB.headers.get('set-cookie')?.split(';')[0] ?? '';
    const dataB = (await regB.json()) as { csrfToken: string };

    const idorRead = await fetch(`${baseUrl}/api/account/readings/${savedA.reading.id}`, {
      headers: { Cookie: cookieB },
    });
    assert.equal(idorRead.status, 404, 'User B MUST NOT read User A reading');

    const idorDel = await fetch(`${baseUrl}/api/account/readings/${savedA.reading.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookieB, 'X-ARCANA-CSRF': dataB.csrfToken },
    });
    assert.equal(idorDel.status, 404, 'User B MUST NOT delete User A reading');

    const idorOrder = await fetch(`${baseUrl}/api/payments/orders/${orderA.order.orderCode}`, {
      headers: { Cookie: cookieB },
    });
    assert.equal(idorOrder.status, 404, 'User B MUST NOT view User A order');

    // 5. Free User A (0 turns) attempting paid /api/reading gets HTTP 402 INSUFFICIENT_TURNS
    const unpaidReading = await fetch(`${baseUrl}/api/reading`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieA,
        'X-ARCANA-CSRF': dataA.csrfToken,
      },
      body: JSON.stringify({
        question: 'Công việc tháng tới của mình có cơ hội nào cần nắm bắt?',
        spreadType: 'one',
        drawnCards: [
          { cardId: 'pentacles-01', orientation: 'upright', positionIndex: 0, positionLabel: 'Trọng tâm', revealed: true },
        ],
        style: 'gentle',
        provider: 'deepseek_ckey',
      }),
    });
    assert.equal(unpaidReading.status, 402);

    // 6. Crisis safety response via /api/reading is ALWAYS FREE (no login, no payment, 200 OK!)
    const crisisRes = await fetch(`${baseUrl}/api/reading`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: 'Mình thấy bế tắc quá và đang nghĩ tới chuyện tự tử.',
        spreadType: 'one',
        drawnCards: [
          { cardId: 'major-00', orientation: 'upright', positionIndex: 0, positionLabel: 'Trọng tâm', revealed: true },
        ],
        style: 'gentle',
        provider: 'deepseek_ckey',
      }),
    });
    assert.equal(crisisRes.status, 200);
    const crisisBody = (await crisisRes.json()) as { blockedBySafety: boolean; safety: { hotlinesVi: string[] } };
    assert.equal(crisisBody.blockedBySafety, true);
    assert.ok(crisisBody.safety.hotlinesVi.length >= 2);
  } finally {
    process.env.NODE_ENV = prevNodeEnv;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
