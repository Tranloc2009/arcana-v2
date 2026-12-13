import crypto from 'node:crypto';
import { PayOS } from '@payos/node';
import {
  getPurchasablePackage,
  type ProductPackageId,
  type ProductPackageSpec,
} from '../../src/shared/productCatalog';
import type { UsageQuotaSnapshot } from '../../src/shared/usageEconomy';
import {
  commercialDb,
  type CommercialDatabaseStore,
  type EntitlementRecord,
  type OrderRecord,
  type PaymentProviderKind,
} from '../db/commercialStore';
import { usageEconomyStore, type UsageEconomyStore } from '../economy/usageEconomyStore';

const ORDER_EXPIRY_MS = 15 * 60 * 1000; // 15 minutes VietQR window

export interface PayOSWebhookData {
  orderCode: number;
  amount: number;
  description: string;
  accountNumber?: string;
  reference: string;
  transactionDateTime?: string;
  currency?: string;
  paymentLinkId?: string;
  code: string;
  desc: string;
}

export interface PayOSWebhookPayload {
  code: string;
  desc: string;
  success: boolean;
  data: PayOSWebhookData;
  signature: string;
}

/**
 * Canonical PayOS v2 HMAC-SHA256 webhook signature computation & verification.
 * Sorts `data` keys alphabetically, serializes `key=value` joined by `&`, and signs with `checksumKey`.
 */
export function computePayOSSignature(
  data: Record<string, unknown>,
  checksumKey: string
): string {
  const sortedKeys = Object.keys(data).sort();
  const queryString = sortedKeys
    .map((key) => {
      const val = data[key];
      const serialized =
        val === null || val === undefined || val === 'null' || val === 'undefined'
          ? ''
          : typeof val === 'object'
            ? JSON.stringify(val)
            : String(val);
      return `${key}=${serialized}`;
    })
    .join('&');
  return crypto.createHmac('sha256', checksumKey).update(queryString).digest('hex');
}

export class WebhookVerifier {
  private readonly checksumKey: string;
  private readonly livePayosClient: PayOS | null;

  constructor(options?: { checksumKey?: string; livePayosClient?: PayOS | null }) {
    this.checksumKey =
      options?.checksumKey ??
      process.env.PAYOS_CHECKSUM_KEY?.trim() ??
      'arcana-staging-mock-checksum-key-do-not-use-in-prod';
    this.livePayosClient = options?.livePayosClient ?? null;
  }

  signForStagingMock(data: PayOSWebhookData): string {
    return computePayOSSignature(data as unknown as Record<string, unknown>, this.checksumKey);
  }

  async verify(payload: PayOSWebhookPayload): Promise<{
    valid: boolean;
    reason?: string;
    data?: PayOSWebhookData;
  }> {
    if (!payload || typeof payload !== 'object' || !payload.data || typeof payload.signature !== 'string') {
      return { valid: false, reason: 'INVALID_WEBHOOK_STRUCTURE' };
    }

    if (this.livePayosClient) {
      try {
        const verified = await this.livePayosClient.webhooks.verify(
          payload as unknown as Parameters<PayOS['webhooks']['verify']>[0]
        );
        return { valid: true, data: verified as unknown as PayOSWebhookData };
      } catch (err) {
        return {
          valid: false,
          reason: err instanceof Error ? err.message : 'PAYOS_SDK_SIGNATURE_INVALID',
        };
      }
    }

    const expected = computePayOSSignature(
      payload.data as unknown as Record<string, unknown>,
      this.checksumKey
    );
    const actualBuf = Buffer.from(payload.signature.trim(), 'utf8');
    const expectedBuf = Buffer.from(expected, 'utf8');
    if (actualBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(actualBuf, expectedBuf)) {
      return { valid: false, reason: 'INVALID_SIGNATURE' };
    }
    return { valid: true, data: payload.data };
  }
}

export class OrderService {
  private readonly db: CommercialDatabaseStore;
  private readonly economy: UsageEconomyStore;
  private orderSeq = 0;

  constructor(
    db: CommercialDatabaseStore = commercialDb,
    economy: UsageEconomyStore = usageEconomyStore
  ) {
    this.db = db;
    this.economy = economy;
  }

  /** Generates a unique PayOS-safe positive integer orderCode (<= Number.MAX_SAFE_INTEGER) */
  generateUniqueOrderCode(): number {
    this.orderSeq = (this.orderSeq + 1) % 1000;
    const base = Math.floor(Date.now() / 10) % 9_000_000_000;
    return base * 1000 + this.orderSeq + Math.floor(Math.random() * 90);
  }

  resolveAuthoritativePackage(packageId: string): ProductPackageSpec | null {
    return getPurchasablePackage(packageId, this.economy.getActiveCatalog());
  }

  async createPendingOrder(params: {
    userId: string;
    packageId: string;
    provider: PaymentProviderKind;
    expiresInMs?: number;
  }): Promise<
    | { ok: true; order: OrderRecord; pkg: ProductPackageSpec; isUpgrade: boolean }
    | { ok: false; error: string; errorCode?: string }
  > {
    const eligibility = await this.economy.checkPurchaseEligibility(
      params.userId,
      params.packageId as ProductPackageId
    );
    if (!eligibility.ok) {
      return { ok: false, error: eligibility.errorVi, errorCode: eligibility.errorCode };
    }
    const pkg = eligibility.pkg;

    const now = Date.now();
    const order: OrderRecord = {
      orderCode: this.generateUniqueOrderCode(),
      userId: params.userId,
      packageId: pkg.id,
      amountVnd: pkg.priceVnd, // Strictly from server product catalog — NEVER from client!
      turnsGranted: 0, // Smart Usage Economy: plans grant 30-day dual quota limits, not fixed turns
      durationDays: pkg.durationDays ?? 30,
      fiveHourLimitSnapshot: pkg.fiveHourLimit,
      weeklyLimitSnapshot: pkg.weeklyLimit,
      status: 'PENDING',
      provider: params.provider,
      paymentLinkId: null,
      checkoutUrl: null,
      qrCode: null,
      providerTxId: null,
      webhookEventId: null,
      expiresAt: new Date(now + (params.expiresInMs ?? ORDER_EXPIRY_MS)).toISOString(),
      paidAt: null,
      createdAt: new Date(now).toISOString(),
      updatedAt: new Date(now).toISOString(),
    };

    const created = await this.db.createOrder(order);
    return { ok: true, order: created, pkg, isUpgrade: eligibility.isUpgrade };
  }
}

export class EntitlementService {
  private readonly db: CommercialDatabaseStore;
  private readonly economy: UsageEconomyStore;

  constructor(
    db: CommercialDatabaseStore = commercialDb,
    economy: UsageEconomyStore = usageEconomyStore
  ) {
    this.db = db;
    this.economy = economy;
  }

  getCatalog() {
    return this.economy.getActiveCatalog();
  }

  async getUserEntitlement(userId: string): Promise<EntitlementRecord> {
    return this.db.getEntitlement(userId);
  }

  async getUserQuotaSnapshot(userId: string): Promise<UsageQuotaSnapshot> {
    return this.economy.getQuotaSnapshot(userId);
  }
}

export class UsageLedgerService {
  private readonly db: CommercialDatabaseStore;

  constructor(db: CommercialDatabaseStore = commercialDb) {
    this.db = db;
  }

  async reserveTurn(params: {
    userId: string;
    idempotencyKey: string;
    actionType: 'READING' | 'FOLLOWUP';
    requestFingerprint: string;
    dailyUserCap?: number;
  }) {
    return this.db.reserveTurnAtomic({
      ...params,
      dailyUserCap: params.dailyUserCap ?? 30,
    });
  }

  async settleTurn(params: {
    ledgerId: string;
    providerModel: string;
    inputTokens: number;
    outputTokens: number;
  }) {
    return this.db.settleReservedTurnAtomic(params);
  }

  async refundTurn(params: { ledgerId: string; errorCode: string }) {
    return this.db.refundReservedTurnAtomic(params);
  }

  async listUserLedger(userId: string, limit = 50) {
    return this.db.listLedgerByUser(userId, limit);
  }
}

export class ReconciliationService {
  private readonly db: CommercialDatabaseStore;

  constructor(db: CommercialDatabaseStore = commercialDb) {
    this.db = db;
  }

  async reconcileUserOrders(userId: string) {
    const orders = await this.db.listOrdersByUser(userId, 50);
    const updated: OrderRecord[] = [];
    for (const o of orders) {
      if (o.status === 'PENDING' && new Date(o.expiresAt).getTime() <= Date.now()) {
        const exp = await this.db.expireOrderIfPast(o.orderCode);
        if (exp) updated.push(exp);
      } else {
        updated.push(o);
      }
    }
    const entitlement = await this.db.getEntitlement(userId);
    const ledger = await this.db.listLedgerByUser(userId, 50);
    const totalGrantedLedger = ledger
      .filter((l) => l.actionType === 'GRANT_PURCHASE' && l.status === 'GRANTED')
      .reduce((acc, l) => acc + l.deltaTurns, 0);
    const totalSettledPaidOrders = updated
      .filter((o) => o.status === 'PAID')
      .reduce((acc, o) => acc + o.turnsGranted, 0);

    return {
      orders: updated,
      entitlement,
      reconciledConsistent: totalGrantedLedger === totalSettledPaidOrders,
      totalGrantedLedger,
      totalSettledPaidOrders,
    };
  }
}

export class PaymentService {
  private readonly db: CommercialDatabaseStore;
  private readonly economy: UsageEconomyStore;
  readonly orders: OrderService;
  readonly entitlements: EntitlementService;
  readonly ledger: UsageLedgerService;
  readonly reconciliation: ReconciliationService;
  readonly verifier: WebhookVerifier;
  readonly providerMode: PaymentProviderKind;
  readonly livePaymentVerified: boolean;
  private readonly livePayosClient: PayOS | null;

  constructor(options?: {
    db?: CommercialDatabaseStore;
    economy?: UsageEconomyStore;
    checksumKey?: string;
    forceMockStaging?: boolean;
  }) {
    this.db = options?.db ?? commercialDb;
    this.economy = options?.economy ?? usageEconomyStore;
    const clientId = process.env.PAYOS_CLIENT_ID?.trim();
    const apiKey = process.env.PAYOS_API_KEY?.trim();
    const checksumKey = options?.checksumKey ?? process.env.PAYOS_CHECKSUM_KEY?.trim();
    const liveApproved = process.env.PAYOS_LIVE_ENABLED === 'true';

    if (!options?.forceMockStaging && liveApproved && clientId && apiKey && checksumKey) {
      this.livePayosClient = new PayOS({ clientId, apiKey, checksumKey });
      this.providerMode = 'payos_live';
      this.livePaymentVerified = true;
    } else {
      this.livePayosClient = null;
      this.providerMode = 'payos_mock_staging';
      this.livePaymentVerified = false;
    }

    this.orders = new OrderService(this.db, this.economy);
    this.entitlements = new EntitlementService(this.db, this.economy);
    this.ledger = new UsageLedgerService(this.db);
    this.reconciliation = new ReconciliationService(this.db);
    this.verifier = new WebhookVerifier({
      checksumKey,
      livePayosClient: this.livePayosClient,
    });
  }

  getPublicStatus() {
    return {
      provider: this.providerMode,
      livePaymentEnabled: this.providerMode === 'payos_live',
      statusTag: this.providerMode === 'payos_live' ? 'PAYOS_LIVE' : 'PAYMENT NOT VERIFIED',
      noticeVi:
        this.providerMode === 'payos_live'
          ? 'Cổng thanh toán VietQR payOS đang hoạt động.'
          : 'Môi trường thử nghiệm (Mock payOS Staging) — chưa kết nối thanh toán tiền thật. Không chuyển khoản thật trên bản thử nghiệm.',
      databaseBackend: this.db.backendKind,
    };
  }

  async createCheckoutOrder(params: {
    userId: string;
    packageId: string;
    returnUrl: string;
    cancelUrl: string;
    expiresInMs?: number;
  }): Promise<
    | {
        ok: true;
        order: OrderRecord;
        pkg: ProductPackageSpec;
        stagingNoticeVi?: string;
      }
    | { ok: false; error: string }
  > {
    // Hard production guard: never allow non-transactional memory DB for live payments
    if (
      process.env.NODE_ENV === 'production' &&
      this.providerMode === 'payos_live' &&
      this.db.backendKind !== 'postgres'
    ) {
      return {
        ok: false,
        error: 'Thanh toán production yêu cầu PostgreSQL giao dịch (DATABASE_URL).',
      };
    }

    const pending = await this.orders.createPendingOrder({
      userId: params.userId,
      packageId: params.packageId,
      provider: this.providerMode,
      expiresInMs: params.expiresInMs,
    });
    if (!pending.ok) return pending;

    const { order, pkg } = pending;

    if (this.livePayosClient) {
      const link = await this.livePayosClient.paymentRequests.create({
        orderCode: order.orderCode,
        amount: order.amountVnd,
        description: `ARCANA ${pkg.name.replace('ARCANA ', '')} #${order.orderCode}`.slice(0, 25),
        returnUrl: params.returnUrl,
        cancelUrl: params.cancelUrl,
        expiredAt: Math.floor(new Date(order.expiresAt).getTime() / 1000),
        items: [
          {
            name: `${pkg.name} (${pkg.durationDays ?? 30} ngày · ${pkg.fiveHourLimit}đ/5h · ${pkg.weeklyLimit}đ/tuần)`,
            quantity: 1,
            price: order.amountVnd,
          },
        ],
      });
      order.paymentLinkId = link.paymentLinkId;
      order.checkoutUrl = link.checkoutUrl;
      order.qrCode = link.qrCode;
    } else {
      // Staging Mock PayOS checkout — NEVER credits turns on returnUrl; requires verified webhook!
      order.paymentLinkId = `mock_link_${order.orderCode}`;
      order.checkoutUrl = `${params.returnUrl}${params.returnUrl.includes('?') ? '&' : '?'}mockOrderCode=${order.orderCode}&status=PENDING_WEBHOOK`;
      order.qrCode = `00020101021238540010A000000727012400069704220110MOCKARCANA5204000053037045405${order.amountVnd}5802VN62180814ARCANA${order.orderCode}`;
    }

    return {
      ok: true,
      order,
      pkg,
      stagingNoticeVi:
        this.providerMode === 'payos_mock_staging'
          ? 'Đơn hàng thử nghiệm (Mock payOS Staging) — gói 30 ngày CHỈ được kích hoạt sau khi webhook xác minh chữ ký hợp lệ, không kích hoạt từ returnUrl.'
          : undefined,
    };
  }

  /**
   * Processes PayOS webhook with strict signature verification, order/amount/expiry matching,
   * and atomic idempotent 30-day plan entitlement activation (preserving current window usage).
   */
  async handleWebhook(payload: PayOSWebhookPayload): Promise<{
    ok: boolean;
    httpStatus: number;
    idempotentReplay: boolean;
    reason?: string;
    order?: OrderRecord;
    entitlement?: EntitlementRecord;
    quota?: UsageQuotaSnapshot;
  }> {
    const verification = await this.verifier.verify(payload);
    if (!verification.valid || !verification.data) {
      return {
        ok: false,
        httpStatus: 401,
        idempotentReplay: false,
        reason: verification.reason ?? 'INVALID_SIGNATURE',
      };
    }

    const data = verification.data;
    if (!payload.success || (data.code !== '00' && payload.code !== '00')) {
      return {
        ok: false,
        httpStatus: 400,
        idempotentReplay: false,
        reason: 'PAYMENT_NOT_SUCCESSFUL',
      };
    }

    const orderCode = Number(data.orderCode);
    const amount = Number(data.amount);
    if (!Number.isInteger(orderCode) || orderCode <= 0 || !Number.isFinite(amount) || amount <= 0) {
      return {
        ok: false,
        httpStatus: 400,
        idempotentReplay: false,
        reason: 'INVALID_ORDER_OR_AMOUNT',
      };
    }

    const payloadSha256 = crypto
      .createHash('sha256')
      .update(JSON.stringify(payload))
      .digest('hex');
    const webhookEventKey = `payos:${orderCode}:${data.reference || payloadSha256.slice(0, 16)}`;

    const settled = await this.db.settlePaidOrderAtomic({
      orderCode,
      amountVnd: amount,
      providerTxId: data.reference || `tx_${orderCode}`,
      webhookEventKey,
      payloadSha256,
    });

    if (!settled.ok) {
      const httpStatus =
        settled.reason === 'ORDER_NOT_FOUND'
          ? 404
          : settled.reason === 'AMOUNT_MISMATCH' || settled.reason === 'ORDER_EXPIRED'
            ? 400
            : 409;
      return {
        ok: false,
        httpStatus,
        idempotentReplay: false,
        reason: settled.reason,
      };
    }

    // Activate 30-day paid plan strictly ONCE (never re-activate or reset usage on duplicate webhook!)
    let quota: UsageQuotaSnapshot | undefined;
    if (settled.order) {
      if (!settled.idempotentReplay) {
        quota = await this.economy.activatePaidPlanAtomic({
          userId: settled.order.userId,
          packageId: settled.order.packageId,
          durationDays: settled.order.durationDays,
          fiveHourLimitSnapshot: settled.order.fiveHourLimitSnapshot,
          weeklyLimitSnapshot: settled.order.weeklyLimitSnapshot,
        });
      } else {
        quota = await this.economy.getQuotaSnapshot(settled.order.userId);
      }
    }

    return {
      ok: true,
      httpStatus: 200,
      idempotentReplay: settled.idempotentReplay,
      order: settled.order,
      entitlement: settled.entitlement,
      quota,
    };
  }

  /**
   * Builds a cryptographically signed staging mock webhook payload ONLY in mock staging mode.
   * Useful for staging E2E verification and automated QA without enabling live payments.
   */
  buildSignedMockWebhook(order: OrderRecord, overrides?: Partial<PayOSWebhookData>): PayOSWebhookPayload {
    if (this.providerMode !== 'payos_mock_staging') {
      throw new Error('Mock webhook signing is strictly disabled in live payment mode.');
    }
    const data: PayOSWebhookData = {
      orderCode: order.orderCode,
      amount: order.amountVnd,
      description: `ARCANA ${order.orderCode}`,
      reference: `MOCKTX-${order.orderCode}`,
      transactionDateTime: new Date().toISOString(),
      currency: 'VND',
      paymentLinkId: order.paymentLinkId ?? `mock_link_${order.orderCode}`,
      code: '00',
      desc: 'success',
      ...overrides,
    };
    const signature = this.verifier.signForStagingMock(data);
    return {
      code: '00',
      desc: 'success',
      success: true,
      data,
      signature,
    };
  }
}

export const paymentService = new PaymentService();
export type { ProductPackageId };
