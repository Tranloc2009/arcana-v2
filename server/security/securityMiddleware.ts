import type express from 'express';
import { authService, type AuthenticatedContext } from '../auth/authService';
import { ckeyConfigStore } from '../providers/ckeyConfigStore';
import { costProtectionGuard } from './costProtection';

export interface RequestWithAuth extends express.Request {
  auth?: AuthenticatedContext | null;
}

export function extractClientIp(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress ?? req.ip ?? '127.0.0.1';
}

export function extractLegacyAdminToken(req: express.Request): string | null {
  const headerToken = req.headers['x-arcana-admin-token'];
  if (typeof headerToken === 'string' && headerToken.trim()) {
    return headerToken.trim();
  }
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')) {
    const token = auth.slice(7).trim();
    return token || null;
  }
  return null;
}

/**
 * OWASP Security Headers & CSP Middleware (§28).
 */
export function applySecurityHeaders(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const isProd = process.env.NODE_ENV === 'production';

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  // Required by official Google Identity Services (GIS) One Tap & Sign-In popup (§2)
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');

  if (isProd) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  // Strict CSP compatible with React + Three.js WebGL + official Google Identity Services + Vite dev HMR when !isProd
  const scriptSrc = isProd
    ? "'self' https://accounts.google.com/gsi/client"
    : "'self' 'unsafe-inline' 'unsafe-eval' https://accounts.google.com/gsi/client";
  const csp = [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
    "img-src 'self' data: blob: https://lh3.googleusercontent.com https://*.googleusercontent.com",
    "font-src 'self' data:",
    "connect-src 'self' ws: wss: https://accounts.google.com/gsi/",
    "frame-src 'self' https://accounts.google.com/gsi/",
    "worker-src 'self' blob:",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
  res.setHeader('Content-Security-Policy', csp);

  // CORS allowlist enforcement
  const origin = req.headers.origin;
  if (origin) {
    const allowedOrigins = (process.env.CORS_ALLOWLIST ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const sameHostOrigin = `${req.protocol}://${req.get('host')}`;
    if (origin === sameHostOrigin || allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, X-ARCANA-CSRF, X-ARCANA-ADMIN-TOKEN, X-IDEMPOTENCY-KEY, Authorization'
      );
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    } else if (req.method === 'OPTIONS') {
      res.status(403).json({ error: 'Origin không nằm trong danh sách cho phép (CORS).' });
      return;
    }
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  next();
}

/**
 * Populates `req.auth` without blocking anonymous Offline / public reads.
 */
export async function attachSessionAuth(
  req: RequestWithAuth,
  _res: express.Response,
  next: express.NextFunction
): Promise<void> {
  try {
    req.auth = await authService.authenticateRequest(req);
  } catch {
    req.auth = null;
  }
  next();
}

/**
 * Requires a valid authenticated user session + CSRF header check on mutating cookie requests.
 */
export function requireUserAuth(
  req: RequestWithAuth,
  res: express.Response,
  next: express.NextFunction
): void {
  if (!req.auth) {
    res.status(401).json({
      error: 'Vui lòng đăng nhập tài khoản THE ARCANA để sử dụng tính năng này.',
      errorCode: 'AUTH_REQUIRED',
    });
    return;
  }

  const isMutating = !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase());
  const usesCookieAuth = Boolean(req.headers.cookie?.includes('arcana_sid='));
  if (isMutating && usesCookieAuth) {
    const csrfHeader =
      typeof req.headers['x-arcana-csrf'] === 'string' ? req.headers['x-arcana-csrf'].trim() : '';
    if (!csrfHeader || csrfHeader !== req.auth.csrfToken) {
      res.status(403).json({
        error: 'Thiếu hoặc sai mã bảo vệ CSRF. Vui lòng tải lại trang và thử lại.',
        errorCode: 'CSRF_INVALID',
      });
      return;
    }
  }

  next();
}

/**
 * Server-side Admin RBAC Guard (§28):
 * Protects corpus import/reload/report, training lab, benchmarks, provider config, and cost controls.
 * Grants access ONLY to:
 *   1. Authenticated user with `role === 'admin'` (bootstrapped via server env), OR
 *   2. Valid unlocked admin token issued by `ckeyConfigStore` (when passcode configured on server).
 */
export function isRequestAdminAuthorized(req: RequestWithAuth): boolean {
  if (req.auth?.user.role === 'admin') {
    return true;
  }
  const token = extractLegacyAdminToken(req);
  if (token && ckeyConfigStore.verifyAdminToken(token)) {
    return true;
  }
  return false;
}

export function requireAdminAuth(
  req: RequestWithAuth,
  res: express.Response,
  next: express.NextFunction
): void {
  if (!isRequestAdminAuthorized(req)) {
    res.status(403).json({
      error: 'Khu vực quản trị yêu cầu quyền Admin được xác thực phía máy chủ.',
      errorCode: 'ADMIN_FORBIDDEN',
    });
    return;
  }
  next();
}

/**
 * General per-IP rate limiting middleware for auth & public endpoints.
 */
export function createIpRateLimiter(bucket: string, maxPerMinute: number) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const ip = extractClientIp(req);
    if (!costProtectionGuard.checkAndAcquireGeneralRateLimit(ip, bucket, maxPerMinute)) {
      res.status(429).json({
        error: 'Bạn thao tác quá nhanh. Vui lòng đợi một phút trước khi thử lại.',
        errorCode: 'RATE_LIMITED',
      });
      return;
    }
    next();
  };
}

/**
 * Sanitizes short plain-text user fields (display names, notes) to prevent stored XSS payloads.
 */
export function sanitizePlainTextField(raw: string, maxLen = 200): string {
  return raw
    .normalize('NFC')
    .replace(/[<>]/g, '')
    .replace(/javascript:/gi, '')
    .trim()
    .slice(0, maxLen);
}
