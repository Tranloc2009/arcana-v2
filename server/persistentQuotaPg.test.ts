import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { UsageEconomyStore } from './economy/usageEconomyStore';
import type { PgClientLike, PgPoolLike } from './economy/pgEconomyRepository';
import { CostProtectionGuard } from './security/costProtection';
import {
  buildServerTrimmedWelcomePreview,
  buildStagingSymbolicWelcomeReading,
} from './economy/welcomePreviewBuilder';
import type { DrawnCard } from '../src/shared/types';

const SAMPLE_CARDS: DrawnCard[] = [
  { cardId: 'major-00', orientation: 'upright', positionIndex: 0, positionLabel: 'Quá khứ', revealed: true },
  { cardId: 'cups-02', orientation: 'upright', positionIndex: 1, positionLabel: 'Hiện tại', revealed: true },
  { cardId: 'major-17', orientation: 'upright', positionIndex: 2, positionLabel: 'Hướng đi', revealed: true },
];

/**
 * Stateful in-process PostgreSQL wire simulator for deterministic P1 restart,
 * crash-recovery, idempotency, and concurrent transaction testing without external DB.
 */
function createStatefulMockPgPool(): PgPoolLike & {
  txCount: number;
  forUpdateLockCount: number;
  tables: {
    config: Record<string, unknown> | null;
    subs: Map<string, Record<string, unknown>>;
    windows: Map<string, Record<string, unknown>>;
    reservations: Map<string, Record<string, unknown>>;
    resByIdemp: Map<string, string>;
    guests: Map<string, Record<string, unknown>>;
    welcomes: Map<string, Record<string, unknown>>;
    costEvents: Array<Record<string, unknown>>;
    budgets: Map<string, Record<string, unknown>>;
  };
} {
  const tables = {
    config: null as Record<string, unknown> | null,
    subs: new Map<string, Record<string, unknown>>(),
    windows: new Map<string, Record<string, unknown>>(),
    reservations: new Map<string, Record<string, unknown>>(),
    resByIdemp: new Map<string, string>(),
    guests: new Map<string, Record<string, unknown>>(),
    welcomes: new Map<string, Record<string, unknown>>(),
    costEvents: [] as Array<Record<string, unknown>>,
    budgets: new Map<string, Record<string, unknown>>(),
  };

  const state = {
    txCount: 0,
    forUpdateLockCount: 0,
    tables,
    async query(sql: string, values: unknown[] = []) {
      const q = sql.replace(/\s+/g, ' ').trim();
      if (q === 'BEGIN') {
        state.txCount += 1;
        return { rows: [], rowCount: 0 };
      }
      if (q === 'COMMIT' || q === 'ROLLBACK') {
        return { rows: [], rowCount: 0 };
      }
      if (q.includes('FOR UPDATE')) {
        state.forUpdateLockCount += 1;
      }

      // 1. Stale reservation recovery SELECT
      if (q.startsWith('SELECT id, user_id, reserved_points FROM arcana_quota_reservations')) {
        const nowIso = String(values[0]);
        const nowMs = Date.parse(nowIso);
        const rows = Array.from(tables.reservations.values()).filter(
          (r) => r.status === 'RESERVED' && Date.parse(String(r.expires_at)) <= nowMs
        );
        return { rows, rowCount: rows.length };
      }

      // 2. Stale reservation recovery UPDATEs
      if (q.startsWith("UPDATE arcana_quota_reservations SET status = 'REFUNDED'")) {
        const [id, settledAt] = values;
        const row = tables.reservations.get(String(id));
        if (row && row.status === 'RESERVED') {
          row.status = 'REFUNDED';
          row.actual_points = 0;
          row.error_code = row.error_code ?? 'CRASH_RECOVERY_TIMEOUT';
          row.settled_at = settledAt;
          return { rows: [], rowCount: 1 };
        }
        return { rows: [], rowCount: 0 };
      }

      if (q.startsWith('UPDATE arcana_user_usage_windows SET five_hour_reserved = GREATEST')) {
        const [userId, pts, updatedAt] = values;
        const win = tables.windows.get(String(userId));
        if (win) {
          win.five_hour_reserved = Math.max(0, Number(win.five_hour_reserved) - Number(pts));
          win.weekly_reserved = Math.max(0, Number(win.weekly_reserved) - Number(pts));
          win.updated_at = updatedAt;
        }
        return { rows: [], rowCount: win ? 1 : 0 };
      }

      // 3. Hydrate SELECTs
      if (q.startsWith('SELECT * FROM arcana_economy_config')) {
        return { rows: tables.config ? [tables.config] : [], rowCount: tables.config ? 1 : 0 };
      }
      if (q.startsWith('SELECT * FROM arcana_user_subscriptions')) {
        const rows = Array.from(tables.subs.values());
        return { rows, rowCount: rows.length };
      }
      if (q.startsWith('SELECT * FROM arcana_user_usage_windows')) {
        const rows = Array.from(tables.windows.values());
        return { rows, rowCount: rows.length };
      }
      if (q.startsWith('SELECT * FROM arcana_quota_reservations')) {
        const rows = Array.from(tables.reservations.values());
        return { rows, rowCount: rows.length };
      }
      if (q.startsWith('SELECT * FROM arcana_guest_sessions')) {
        const nowMs = Date.parse(String(values[0]));
        const rows = Array.from(tables.guests.values()).filter(
          (g) => Date.parse(String(g.expires_at)) > nowMs
        );
        return { rows, rowCount: rows.length };
      }
      if (q.startsWith('SELECT * FROM arcana_welcome_readings')) {
        const nowMs = Date.parse(String(values[0]));
        const rows = Array.from(tables.welcomes.values()).filter(
          (w) => w.status === 'UNLOCKED' || Date.parse(String(w.expires_at)) > nowMs
        );
        return { rows, rowCount: rows.length };
      }
      if (q.startsWith('SELECT * FROM arcana_ai_cost_events')) {
        return { rows: [...tables.costEvents], rowCount: tables.costEvents.length };
      }
      if (q.startsWith('SELECT * FROM arcana_global_budget_periods')) {
        const rows = Array.from(tables.budgets.values());
        return { rows, rowCount: rows.length };
      }

      // 4. Lock SELECTs
      if (q.startsWith('SELECT user_id FROM arcana_user_usage_windows')) {
        const w = tables.windows.get(String(values[0]));
        return { rows: w ? [w] : [], rowCount: w ? 1 : 0 };
      }
      if (q.startsWith('SELECT id FROM arcana_quota_reservations')) {
        const r = tables.reservations.get(String(values[0]));
        return { rows: r ? [r] : [], rowCount: r ? 1 : 0 };
      }
      if (q.startsWith('SELECT id FROM arcana_welcome_readings')) {
        const w = tables.welcomes.get(String(values[0]));
        return { rows: w ? [w] : [], rowCount: w ? 1 : 0 };
      }

      // 5. Upserts & Inserts
      if (q.startsWith('INSERT INTO arcana_economy_config')) {
        tables.config = {
          formula_version: values[0],
          output_weight: values[1],
          divisor: values[2],
          reasoning_included_in_output: values[3],
          input_usd_per_1m: values[4],
          output_usd_per_1m: values[5],
          plan_overrides_json: JSON.parse(String(values[6])),
          welcome_reading_paused: values[7],
          free_cloud_ai_paused: values[8],
          welcome_daily_budget_usd: values[9],
          welcome_daily_max_requests: values[10],
          estimated_payment_fee_percent: values[11],
          updated_at: values[12],
        };
        return { rows: [], rowCount: 1 };
      }

      if (q.startsWith('INSERT INTO arcana_user_subscriptions')) {
        tables.subs.set(String(values[0]), {
          user_id: values[0],
          plan_id: values[1],
          duration_days: values[2],
          five_hour_limit: values[3],
          weekly_limit: values[4],
          activated_at: values[5],
          expires_at: values[6],
          welcome_claimed: values[7],
          welcome_claimed_at: values[8],
          updated_at: values[9],
        });
        return { rows: [], rowCount: 1 };
      }

      if (q.startsWith('INSERT INTO arcana_user_usage_windows')) {
        tables.windows.set(String(values[0]), {
          user_id: values[0],
          five_hour_window_start_at: values[1],
          five_hour_window_end_at: values[2],
          five_hour_used: values[3],
          five_hour_reserved: values[4],
          weekly_key: values[5],
          weekly_reset_at: values[6],
          weekly_used: values[7],
          weekly_reserved: values[8],
          updated_at: values[9],
        });
        return { rows: [], rowCount: 1 };
      }

      if (q.startsWith('INSERT INTO arcana_quota_reservations')) {
        const idempKey = String(values[1]);
        if (tables.resByIdemp.has(idempKey)) {
          return { rows: [], rowCount: 0 };
        }
        const rec = {
          id: values[0],
          idempotency_key: values[1],
          user_id: values[2],
          action_type: values[3],
          budget_mode: values[4],
          plan_id: values[5],
          reserved_points: values[6],
          actual_points: values[7],
          status: values[8],
          input_tokens: values[9],
          output_tokens: values[10],
          billable_reasoning_tokens: values[11],
          weighted_tokens: values[12],
          usage_source: values[13],
          formula_version: values[14],
          estimated_cost_usd: values[15],
          provider_model: values[16],
          error_code: values[17],
          expires_at: values[18],
          created_at: values[19],
          settled_at: values[20],
        };
        tables.reservations.set(String(values[0]), rec);
        tables.resByIdemp.set(idempKey, String(values[0]));
        return { rows: [], rowCount: 1 };
      }

      if (q.startsWith('UPDATE arcana_quota_reservations SET status = $2')) {
        const row = tables.reservations.get(String(values[0]));
        if (row) {
          row.status = values[1];
          row.actual_points = values[2];
          row.input_tokens = values[3];
          row.output_tokens = values[4];
          row.billable_reasoning_tokens = values[5];
          row.weighted_tokens = values[6];
          row.usage_source = values[7];
          row.estimated_cost_usd = values[8];
          row.provider_model = values[9];
          row.error_code = values[10];
          row.settled_at = values[11];
        }
        return { rows: [], rowCount: row ? 1 : 0 };
      }

      if (q.startsWith('INSERT INTO arcana_guest_sessions')) {
        tables.guests.set(String(values[0]), {
          id: values[0],
          token_hash: values[1],
          ip_hash: values[2],
          welcome_used: values[3],
          welcome_reading_id: values[4],
          created_at: values[5],
          expires_at: values[6],
        });
        return { rows: [], rowCount: 1 };
      }

      if (q.startsWith('INSERT INTO arcana_welcome_readings')) {
        tables.welcomes.set(String(values[0]), {
          id: values[0],
          guest_session_id: values[1],
          idempotency_key: values[2],
          owner_user_id: values[3],
          question: values[4],
          spread_type: values[5],
          cards_json: JSON.parse(String(values[6])),
          full_response_json: JSON.parse(String(values[7])),
          preview_json: JSON.parse(String(values[8])),
          provider_mode: values[9],
          input_tokens: values[10],
          output_tokens: values[11],
          estimated_cost_usd: values[12],
          status: values[13],
          created_at: values[14],
          expires_at: values[15],
          unlocked_at: values[16],
        });
        return { rows: [], rowCount: 1 };
      }

      if (q.startsWith('UPDATE arcana_welcome_readings')) {
        const row = tables.welcomes.get(String(values[0]));
        if (row) {
          row.status = values[1];
          row.owner_user_id = values[2];
          row.unlocked_at = values[3];
        }
        return { rows: [], rowCount: row ? 1 : 0 };
      }

      if (q.startsWith('INSERT INTO arcana_ai_cost_events')) {
        tables.costEvents.push({
          id: values[0],
          group_key: values[1],
          user_id: values[2],
          guest_session_id: values[3],
          budget_mode: values[4],
          succeeded: values[5],
          input_tokens: values[6],
          output_tokens: values[7],
          billable_reasoning_tokens: values[8],
          usage_points: values[9],
          estimated_cost_usd: values[10],
          usage_source: values[11],
          error_code: values[12],
          created_at: values[13],
        });
        return { rows: [], rowCount: 1 };
      }

      if (q.startsWith('INSERT INTO arcana_global_budget_periods')) {
        const key = String(values[0]);
        const existing = tables.budgets.get(key);
        if (existing) {
          existing.request_count = Number(existing.request_count) + Number(values[2]);
          existing.spent_usd = Number(existing.spent_usd) + Number(values[3]);
          existing.updated_at = values[4];
        } else {
          tables.budgets.set(key, {
            period_key: values[0],
            period_kind: values[1],
            request_count: Number(values[2]),
            spent_usd: Number(values[3]),
            updated_at: values[4],
          });
        }
        return { rows: [], rowCount: 1 };
      }

      throw new Error(`Unhandled SQL in mock PG pool: ${q}`);
    },
    async connect(): Promise<PgClientLike> {
      return {
        query: (text: string, values?: unknown[]) => state.query(text, values),
        release: () => {},
      };
    },
  };

  return state;
}

test('P1 Migration 004 SQL sanity: TEXT keys matching users(id TEXT), idempotent, zero destructive DDL', () => {
  const sql = fs.readFileSync(
    path.resolve(process.cwd(), 'migrations', '004_persistent_quota_pg.sql'),
    'utf8'
  );
  assert.ok(sql.includes('arcana_user_subscriptions'));
  assert.ok(sql.includes('arcana_user_usage_windows'));
  assert.ok(sql.includes('arcana_quota_reservations'));
  assert.ok(sql.includes('arcana_guest_sessions'));
  assert.ok(sql.includes('arcana_welcome_readings'));
  assert.ok(sql.includes('arcana_ai_cost_events'));
  assert.ok(sql.includes('arcana_global_budget_periods'));
  assert.ok(!/\bDROP\s+TABLE\b/i.test(sql), 'Migration MUST NOT drop production tables');
  assert.ok(!/\bTRUNCATE\b/i.test(sql), 'Migration MUST NOT truncate production data');
  assert.ok(!/user_id\s+UUID/i.test(sql), 'user_id MUST be TEXT to match users(id TEXT)');
});

test('P1 PostgreSQL Persistent Quota: survives restart, crash recovery, idempotency, concurrency & Global API Budget hydration', async () => {
  const pgPool = createStatefulMockPgPool();
  const t0 = Date.now();
  const userId = 'usr_pg_persist_001';

  // --- BOOT 1: Consume quota, upgrade to PLUS, create guest Welcome Reading, leave 1 orphaned reservation ---
  const store1 = new UsageEconomyStore({ guestSigningSecret: 'shared-pg-secret-v5' });
  const boot1 = await store1.initializePersistence(pgPool, t0);
  assert.equal(boot1.backend, 'postgres');
  assert.equal(store1.backendKind, 'postgres');

  // 1. Reserve & settle 60 points (1200 in + 600 out => 3600 / 60 = 60 pts)
  const r1 = await store1.reserveQuotaAtomic({
    userId,
    idempotencyKey: 'pg-idemp-settled-1',
    actionType: 'READING',
    budgetMode: 'standard',
    questionChars: 120,
    cardCount: 3,
    nowMs: t0,
  });
  assert.equal(r1.ok, true);
  assert.ok(r1.reservation);
  await store1.settleQuotaAtomic({
    reservationId: r1.reservation!.id,
    providerModel: 'deepseek-v4.1-flash',
    inputTokens: 1200,
    outputTokens: 600,
    nowMs: t0 + 1000,
  });

  // 2. Upgrade user to ARCANA PLUS (800 / 2500) preserving the 60 pts used
  await store1.activatePaidPlanAtomic({
    userId,
    packageId: 'arcana_plus',
    nowMs: t0 + 2000,
  });

  // 3. Create Guest Welcome Reading before restart
  const guest = await store1.createOrResolveGuestSession({
    clientIp: '203.0.113.45',
    nowMs: t0 + 3000,
  });
  const staging = buildStagingSymbolicWelcomeReading({
    question: 'Mình có nên nhận lời mời làm việc mới không?',
    spreadType: 'three',
    drawnCards: SAMPLE_CARDS,
  });
  const preview = buildServerTrimmedWelcomePreview({
    structured: staging.structured,
    drawnCards: SAMPLE_CARDS,
    providerMode: 'staging_symbolic_preview',
  });
  const storedWelcome = await store1.storeWelcomeReading({
    guestSessionId: guest.session.id,
    idempotencyKey: 'pg-welcome-1',
    question: 'Mình có nên nhận lời mời làm việc mới không?',
    spreadType: 'three',
    cards: preview.cards,
    fullResponse: { structured: staging.structured },
    preview,
    inputTokens: 2000,
    outputTokens: 800,
    usageSource: 'estimated',
    nowMs: t0 + 3500,
  });

  // 4. Simulate a crash mid-request: reserve 90 points and NEVER settle/refund!
  const crashedRes = await store1.reserveQuotaAtomic({
    userId,
    idempotencyKey: 'pg-idemp-crashed-midflight',
    actionType: 'READING',
    budgetMode: 'deep',
    questionChars: 200,
    cardCount: 3,
    overrideReservePoints: 90,
    nowMs: t0 + 4000,
  });
  assert.equal(crashedRes.ok, true);
  assert.ok(pgPool.txCount >= 4, 'Must execute ACID SQL transactions');
  assert.ok(pgPool.forUpdateLockCount >= 3, 'Must acquire FOR UPDATE row locks');

  // --- BOOT 2 (SERVER RESTART AFTER 120s CRASH TIMEOUT): Fresh zero-RAM instances! ---
  const tAfterRestart = t0 + 130_000;
  const store2 = new UsageEconomyStore({ guestSigningSecret: 'shared-pg-secret-v5' });
  const boot2 = await store2.initializePersistence(pgPool, tAfterRestart);
  assert.equal(boot2.backend, 'postgres');
  assert.equal(boot2.recoveredStaleCount, 1, 'Orphaned RESERVED row MUST be auto-recovered on boot');
  assert.ok(boot2.globalBudgets.length >= 2, 'Daily & Monthly Global API Budget must survive restart');

  // Verify Global API Budget hydration into fresh CostProtectionGuard
  const guard2 = new CostProtectionGuard();
  guard2.hydratePersistedBudgets(boot2.globalBudgets);
  const guardSnap = guard2.getSnapshot();
  assert.ok(guardSnap.dailyRequests >= 2, 'Global daily request count must survive restart');
  assert.ok(guardSnap.dailyEstimatedUsd > 0, 'Global daily USD spend must survive restart');

  // Verify user plan, 5H & Weekly used points, and 0 stuck reserved points after crash recovery!
  const snap2 = await store2.getQuotaSnapshot(userId, tAfterRestart);
  assert.equal(snap2.planId, 'arcana_plus', 'Paid plan MUST survive restart');
  assert.equal(snap2.fiveHour.limit, 800);
  assert.equal(snap2.weekly.limit, 2500);
  assert.equal(snap2.fiveHour.used, 60, '5H used points MUST survive restart');
  assert.equal(snap2.weekly.used, 60, 'Weekly used points MUST survive restart');
  assert.equal(snap2.fiveHour.reserved, 0, 'Crashed reservation MUST be released to 0 on boot');
  assert.equal(snap2.weekly.reserved, 0, 'Crashed reservation MUST be released to 0 on boot');

  // Verify duplicate idempotency key AFTER restart does NOT double-charge!
  const dupAfterRestart = await store2.reserveQuotaAtomic({
    userId,
    idempotencyKey: 'pg-idemp-settled-1',
    actionType: 'READING',
    budgetMode: 'standard',
    questionChars: 120,
    cardCount: 3,
    nowMs: tAfterRestart + 500,
  });
  assert.equal(dupAfterRestart.ok, true);
  assert.equal(dupAfterRestart.idempotentReplay, true);
  assert.equal(dupAfterRestart.quota?.fiveHour.used, 60, 'Duplicate idempotency replay MUST NOT double-deduct');

  // Verify Guest Welcome Reading survives restart & unlocks at 0 cost!
  const unlockAfterRestart = await store2.unlockWelcomeReadingForUser({
    welcomeId: storedWelcome.id,
    userId,
    guestSessionId: guest.session.id,
    nowMs: tAfterRestart + 1000,
  });
  assert.equal(unlockAfterRestart.ok, true, 'Guest Welcome Reading MUST survive restart & unlock');
  assert.equal(unlockAfterRestart.quota?.fiveHour.used, 60, 'Welcome unlock MUST NOT deduct quota');
  assert.equal(unlockAfterRestart.quota?.welcomeClaimed, true);

  // Verify concurrent requests under tight remaining quota (user2 has 150 pts FREE, 5 parallel × 60 pts => strictly 2 succeed)
  const user2 = 'usr_pg_concurrent_002';
  const parallelResults = await Promise.all(
    [1, 2, 3, 4, 5].map((i) =>
      store2.reserveQuotaAtomic({
        userId: user2,
        idempotencyKey: `pg-conc-${i}`,
        actionType: 'READING',
        budgetMode: 'standard',
        questionChars: 100,
        cardCount: 3,
        overrideReservePoints: 60,
        nowMs: tAfterRestart + 2000,
      })
    )
  );
  assert.equal(parallelResults.filter((x) => x.ok).length, 2, 'Strictly 2 of 5 concurrent 60-pt reservations may succeed within 150-pt limit');
  assert.equal(parallelResults.filter((x) => !x.ok).length, 3);
  const snapUser2 = await store2.getQuotaSnapshot(user2, tAfterRestart + 2000);
  assert.equal(snapUser2.fiveHour.remaining, 30);
  assert.ok(snapUser2.fiveHour.remaining >= 0);
});
