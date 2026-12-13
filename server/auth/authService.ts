import crypto from 'node:crypto';
import type express from 'express';
import {
  commercialDb,
  type CommercialDatabaseStore,
  type CommercialUserRecord,
} from '../db/commercialStore';

export const SESSION_COOKIE_NAME = 'arcana_sid';
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

export interface PublicUserProfile {
  id: string;
  email: string;
  displayName: string;
  role: 'user' | 'admin';
  memoryOptIn: boolean;
  preferredStyle: 'gentle' | 'direct' | 'deep';
  createdAt: string;
}

export interface AuthenticatedContext {
  user: PublicUserProfile;
  sessionId: string;
  csrfToken: string;
  tokenHash: string;
}

export function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPasswordScrypt(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexHash] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hexHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function sha256Token(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function toPublicUser(u: CommercialUserRecord): PublicUserProfile {
  return {
    id: u.id,
    email: u.email,
    displayName: u.displayName,
    role: u.role,
    memoryOptIn: u.memoryOptIn,
    preferredStyle: u.preferredStyle,
    createdAt: u.createdAt,
  };
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

export function setSessionCookie(res: express.Response, rawToken: string): void {
  const isProd = process.env.NODE_ENV === 'production';
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
    ...(isProd ? ['Secure'] : []),
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearSessionCookie(res: express.Response): void {
  const isProd = process.env.NODE_ENV === 'production';
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
    ...(isProd ? ['Secure'] : []),
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export class AuthService {
  private readonly db: CommercialDatabaseStore;

  constructor(db: CommercialDatabaseStore = commercialDb) {
    this.db = db;
  }

  /**
   * Bootstraps an administrator account ONLY via explicit server-side environment secrets
   * (`ARCANA_ADMIN_EMAIL` + `ARCANA_ADMIN_PASSWORD`). Never allows public self-claim in production.
   */
  async bootstrapAdminFromEnv(): Promise<{ bootstrapped: boolean; email?: string }> {
    const adminEmail = process.env.ARCANA_ADMIN_EMAIL?.trim().toLowerCase();
    const adminPassword = process.env.ARCANA_ADMIN_PASSWORD?.trim();
    if (!adminEmail || !adminPassword || adminPassword.length < 12) {
      return { bootstrapped: false };
    }
    const existing = await this.db.findUserByEmail(adminEmail);
    if (existing) {
      return { bootstrapped: true, email: adminEmail };
    }
    await this.db.createUser({
      email: adminEmail,
      displayName: 'ARCANA Admin',
      passwordHash: hashPasswordScrypt(adminPassword),
      role: 'admin',
    });
    return { bootstrapped: true, email: adminEmail };
  }

  async register(params: {
    email: string;
    password: string;
    displayName: string;
  }): Promise<
    | { ok: true; user: PublicUserProfile; rawToken: string; csrfToken: string }
    | { ok: false; error: string }
  > {
    const email = params.email.trim().toLowerCase();
    const displayName = params.displayName.trim();
    const password = params.password;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
      return { ok: false, error: 'Địa chỉ email không hợp lệ.' };
    }
    if (displayName.length < 2 || displayName.length > 64) {
      return { ok: false, error: 'Tên hiển thị cần từ 2 đến 64 ký tự.' };
    }
    if (password.length < 8 || password.length > 128) {
      return { ok: false, error: 'Mật khẩu cần tối thiểu 8 ký tự để bảo vệ tài khoản.' };
    }

    const existing = await this.db.findUserByEmail(email);
    if (existing) {
      return { ok: false, error: 'Email này đã được đăng ký tài khoản.' };
    }

    const created = await this.db.createUser({
      email,
      displayName,
      passwordHash: hashPasswordScrypt(password),
      role: 'user',
    });

    const rawToken = crypto.randomBytes(32).toString('hex');
    const csrfToken = crypto.randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
    await this.db.createSession({
      userId: created.id,
      tokenHash: sha256Token(rawToken),
      csrfToken,
      expiresAt,
    });

    return {
      ok: true,
      user: toPublicUser(created),
      rawToken,
      csrfToken,
    };
  }

  async login(params: {
    email: string;
    password: string;
  }): Promise<
    | { ok: true; user: PublicUserProfile; rawToken: string; csrfToken: string }
    | { ok: false; error: string }
  > {
    const email = params.email.trim().toLowerCase();
    const user = await this.db.findUserByEmail(email);
    if (!user || !verifyPasswordScrypt(params.password, user.passwordHash)) {
      return { ok: false, error: 'Email hoặc mật khẩu chưa chính xác.' };
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const csrfToken = crypto.randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
    await this.db.createSession({
      userId: user.id,
      tokenHash: sha256Token(rawToken),
      csrfToken,
      expiresAt,
    });

    return {
      ok: true,
      user: toPublicUser(user),
      rawToken,
      csrfToken,
    };
  }

  async authenticateRequest(req: express.Request): Promise<AuthenticatedContext | null> {
    const cookies = parseCookies(req.headers.cookie);
    const headerSession =
      typeof req.headers['x-arcana-session'] === 'string'
        ? req.headers['x-arcana-session'].trim()
        : '';
    const rawToken = cookies[SESSION_COOKIE_NAME] || headerSession;
    if (!rawToken) return null;

    const tokenHash = sha256Token(rawToken);
    const session = await this.db.getSessionByTokenHash(tokenHash);
    if (!session) return null;

    const user = await this.db.findUserById(session.userId);
    if (!user) return null;

    return {
      user: toPublicUser(user),
      sessionId: session.id,
      csrfToken: session.csrfToken,
      tokenHash,
    };
  }

  async logout(tokenHash: string): Promise<void> {
    await this.db.revokeSession(tokenHash);
  }
}

export const authService = new AuthService();
