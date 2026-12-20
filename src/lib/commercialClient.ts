import type { PlanOverridePatch, ProductPackageId, ProductPackageSpec } from '../shared/productCatalog';
import type {
  AdminEconomyOverview,
  EconomyRuntimeConfig,
  IntelligenceBudgetMode,
  IntelligenceBudgetProfile,
  UsageFormulaConfig,
  UsageQuotaSnapshot,
  WelcomePreviewPayload,
} from '../shared/usageEconomy';
import type { DrawnCard, ReadingStyle, SafetyAssessment, SpreadType, TarotReadingStructured } from '../shared/types';

export interface ConsumerPublicConfig {
  productName: string;
  edition: string;
  maxQuestionLength: number;
  maxFollowUpLength: number;
  offlineFreeAvailable: boolean;
  hybridAiAvailable: boolean;
  welcomeReadingAvailable: boolean;
  guestTrialEnabled?: boolean;
  welcomeReadingProviderMode: 'deepseek_ckey_live' | 'staging_symbolic_preview';
  googleOAuthConfigured: boolean;
  googleAuth?: {
    configured: boolean;
    clientId: string | null;
    oneTapEnabled: boolean;
    stagingMockEnabled: boolean;
  };
  budgetModes: IntelligenceBudgetProfile[];
  defaultBudgetMode: IntelligenceBudgetMode;
  formulaVersion: string;
  corpusReady: boolean;
  catalog: ProductPackageSpec[];
  payment: {
    manualMB?: boolean;
    provider: 'payos_live' | 'payos_mock_staging' | 'mb_manual';
    livePaymentEnabled: boolean;
    statusTag: string;
    noticeVi: string;
    databaseBackend: string;
  };
  adminAuthorized: boolean;
  devLabAccessible: boolean;
  welcomeNoticeVi: string;
  privacyDisclosureVi: string;
}

export interface ConsumerUser {
  id: string;
  email: string;
  displayName: string;
  authProvider?: 'google' | 'admin_local' | 'email';
  avatarUrl?: string | null;
  role: 'user' | 'admin';
  memoryOptIn: boolean;
  preferredStyle: 'gentle' | 'direct' | 'deep';
  createdAt: string;
}

export interface ConsumerAuthState {
  authenticated: boolean;
  user: ConsumerUser | null;
  csrfToken: string | null;
  quota: UsageQuotaSnapshot | null;
  isAdmin: boolean;
}

export interface ConsumerOrder {
  orderCode: number;
  packageId: ProductPackageId;
  amountVnd: number;
  durationDays?: number;
  fiveHourLimitSnapshot?: number;
  weeklyLimitSnapshot?: number;
  status: 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED' | 'FAILED';
  provider: 'payos_live' | 'payos_mock_staging';
  checkoutUrl: string | null;
  qrCode: string | null;
  providerTxId: string | null;
  expiresAt: string;
  paidAt: string | null;
  createdAt: string;
}

export interface ConsumerUsageEvent {
  id: string;
  actionType: 'READING' | 'FOLLOWUP';
  budgetMode: IntelligenceBudgetMode;
  planId: ProductPackageId;
  reservedPoints: number;
  actualPoints: number;
  status: 'RESERVED' | 'SETTLED' | 'REFUNDED';
  usageSource: 'provider' | 'estimated';
  errorCode: string | null;
  createdAt: string;
  settledAt: string | null;
}

export interface WelcomeReadingApiResponse {
  ok?: boolean;
  idempotentReplay?: boolean;
  blockedBySafety: boolean;
  safety?: SafetyAssessment;
  preview?: WelcomePreviewPayload;
  trialReading?: {
    structured: TarotReadingStructured;
    meta: { provider: 'deepseek_ckey'; isMock: false; apiVerified: true; responseTimeMs: number };
  };
  error?: string;
  errorCode?: string;
  allowOfflineFallback?: boolean;
  challengeRequired?: boolean;
}

export interface WelcomeUnlockApiResponse {
  ok: boolean;
  idempotentReplay?: boolean;
  reading?: {
    welcomeId: string;
    question: string;
    spreadType: string;
    cards: WelcomePreviewPayload['cards'];
    fullResponse: {
      structured: TarotReadingStructured;
      meta?: Record<string, unknown>;
    };
    providerMode: WelcomePreviewPayload['providerMode'];
    unlockedAt: string;
  };
  quota?: UsageQuotaSnapshot;
  zeroApiCostUnlocked?: boolean;
  zeroQuotaDeducted?: boolean;
  error?: string;
  errorCode?: string;
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string; errorCode?: string };
  if (!res.ok) {
    const err = new Error(data.error || `Yêu cầu thất bại (HTTP ${res.status}).`) as Error & {
      errorCode?: string;
      status?: number;
      payload?: unknown;
    };
    err.errorCode = data.errorCode;
    err.status = res.status;
    err.payload = data;
    throw err;
  }
  return data;
}

export async function fetchConsumerPublicConfig(): Promise<ConsumerPublicConfig> {
  return fetchJson<ConsumerPublicConfig>('/api/public/config', { method: 'GET', cache: 'no-store' });
}

export async function initGuestSession(): Promise<{
  ok: boolean;
  guestActive: boolean;
  welcomeUsed: boolean;
  pendingWelcomeId: string | null;
  welcomeAvailable: boolean;
}> {
  return fetchJson('/api/guest/session', { method: 'POST', body: JSON.stringify({}) });
}

export async function requestWelcomeReading(input: {
  question: string;
  spreadType: SpreadType;
  drawnCards: DrawnCard[];
  style: ReadingStyle;
  idempotencyKey?: string;
}): Promise<WelcomeReadingApiResponse> {
  const headers: Record<string, string> = {};
  if (input.idempotencyKey) headers['X-IDEMPOTENCY-KEY'] = input.idempotencyKey;
  return fetchJson<WelcomeReadingApiResponse>('/api/welcome/reading', {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  });
}

export async function unlockWelcomeReading(
  welcomeId: string,
  csrfToken: string
): Promise<WelcomeUnlockApiResponse> {
  return fetchJson<WelcomeUnlockApiResponse>(`/api/welcome/${encodeURIComponent(welcomeId)}/unlock`, {
    method: 'POST',
    headers: { 'X-ARCANA-CSRF': csrfToken },
    body: JSON.stringify({}),
  });
}

export async function fetchCurrentAuth(): Promise<ConsumerAuthState> {
  const data = await fetchJson<{
    authenticated: boolean;
    user: ConsumerUser | null;
    csrfToken?: string;
    quota: UsageQuotaSnapshot | null;
    isAdmin?: boolean;
  }>('/api/auth/me', { method: 'GET' });
  return {
    authenticated: Boolean(data.authenticated),
    user: data.user ?? null,
    csrfToken: data.csrfToken ?? null,
    quota: data.quota ?? null,
    isAdmin: Boolean(data.isAdmin),
  };
}

export async function verifyGoogleIdToken(
  credential: string
): Promise<ConsumerAuthState & { isNewUser: boolean }> {
  const data = await fetchJson<{
    ok: boolean;
    isNewUser: boolean;
    user: ConsumerUser;
    csrfToken: string;
    quota: UsageQuotaSnapshot;
  }>('/api/auth/google/verify', {
    method: 'POST',
    body: JSON.stringify({ credential }),
  });
  return {
    authenticated: true,
    isNewUser: Boolean(data.isNewUser),
    user: data.user,
    csrfToken: data.csrfToken,
    quota: data.quota,
    isAdmin: data.user.role === 'admin',
  };
}

export async function authenticateEmail(
  mode: 'register' | 'login', email: string, password: string
): Promise<ConsumerAuthState & { isNewUser: boolean }> {
  const data = await fetchJson<{
    ok: boolean;
    isNewUser: boolean;
    user: ConsumerUser;
    csrfToken: string;
    quota: UsageQuotaSnapshot;
  }>(`/api/auth/${mode}`, {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  return {
    authenticated: true,
    isNewUser: Boolean(data.isNewUser),
    user: data.user,
    csrfToken: data.csrfToken,
    quota: data.quota,
    isAdmin: data.user.role === 'admin',
  };
}

export async function loginWithStagingMockGoogle(input?: {
  mockSub?: string;
  displayName?: string;
  email?: string;
}): Promise<ConsumerAuthState & { isNewUser: boolean; stagingMock: boolean }> {
  const data = await fetchJson<{
    ok: boolean;
    stagingMock: boolean;
    isNewUser: boolean;
    user: ConsumerUser;
    csrfToken: string;
    quota: UsageQuotaSnapshot;
  }>('/api/auth/google/staging-mock', {
    method: 'POST',
    body: JSON.stringify(input ?? {}),
  });
  return {
    authenticated: true,
    stagingMock: Boolean(data.stagingMock),
    isNewUser: Boolean(data.isNewUser),
    user: data.user,
    csrfToken: data.csrfToken,
    quota: data.quota,
    isAdmin: data.user.role === 'admin',
  };
}

export async function logoutConsumerAccount(csrfToken?: string | null): Promise<void> {
  await fetchJson('/api/auth/logout', {
    method: 'POST',
    headers: csrfToken ? { 'X-ARCANA-CSRF': csrfToken } : undefined,
    body: JSON.stringify({}),
  });
}

export async function revokeAllConsumerSessions(
  csrfToken: string
): Promise<{ ok: boolean; revokedCount: number }> {
  return fetchJson('/api/auth/sessions/revoke-all', {
    method: 'POST',
    headers: { 'X-ARCANA-CSRF': csrfToken },
    body: JSON.stringify({}),
  });
}

export async function updateConsumerPreferences(
  patch: { displayName?: string; memoryOptIn?: boolean; preferredStyle?: 'gentle' | 'direct' | 'deep' },
  csrfToken: string
): Promise<{ ok: boolean; user: ConsumerUser }> {
  return fetchJson('/api/account/preferences', {
    method: 'PATCH',
    headers: { 'X-ARCANA-CSRF': csrfToken },
    body: JSON.stringify(patch),
  });
}

export async function fetchUserQuotaAndUsage(): Promise<{
  quota: UsageQuotaSnapshot;
  usageEvents: ConsumerUsageEvent[];
}> {
  return fetchJson('/api/account/quota', { method: 'GET' });
}

export async function fetchUserOrdersAndLedger(): Promise<{
  orders: ConsumerOrder[];
  quota: UsageQuotaSnapshot;
  usageEvents: ConsumerUsageEvent[];
}> {
  const [ord, led] = await Promise.all([
    fetchJson<{ orders: ConsumerOrder[]; quota: UsageQuotaSnapshot }>('/api/payments/orders', {
      method: 'GET',
    }),
    fetchJson<{ quota: UsageQuotaSnapshot; usageEvents: ConsumerUsageEvent[] }>('/api/ledger', {
      method: 'GET',
    }),
  ]);
  return {
    orders: ord.orders,
    quota: led.quota ?? ord.quota,
    usageEvents: led.usageEvents ?? [],
  };
}

export async function createCheckoutOrder(
  packageId: string,
  csrfToken: string
): Promise<{
  ok: boolean;
  order: ConsumerOrder;
  package: ProductPackageSpec;
  stagingNoticeVi?: string;
}> {
  return fetchJson('/api/payments/orders', {
    method: 'POST',
    headers: { 'X-ARCANA-CSRF': csrfToken },
    body: JSON.stringify({ packageId }),
  });
}

export async function fetchOrderStatus(
  orderCode: number
): Promise<{ order: ConsumerOrder; quota: UsageQuotaSnapshot }> {
  return fetchJson(`/api/payments/orders/${orderCode}`, { method: 'GET' });
}

export async function simulateStagingWebhookPayment(
  orderCode: number,
  csrfToken: string
): Promise<{
  ok: boolean;
  order: ConsumerOrder;
  quota: UsageQuotaSnapshot;
  stagingNoticeVi?: string;
}> {
  return fetchJson('/api/payments/staging/simulate-webhook', {
    method: 'POST',
    headers: { 'X-ARCANA-CSRF': csrfToken },
    body: JSON.stringify({ orderCode }),
  });
}

export async function exportConsumerAccountData(): Promise<Record<string, unknown>> {
  return fetchJson('/api/account/export', { method: 'GET' });
}

export async function deleteAllCloudReadings(csrfToken: string): Promise<{ ok: boolean; removedCount: number }> {
  return fetchJson('/api/account/readings', {
    method: 'DELETE',
    headers: { 'X-ARCANA-CSRF': csrfToken },
  });
}

// Admin Revenue & Cost Control APIs (strictly server-verified Admin only)
export async function fetchAdminEconomyOverview(
  adminToken?: string | null
): Promise<{
  ok: boolean;
  overview: AdminEconomyOverview;
  catalog: ProductPackageSpec[];
  costProtection: Record<string, unknown>;
}> {
  const headers: Record<string, string> = {};
  if (adminToken) headers['X-ARCANA-ADMIN-TOKEN'] = adminToken;
  return fetchJson('/api/admin/economy/overview', { method: 'GET', headers });
}

export async function updateAdminEconomyConfig(
  patch: {
    formula?: Partial<UsageFormulaConfig>;
    planOverrides?: Partial<Record<ProductPackageId, PlanOverridePatch>>;
    welcomeReadingPaused?: boolean;
    freeCloudAiPaused?: boolean;
    welcomeDailyBudgetUsd?: number;
    welcomeDailyMaxRequests?: number;
    globalDailyUsdCap?: number;
    globalMonthlyUsdCap?: number;
    killSwitchActive?: boolean;
  },
  csrfToken?: string | null,
  adminToken?: string | null
): Promise<{
  ok: boolean;
  config: EconomyRuntimeConfig;
  catalog: ProductPackageSpec[];
}> {
  const headers: Record<string, string> = {};
  if (csrfToken) headers['X-ARCANA-CSRF'] = csrfToken;
  if (adminToken) headers['X-ARCANA-ADMIN-TOKEN'] = adminToken;
  return fetchJson('/api/admin/economy/config', {
    method: 'POST',
    headers,
    body: JSON.stringify(patch),
  });
}
