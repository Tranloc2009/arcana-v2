import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  CkeyConnectionStatus,
  CkeyProviderConfigSnapshot,
  DeepSeekErrorCategory,
} from '../../src/shared/types';

export const DEFAULT_CKEY_BASE_URL = 'https://api.xah.io/v1';
export const DEFAULT_CKEY_MODEL = 'deepseek-v4.1-flash';
export const DEFAULT_CKEY_TEMPERATURE = 0.7;
export const DEFAULT_CKEY_MAX_TOKENS = 1600;
export const DEFAULT_CKEY_TIMEOUT_MS = 90_000;
export const DEFAULT_SESSION_LIMIT = 10;
export const DEFAULT_DAILY_LIMIT = 30;

const DEFAULT_ALLOWED_HOSTS = new Set(['api.xah.io', 'api.ckey.vn', 'api.deepseek.com']);

interface EncryptedBlob {
  iv: string;
  tag: string;
  ciphertext: string;
}

interface PersistedCkeyState {
  baseUrl: string;
  model: string;
  encryptedApiKey: EncryptedBlob | null;
  temperature: number;
  maxTokens: number;
  sessionLimit: number;
  dailyLimit: number;
  dailyDate: string;
  dailyRequestCount: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalTokens: number;
  usageReportedByApi: boolean;
  adminOnlyCloudAi: boolean;
  adminPasscodeHash: { salt: string; hash: string } | null;
}

function todayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getAllowedHosts(): Set<string> {
  const hosts = new Set(DEFAULT_ALLOWED_HOSTS);
  const extra = process.env.CKEY_ALLOWED_HOSTS;
  if (extra) {
    for (const h of extra.split(',')) {
      const clean = h.trim().toLowerCase();
      if (clean) hosts.add(clean);
    }
  }
  return hosts;
}

function isBlockedPrivateOrLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  if (/^127\./.test(lower) || /^10\./.test(lower) || /^192\.168\./.test(lower)) {
    return true;
  }
  if (/^169\.254\./.test(lower)) {
    return true;
  }
  const match172 = /^172\.(\d+)\./.exec(lower);
  if (match172) {
    const second = Number(match172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

/**
 * Validates OpenAI-compatible Base URL against HTTPS + host allowlist + SSRF blocklist.
 */
export function validateSafeBaseUrl(rawUrl: string): { ok: true; normalized: string } | { ok: false; error: string } {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed) {
    return { ok: false, error: 'Base URL không được để trống.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Base URL không đúng định dạng URL hợp lệ.' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Chỉ chấp nhận kết nối HTTPS an toàn cho Base URL.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Base URL không được chứa thông tin xác thực trong đường dẫn.' };
  }
  if (isBlockedPrivateOrLoopbackHost(parsed.hostname)) {
    return { ok: false, error: 'Từ chối địa chỉ nội bộ hoặc loopback không hợp lệ.' };
  }
  const allowedHosts = getAllowedHosts();
  if (!allowedHosts.has(parsed.hostname.toLowerCase())) {
    return {
      ok: false,
      error: `Host "${parsed.hostname}" chưa nằm trong danh sách cho phép (${Array.from(allowedHosts).join(', ')}).`,
    };
  }
  const cleanPath = parsed.pathname.replace(/\/+$/, '');
  return { ok: true, normalized: `${parsed.origin}${cleanPath || '/v1'}` };
}

export function maskSecretKey(secret: string): string {
  const clean = secret.trim();
  if (clean.length <= 8) return '••••••••';
  const prefix = clean.slice(0, 3);
  const suffix = clean.slice(-4);
  return `${prefix}••••••${suffix}`;
}

function hashPasscode(passcode: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 32).toString('hex');
  return { salt, hash: derived };
}

function verifyPasscodeHash(passcode: string, stored: { salt: string; hash: string }): boolean {
  const candidate = crypto.scryptSync(passcode, stored.salt, 32);
  const expected = Buffer.from(stored.hash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export class CkeyConfigStore {
  private readonly dataDir: string;
  private readonly statePath: string;
  private readonly masterKeyPath: string;
  private masterKey: Buffer | null = null;
  private persisted: PersistedCkeyState;

  // Ephemeral runtime counters & status (session-scoped)
  private sessionRequestCount = 0;
  private connectionStatus: CkeyConnectionStatus = 'NOT_CONFIGURED';
  private apiVerified = false;
  private lastError: string | null = null;
  private lastErrorCategory: DeepSeekErrorCategory | null = null;
  private lastErrorCode: string | null = null;
  private lastLatencyMs = 0;
  private lastUpdatedAt = new Date().toISOString();

  // In-memory admin session tokens (token -> expiryMs)
  private readonly adminTokens = new Map<string, number>();

  // In-flight & rapid duplicate request guard (fingerprint -> timestamp)
  private readonly inFlightRequests = new Map<string, number>();
  private readonly recentFingerprints = new Map<string, number>();

  constructor(dataDir = path.resolve(process.cwd(), 'data')) {
    this.dataDir = dataDir;
    this.statePath = path.resolve(dataDir, '.ckey-runtime-state.json');
    this.masterKeyPath = path.resolve(dataDir, '.ckey-master.key');
    this.persisted = this.loadPersistedState();
    this.syncConnectionStatus();
  }

  private ensureSafeDataDir() {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true, mode: 0o700 });
    }
  }

  private getOrCreateMasterKey(): Buffer {
    if (this.masterKey) return this.masterKey;
    const envSalt = process.env.ARCANA_SECRET_SALT?.trim();
    if (envSalt && envSalt.length >= 16) {
      this.masterKey = crypto.createHash('sha256').update(envSalt).digest();
      return this.masterKey;
    }

    this.ensureSafeDataDir();
    if (fs.existsSync(this.masterKeyPath)) {
      try {
        const hex = fs.readFileSync(this.masterKeyPath, 'utf8').trim();
        const buf = Buffer.from(hex, 'hex');
        if (buf.length === 32) {
          this.masterKey = buf;
          return buf;
        }
      } catch {
        // Regenerate below if unreadable
      }
    }

    const fresh = crypto.randomBytes(32);
    fs.writeFileSync(this.masterKeyPath, fresh.toString('hex'), { mode: 0o600 });
    this.masterKey = fresh;
    return fresh;
  }

  private encryptSecret(plaintext: string): EncryptedBlob {
    const key = this.getOrCreateMasterKey();
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return {
      iv: iv.toString('hex'),
      tag: tag.toString('hex'),
      ciphertext: encrypted.toString('hex'),
    };
  }

  private decryptSecret(blob: EncryptedBlob | null): string | null {
    if (!blob) return null;
    try {
      const key = this.getOrCreateMasterKey();
      const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        key,
        Buffer.from(blob.iv, 'hex')
      );
      decipher.setAuthTag(Buffer.from(blob.tag, 'hex'));
      const decrypted = Buffer.concat([
        decipher.update(Buffer.from(blob.ciphertext, 'hex')),
        decipher.final(),
      ]);
      return decrypted.toString('utf8').trim() || null;
    } catch {
      return null;
    }
  }

  private createDefaultPersistedState(): PersistedCkeyState {
    const envBase = process.env.CKEY_BASE_URL?.trim();
    const validBase = envBase ? validateSafeBaseUrl(envBase) : null;
    return {
      baseUrl: validBase && validBase.ok ? validBase.normalized : DEFAULT_CKEY_BASE_URL,
      model: process.env.CKEY_MODEL?.trim() || DEFAULT_CKEY_MODEL,
      encryptedApiKey: null,
      temperature: DEFAULT_CKEY_TEMPERATURE,
      maxTokens: DEFAULT_CKEY_MAX_TOKENS,
      sessionLimit: DEFAULT_SESSION_LIMIT,
      dailyLimit: DEFAULT_DAILY_LIMIT,
      dailyDate: todayDateKey(),
      dailyRequestCount: 0,
      totalInputTokens: 0,
      totalOutputTokens: 0,
      totalTokens: 0,
      usageReportedByApi: false,
      adminOnlyCloudAi:
        process.env.ARCANA_ADMIN_ONLY_CLOUD_AI === 'true'
          ? true
          : process.env.ARCANA_ADMIN_ONLY_CLOUD_AI === 'false'
            ? false
            : process.env.NODE_ENV !== 'production',
      adminPasscodeHash: null,
    };
  }

  private loadPersistedState(): PersistedCkeyState {
    const defaults = this.createDefaultPersistedState();
    if (!fs.existsSync(this.statePath)) return defaults;
    try {
      const parsed = JSON.parse(
        fs.readFileSync(this.statePath, 'utf8')
      ) as Partial<PersistedCkeyState>;
      const baseCheck = parsed.baseUrl ? validateSafeBaseUrl(parsed.baseUrl) : null;
      const merged: PersistedCkeyState = {
        ...defaults,
        ...parsed,
        baseUrl: baseCheck && baseCheck.ok ? baseCheck.normalized : defaults.baseUrl,
        model:
          typeof parsed.model === 'string' && parsed.model.trim()
            ? parsed.model.trim()
            : defaults.model,
        temperature:
          typeof parsed.temperature === 'number' && parsed.temperature >= 0 && parsed.temperature <= 1.5
            ? parsed.temperature
            : defaults.temperature,
        maxTokens:
          typeof parsed.maxTokens === 'number' && parsed.maxTokens >= 128 && parsed.maxTokens <= 4096
            ? Math.round(parsed.maxTokens)
            : defaults.maxTokens,
        sessionLimit:
          typeof parsed.sessionLimit === 'number' && parsed.sessionLimit >= 1 && parsed.sessionLimit <= 200
            ? Math.round(parsed.sessionLimit)
            : defaults.sessionLimit,
        dailyLimit:
          typeof parsed.dailyLimit === 'number' && parsed.dailyLimit >= 1 && parsed.dailyLimit <= 500
            ? Math.round(parsed.dailyLimit)
            : defaults.dailyLimit,
      };
      if (merged.dailyDate !== todayDateKey()) {
        merged.dailyDate = todayDateKey();
        merged.dailyRequestCount = 0;
      }
      return merged;
    } catch {
      return defaults;
    }
  }

  private savePersistedState() {
    this.ensureSafeDataDir();
    fs.writeFileSync(this.statePath, JSON.stringify(this.persisted, null, 2), {
      mode: 0o600,
    });
  }

  private rolloverDailyBudgetIfNeeded() {
    const today = todayDateKey();
    if (this.persisted.dailyDate !== today) {
      this.persisted.dailyDate = today;
      this.persisted.dailyRequestCount = 0;
      this.savePersistedState();
    }
  }

  /**
   * Resolves API key strictly on the server:
   * 1. Server-saved encrypted secret (if user updated/saved key explicitly), OR
   * 2. Server environment variable CKEY_API_KEY / DEEPSEEK_API_KEY.
   */
  getResolvedApiKey(): { key: string | null; source: 'env' | 'server_secret' | 'none' } {
    const saved = this.decryptSecret(this.persisted.encryptedApiKey);
    if (saved) return { key: saved, source: 'server_secret' };

    const envKey = (process.env.CKEY_API_KEY || process.env.DEEPSEEK_API_KEY || '').trim();
    if (envKey && envKey !== 'MY_CKEY_API_KEY') {
      return { key: envKey, source: 'env' };
    }
    return { key: null, source: 'none' };
  }

  private syncConnectionStatus() {
    const { key } = this.getResolvedApiKey();
    if (!key) {
      this.connectionStatus = 'NOT_CONFIGURED';
      this.apiVerified = false;
    } else if (!this.apiVerified && this.connectionStatus === 'NOT_CONFIGURED') {
      this.connectionStatus = 'CONFIGURED_UNVERIFIED';
    }
  }

  getAdminStatus(): { configured: boolean; source: 'env' | 'claimed' | 'unclaimed' } {
    const envPass = process.env.ARCANA_ADMIN_PASSCODE?.trim();
    if (envPass && envPass.length >= 4) {
      return { configured: true, source: 'env' };
    }
    if (this.persisted.adminPasscodeHash) {
      return { configured: true, source: 'claimed' };
    }
    return { configured: false, source: 'unclaimed' };
  }

  claimAdminPasscode(passcode: string): { ok: true; token: string } | { ok: false; error: string } {
    const clean = passcode.trim();
    if (clean.length < 4 || clean.length > 64) {
      return { ok: false, error: 'Mã quản trị viên cần từ 4 đến 64 ký tự.' };
    }
    const status = this.getAdminStatus();
    if (status.configured) {
      return {
        ok: false,
        error: 'Mã quản trị viên đã được thiết lập trước đó. Vui lòng đăng nhập bằng mã hiện có.',
      };
    }
    this.persisted.adminPasscodeHash = hashPasscode(clean);
    this.savePersistedState();
    const token = this.issueAdminToken();
    return { ok: true, token };
  }

  unlockAdmin(passcode: string): { ok: true; token: string } | { ok: false; error: string } {
    const clean = passcode.trim();
    const envPass = process.env.ARCANA_ADMIN_PASSCODE?.trim();
    if (envPass && envPass.length >= 4) {
      const a = Buffer.from(clean);
      const b = Buffer.from(envPass);
      const match = a.length === b.length && crypto.timingSafeEqual(a, b);
      if (!match) {
        return { ok: false, error: 'Mã quản trị viên không chính xác.' };
      }
      return { ok: true, token: this.issueAdminToken() };
    }
    if (!this.persisted.adminPasscodeHash) {
      return {
        ok: false,
        error: 'Chưa thiết lập mã quản trị viên. Hãy tạo mã quản trị lần đầu.',
      };
    }
    if (!verifyPasscodeHash(clean, this.persisted.adminPasscodeHash)) {
      return { ok: false, error: 'Mã quản trị viên không chính xác.' };
    }
    return { ok: true, token: this.issueAdminToken() };
  }

  private issueAdminToken(): string {
    const token = crypto.randomBytes(32).toString('hex');
    const ttlMs = 12 * 60 * 60 * 1000;
    this.adminTokens.set(token, Date.now() + ttlMs);
    return token;
  }

  verifyAdminToken(token?: string | null): boolean {
    if (!token) return false;
    const expiry = this.adminTokens.get(token);
    if (!expiry) return false;
    if (Date.now() > expiry) {
      this.adminTokens.delete(token);
      return false;
    }
    return true;
  }

  revokeAdminToken(token?: string | null) {
    if (token) this.adminTokens.delete(token);
  }

  checkAdminAccess(
    token?: string | null,
    requireForConfigMutation = false
  ): { ok: true } | { ok: false; code: 'ADMIN_UNCLAIMED' | 'ADMIN_REQUIRED'; error: string } {
    const status = this.getAdminStatus();
    const enforced = requireForConfigMutation || this.persisted.adminOnlyCloudAi;
    if (!enforced) return { ok: true };

    if (!status.configured) {
      return {
        ok: false,
        code: 'ADMIN_UNCLAIMED',
        error:
          'Vui lòng tạo mã quản trị viên lần đầu trong Cài đặt trước khi cấu hình khóa CKEY hoặc gọi Cloud AI trả phí.',
      };
    }
    if (!this.verifyAdminToken(token)) {
      return {
        ok: false,
        code: 'ADMIN_REQUIRED',
        error:
          'Chỉ quản trị viên đã xác thực mới được cấu hình khóa API hoặc sử dụng Cloud AI trong giai đoạn thử nghiệm.',
      };
    }
    return { ok: true };
  }

  updateConfig(patch: {
    baseUrl?: string;
    model?: string;
    apiKey?: string;
    temperature?: number;
    maxTokens?: number;
    sessionLimit?: number;
    dailyLimit?: number;
    adminOnlyCloudAi?: boolean;
  }): { ok: true; snapshot: CkeyProviderConfigSnapshot } | { ok: false; error: string } {
    if (typeof patch.baseUrl === 'string') {
      const check = validateSafeBaseUrl(patch.baseUrl);
      if (!check.ok) return { ok: false, error: check.error };
      this.persisted.baseUrl = check.normalized;
    }
    if (typeof patch.model === 'string') {
      const cleanModel = patch.model.trim();
      if (!cleanModel || cleanModel.length > 100 || !/^[a-zA-Z0-9._:/-]+$/.test(cleanModel)) {
        return { ok: false, error: 'Model ID không hợp lệ.' };
      }
      this.persisted.model = cleanModel;
    }
    if (typeof patch.apiKey === 'string' && patch.apiKey.trim().length > 0) {
      const cleanKey = patch.apiKey.trim();
      if (cleanKey.length < 8 || cleanKey.length > 300) {
        return { ok: false, error: 'Độ dài API Key không hợp lệ.' };
      }
      this.persisted.encryptedApiKey = this.encryptSecret(cleanKey);
      this.apiVerified = false;
      this.connectionStatus = 'CONFIGURED_UNVERIFIED';
      this.lastError = null;
      this.lastErrorCategory = null;
      this.lastErrorCode = null;
    }
    if (typeof patch.temperature === 'number' && Number.isFinite(patch.temperature)) {
      this.persisted.temperature = Math.min(1.5, Math.max(0, Number(patch.temperature.toFixed(2))));
    }
    if (typeof patch.maxTokens === 'number' && Number.isFinite(patch.maxTokens)) {
      this.persisted.maxTokens = Math.min(4096, Math.max(128, Math.round(patch.maxTokens)));
    }
    if (typeof patch.sessionLimit === 'number' && Number.isFinite(patch.sessionLimit)) {
      this.persisted.sessionLimit = Math.min(200, Math.max(1, Math.round(patch.sessionLimit)));
    }
    if (typeof patch.dailyLimit === 'number' && Number.isFinite(patch.dailyLimit)) {
      this.persisted.dailyLimit = Math.min(500, Math.max(1, Math.round(patch.dailyLimit)));
    }
    if (typeof patch.adminOnlyCloudAi === 'boolean') {
      this.persisted.adminOnlyCloudAi = patch.adminOnlyCloudAi;
    }

    this.savePersistedState();
    this.syncConnectionStatus();
    this.lastUpdatedAt = new Date().toISOString();
    return { ok: true, snapshot: this.getSnapshot() };
  }

  clearApiKey(): CkeyProviderConfigSnapshot {
    this.persisted.encryptedApiKey = null;
    this.apiVerified = false;
    this.lastError = null;
    this.lastErrorCategory = null;
    this.lastErrorCode = null;
    this.savePersistedState();
    this.syncConnectionStatus();
    this.lastUpdatedAt = new Date().toISOString();
    return this.getSnapshot();
  }

  /**
   * Reserves budget & deduplication slot BEFORE calling paid DeepSeek API.
   */
  reservePaidCallSlot(fingerprint: string):
    | { ok: true }
    | { ok: false; code: 'DUPLICATE_IN_FLIGHT' | 'SESSION_LIMIT_REACHED' | 'DAILY_LIMIT_REACHED'; error: string } {
    this.rolloverDailyBudgetIfNeeded();
    const now = Date.now();

    // Clean expired recent fingerprints (> 8s)
    for (const [k, ts] of this.recentFingerprints.entries()) {
      if (now - ts > 8_000) this.recentFingerprints.delete(k);
    }

    if (this.inFlightRequests.has(fingerprint) || this.recentFingerprints.has(fingerprint)) {
      return {
        ok: false,
        code: 'DUPLICATE_IN_FLIGHT',
        error:
          'Yêu cầu trùng lặp đang được xử lý (chống bấm đúp để tránh trừ phí hai lần). Vui lòng đợi hoàn tất.',
      };
    }

    if (this.sessionRequestCount >= this.persisted.sessionLimit) {
      return {
        ok: false,
        code: 'SESSION_LIMIT_REACHED',
        error: `Đã đạt giới hạn ngân sách phiên (${this.sessionRequestCount}/${this.persisted.sessionLimit} lượt). Tăng giới hạn trong Cài đặt hoặc chuyển sang Offline.`,
      };
    }

    if (this.persisted.dailyRequestCount >= this.persisted.dailyLimit) {
      return {
        ok: false,
        code: 'DAILY_LIMIT_REACHED',
        error: `Đã đạt giới hạn ngân sách ngày ${this.persisted.dailyDate} (${this.persisted.dailyRequestCount}/${this.persisted.dailyLimit} lượt). Hệ thống dừng gọi API để bảo vệ số dư.`,
      };
    }

    this.inFlightRequests.set(fingerprint, now);
    this.recentFingerprints.set(fingerprint, now);
    return { ok: true };
  }

  releasePaidCallSlot(fingerprint: string) {
    this.inFlightRequests.delete(fingerprint);
  }

  recordSuccess(params: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    usageReported: boolean;
    latencyMs: number;
    verified: boolean;
  }) {
    this.rolloverDailyBudgetIfNeeded();
    this.sessionRequestCount += 1;
    this.persisted.dailyRequestCount += 1;
    if (params.usageReported) {
      this.persisted.totalInputTokens += params.inputTokens;
      this.persisted.totalOutputTokens += params.outputTokens;
      this.persisted.totalTokens += params.totalTokens;
      this.persisted.usageReportedByApi = true;
    }
    this.lastLatencyMs = params.latencyMs;
    if (params.verified) {
      this.apiVerified = true;
      this.connectionStatus = 'CONNECTED';
    }
    this.lastError = null;
    this.lastErrorCategory = null;
    this.lastErrorCode = null;
    this.lastUpdatedAt = new Date().toISOString();
    this.savePersistedState();
  }

  recordFailure(params: {
    category: DeepSeekErrorCategory;
    code: string;
    message: string;
    latencyMs?: number;
    countAgainstBudget?: boolean;
  }) {
    this.rolloverDailyBudgetIfNeeded();
    if (params.countAgainstBudget) {
      this.sessionRequestCount += 1;
      this.persisted.dailyRequestCount += 1;
      this.savePersistedState();
    }
    this.lastLatencyMs = params.latencyMs ?? 0;
    this.lastError = params.message;
    this.lastErrorCategory = params.category;
    this.lastErrorCode = params.code;
    if (params.category === 'api_error' || params.category === 'auth_error') {
      this.connectionStatus = this.getResolvedApiKey().key ? 'ERROR' : 'NOT_CONFIGURED';
      if (params.code === 'UNAUTHORIZED_API_KEY' || params.code === 'INSUFFICIENT_BALANCE') {
        this.apiVerified = false;
      }
    }
    this.lastUpdatedAt = new Date().toISOString();
  }

  getSnapshot(): CkeyProviderConfigSnapshot {
    this.rolloverDailyBudgetIfNeeded();
    const resolved = this.getResolvedApiKey();
    const admin = this.getAdminStatus();
    const baseUrl = this.persisted.baseUrl;
    return {
      providerId: 'deepseek_ckey',
      providerLabel: 'CKEY / XAH.IO (OpenAI Compatible)',
      baseUrl,
      endpoint: `${baseUrl}/chat/completions`,
      model: this.persisted.model,
      apiKeyConfigured: Boolean(resolved.key),
      apiKeySource: resolved.source,
      apiKeyMasked: resolved.key ? maskSecretKey(resolved.key) : null,
      connectionStatus: resolved.key ? this.connectionStatus : 'NOT_CONFIGURED',
      apiVerified: Boolean(resolved.key) && this.apiVerified,
      lastError: this.lastError,
      lastErrorCategory: this.lastErrorCategory,
      lastErrorCode: this.lastErrorCode,
      temperature: this.persisted.temperature,
      maxTokens: this.persisted.maxTokens,
      timeoutMs: DEFAULT_CKEY_TIMEOUT_MS,
      sessionRequestCount: this.sessionRequestCount,
      sessionLimit: this.persisted.sessionLimit,
      dailyRequestCount: this.persisted.dailyRequestCount,
      dailyLimit: this.persisted.dailyLimit,
      dailyDate: this.persisted.dailyDate,
      totalInputTokens: this.persisted.totalInputTokens,
      totalOutputTokens: this.persisted.totalOutputTokens,
      totalTokens: this.persisted.totalTokens,
      usageReportedByApi: this.persisted.usageReportedByApi,
      lastLatencyMs: this.lastLatencyMs,
      adminOnlyCloudAi: this.persisted.adminOnlyCloudAi,
      adminConfigured: admin.configured,
      adminSource: admin.source,
      lastUpdatedAt: this.lastUpdatedAt,
    };
  }
}

export const ckeyConfigStore = new CkeyConfigStore();
