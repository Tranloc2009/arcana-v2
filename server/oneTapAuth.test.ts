import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import test from 'node:test';
import { createExpressApp } from '../server';
import { GoogleIdTokenVerifier } from './auth/googleIdTokenVerifier';
import { usageEconomyStore } from './economy/usageEconomyStore';
import type { DrawnCard } from '../src/shared/types';

const TEST_CLIENT_ID = '1234567890-arcanatest.apps.googleusercontent.com';
const TEST_KID = 'arcana-test-rsa-key-1';

const SAMPLE_CARDS: DrawnCard[] = [
  { cardId: 'major-00', orientation: 'upright', positionIndex: 0, positionLabel: 'Hiện tại', revealed: true },
  { cardId: 'cups-02', orientation: 'upright', positionIndex: 1, positionLabel: 'Chướng ngại', revealed: true },
  { cardId: 'major-17', orientation: 'upright', positionIndex: 2, positionLabel: 'Hướng đi', revealed: true },
];

function createTestRsaGoogleContext() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
  });
  const verifier = new GoogleIdTokenVerifier({
    staticPublicKeys: new Map([[TEST_KID, publicKey]]),
  });

  function signToken(claims: Record<string, unknown>, headerOverrides?: Record<string, unknown>): string {
    const header = { alg: 'RS256', typ: 'JWT', kid: TEST_KID, ...(headerOverrides ?? {}) };
    const now = Math.floor(Date.now() / 1000);
    const payload = {
      iss: 'https://accounts.google.com',
      aud: TEST_CLIENT_ID,
      iat: now,
      exp: now + 3600,
      email_verified: true,
      ...claims,
    };
    const b64 = (obj: unknown) => Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
    const signingInput = `${b64(header)}.${b64(payload)}`;
    const sig = crypto.sign('RSA-SHA256', Buffer.from(signingInput, 'utf8'), privateKey).toString('base64url');
    return `${signingInput}.${sig}`;
  }

  return { verifier, signToken };
}

function extractCookiePair(res: Response, cookieName: string): string {
  const allHeaders =
    typeof res.headers.getSetCookie === 'function'
      ? res.headers.getSetCookie()
      : (res.headers.get('set-cookie') ?? '').split(/,(?=\s*[a-zA-Z0-9_-]+=)/);
  for (const h of allHeaders) {
    const pair = h.split(';')[0].trim();
    if (pair.startsWith(`${cookieName}=`)) return pair;
  }
  return '';
}

test('§9 One-Tap Auth Acceptance: RS256 verification, google_sub identity, zero email auto-merge, session rotation, Welcome Unlock, cross-device quota & paid persistence', async () => {
  const { verifier, signToken } = createTestRsaGoogleContext();
  const app = await createExpressApp({
    enableViteDev: false,
    googleVerifier: verifier,
    googleClientId: TEST_CLIENT_ID,
  });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. Verify COOP & CSP headers permit official Google Identity Services (§2)
    const cfgRes = await fetch(`${baseUrl}/api/public/config`);
    assert.equal(cfgRes.status, 200);
    assert.equal(cfgRes.headers.get('cross-origin-opener-policy'), 'same-origin-allow-popups');
    const csp = cfgRes.headers.get('content-security-policy') ?? '';
    assert.ok(csp.includes('https://accounts.google.com/gsi/client'), 'CSP must allow GIS client');
    assert.ok(csp.includes('https://accounts.google.com/gsi/'), 'CSP must allow GIS frame/connect');
    const cfg = (await cfgRes.json()) as {
      googleAuth: { configured: boolean; clientId: string; oneTapEnabled: boolean; stagingMockEnabled: boolean };
    };
    assert.equal(cfg.googleAuth.configured, true);
    assert.equal(cfg.googleAuth.clientId, TEST_CLIENT_ID);
    assert.equal(cfg.googleAuth.oneTapEnabled, true);
    assert.equal(cfg.googleAuth.stagingMockEnabled, false, 'Staging mock MUST be disabled when GOOGLE_CLIENT_ID is set');

    // Email sessions must remain separate from Google and ignore client-supplied roles.
    const email = 'alice.shared@gmail.com';
    const password = 'TestPassword123!';
    const local = (mode: string, pass: string, cookie = '') => fetch(`${baseUrl}/api/auth/${mode}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ email, password: pass, role: 'admin' }),
    });
    assert.equal((await local('register', 'short')).status, 400);
    const registered = await local('register', password);
    assert.equal(registered.status, 200);
    const account = await registered.json() as { user: { role: string; id: string } };
    assert.equal(account.user.role, 'user');
    assert.ok(!('passwordHash' in account.user));
    const firstCookie = extractCookiePair(registered, 'arcana_sid');
    assert.equal((await local('register', password)).status, 400);
    assert.equal((await local('login', 'incorrect')).status, 401);
    const returning = await local('login', password, firstCookie);
    assert.equal(returning.status, 200);
    assert.equal((await returning.json() as typeof account).user.id, account.user.id);
    const nextCookie = extractCookiePair(returning, 'arcana_sid');
    assert.notEqual(nextCookie, firstCookie);
    await fetch(`${baseUrl}/api/auth/logout`, { method: 'POST', headers: { Cookie: nextCookie } });
    for (const Cookie of [firstCookie, nextCookie]) {
      const me = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie } });
      assert.equal((await me.json() as { authenticated: boolean }).authenticated, false);
    }

    // Staging mock endpoint MUST be blocked when real GOOGLE_CLIENT_ID is configured!
    const blockedMock = await fetch(`${baseUrl}/api/auth/google/staging-mock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(blockedMock.status, 403);

    // 3. Invalid Google tokens (tampered, wrong aud, wrong iss, expired, unverified email) MUST be rejected (401)
    const validToken = signToken({
      sub: 'google-sub-alice-001',
      email: 'alice.shared@gmail.com',
      name: 'Alice Nguyễn',
      picture: 'https://lh3.googleusercontent.com/a/alice-avatar',
    });
    const tamperedToken = `${validToken.slice(0, -4)}AAAA`;
    const badTokens: Array<[string, string]> = [
      ['tampered signature', tamperedToken],
      ['wrong audience', signToken({ sub: 'x1', aud: 'other-app.apps.googleusercontent.com' })],
      ['wrong issuer', signToken({ sub: 'x2', iss: 'https://evil.example.com' })],
      ['expired token', signToken({ sub: 'x3', exp: Math.floor(Date.now() / 1000) - 600 })],
      ['unverified email', signToken({ sub: 'x4', email: 'unverified@gmail.com', email_verified: false })],
    ];
    for (const [label, tok] of badTokens) {
      const r = await fetch(`${baseUrl}/api/auth/google/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential: tok }),
      });
      assert.equal(r.status, 401, `Expected 401 for ${label}, got ${r.status}`);
    }

    // 4. Guest draws Welcome Reading BEFORE logging in -> receives server-trimmed preview ONLY (§4)
    const guestWelcomeRes = await fetch(`${baseUrl}/api/welcome/reading`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-IDEMPOTENCY-KEY': `onetap-w-${Date.now()}` },
      body: JSON.stringify({
        question: 'Người mới mình đang nhắn tin gần đây có thật lòng muốn tìm hiểu không?',
        spreadType: 'three',
        drawnCards: SAMPLE_CARDS,
        style: 'gentle',
      }),
    });
    assert.equal(guestWelcomeRes.status, 200);
    const guestCookie = extractCookiePair(guestWelcomeRes, 'arcana_guest');
    assert.ok(guestCookie.startsWith('arcana_guest='));
    const guestWelcomeBody = (await guestWelcomeRes.json()) as {
      ok: boolean;
      preview: { welcomeId: string; cards: Array<{ cardId: string }> };
      fullResponse?: unknown;
    };
    assert.equal(guestWelcomeBody.ok, true);
    assert.equal(guestWelcomeBody.fullResponse, undefined, 'Locked fullResponse must remain strictly server-side');

    // 5. New user Google One-Tap login -> auto-creates account + 30-day HttpOnly cookie + Free Plan (150/200)
    const login1Res = await fetch(`${baseUrl}/api/auth/google/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: guestCookie },
      body: JSON.stringify({ credential: validToken }),
    });
    assert.equal(login1Res.status, 200);
    const setCookieHeader = (login1Res.headers.getSetCookie?.() ?? [login1Res.headers.get('set-cookie') ?? '']).join('\n');
    assert.ok(setCookieHeader.includes('HttpOnly'), 'Session cookie MUST be HttpOnly');
    assert.ok(setCookieHeader.includes('Max-Age=2592000'), 'Session cookie MUST target 30 days (2592000s)');
    const cookieDevice1 = extractCookiePair(login1Res, 'arcana_sid');
    assert.ok(cookieDevice1.startsWith('arcana_sid='));

    const login1 = (await login1Res.json()) as {
      ok: boolean;
      isNewUser: boolean;
      csrfToken: string;
      user: { id: string; authProvider: string; displayName: string; avatarUrl: string | null };
      quota: { planId: string; fiveHour: { limit: number; used: number }; weekly: { limit: number; used: number } };
    };
    assert.equal(login1.ok, true);
    assert.notEqual(login1.user.id, account.user.id);
    assert.equal(login1.isNewUser, true);
    assert.equal(login1.user.authProvider, 'google');
    assert.equal(login1.user.avatarUrl, 'https://lh3.googleusercontent.com/a/alice-avatar');
    assert.equal(login1.quota.planId, 'arcana_free');
    assert.equal(login1.quota.fiveHour.limit, 150);
    assert.equal(login1.quota.weekly.limit, 200);

    // 6. Immediately unlock Welcome Reading -> ZERO extra API call, ZERO Free quota deducted, exact cards preserved!
    const unlockRes = await fetch(`${baseUrl}/api/welcome/${guestWelcomeBody.preview.welcomeId}/unlock`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `${guestCookie}; ${cookieDevice1}`,
        'X-ARCANA-CSRF': login1.csrfToken,
      },
      body: JSON.stringify({}),
    });
    assert.equal(unlockRes.status, 200);
    const unlockBody = (await unlockRes.json()) as {
      ok: boolean;
      zeroApiCostUnlocked: boolean;
      zeroQuotaDeducted: boolean;
      reading: { question: string; cards: Array<{ cardId: string }>; fullResponse: { structured: unknown } };
      quota: { fiveHour: { used: number }; weekly: { used: number } };
    };
    assert.equal(unlockBody.ok, true);
    assert.equal(unlockBody.zeroApiCostUnlocked, true);
    assert.equal(unlockBody.zeroQuotaDeducted, true);
    assert.equal(unlockBody.quota.fiveHour.used, 0);
    assert.equal(unlockBody.quota.weekly.used, 0);
    assert.equal(unlockBody.reading.cards.length, 3);
    assert.deepEqual(
      unlockBody.reading.cards.map((c) => c.cardId),
      SAMPLE_CARDS.map((c) => c.cardId)
    );

    // 7. Returning user re-login on SAME browser -> SAME userId (no duplicate!) + SESSION ROTATION (§3 & §6)
    const reloginRes = await fetch(`${baseUrl}/api/auth/google/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieDevice1 },
      body: JSON.stringify({ credential: validToken }),
    });
    assert.equal(reloginRes.status, 200);
    const rotatedCookie = extractCookiePair(reloginRes, 'arcana_sid');
    assert.notEqual(rotatedCookie, cookieDevice1, 'Re-login MUST rotate session token');
    const relogin = (await reloginRes.json()) as { isNewUser: boolean; user: { id: string }; csrfToken: string };
    assert.equal(relogin.isNewUser, false);
    assert.equal(relogin.user.id, login1.user.id, 'Returning user MUST map to identical internal UUID');

    // Old pre-rotation session cookie MUST be immediately revoked!
    const oldMeRes = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: cookieDevice1 } });
    const oldMe = (await oldMeRes.json()) as { authenticated: boolean };
    assert.equal(oldMe.authenticated, false, 'Pre-rotation session cookie MUST be revoked after rotation');

    // 8. Different google_sub with IDENTICAL email MUST NOT auto-merge accounts (§3)!
    const sameEmailDiffSubToken = signToken({
      sub: 'google-sub-bob-different-subject-999',
      email: 'alice.shared@gmail.com', // exact same email as Alice!
      name: 'Other Subject Same Email',
    });
    const userBRes = await fetch(`${baseUrl}/api/auth/google/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: sameEmailDiffSubToken }),
    });
    assert.equal(userBRes.status, 200);
    const cookieUserB = extractCookiePair(userBRes, 'arcana_sid');
    const userB = (await userBRes.json()) as { isNewUser: boolean; user: { id: string }; csrfToken: string };
    assert.equal(userB.isNewUser, true);
    assert.notEqual(
      userB.user.id,
      login1.user.id,
      'Different google_sub with identical email MUST NEVER auto-merge into existing account!'
    );

    // 9. Cross-account isolation: User B cannot unlock Alice's Welcome Reading or read Alice's saved reading!
    const saveAliceRes = await fetch(`${baseUrl}/api/account/readings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: rotatedCookie,
        'X-ARCANA-CSRF': relogin.csrfToken,
      },
      body: JSON.stringify({
        question: 'Trải bài riêng của Alice',
        spreadType: 'three',
        drawnCards: SAMPLE_CARDS,
        turns: [],
        engineMode: 'offline',
      }),
    });
    assert.equal(saveAliceRes.status, 201);
    const savedAlice = (await saveAliceRes.json()) as { reading: { id: string } };

    const stealReadingRes = await fetch(`${baseUrl}/api/account/readings/${savedAlice.reading.id}`, {
      headers: { Cookie: cookieUserB },
    });
    assert.equal(stealReadingRes.status, 404, 'User B MUST NOT access User A saved reading');

    const stealWelcomeRes = await fetch(`${baseUrl}/api/welcome/${guestWelcomeBody.preview.welcomeId}/unlock`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieUserB,
        'X-ARCANA-CSRF': userB.csrfToken,
      },
      body: JSON.stringify({}),
    });
    assert.ok(
      stealWelcomeRes.status === 403 || stealWelcomeRes.status === 409,
      `User B MUST NOT steal User A Welcome Reading (got ${stealWelcomeRes.status})`
    );

    // 10. Quota consumption syncs across devices & CANNOT be reset by logout/re-login (§7 & §9)
    const reserve = await usageEconomyStore.reserveQuotaAtomic({
      userId: login1.user.id,
      actionType: 'READING',
      budgetMode: 'standard',
      idempotencyKey: `quota-sync-${Date.now()}`,
      questionChars: 100,
      cardCount: 3,
    });
    assert.equal(reserve.ok, true);
    if (reserve.ok && reserve.reservation) {
      await usageEconomyStore.settleQuotaAtomic({
        reservationId: reserve.reservation.id,
        providerModel: 'deepseek-v4.1-flash',
        inputTokens: 1200,
        outputTokens: 600, // (1200 + 2400)/60 = 60 points
      });
    }

    // Upgrade Alice to ARCANA PLUS (39,000đ -> 800/2500) before logout!
    const orderRes = await fetch(`${baseUrl}/api/payments/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: rotatedCookie,
        'X-ARCANA-CSRF': relogin.csrfToken,
      },
      body: JSON.stringify({ packageId: 'arcana_plus' }),
    });
    assert.equal(orderRes.status, 201);
    const orderBody = (await orderRes.json()) as { order: { orderCode: number } };
    const payRes = await fetch(`${baseUrl}/api/payments/staging/simulate-webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: rotatedCookie,
        'X-ARCANA-CSRF': relogin.csrfToken,
      },
      body: JSON.stringify({ orderCode: orderBody.order.orderCode }),
    });
    assert.equal(payRes.status, 200);

    // Logout on Device 1, then sign in fresh on Device 2 (no prior cookie) -> keeps PLUS plan & exact 60 pts used!
    await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: rotatedCookie, 'X-ARCANA-CSRF': relogin.csrfToken },
    });

    const device2Res = await fetch(`${baseUrl}/api/auth/google/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: validToken }),
    });
    assert.equal(device2Res.status, 200);
    const cookieDevice2 = extractCookiePair(device2Res, 'arcana_sid');
    const device2 = (await device2Res.json()) as {
      user: { id: string };
      csrfToken: string;
      quota: {
        planId: string;
        isPaidActive: boolean;
        fiveHour: { used: number; limit: number };
        weekly: { used: number; limit: number };
      };
    };
    assert.equal(device2.user.id, login1.user.id);
    assert.equal(device2.quota.planId, 'arcana_plus', 'Paid plan MUST persist across devices & re-login');
    assert.equal(device2.quota.isPaidActive, true);
    assert.equal(device2.quota.fiveHour.limit, 800);
    assert.equal(device2.quota.weekly.limit, 2500);
    assert.equal(device2.quota.fiveHour.used, 60, 'Logout/re-login on another device MUST NOT reset 5H usage!');
    assert.equal(device2.quota.weekly.used, 60, 'Logout/re-login on another device MUST NOT reset weekly usage!');

    // 11. Multi-device session revocation (`POST /api/auth/sessions/revoke-all`) invalidates ALL devices (§6)
    const device3Res = await fetch(`${baseUrl}/api/auth/google/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: validToken }),
    });
    const cookieDevice3 = extractCookiePair(device3Res, 'arcana_sid');
    const device3 = (await device3Res.json()) as { csrfToken: string };

    const revokeAllRes = await fetch(`${baseUrl}/api/auth/sessions/revoke-all`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieDevice3,
        'X-ARCANA-CSRF': device3.csrfToken,
      },
      body: JSON.stringify({}),
    });
    assert.equal(revokeAllRes.status, 200);
    const revokeBody = (await revokeAllRes.json()) as { ok: boolean; revokedCount: number };
    assert.equal(revokeBody.ok, true);
    assert.ok(revokeBody.revokedCount >= 2, 'Should revoke sessions across all active devices');

    // Both Device 2 & Device 3 sessions MUST now be logged out!
    const me2 = (await (await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: cookieDevice2 } })).json()) as {
      authenticated: boolean;
    };
    const me3 = (await (await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: cookieDevice3 } })).json()) as {
      authenticated: boolean;
    };
    assert.equal(me2.authenticated, false, 'Device 2 session MUST be revoked');
    assert.equal(me3.authenticated, false, 'Device 3 session MUST be revoked');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
