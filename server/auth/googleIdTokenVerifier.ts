import crypto from 'node:crypto';

/**
 * Official Google Identity Services (GIS) ID Token RS256 Cryptographic Verifier (§2 & §7).
 *
 * Security Guarantees:
 * - Verifies RS256 cryptographic signature against Google's official JWKS endpoint
 *   (`https://www.googleapis.com/oauth2/v3/certs`) using Node native `crypto.createPublicKey({ format: 'jwk' })`.
 * - Strictly enforces:
 *   1. `alg === 'RS256'`
 *   2. `iss` is `'https://accounts.google.com'` or `'accounts.google.com'`
 *   3. `aud` strictly equals server-configured `GOOGLE_CLIENT_ID`
 *   4. `exp` is valid (with small 30s clock-skew tolerance)
 *   5. `sub` (Google Subject ID) is a non-empty stable string
 *   6. If `email` is present, `email_verified === true` (no second ARCANA email verification required)
 * - Requests ONLY minimal basic identity claims (sub, name, picture, email) — NEVER Gmail/Drive/Contacts.
 */

const GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const ALLOWED_ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com']);
const CLOCK_SKEW_SECONDS = 30;

export interface VerifiedGoogleIdentity {
  sub: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  avatarUrl: string | null;
  issuer: string;
  audience: string;
  expiresAtSec: number;
}

export interface GoogleVerificationOutcome {
  ok: true;
  identity: VerifiedGoogleIdentity;
}

export interface GoogleVerificationFailure {
  ok: false;
  errorCode:
    | 'GOOGLE_AUTH_NOT_CONFIGURED'
    | 'INVALID_TOKEN_FORMAT'
    | 'INVALID_ALGORITHM'
    | 'UNKNOWN_SIGNING_KEY'
    | 'INVALID_SIGNATURE'
    | 'INVALID_ISSUER'
    | 'INVALID_AUDIENCE'
    | 'TOKEN_EXPIRED'
    | 'MISSING_SUBJECT'
    | 'EMAIL_NOT_VERIFIED'
    | 'JWKS_FETCH_FAILED';
  errorVi: string;
}

export type GoogleTokenVerifyResult = GoogleVerificationOutcome | GoogleVerificationFailure;

interface GoogleJwk {
  kid: string;
  kty: string;
  alg?: string;
  use?: string;
  n: string;
  e: string;
}

interface JwksCacheEntry {
  keys: Map<string, crypto.KeyObject>;
  expiresAtMs: number;
}

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const raw = Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function decodeBase64UrlBuffer(segment: string): Buffer | null {
  try {
    const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    return Buffer.from(padded + '='.repeat(padLen), 'base64');
  } catch {
    return null;
  }
}

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 3600;
  const match = /max-age=(\d+)/i.exec(cacheControl);
  if (!match) return 3600;
  const secs = Number(match[1]);
  return Number.isFinite(secs) && secs >= 60 ? Math.min(secs, 86400) : 3600;
}

export class GoogleIdTokenVerifier {
  private jwksCache: JwksCacheEntry | null = null;
  private readonly customKeys?: Map<string, crypto.KeyObject>;
  private readonly fetchFn: typeof fetch;

  constructor(options?: {
    /** Optional in-memory JWKS public keys for deterministic offline unit tests */
    staticPublicKeys?: Map<string, crypto.KeyObject>;
    fetchFn?: typeof fetch;
  }) {
    this.customKeys = options?.staticPublicKeys;
    this.fetchFn = options?.fetchFn ?? fetch;
  }

  private async getSigningKey(kid: string, forceRefresh = false): Promise<crypto.KeyObject | null> {
    if (this.customKeys) {
      return this.customKeys.get(kid) ?? null;
    }

    const now = Date.now();
    if (!forceRefresh && this.jwksCache && now < this.jwksCache.expiresAtMs) {
      const hit = this.jwksCache.keys.get(kid);
      if (hit) return hit;
    }

    const res = await this.fetchFn(GOOGLE_JWKS_URL, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`Google JWKS HTTP ${res.status}`);
    }
    const body = (await res.json()) as { keys?: GoogleJwk[] };
    const map = new Map<string, crypto.KeyObject>();
    for (const jwk of body.keys ?? []) {
      if (jwk.kid && jwk.kty === 'RSA' && jwk.n && jwk.e) {
        const keyObj = crypto.createPublicKey({
          key: { kty: 'RSA', n: jwk.n, e: jwk.e },
          format: 'jwk',
        });
        map.set(jwk.kid, keyObj);
      }
    }
    const ttlSec = parseMaxAgeSeconds(res.headers.get('cache-control'));
    this.jwksCache = {
      keys: map,
      expiresAtMs: now + ttlSec * 1000,
    };
    return map.get(kid) ?? null;
  }

  async verifyIdToken(params: {
    credential: string;
    expectedClientId: string;
    nowSec?: number;
  }): Promise<GoogleTokenVerifyResult> {
    const clientId = params.expectedClientId.trim();
    if (!clientId) {
      return {
        ok: false,
        errorCode: 'GOOGLE_AUTH_NOT_CONFIGURED',
        errorVi: 'Đăng nhập Google chưa được cấu hình GOOGLE_CLIENT_ID trên máy chủ.',
      };
    }

    const parts = (params.credential ?? '').trim().split('.');
    if (parts.length !== 3 || parts.some((p) => !p)) {
      return {
        ok: false,
        errorCode: 'INVALID_TOKEN_FORMAT',
        errorVi: 'Mã xác thực Google không đúng định dạng.',
      };
    }

    const [headerB64, payloadB64, sigB64] = parts;
    const header = decodeBase64UrlJson<{ alg?: string; kid?: string; typ?: string }>(headerB64);
    const payload = decodeBase64UrlJson<{
      iss?: string;
      aud?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean | string;
      name?: string;
      given_name?: string;
      picture?: string;
    }>(payloadB64);

    if (!header || !payload) {
      return {
        ok: false,
        errorCode: 'INVALID_TOKEN_FORMAT',
        errorVi: 'Không thể giải mã nội dung xác thực Google.',
      };
    }

    if (header.alg !== 'RS256' || !header.kid) {
      return {
        ok: false,
        errorCode: 'INVALID_ALGORITHM',
        errorVi: 'Thuật toán chữ ký Google không hợp lệ.',
      };
    }

    const sigBuf = decodeBase64UrlBuffer(sigB64);
    if (!sigBuf) {
      return {
        ok: false,
        errorCode: 'INVALID_SIGNATURE',
        errorVi: 'Chữ ký xác thực Google bị hỏng.',
      };
    }

    let pubKey: crypto.KeyObject | null = null;
    try {
      pubKey = await this.getSigningKey(header.kid, false);
      if (!pubKey && !this.customKeys) {
        // Automatic single key-rotation refresh if Google rotated JWKS
        pubKey = await this.getSigningKey(header.kid, true);
      }
    } catch {
      return {
        ok: false,
        errorCode: 'JWKS_FETCH_FAILED',
        errorVi: 'Không thể kết nối máy chủ khóa công khai Google để xác minh danh tính.',
      };
    }

    if (!pubKey) {
      return {
        ok: false,
        errorCode: 'UNKNOWN_SIGNING_KEY',
        errorVi: 'Không tìm thấy khóa công khai Google khớp với phiên đăng nhập.',
      };
    }

    const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8');
    const signatureValid = crypto.verify('RSA-SHA256', signingInput, pubKey, sigBuf);
    if (!signatureValid) {
      return {
        ok: false,
        errorCode: 'INVALID_SIGNATURE',
        errorVi: 'Chữ ký xác thực từ Google không hợp lệ.',
      };
    }

    // Strict claim verification
    if (!payload.iss || !ALLOWED_ISSUERS.has(payload.iss)) {
      return {
        ok: false,
        errorCode: 'INVALID_ISSUER',
        errorVi: 'Nguồn phát hành xác thực Google không hợp lệ.',
      };
    }

    if (payload.aud !== clientId) {
      return {
        ok: false,
        errorCode: 'INVALID_AUDIENCE',
        errorVi: 'Mã ứng dụng Google Client ID không khớp.',
      };
    }

    const nowSec = params.nowSec ?? Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || nowSec > payload.exp + CLOCK_SKEW_SECONDS) {
      return {
        ok: false,
        errorCode: 'TOKEN_EXPIRED',
        errorVi: 'Phiên xác thực Google đã hết hạn. Vui lòng thử lại.',
      };
    }

    const sub = typeof payload.sub === 'string' ? payload.sub.trim() : '';
    if (!sub || sub.length > 255) {
      return {
        ok: false,
        errorCode: 'MISSING_SUBJECT',
        errorVi: 'Thiếu mã định danh Google Subject ID.',
      };
    }

    const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
    const emailVerified = payload.email_verified === true || payload.email_verified === 'true';
    if (email && !emailVerified) {
      return {
        ok: false,
        errorCode: 'EMAIL_NOT_VERIFIED',
        errorVi: 'Tài khoản Google này chưa được Google xác minh email.',
      };
    }

    const rawName = (payload.name || payload.given_name || email.split('@')[0] || 'Người xem Tarot').trim();
    const displayName = rawName.replace(/[<>]/g, '').slice(0, 64) || 'Người xem Tarot';
    const avatarUrl =
      typeof payload.picture === 'string' && /^https:\/\//i.test(payload.picture.trim())
        ? payload.picture.trim().slice(0, 500)
        : null;

    return {
      ok: true,
      identity: {
        sub,
        email,
        emailVerified,
        displayName,
        avatarUrl,
        issuer: payload.iss,
        audience: payload.aud,
        expiresAtSec: payload.exp,
      },
    };
  }
}

export const googleIdTokenVerifier = new GoogleIdTokenVerifier();
