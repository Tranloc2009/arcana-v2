import type { ProductPackageSpec } from '../shared/productCatalog';

export interface ConsumerPublicConfig {
  productName: string;
  edition: string;
  maxQuestionLength: number;
  maxFollowUpLength: number;
  offlineFreeAvailable: boolean;
  hybridAiAvailable: boolean;
  corpusReady: boolean;
  catalog: ProductPackageSpec[];
  payment: {
    provider: 'payos_live' | 'payos_mock_staging';
    livePaymentEnabled: boolean;
    statusTag: string;
    noticeVi: string;
    databaseBackend: string;
  };
  adminAuthorized: boolean;
  devLabAccessible: boolean;
  privacyDisclosureVi: string;
}

export interface ConsumerUser {
  id: string;
  email: string;
  displayName: string;
  role: 'user' | 'admin';
  memoryOptIn: boolean;
  preferredStyle: 'gentle' | 'direct' | 'deep';
  createdAt: string;
}

export interface ConsumerEntitlement {
  userId: string;
  remainingTurns: number;
  reservedTurns: number;
  lifetimeGrantedTurns: number;
  lifetimeUsedTurns: number;
  activeTier: string;
  updatedAt: string;
}

export interface ConsumerAuthState {
  authenticated: boolean;
  user: ConsumerUser | null;
  csrfToken: string | null;
  entitlement: ConsumerEntitlement | null;
  isAdmin: boolean;
}

export interface ConsumerOrder {
  orderCode: number;
  packageId: string;
  amountVnd: number;
  turnsGranted: number;
  status: 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED' | 'FAILED';
  provider: 'payos_live' | 'payos_mock_staging';
  checkoutUrl: string | null;
  qrCode: string | null;
  providerTxId: string | null;
  expiresAt: string;
  paidAt: string | null;
  createdAt: string;
}

export interface ConsumerLedgerItem {
  id: string;
  actionType: 'READING' | 'FOLLOWUP' | 'GRANT_PURCHASE' | 'REFUND' | 'ADMIN_ADJUST';
  deltaTurns: number;
  status: 'RESERVED' | 'SETTLED' | 'REFUNDED' | 'GRANTED';
  orderCode: number | null;
  createdAt: string;
  settledAt: string | null;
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
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Yêu cầu thất bại (HTTP ${res.status}).`);
  }
  return data;
}

export async function fetchConsumerPublicConfig(): Promise<ConsumerPublicConfig> {
  return fetchJson<ConsumerPublicConfig>('/api/public/config', { method: 'GET' });
}

export async function fetchCurrentAuth(): Promise<ConsumerAuthState> {
  const data = await fetchJson<{
    authenticated: boolean;
    user: ConsumerUser | null;
    csrfToken?: string;
    entitlement: ConsumerEntitlement | null;
    isAdmin?: boolean;
  }>('/api/auth/me', { method: 'GET' });
  return {
    authenticated: Boolean(data.authenticated),
    user: data.user ?? null,
    csrfToken: data.csrfToken ?? null,
    entitlement: data.entitlement ?? null,
    isAdmin: Boolean(data.isAdmin),
  };
}

export async function registerConsumerAccount(input: {
  email: string;
  password: string;
  displayName: string;
}): Promise<ConsumerAuthState> {
  const data = await fetchJson<{
    ok: boolean;
    user: ConsumerUser;
    csrfToken: string;
    entitlement: ConsumerEntitlement;
  }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return {
    authenticated: true,
    user: data.user,
    csrfToken: data.csrfToken,
    entitlement: data.entitlement,
    isAdmin: data.user.role === 'admin',
  };
}

export async function loginConsumerAccount(input: {
  email: string;
  password: string;
}): Promise<ConsumerAuthState> {
  const data = await fetchJson<{
    ok: boolean;
    user: ConsumerUser;
    csrfToken: string;
    entitlement: ConsumerEntitlement;
  }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return {
    authenticated: true,
    user: data.user,
    csrfToken: data.csrfToken,
    entitlement: data.entitlement,
    isAdmin: data.user.role === 'admin',
  };
}

export async function logoutConsumerAccount(csrfToken?: string | null): Promise<void> {
  await fetchJson('/api/auth/logout', {
    method: 'POST',
    headers: csrfToken ? { 'X-ARCANA-CSRF': csrfToken } : {},
  });
}

export async function updateConsumerPreferences(
  patch: { displayName?: string; memoryOptIn?: boolean; preferredStyle?: 'gentle' | 'direct' | 'deep' },
  csrfToken: string
): Promise<ConsumerUser> {
  const data = await fetchJson<{ ok: boolean; user: ConsumerUser }>('/api/account/preferences', {
    method: 'PATCH',
    headers: { 'X-ARCANA-CSRF': csrfToken },
    body: JSON.stringify(patch),
  });
  return data.user;
}

export async function createCheckoutOrder(
  packageId: string,
  csrfToken: string
): Promise<{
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

export async function fetchOrderStatus(orderCode: number): Promise<{
  order: ConsumerOrder;
  entitlement: ConsumerEntitlement;
}> {
  return fetchJson(`/api/payments/orders/${orderCode}`, { method: 'GET' });
}

export async function simulateStagingWebhookPayment(
  orderCode: number,
  csrfToken: string
): Promise<{
  ok: boolean;
  order: ConsumerOrder;
  entitlement: ConsumerEntitlement;
  stagingNoticeVi?: string;
}> {
  return fetchJson('/api/payments/staging/simulate-webhook', {
    method: 'POST',
    headers: { 'X-ARCANA-CSRF': csrfToken },
    body: JSON.stringify({ orderCode }),
  });
}

export async function fetchUserOrdersAndLedger(): Promise<{
  orders: ConsumerOrder[];
  entitlement: ConsumerEntitlement;
  ledger: ConsumerLedgerItem[];
}> {
  const [ordRes, ledRes] = await Promise.all([
    fetchJson<{ orders: ConsumerOrder[]; entitlement: ConsumerEntitlement }>('/api/payments/orders', {
      method: 'GET',
    }),
    fetchJson<{ ledger: ConsumerLedgerItem[]; entitlement: ConsumerEntitlement }>('/api/ledger', {
      method: 'GET',
    }),
  ]);
  return {
    orders: ordRes.orders ?? [],
    entitlement: ledRes.entitlement ?? ordRes.entitlement,
    ledger: ledRes.ledger ?? [],
  };
}

export async function exportConsumerAccountData(): Promise<Record<string, unknown>> {
  return fetchJson<Record<string, unknown>>('/api/account/export', { method: 'GET' });
}

export async function deleteAllCloudReadings(csrfToken: string): Promise<number> {
  const res = await fetchJson<{ ok: boolean; removedCount: number }>('/api/account/readings', {
    method: 'DELETE',
    headers: { 'X-ARCANA-CSRF': csrfToken },
  });
  return res.removedCount ?? 0;
}
