import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Pool, type PoolClient } from 'pg';
import type { ProductPackageId } from '../../src/shared/productCatalog';

export type UserAuthProvider = 'google' | 'admin_local';

export interface CommercialUserRecord {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string | null;
  authProvider: UserAuthProvider;
  googleSub: string | null;
  avatarUrl: string | null;
  role: 'user' | 'admin';
  memoryOptIn: boolean;
  preferredStyle: 'gentle' | 'direct' | 'deep';
  createdAt: string;
  updatedAt: string;
}

export interface AuthSessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  csrfToken: string;
  expiresAt: string;
  createdAt: string;
  revokedAt?: string | null;
  deviceLabel?: string | null;
}

export interface SavedReadingRecord {
  id: string;
  userId: string;
  question: string;
  spreadType: string;
  drawnCards: unknown[];
  turns: unknown[];
  engineMode: string;
  isPrivate: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EntitlementRecord {
  userId: string;
  remainingTurns: number;
  reservedTurns: number;
  lifetimeGrantedTurns: number;
  lifetimeUsedTurns: number;
  activeTier: ProductPackageId;
  updatedAt: string;
}

export type OrderStatus = 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED' | 'FAILED';
export type PaymentProviderKind = 'payos_live' | 'payos_mock_staging';

export interface OrderRecord {
  orderCode: number;
  userId: string;
  packageId: ProductPackageId;
  amountVnd: number;
  turnsGranted: number;
  durationDays?: number;
  fiveHourLimitSnapshot?: number;
  weeklyLimitSnapshot?: number;
  status: OrderStatus;
  provider: PaymentProviderKind;
  paymentLinkId: string | null;
  checkoutUrl: string | null;
  qrCode: string | null;
  providerTxId: string | null;
  webhookEventId: string | null;
  expiresAt: string;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type UsageLedgerAction =
  | 'READING'
  | 'FOLLOWUP'
  | 'GRANT_PURCHASE'
  | 'REFUND'
  | 'ADMIN_ADJUST';
export type UsageLedgerStatus = 'RESERVED' | 'SETTLED' | 'REFUNDED' | 'GRANTED';

export interface UsageLedgerRecord {
  id: string;
  idempotencyKey: string;
  userId: string;
  actionType: UsageLedgerAction;
  deltaTurns: number;
  status: UsageLedgerStatus;
  orderCode: number | null;
  requestFingerprint: string | null;
  providerModel: string | null;
  inputTokens: number;
  outputTokens: number;
  errorCode: string | null;
  createdAt: string;
  settledAt: string | null;
}

export interface SettlePaidOrderResult {
  ok: boolean;
  idempotentReplay: boolean;
  reason?: string;
  order?: OrderRecord;
  entitlement?: EntitlementRecord;
}

export interface ReserveTurnResult {
  ok: boolean;
  idempotentReplay: boolean;
  ledgerEntry?: UsageLedgerRecord;
  entitlement?: EntitlementRecord;
  errorCode?: 'INSUFFICIENT_TURNS' | 'DUPLICATE_IN_FLIGHT' | 'DAILY_USER_LIMIT';
  errorVi?: string;
}

/**
 * Simple async mutex so in-memory dev/test transactions execute strictly serially
 * (matching PostgreSQL `SELECT ... FOR UPDATE` row-locking semantics for race-condition QA).
 */
class AsyncMutex {
  private chain: Promise<void> = Promise.resolve();

  async runExclusive<T>(fn: () => Promise<T>): Promise<T> {
    let release!: () => void;
    const next = new Promise<void>((res) => {
      release = res;
    });
    const prev = this.chain;
    this.chain = prev.then(() => next);
    await prev;
    try {
      return await fn();
    } finally {
      release();
    }
  }
}

export class CommercialDatabaseStore {
  readonly backendKind: 'postgres' | 'memory_dev';
  private readonly pool: Pool | null;
  private readonly mutex = new AsyncMutex();

  // In-memory transactional tables (dev & automated tests only — NEVER used for live prod payments)
  private users = new Map<string, CommercialUserRecord>();
  private usersByAdminEmail = new Map<string, string>();
  private usersByGoogleSub = new Map<string, string>();
  private sessions = new Map<string, AuthSessionRecord>();
  private readings = new Map<string, SavedReadingRecord>();
  private entitlements = new Map<string, EntitlementRecord>();
  private orders = new Map<number, OrderRecord>();
  private webhookEvents = new Map<string, { orderCode: number; payloadSha256: string; processedAt: string }>();
  private ledger = new Map<string, UsageLedgerRecord>();
  private ledgerByIdempotency = new Map<string, string>();
  private auditLogs: Array<{ id: string; actorUserId: string | null; action: string; target: string; metadata: Record<string, unknown>; createdAt: string }> = [];

  constructor(options?: { databaseUrl?: string }) {
    const dbUrl = options?.databaseUrl ?? process.env.DATABASE_URL;
    if (dbUrl && dbUrl.trim()) {
      this.backendKind = 'postgres';
      this.pool = new Pool({
        connectionString: dbUrl.trim(),
        max: 12,
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 5_000,
      });
    } else {
      this.backendKind = 'memory_dev';
      this.pool = null;
    }
  }

  getPool(): Pool | null {
    return this.pool;
  }

  async runMigrations(): Promise<void> {
    if (!this.pool) return;
    // Note: 002_smart_usage_economy.sql used UUID FKs against users(id TEXT) from 001;
    // 004_persistent_quota_pg.sql provides the clean TEXT-keyed idempotent schema without
    // modifying applied migrations or touching existing production data.
    const files = [
      '001_commercial_v5_init.sql',
      '003_google_one_tap_auth.sql',
      '004_persistent_quota_pg.sql',
    ];
    for (const file of files) {
      const sqlPath = path.resolve(process.cwd(), 'migrations', file);
      if (fs.existsSync(sqlPath)) {
        const sql = fs.readFileSync(sqlPath, 'utf8');
        await this.pool.query(sql);
      }
    }
  }

  async checkHealth(): Promise<{ ok: boolean; backend: 'postgres' | 'memory_dev'; error?: string }> {
    if (!this.pool) {
      return { ok: true, backend: 'memory_dev' };
    }
    try {
      await this.pool.query('SELECT 1');
      return { ok: true, backend: 'postgres' };
    } catch (err) {
      return {
        ok: false,
        backend: 'postgres',
        error: err instanceof Error ? err.message : 'PostgreSQL health check failed',
      };
    }
  }

  async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
    }
  }

  private async withPgTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    if (!this.pool) throw new Error('PostgreSQL pool not configured');
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  // =========================================================================
  // USERS & SESSIONS (Google Subject ID Authoritative Identity + Admin Local)
  // =========================================================================
  private mapUserRow(row: Record<string, unknown>): CommercialUserRecord {
    return {
      id: String(row.id),
      email: String(row.email ?? ''),
      displayName: String(row.display_name ?? ''),
      passwordHash: row.password_hash ? String(row.password_hash) : null,
      authProvider: row.auth_provider === 'admin_local' ? 'admin_local' : 'google',
      googleSub: row.google_sub ? String(row.google_sub) : null,
      avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
      role: row.role === 'admin' ? 'admin' : 'user',
      memoryOptIn: Boolean(row.memory_opt_in),
      preferredStyle: (row.preferred_style as 'gentle' | 'direct' | 'deep') ?? 'gentle',
      createdAt: new Date(String(row.created_at)).toISOString(),
      updatedAt: new Date(String(row.updated_at)).toISOString(),
    };
  }

  /**
   * Creates a local password-backed account strictly for server-bootstrapped admin accounts
   * or internal test fixtures (`authProvider: 'admin_local'`).
   * Consumer accounts MUST be created via `createGoogleUser` keyed by `google_sub`.
   */
  async createUser(params: {
    email: string;
    displayName: string;
    passwordHash: string;
    role?: 'user' | 'admin';
  }): Promise<CommercialUserRecord> {
    const email = params.email.trim().toLowerCase();
    const now = new Date().toISOString();
    const id = `usr_${crypto.randomUUID().replace(/-/g, '')}`;
    const role = params.role ?? 'user';

    if (this.pool) {
      return this.withPgTransaction(async (client) => {
        await client.query(
          `INSERT INTO users (id, email, display_name, password_hash, auth_provider, google_sub, avatar_url, role, memory_opt_in, preferred_style, created_at, updated_at)
           VALUES ($1, $2, $3, $4, 'admin_local', NULL, NULL, $5, FALSE, 'gentle', $6, $6)`,
          [id, email, params.displayName.trim(), params.passwordHash, role, now]
        );
        await client.query(
          `INSERT INTO entitlements (user_id, remaining_turns, reserved_turns, lifetime_granted_turns, lifetime_used_turns, active_tier, updated_at)
           VALUES ($1, 0, 0, 0, 0, 'arcana_free', $2)`,
          [id, now]
        );
        return {
          id,
          email,
          displayName: params.displayName.trim(),
          passwordHash: params.passwordHash,
          authProvider: 'admin_local',
          googleSub: null,
          avatarUrl: null,
          role,
          memoryOptIn: false,
          preferredStyle: 'gentle',
          createdAt: now,
          updatedAt: now,
        };
      });
    }

    return this.mutex.runExclusive(async () => {
      if (this.usersByAdminEmail.has(email)) {
        throw new Error('EMAIL_EXISTS');
      }
      const user: CommercialUserRecord = {
        id,
        email,
        displayName: params.displayName.trim(),
        passwordHash: params.passwordHash,
        authProvider: 'admin_local',
        googleSub: null,
        avatarUrl: null,
        role,
        memoryOptIn: false,
        preferredStyle: 'gentle',
        createdAt: now,
        updatedAt: now,
      };
      this.users.set(id, user);
      this.usersByAdminEmail.set(email, id);
      this.entitlements.set(id, {
        userId: id,
        remainingTurns: 0,
        reservedTurns: 0,
        lifetimeGrantedTurns: 0,
        lifetimeUsedTurns: 0,
        activeTier: 'arcana_free',
        updatedAt: now,
      });
      return { ...user };
    });
  }

  /**
   * Authoritative Google Subject ID lookup (§3):
   * NEVER looks up or merges accounts by email address.
   */
  async findUserByGoogleSub(googleSub: string): Promise<CommercialUserRecord | null> {
    const cleanSub = googleSub.trim();
    if (!cleanSub) return null;
    if (this.pool) {
      const { rows } = await this.pool.query(
        `SELECT id, email, display_name, password_hash, auth_provider, google_sub, avatar_url, role, memory_opt_in, preferred_style, created_at, updated_at
         FROM users WHERE google_sub = $1`,
        [cleanSub]
      );
      return rows[0] ? this.mapUserRow(rows[0]) : null;
    }
    const id = this.usersByGoogleSub.get(cleanSub);
    if (!id) return null;
    const u = this.users.get(id);
    return u ? { ...u } : null;
  }

  /**
   * Creates a new consumer account keyed strictly by `google_sub` (§3).
   * NEVER rejects or auto-merges on duplicate email address.
   */
  async createGoogleUser(params: {
    googleSub: string;
    email: string;
    displayName: string;
    avatarUrl: string | null;
  }): Promise<CommercialUserRecord> {
    const googleSub = params.googleSub.trim();
    const email = params.email.trim().toLowerCase();
    const displayName = params.displayName.trim() || 'Người dùng ARCANA';
    const avatarUrl = params.avatarUrl?.trim() || null;
    const now = new Date().toISOString();
    const id = `usr_${crypto.randomUUID().replace(/-/g, '')}`;

    if (this.pool) {
      return this.withPgTransaction(async (client) => {
        await client.query(
          `INSERT INTO users (id, email, display_name, password_hash, auth_provider, google_sub, avatar_url, role, memory_opt_in, preferred_style, created_at, updated_at)
           VALUES ($1, $2, $3, NULL, 'google', $4, $5, 'user', FALSE, 'gentle', $6, $6)`,
          [id, email, displayName, googleSub, avatarUrl, now]
        );
        await client.query(
          `INSERT INTO entitlements (user_id, remaining_turns, reserved_turns, lifetime_granted_turns, lifetime_used_turns, active_tier, updated_at)
           VALUES ($1, 0, 0, 0, 0, 'arcana_free', $2)`,
          [id, now]
        );
        return {
          id,
          email,
          displayName,
          passwordHash: null,
          authProvider: 'google',
          googleSub,
          avatarUrl,
          role: 'user',
          memoryOptIn: false,
          preferredStyle: 'gentle',
          createdAt: now,
          updatedAt: now,
        };
      });
    }

    return this.mutex.runExclusive(async () => {
      if (this.usersByGoogleSub.has(googleSub)) {
        const existingId = this.usersByGoogleSub.get(googleSub)!;
        const existing = this.users.get(existingId);
        if (existing) return { ...existing };
      }
      const user: CommercialUserRecord = {
        id,
        email,
        displayName,
        passwordHash: null,
        authProvider: 'google',
        googleSub,
        avatarUrl,
        role: 'user',
        memoryOptIn: false,
        preferredStyle: 'gentle',
        createdAt: now,
        updatedAt: now,
      };
      this.users.set(id, user);
      this.usersByGoogleSub.set(googleSub, id);
      this.entitlements.set(id, {
        userId: id,
        remainingTurns: 0,
        reservedTurns: 0,
        lifetimeGrantedTurns: 0,
        lifetimeUsedTurns: 0,
        activeTier: 'arcana_free',
        updatedAt: now,
      });
      return { ...user };
    });
  }

  async updateUserGoogleProfile(
    userId: string,
    patch: { displayName?: string; avatarUrl?: string | null; email?: string }
  ): Promise<CommercialUserRecord | null> {
    const now = new Date().toISOString();
    if (this.pool) {
      const current = await this.findUserById(userId);
      if (!current) return null;
      const nextEmail = patch.email?.trim().toLowerCase() || current.email;
      const nextAvatar = patch.avatarUrl !== undefined ? patch.avatarUrl : current.avatarUrl;
      const nextDisplay = current.displayName || patch.displayName?.trim() || 'Người dùng ARCANA';
      await this.pool.query(
        `UPDATE users SET email = $2, avatar_url = $3, display_name = $4, updated_at = $5 WHERE id = $1`,
        [userId, nextEmail, nextAvatar, nextDisplay, now]
      );
      return {
        ...current,
        email: nextEmail,
        avatarUrl: nextAvatar,
        displayName: nextDisplay,
        updatedAt: now,
      };
    }
    return this.mutex.runExclusive(async () => {
      const u = this.users.get(userId);
      if (!u) return null;
      if (patch.email?.trim()) u.email = patch.email.trim().toLowerCase();
      if (patch.avatarUrl !== undefined) u.avatarUrl = patch.avatarUrl;
      if (!u.displayName && patch.displayName?.trim()) u.displayName = patch.displayName.trim();
      u.updatedAt = now;
      return { ...u };
    });
  }

  /**
   * Looks up strictly `admin_local` accounts by email (used ONLY for server-bootstrapped admin login).
   */
  async findUserByEmail(email: string): Promise<CommercialUserRecord | null> {
    const clean = email.trim().toLowerCase();
    if (this.pool) {
      const { rows } = await this.pool.query(
        `SELECT id, email, display_name, password_hash, auth_provider, google_sub, avatar_url, role, memory_opt_in, preferred_style, created_at, updated_at
         FROM users WHERE email = $1 AND auth_provider = 'admin_local'`,
        [clean]
      );
      return rows[0] ? this.mapUserRow(rows[0]) : null;
    }
    const id = this.usersByAdminEmail.get(clean);
    if (!id) return null;
    const u = this.users.get(id);
    return u ? { ...u } : null;
  }

  async findUserById(userId: string): Promise<CommercialUserRecord | null> {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `SELECT id, email, display_name, password_hash, auth_provider, google_sub, avatar_url, role, memory_opt_in, preferred_style, created_at, updated_at
         FROM users WHERE id = $1`,
        [userId]
      );
      return rows[0] ? this.mapUserRow(rows[0]) : null;
    }
    const u = this.users.get(userId);
    return u ? { ...u } : null;
  }

  async updateUserPreferences(
    userId: string,
    patch: { displayName?: string; memoryOptIn?: boolean; preferredStyle?: 'gentle' | 'direct' | 'deep' }
  ): Promise<CommercialUserRecord | null> {
    const now = new Date().toISOString();
    if (this.pool) {
      const current = await this.findUserById(userId);
      if (!current) return null;
      const nextDisplay = patch.displayName?.trim() || current.displayName;
      const nextMemory = typeof patch.memoryOptIn === 'boolean' ? patch.memoryOptIn : current.memoryOptIn;
      const nextStyle = patch.preferredStyle ?? current.preferredStyle;
      await this.pool.query(
        `UPDATE users SET display_name = $2, memory_opt_in = $3, preferred_style = $4, updated_at = $5 WHERE id = $1`,
        [userId, nextDisplay, nextMemory, nextStyle, now]
      );
      return {
        ...current,
        displayName: nextDisplay,
        memoryOptIn: nextMemory,
        preferredStyle: nextStyle,
        updatedAt: now,
      };
    }
    return this.mutex.runExclusive(async () => {
      const u = this.users.get(userId);
      if (!u) return null;
      if (patch.displayName?.trim()) u.displayName = patch.displayName.trim();
      if (typeof patch.memoryOptIn === 'boolean') u.memoryOptIn = patch.memoryOptIn;
      if (patch.preferredStyle) u.preferredStyle = patch.preferredStyle;
      u.updatedAt = now;
      return { ...u };
    });
  }

  async createSession(params: {
    userId: string;
    tokenHash: string;
    csrfToken: string;
    expiresAt: string;
    deviceLabel?: string | null;
  }): Promise<AuthSessionRecord> {
    const id = `ses_${crypto.randomUUID().replace(/-/g, '')}`;
    const now = new Date().toISOString();
    const rec: AuthSessionRecord = {
      id,
      userId: params.userId,
      tokenHash: params.tokenHash,
      csrfToken: params.csrfToken,
      expiresAt: params.expiresAt,
      createdAt: now,
      revokedAt: null,
      deviceLabel: params.deviceLabel ?? null,
    };
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO auth_sessions (id, user_id, token_hash, csrf_token, expires_at, created_at, revoked_at, device_label)
         VALUES ($1, $2, $3, $4, $5, $6, NULL, $7)`,
        [rec.id, rec.userId, rec.tokenHash, rec.csrfToken, rec.expiresAt, rec.createdAt, rec.deviceLabel]
      );
      return rec;
    }
    this.sessions.set(rec.tokenHash, rec);
    return { ...rec };
  }

  async getSessionByTokenHash(tokenHash: string): Promise<AuthSessionRecord | null> {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `SELECT id, user_id, token_hash, csrf_token, expires_at, created_at, revoked_at, device_label
         FROM auth_sessions WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > NOW()`,
        [tokenHash]
      );
      if (!rows[0]) return null;
      return {
        id: rows[0].id,
        userId: rows[0].user_id,
        tokenHash: rows[0].token_hash,
        csrfToken: rows[0].csrf_token,
        expiresAt: new Date(rows[0].expires_at).toISOString(),
        createdAt: new Date(rows[0].created_at).toISOString(),
        revokedAt: rows[0].revoked_at ? new Date(rows[0].revoked_at).toISOString() : null,
        deviceLabel: rows[0].device_label ?? null,
      };
    }
    const s = this.sessions.get(tokenHash);
    if (!s || s.revokedAt) return null;
    if (new Date(s.expiresAt).getTime() <= Date.now()) {
      this.sessions.delete(tokenHash);
      return null;
    }
    return { ...s };
  }

  async revokeSession(tokenHash: string): Promise<void> {
    if (this.pool) {
      await this.pool.query(
        `UPDATE auth_sessions SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL`,
        [tokenHash]
      );
      return;
    }
    this.sessions.delete(tokenHash);
  }

  async revokeAllSessionsForUser(userId: string): Promise<number> {
    if (this.pool) {
      const result = await this.pool.query(
        `UPDATE auth_sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL`,
        [userId]
      );
      return result.rowCount ?? 0;
    }
    let revoked = 0;
    for (const [tokenHash, session] of this.sessions.entries()) {
      if (session.userId === userId) {
        this.sessions.delete(tokenHash);
        revoked += 1;
      }
    }
    return revoked;
  }

  // =========================================================================
  // USER-SCOPED READING SESSIONS (IDOR-PROTECTED)
  // =========================================================================
  async saveReadingSession(params: {
    id?: string;
    userId: string;
    question: string;
    spreadType: string;
    drawnCards: unknown[];
    turns: unknown[];
    engineMode: string;
    isPrivate?: boolean;
  }): Promise<SavedReadingRecord> {
    const id = params.id?.trim() || `rd_${crypto.randomUUID().replace(/-/g, '')}`;
    const now = new Date().toISOString();
    const rec: SavedReadingRecord = {
      id,
      userId: params.userId,
      question: params.question,
      spreadType: params.spreadType,
      drawnCards: params.drawnCards,
      turns: params.turns,
      engineMode: params.engineMode,
      isPrivate: Boolean(params.isPrivate),
      createdAt: now,
      updatedAt: now,
    };
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO reading_sessions (id, user_id, question, spread_type, drawn_cards_json, turns_json, engine_mode, is_private, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, $8, $9, $9)
         ON CONFLICT (id) DO UPDATE SET
           turns_json = EXCLUDED.turns_json,
           updated_at = EXCLUDED.updated_at
         WHERE reading_sessions.user_id = $2`,
        [
          rec.id,
          rec.userId,
          rec.question,
          rec.spreadType,
          JSON.stringify(rec.drawnCards),
          JSON.stringify(rec.turns),
          rec.engineMode,
          rec.isPrivate,
          now,
        ]
      );
      return rec;
    }
    return this.mutex.runExclusive(async () => {
      const existing = this.readings.get(id);
      if (existing && existing.userId !== params.userId) {
        throw new Error('FORBIDDEN_IDOR');
      }
      this.readings.set(id, rec);
      return { ...rec };
    });
  }

  async getReadingSessionForUser(readingId: string, userId: string): Promise<SavedReadingRecord | null> {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `SELECT id, user_id, question, spread_type, drawn_cards_json, turns_json, engine_mode, is_private, created_at, updated_at
         FROM reading_sessions WHERE id = $1 AND user_id = $2`,
        [readingId, userId]
      );
      if (!rows[0]) return null;
      return {
        id: rows[0].id,
        userId: rows[0].user_id,
        question: rows[0].question,
        spreadType: rows[0].spread_type,
        drawnCards: rows[0].drawn_cards_json,
        turns: rows[0].turns_json,
        engineMode: rows[0].engine_mode,
        isPrivate: Boolean(rows[0].is_private),
        createdAt: new Date(rows[0].created_at).toISOString(),
        updatedAt: new Date(rows[0].updated_at).toISOString(),
      };
    }
    const r = this.readings.get(readingId);
    if (!r || r.userId !== userId) return null;
    return { ...r };
  }

  async listReadingSessionsForUser(userId: string, limit = 50): Promise<SavedReadingRecord[]> {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `SELECT id, user_id, question, spread_type, drawn_cards_json, turns_json, engine_mode, is_private, created_at, updated_at
         FROM reading_sessions WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2`,
        [userId, limit]
      );
      return rows.map((row) => ({
        id: row.id,
        userId: row.user_id,
        question: row.question,
        spreadType: row.spread_type,
        drawnCards: row.drawn_cards_json,
        turns: row.turns_json,
        engineMode: row.engine_mode,
        isPrivate: Boolean(row.is_private),
        createdAt: new Date(row.created_at).toISOString(),
        updatedAt: new Date(row.updated_at).toISOString(),
      }));
    }
    return Array.from(this.readings.values())
      .filter((r) => r.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  }

  async deleteReadingSessionForUser(readingId: string, userId: string): Promise<boolean> {
    if (this.pool) {
      const res = await this.pool.query(
        `DELETE FROM reading_sessions WHERE id = $1 AND user_id = $2`,
        [readingId, userId]
      );
      return (res.rowCount ?? 0) > 0;
    }
    const r = this.readings.get(readingId);
    if (!r || r.userId !== userId) return false;
    this.readings.delete(readingId);
    return true;
  }

  async deleteAllReadingsForUser(userId: string): Promise<number> {
    if (this.pool) {
      const res = await this.pool.query(`DELETE FROM reading_sessions WHERE user_id = $1`, [userId]);
      return res.rowCount ?? 0;
    }
    let removed = 0;
    for (const [id, r] of this.readings.entries()) {
      if (r.userId === userId) {
        this.readings.delete(id);
        removed += 1;
      }
    }
    return removed;
  }

  // =========================================================================
  // ENTITLEMENTS & ORDERS (TRANSACTIONAL)
  // =========================================================================
  async getEntitlement(userId: string): Promise<EntitlementRecord> {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `SELECT user_id, remaining_turns, reserved_turns, lifetime_granted_turns, lifetime_used_turns, active_tier, updated_at
         FROM entitlements WHERE user_id = $1`,
        [userId]
      );
      if (rows[0]) {
        return {
          userId: rows[0].user_id,
          remainingTurns: Number(rows[0].remaining_turns),
          reservedTurns: Number(rows[0].reserved_turns),
          lifetimeGrantedTurns: Number(rows[0].lifetime_granted_turns),
          lifetimeUsedTurns: Number(rows[0].lifetime_used_turns),
          activeTier: rows[0].active_tier,
          updatedAt: new Date(rows[0].updated_at).toISOString(),
        };
      }
    }
    const existing = this.entitlements.get(userId);
    if (existing) return { ...existing };
    const fresh: EntitlementRecord = {
      userId,
      remainingTurns: 0,
      reservedTurns: 0,
      lifetimeGrantedTurns: 0,
      lifetimeUsedTurns: 0,
      activeTier: 'arcana_free',
      updatedAt: new Date().toISOString(),
    };
    this.entitlements.set(userId, fresh);
    return { ...fresh };
  }

  async createOrder(order: OrderRecord): Promise<OrderRecord> {
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO orders (order_code, user_id, package_id, amount_vnd, turns_granted, status, provider, payment_link_id, checkout_url, qr_code, provider_tx_id, webhook_event_id, expires_at, paid_at, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
        [
          order.orderCode,
          order.userId,
          order.packageId,
          order.amountVnd,
          order.turnsGranted,
          order.status,
          order.provider,
          order.paymentLinkId,
          order.checkoutUrl,
          order.qrCode,
          order.providerTxId,
          order.webhookEventId,
          order.expiresAt,
          order.paidAt,
          order.createdAt,
          order.updatedAt,
        ]
      );
      return order;
    }
    return this.mutex.runExclusive(async () => {
      if (this.orders.has(order.orderCode)) {
        throw new Error('ORDER_CODE_COLLISION');
      }
      this.orders.set(order.orderCode, { ...order });
      return { ...order };
    });
  }

  async getOrderByCode(orderCode: number): Promise<OrderRecord | null> {
    if (this.pool) {
      const { rows } = await this.pool.query(`SELECT * FROM orders WHERE order_code = $1`, [orderCode]);
      if (!rows[0]) return null;
      return this.mapOrderRow(rows[0]);
    }
    const o = this.orders.get(orderCode);
    return o ? { ...o } : null;
  }

  async listOrdersByUser(userId: string, limit = 30): Promise<OrderRecord[]> {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2`,
        [userId, limit]
      );
      return rows.map((r) => this.mapOrderRow(r));
    }
    return Array.from(this.orders.values())
      .filter((o) => o.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  }

  async expireOrderIfPast(orderCode: number): Promise<OrderRecord | null> {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    if (this.pool) {
      const { rows } = await this.pool.query(
        `UPDATE orders SET status = 'EXPIRED', updated_at = $2
         WHERE order_code = $1 AND status = 'PENDING' AND expires_at <= NOW()
         RETURNING *`,
        [orderCode, nowIso]
      );
      return rows[0] ? this.mapOrderRow(rows[0]) : await this.getOrderByCode(orderCode);
    }
    return this.mutex.runExclusive(async () => {
      const o = this.orders.get(orderCode);
      if (!o) return null;
      if (o.status === 'PENDING' && new Date(o.expiresAt).getTime() <= nowMs) {
        o.status = 'EXPIRED';
        o.updatedAt = nowIso;
      }
      return { ...o };
    });
  }

  /**
   * ATOMIC, IDEMPOTENT paid order settlement:
   * - Verifies order exists, matches amountVnd exactly, and is not expired.
   * - If already PAID (duplicate webhook replay), returns `{ ok: true, idempotentReplay: true }` WITHOUT crediting turns again!
   * - Otherwise atomically marks order PAID, records webhook event, increments entitlements, and writes a GRANT_PURCHASE ledger entry.
   */
  async settlePaidOrderAtomic(params: {
    orderCode: number;
    amountVnd: number;
    providerTxId: string;
    webhookEventKey: string;
    payloadSha256: string;
  }): Promise<SettlePaidOrderResult> {
    const nowIso = new Date().toISOString();

    if (this.pool) {
      return this.withPgTransaction(async (client) => {
        const orderRes = await client.query(
          `SELECT * FROM orders WHERE order_code = $1 FOR UPDATE`,
          [params.orderCode]
        );
        if (!orderRes.rows[0]) {
          return { ok: false, idempotentReplay: false, reason: 'ORDER_NOT_FOUND' };
        }
        const order = this.mapOrderRow(orderRes.rows[0]);

        if (order.status === 'PAID') {
          const ent = await this.getEntitlement(order.userId);
          return { ok: true, idempotentReplay: true, order, entitlement: ent };
        }
        if (order.status !== 'PENDING') {
          return { ok: false, idempotentReplay: false, reason: `ORDER_STATUS_${order.status}` };
        }
        if (new Date(order.expiresAt).getTime() <= Date.now()) {
          await client.query(`UPDATE orders SET status = 'EXPIRED', updated_at = $2 WHERE order_code = $1`, [
            params.orderCode,
            nowIso,
          ]);
          return { ok: false, idempotentReplay: false, reason: 'ORDER_EXPIRED' };
        }
        if (order.amountVnd !== params.amountVnd) {
          return { ok: false, idempotentReplay: false, reason: 'AMOUNT_MISMATCH' };
        }

        await client.query(
          `INSERT INTO webhook_events (event_key, order_code, signature_valid, payload_sha256, processed_at)
           VALUES ($1, $2, TRUE, $3, $4) ON CONFLICT (event_key) DO NOTHING`,
          [params.webhookEventKey, params.orderCode, params.payloadSha256, nowIso]
        );

        await client.query(
          `UPDATE orders SET status = 'PAID', provider_tx_id = $2, webhook_event_id = $3, paid_at = $4, updated_at = $4
           WHERE order_code = $1`,
          [params.orderCode, params.providerTxId, params.webhookEventKey, nowIso]
        );

        const entRes = await client.query(
          `INSERT INTO entitlements (user_id, remaining_turns, reserved_turns, lifetime_granted_turns, lifetime_used_turns, active_tier, updated_at)
           VALUES ($1, $2, 0, $2, 0, $3, $4)
           ON CONFLICT (user_id) DO UPDATE SET
             remaining_turns = entitlements.remaining_turns + EXCLUDED.remaining_turns,
             lifetime_granted_turns = entitlements.lifetime_granted_turns + EXCLUDED.lifetime_granted_turns,
             active_tier = EXCLUDED.active_tier,
             updated_at = EXCLUDED.updated_at
           RETURNING *`,
          [order.userId, order.turnsGranted, order.packageId, nowIso]
        );

        const ledgerId = `ldg_${crypto.randomUUID().replace(/-/g, '')}`;
        await client.query(
          `INSERT INTO usage_ledger (id, idempotency_key, user_id, action_type, delta_turns, status, order_code, created_at, settled_at)
           VALUES ($1, $2, $3, 'GRANT_PURCHASE', $4, 'GRANTED', $5, $6, $6)
           ON CONFLICT (idempotency_key) DO NOTHING`,
          [ledgerId, `grant:order:${params.orderCode}`, order.userId, order.turnsGranted, params.orderCode, nowIso]
        );

        const row = entRes.rows[0];
        return {
          ok: true,
          idempotentReplay: false,
          order: { ...order, status: 'PAID', providerTxId: params.providerTxId, webhookEventId: params.webhookEventKey, paidAt: nowIso, updatedAt: nowIso },
          entitlement: {
            userId: row.user_id,
            remainingTurns: Number(row.remaining_turns),
            reservedTurns: Number(row.reserved_turns),
            lifetimeGrantedTurns: Number(row.lifetime_granted_turns),
            lifetimeUsedTurns: Number(row.lifetime_used_turns),
            activeTier: row.active_tier,
            updatedAt: nowIso,
          },
        };
      });
    }

    return this.mutex.runExclusive(async () => {
      const order = this.orders.get(params.orderCode);
      if (!order) {
        return { ok: false, idempotentReplay: false, reason: 'ORDER_NOT_FOUND' };
      }

      if (order.status === 'PAID' || this.webhookEvents.has(params.webhookEventKey)) {
        const ent = this.entitlements.get(order.userId) ?? {
          userId: order.userId,
          remainingTurns: 0,
          reservedTurns: 0,
          lifetimeGrantedTurns: 0,
          lifetimeUsedTurns: 0,
          activeTier: 'arcana_free',
          updatedAt: nowIso,
        };
        return { ok: true, idempotentReplay: true, order: { ...order }, entitlement: { ...ent } };
      }

      if (order.status !== 'PENDING') {
        return { ok: false, idempotentReplay: false, reason: `ORDER_STATUS_${order.status}` };
      }

      if (new Date(order.expiresAt).getTime() <= Date.now()) {
        order.status = 'EXPIRED';
        order.updatedAt = nowIso;
        return { ok: false, idempotentReplay: false, reason: 'ORDER_EXPIRED' };
      }

      if (order.amountVnd !== params.amountVnd) {
        return { ok: false, idempotentReplay: false, reason: 'AMOUNT_MISMATCH' };
      }

      this.webhookEvents.set(params.webhookEventKey, {
        orderCode: params.orderCode,
        payloadSha256: params.payloadSha256,
        processedAt: nowIso,
      });
      order.status = 'PAID';
      order.providerTxId = params.providerTxId;
      order.webhookEventId = params.webhookEventKey;
      order.paidAt = nowIso;
      order.updatedAt = nowIso;

      const ent = this.entitlements.get(order.userId) ?? {
        userId: order.userId,
        remainingTurns: 0,
        reservedTurns: 0,
        lifetimeGrantedTurns: 0,
        lifetimeUsedTurns: 0,
        activeTier: 'arcana_free',
        updatedAt: nowIso,
      };
      ent.remainingTurns += order.turnsGranted;
      ent.lifetimeGrantedTurns += order.turnsGranted;
      ent.activeTier = order.packageId;
      ent.updatedAt = nowIso;
      this.entitlements.set(order.userId, ent);

      const idempKey = `grant:order:${params.orderCode}`;
      if (!this.ledgerByIdempotency.has(idempKey)) {
        const ledgerRec: UsageLedgerRecord = {
          id: `ldg_${crypto.randomUUID().replace(/-/g, '')}`,
          idempotencyKey: idempKey,
          userId: order.userId,
          actionType: 'GRANT_PURCHASE',
          deltaTurns: order.turnsGranted,
          status: 'GRANTED',
          orderCode: order.orderCode,
          requestFingerprint: null,
          providerModel: null,
          inputTokens: 0,
          outputTokens: 0,
          errorCode: null,
          createdAt: nowIso,
          settledAt: nowIso,
        };
        this.ledger.set(ledgerRec.id, ledgerRec);
        this.ledgerByIdempotency.set(idempKey, ledgerRec.id);
      }

      return {
        ok: true,
        idempotentReplay: false,
        order: { ...order },
        entitlement: { ...ent },
      };
    });
  }

  // =========================================================================
  // ATOMIC USAGE LEDGER (RESERVE -> SETTLE / REFUND WITH IDEMPOTENCY)
  // =========================================================================
  async reserveTurnAtomic(params: {
    userId: string;
    idempotencyKey: string;
    actionType: 'READING' | 'FOLLOWUP';
    requestFingerprint: string;
    dailyUserCap: number;
  }): Promise<ReserveTurnResult> {
    const nowIso = new Date().toISOString();
    const todayPrefix = nowIso.slice(0, 10);

    if (this.pool) {
      return this.withPgTransaction(async (client) => {
        const existingRes = await client.query(
          `SELECT * FROM usage_ledger WHERE idempotency_key = $1`,
          [params.idempotencyKey]
        );
        if (existingRes.rows[0]) {
          const entry = this.mapLedgerRow(existingRes.rows[0]);
          const ent = await this.getEntitlement(params.userId);
          return {
            ok: false,
            idempotentReplay: true,
            ledgerEntry: entry,
            entitlement: ent,
            errorCode: 'DUPLICATE_IN_FLIGHT',
            errorVi: 'Yêu cầu trùng khóa idempotency đã được xử lý trước đó — không trừ lượt lần thứ hai.',
          };
        }

        const dailyRes = await client.query(
          `SELECT COUNT(*)::int AS cnt FROM usage_ledger
           WHERE user_id = $1 AND action_type IN ('READING', 'FOLLOWUP') AND status IN ('RESERVED', 'SETTLED')
             AND created_at >= date_trunc('day', NOW())`,
          [params.userId]
        );
        if (Number(dailyRes.rows[0]?.cnt ?? 0) >= params.dailyUserCap) {
          return {
            ok: false,
            idempotentReplay: false,
            errorCode: 'DAILY_USER_LIMIT',
            errorVi: `Bạn đã đạt giới hạn an toàn ${params.dailyUserCap} lượt AI trong ngày hôm nay.`,
          };
        }

        const entRes = await client.query(
          `SELECT * FROM entitlements WHERE user_id = $1 FOR UPDATE`,
          [params.userId]
        );
        const remaining = Number(entRes.rows[0]?.remaining_turns ?? 0);
        if (remaining < 1) {
          return {
            ok: false,
            idempotentReplay: false,
            errorCode: 'INSUFFICIENT_TURNS',
            errorVi: 'Tài khoản của bạn hiện không còn lượt Hybrid AI. Bạn vẫn có thể đọc bài miễn phí bằng chế độ Offline hoặc chọn gói lượt phù hợp.',
          };
        }

        const updEnt = await client.query(
          `UPDATE entitlements
           SET remaining_turns = remaining_turns - 1, reserved_turns = reserved_turns + 1, updated_at = $2
           WHERE user_id = $1 RETURNING *`,
          [params.userId, nowIso]
        );

        const ledgerId = `ldg_${crypto.randomUUID().replace(/-/g, '')}`;
        const ins = await client.query(
          `INSERT INTO usage_ledger (id, idempotency_key, user_id, action_type, delta_turns, status, request_fingerprint, created_at)
           VALUES ($1, $2, $3, $4, -1, 'RESERVED', $5, $6) RETURNING *`,
          [ledgerId, params.idempotencyKey, params.userId, params.actionType, params.requestFingerprint, nowIso]
        );

        const row = updEnt.rows[0];
        return {
          ok: true,
          idempotentReplay: false,
          ledgerEntry: this.mapLedgerRow(ins.rows[0]),
          entitlement: {
            userId: row.user_id,
            remainingTurns: Number(row.remaining_turns),
            reservedTurns: Number(row.reserved_turns),
            lifetimeGrantedTurns: Number(row.lifetime_granted_turns),
            lifetimeUsedTurns: Number(row.lifetime_used_turns),
            activeTier: row.active_tier,
            updatedAt: nowIso,
          },
        };
      });
    }

    return this.mutex.runExclusive(async () => {
      const existingId = this.ledgerByIdempotency.get(params.idempotencyKey);
      if (existingId) {
        const entry = this.ledger.get(existingId);
        const ent = this.entitlements.get(params.userId);
        return {
          ok: false,
          idempotentReplay: true,
          ledgerEntry: entry ? { ...entry } : undefined,
          entitlement: ent ? { ...ent } : undefined,
          errorCode: 'DUPLICATE_IN_FLIGHT',
          errorVi: 'Yêu cầu trùng khóa idempotency đã được xử lý trước đó — không trừ lượt lần thứ hai.',
        };
      }

      const todayCount = Array.from(this.ledger.values()).filter(
        (l) =>
          l.userId === params.userId &&
          (l.actionType === 'READING' || l.actionType === 'FOLLOWUP') &&
          (l.status === 'RESERVED' || l.status === 'SETTLED') &&
          l.createdAt.startsWith(todayPrefix)
      ).length;
      if (todayCount >= params.dailyUserCap) {
        return {
          ok: false,
          idempotentReplay: false,
          errorCode: 'DAILY_USER_LIMIT',
          errorVi: `Bạn đã đạt giới hạn an toàn ${params.dailyUserCap} lượt AI trong ngày hôm nay.`,
        };
      }

      const ent = this.entitlements.get(params.userId) ?? {
        userId: params.userId,
        remainingTurns: 0,
        reservedTurns: 0,
        lifetimeGrantedTurns: 0,
        lifetimeUsedTurns: 0,
        activeTier: 'arcana_free',
        updatedAt: nowIso,
      };
      if (ent.remainingTurns < 1) {
        return {
          ok: false,
          idempotentReplay: false,
          entitlement: { ...ent },
          errorCode: 'INSUFFICIENT_TURNS',
          errorVi:
            'Tài khoản của bạn hiện không còn lượt Hybrid AI. Bạn vẫn có thể đọc bài miễn phí bằng chế độ Offline hoặc chọn gói lượt phù hợp.',
        };
      }

      ent.remainingTurns -= 1;
      ent.reservedTurns += 1;
      ent.updatedAt = nowIso;
      this.entitlements.set(params.userId, ent);

      const rec: UsageLedgerRecord = {
        id: `ldg_${crypto.randomUUID().replace(/-/g, '')}`,
        idempotencyKey: params.idempotencyKey,
        userId: params.userId,
        actionType: params.actionType,
        deltaTurns: -1,
        status: 'RESERVED',
        orderCode: null,
        requestFingerprint: params.requestFingerprint,
        providerModel: null,
        inputTokens: 0,
        outputTokens: 0,
        errorCode: null,
        createdAt: nowIso,
        settledAt: null,
      };
      this.ledger.set(rec.id, rec);
      this.ledgerByIdempotency.set(params.idempotencyKey, rec.id);

      return {
        ok: true,
        idempotentReplay: false,
        ledgerEntry: { ...rec },
        entitlement: { ...ent },
      };
    });
  }

  async settleReservedTurnAtomic(params: {
    ledgerId: string;
    providerModel: string;
    inputTokens: number;
    outputTokens: number;
  }): Promise<EntitlementRecord | null> {
    const nowIso = new Date().toISOString();
    if (this.pool) {
      return this.withPgTransaction(async (client) => {
        const led = await client.query(
          `SELECT * FROM usage_ledger WHERE id = $1 FOR UPDATE`,
          [params.ledgerId]
        );
        if (!led.rows[0] || led.rows[0].status !== 'RESERVED') return null;
        const userId = led.rows[0].user_id;
        await client.query(
          `UPDATE usage_ledger SET status = 'SETTLED', provider_model = $2, input_tokens = $3, output_tokens = $4, settled_at = $5 WHERE id = $1`,
          [params.ledgerId, params.providerModel, params.inputTokens, params.outputTokens, nowIso]
        );
        const upd = await client.query(
          `UPDATE entitlements SET reserved_turns = GREATEST(0, reserved_turns - 1), lifetime_used_turns = lifetime_used_turns + 1, updated_at = $2 WHERE user_id = $1 RETURNING *`,
          [userId, nowIso]
        );
        const r = upd.rows[0];
        return r
          ? {
              userId: r.user_id,
              remainingTurns: Number(r.remaining_turns),
              reservedTurns: Number(r.reserved_turns),
              lifetimeGrantedTurns: Number(r.lifetime_granted_turns),
              lifetimeUsedTurns: Number(r.lifetime_used_turns),
              activeTier: r.active_tier,
              updatedAt: nowIso,
            }
          : null;
      });
    }

    return this.mutex.runExclusive(async () => {
      const rec = this.ledger.get(params.ledgerId);
      if (!rec || rec.status !== 'RESERVED') return null;
      rec.status = 'SETTLED';
      rec.providerModel = params.providerModel;
      rec.inputTokens = params.inputTokens;
      rec.outputTokens = params.outputTokens;
      rec.settledAt = nowIso;
      const ent = this.entitlements.get(rec.userId);
      if (!ent) return null;
      ent.reservedTurns = Math.max(0, ent.reservedTurns - 1);
      ent.lifetimeUsedTurns += 1;
      ent.updatedAt = nowIso;
      return { ...ent };
    });
  }

  async refundReservedTurnAtomic(params: {
    ledgerId: string;
    errorCode: string;
  }): Promise<EntitlementRecord | null> {
    const nowIso = new Date().toISOString();
    if (this.pool) {
      return this.withPgTransaction(async (client) => {
        const led = await client.query(
          `SELECT * FROM usage_ledger WHERE id = $1 FOR UPDATE`,
          [params.ledgerId]
        );
        if (!led.rows[0] || led.rows[0].status !== 'RESERVED') return null;
        const userId = led.rows[0].user_id;
        await client.query(
          `UPDATE usage_ledger SET status = 'REFUNDED', delta_turns = 0, error_code = $2, settled_at = $3 WHERE id = $1`,
          [params.ledgerId, params.errorCode, nowIso]
        );
        const upd = await client.query(
          `UPDATE entitlements SET remaining_turns = remaining_turns + 1, reserved_turns = GREATEST(0, reserved_turns - 1), updated_at = $2 WHERE user_id = $1 RETURNING *`,
          [userId, nowIso]
        );
        const r = upd.rows[0];
        return r
          ? {
              userId: r.user_id,
              remainingTurns: Number(r.remaining_turns),
              reservedTurns: Number(r.reserved_turns),
              lifetimeGrantedTurns: Number(r.lifetime_granted_turns),
              lifetimeUsedTurns: Number(r.lifetime_used_turns),
              activeTier: r.active_tier,
              updatedAt: nowIso,
            }
          : null;
      });
    }

    return this.mutex.runExclusive(async () => {
      const rec = this.ledger.get(params.ledgerId);
      if (!rec || rec.status !== 'RESERVED') return null;
      rec.status = 'REFUNDED';
      rec.deltaTurns = 0;
      rec.errorCode = params.errorCode;
      rec.settledAt = nowIso;
      const ent = this.entitlements.get(rec.userId);
      if (!ent) return null;
      ent.remainingTurns += 1;
      ent.reservedTurns = Math.max(0, ent.reservedTurns - 1);
      ent.updatedAt = nowIso;
      return { ...ent };
    });
  }

  async listLedgerByUser(userId: string, limit = 50): Promise<UsageLedgerRecord[]> {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `SELECT * FROM usage_ledger WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2`,
        [userId, limit]
      );
      return rows.map((r) => this.mapLedgerRow(r));
    }
    return Array.from(this.ledger.values())
      .filter((l) => l.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  }

  async recordAuditLog(params: {
    actorUserId: string | null;
    action: string;
    target: string;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    const id = `aud_${crypto.randomUUID().replace(/-/g, '')}`;
    const nowIso = new Date().toISOString();
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO audit_logs (id, actor_user_id, action, target, metadata_json, created_at)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
        [id, params.actorUserId, params.action, params.target, JSON.stringify(params.metadata ?? {}), nowIso]
      );
      return;
    }
    this.auditLogs.push({
      id,
      actorUserId: params.actorUserId,
      action: params.action,
      target: params.target,
      metadata: params.metadata ?? {},
      createdAt: nowIso,
    });
    if (this.auditLogs.length > 500) this.auditLogs.shift();
  }

  async getTotalUsersCount(): Promise<number> {
    if (this.pool) {
      const { rows } = await this.pool.query(`SELECT COUNT(*)::int AS cnt FROM users`);
      return Number(rows[0]?.cnt ?? 0);
    }
    return this.users.size;
  }

  async getTotalPaidRevenueVnd(): Promise<number> {
    if (this.pool) {
      const { rows } = await this.pool.query(
        `SELECT COALESCE(SUM(amount_vnd), 0)::bigint AS total FROM orders WHERE status = 'PAID'`
      );
      return Number(rows[0]?.total ?? 0);
    }
    let sum = 0;
    for (const o of this.orders.values()) {
      if (o.status === 'PAID') sum += o.amountVnd;
    }
    return sum;
  }

  private mapOrderRow(row: Record<string, unknown>): OrderRecord {
    return {
      orderCode: Number(row.order_code),
      userId: String(row.user_id),
      packageId: String(row.package_id) as ProductPackageId,
      amountVnd: Number(row.amount_vnd),
      turnsGranted: Number(row.turns_granted),
      durationDays: row.duration_days !== undefined ? Number(row.duration_days) : 30,
      fiveHourLimitSnapshot:
        row.five_hour_limit_snapshot !== undefined ? Number(row.five_hour_limit_snapshot) : undefined,
      weeklyLimitSnapshot:
        row.weekly_limit_snapshot !== undefined ? Number(row.weekly_limit_snapshot) : undefined,
      status: String(row.status) as OrderStatus,
      provider: String(row.provider) as PaymentProviderKind,
      paymentLinkId: row.payment_link_id ? String(row.payment_link_id) : null,
      checkoutUrl: row.checkout_url ? String(row.checkout_url) : null,
      qrCode: row.qr_code ? String(row.qr_code) : null,
      providerTxId: row.provider_tx_id ? String(row.provider_tx_id) : null,
      webhookEventId: row.webhook_event_id ? String(row.webhook_event_id) : null,
      expiresAt: new Date(String(row.expires_at)).toISOString(),
      paidAt: row.paid_at ? new Date(String(row.paid_at)).toISOString() : null,
      createdAt: new Date(String(row.created_at)).toISOString(),
      updatedAt: new Date(String(row.updated_at)).toISOString(),
    };
  }

  private mapLedgerRow(row: Record<string, unknown>): UsageLedgerRecord {
    return {
      id: String(row.id),
      idempotencyKey: String(row.idempotency_key),
      userId: String(row.user_id),
      actionType: String(row.action_type) as UsageLedgerAction,
      deltaTurns: Number(row.delta_turns),
      status: String(row.status) as UsageLedgerStatus,
      orderCode: row.order_code !== null && row.order_code !== undefined ? Number(row.order_code) : null,
      requestFingerprint: row.request_fingerprint ? String(row.request_fingerprint) : null,
      providerModel: row.provider_model ? String(row.provider_model) : null,
      inputTokens: Number(row.input_tokens ?? 0),
      outputTokens: Number(row.output_tokens ?? 0),
      errorCode: row.error_code ? String(row.error_code) : null,
      createdAt: new Date(String(row.created_at)).toISOString(),
      settledAt: row.settled_at ? new Date(String(row.settled_at)).toISOString() : null,
    };
  }
}

export const commercialDb = new CommercialDatabaseStore();
