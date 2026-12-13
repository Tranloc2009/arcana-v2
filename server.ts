import 'dotenv/config';
import crypto from 'node:crypto';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MAX_FOLLOWUP_LENGTH,
  MAX_QUESTION_LENGTH,
  validateFollowUpInput,
  validateQuestionInput,
} from './src/shared/inputLimits';
import { resolveCardByIdOrSlug, TAROT_DECK_MAP } from './src/shared/deck';
import { analyzeIntent4 } from './src/shared/intentRouter4';
import { PRODUCT_CATALOG } from './src/shared/productCatalog';
import { evaluateReadingQuality4 } from './src/shared/qualityEvaluator4';
import { parseMarkdownOrJsonToStructured4 } from './src/shared/readingResponse4';
import { SPREAD_CONFIGS } from './src/shared/spreads';
import { assessSafety } from './src/shared/tarotEngine';
import type {
  ABCTestComparisonResult,
  AIProviderMode,
  ConversationTurn,
  DrawnCard,
  ExperimentArm,
  HybridDepth,
  IntelligenceMode,
  ReadingStyle,
  SpreadType,
} from './src/shared/types';
import {
  authService,
  clearSessionCookie,
  setSessionCookie,
} from './server/auth/authService';
import {
  paymentService,
  type PayOSWebhookPayload,
} from './server/commerce/payosService';
import { corpusManager } from './server/corpus/corpusLoader';
import { commercialDb } from './server/db/commercialStore';
import { ckeyConfigStore } from './server/providers/ckeyConfigStore';
import {
  DeepSeekProviderError,
  verifyDeepSeekConnection,
} from './server/providers/deepseekProvider';
import {
  checkAvailableLowCostModels,
  DEFAULT_GEMINI_MODEL,
  GeminiProviderError,
  verifyGeminiConnection,
} from './server/providers/geminiProvider';
import {
  executeFollowUpPipeline,
  executeReadingPipeline,
} from './server/providers/hybridOrchestrator';
import { costProtectionGuard } from './server/security/costProtection';
import {
  applySecurityHeaders,
  attachSessionAuth,
  createIpRateLimiter,
  extractClientIp,
  extractLegacyAdminToken,
  isRequestAdminAuthorized,
  requireAdminAuth,
  requireUserAuth,
  sanitizePlainTextField,
  type RequestWithAuth,
} from './server/security/securityMiddleware';
import { telemetryStore } from './server/telemetry';
import { MEGA_TRAINING_DATASET_1200 } from './server/training/megaDataset1200';
import { trainingLabStore } from './server/training/trainingStore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_STYLES = new Set<ReadingStyle>(['gentle', 'direct', 'deep']);
const VALID_PROVIDERS = new Set<AIProviderMode>(['mock', 'gemini', 'deepseek_ckey']);
const VALID_INTELLIGENCE = new Set<IntelligenceMode>(['ai_only', 'hybrid_ai']);
const VALID_HYBRID_DEPTH = new Set<HybridDepth>(['fast', 'deep']);
const VALID_ARMS = new Set<ExperimentArm>(['A_ai_only', 'B_corpus_10k', 'C_full_hybrid']);

function readBaselineSnapshot(): Record<string, unknown> | null {
  const baselinePath = path.resolve(__dirname, 'data', 'baseline-v1.json');
  if (!fs.existsSync(baselinePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(baselinePath, 'utf8')) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function validateDrawnCardsPayload(
  rawCards: unknown,
  spreadType: SpreadType
): { ok: true; cards: DrawnCard[] } | { ok: false; error: string } {
  const spread = SPREAD_CONFIGS[spreadType];
  if (!spread) {
    return { ok: false, error: 'Kiểu trải bài không hợp lệ.' };
  }
  if (!Array.isArray(rawCards)) {
    return { ok: false, error: 'Danh sách lá bài đã rút không hợp lệ.' };
  }
  if (spreadType === 'custom') {
    if (rawCards.length < 1 || rawCards.length > 12) {
      return {
        ok: false,
        error: 'Trải bài tùy chỉnh yêu cầu từ 1 đến 12 lá bài.',
      };
    }
  } else if (rawCards.length !== spread.cardCount) {
    return {
      ok: false,
      error: `Trải bài "${spread.nameVi}" yêu cầu chính xác ${spread.cardCount} lá bài.`,
    };
  }

  const seenIds = new Set<string>();
  const validated: DrawnCard[] = [];

  for (let i = 0; i < rawCards.length; i += 1) {
    const item = rawCards[i] as Partial<DrawnCard> | null;
    if (!item || typeof item.cardId !== 'string' || !TAROT_DECK_MAP[item.cardId]) {
      return { ok: false, error: `Lá bài ở vị trí ${i + 1} không tồn tại trong bộ 78 lá.` };
    }
    if (seenIds.has(item.cardId)) {
      return { ok: false, error: `Phát hiện lá bài bị trùng (${item.cardId}).` };
    }
    if (item.orientation !== 'upright' && item.orientation !== 'reversed') {
      return { ok: false, error: `Chiều lá bài ở vị trí ${i + 1} không hợp lệ.` };
    }
    seenIds.add(item.cardId);
    const customLabel =
      typeof item.positionLabel === 'string' && item.positionLabel.trim().length > 0
        ? sanitizePlainTextField(item.positionLabel, 64)
        : '';
    validated.push({
      cardId: item.cardId,
      orientation: item.orientation,
      positionIndex: i,
      positionLabel: customLabel || spread.positions[i]?.labelVi || `Vị trí ${i + 1}`,
      revealed: true,
    });
  }

  return { ok: true, cards: validated };
}

function parseIntelligenceParams(body: Record<string, unknown> | undefined) {
  const rawIntel = body?.intelligenceMode;
  const rawRetrieval = body?.retrievalMode;
  let intelligenceMode: IntelligenceMode = 'hybrid_ai';
  if (typeof rawIntel === 'string' && VALID_INTELLIGENCE.has(rawIntel as IntelligenceMode)) {
    intelligenceMode = rawIntel as IntelligenceMode;
  } else if (rawRetrieval === 'ai_only') {
    intelligenceMode = 'ai_only';
  }

  const hybridDepth: HybridDepth =
    typeof body?.hybridDepth === 'string' && VALID_HYBRID_DEPTH.has(body.hybridDepth as HybridDepth)
      ? (body.hybridDepth as HybridDepth)
      : 'fast';

  const experimentArm: ExperimentArm | undefined =
    typeof body?.experimentArm === 'string' && VALID_ARMS.has(body.experimentArm as ExperimentArm)
      ? (body.experimentArm as ExperimentArm)
      : undefined;

  return { intelligenceMode, hybridDepth, experimentArm };
}

function createRequestAbortSignal(req: express.Request): AbortSignal {
  const controller = new AbortController();
  req.on('close', () => {
    if (!req.complete) {
      controller.abort();
    }
  });
  return controller.signal;
}

function sanitizeMetaForConsumer(meta: Record<string, unknown>, isAdmin: boolean) {
  if (isAdmin) return meta;
  return {
    provider: meta.provider,
    isMock: meta.isMock,
    style: meta.style,
    apiVerified: meta.apiVerified,
    responseTimeMs: meta.responseTimeMs,
    safetyFlag: meta.safetyFlag,
  };
}

export async function createExpressApp(options?: { enableViteDev?: boolean }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // OWASP Security headers, strict CSP & CORS allowlist
  app.use(applySecurityHeaders);

  // Strict JSON body cap for consumer & API routes (prevents DoS payload inflation)
  app.use(express.json({ limit: '128kb' }));

  // Attach authenticated user session (if present)
  app.use(attachSessionAuth);

  // Bootstrap server-side database migrations & env-configured Admin account
  await commercialDb.runMigrations();
  await authService.bootstrapAdminFromEnv();

  const authRateLimit = createIpRateLimiter('auth', 20);
  const publicRateLimit = createIpRateLimiter('public', 120);

  // =========================================================================
  // 0. HEALTH & READINESS PROBES (§35 Production Deployment)
  // =========================================================================
  app.get('/healthz', (_req, res) => {
    res.json({
      ok: true,
      service: 'the-arcana-commercial-v5',
      uptimeSec: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/readyz', async (_req, res) => {
    const corpus = corpusManager.getReport();
    const dbHealth = await commercialDb.checkHealth();
    const ready = corpus.status === 'CORPUS_READY' && dbHealth.ok;
    res.status(ready ? 200 : 503).json({
      ready,
      corpusStatus: corpus.status,
      database: dbHealth,
      paymentMode: paymentService.providerMode,
      killSwitchActive: costProtectionGuard.getSnapshot().killSwitchActive,
    });
  });

  // =========================================================================
  // 1. PUBLIC CONSUMER CONFIG, PRODUCT CATALOG & FREE SAFETY CHECK (§21, §23, §30)
  // =========================================================================
  app.get('/api/public/config', publicRateLimit, (req: RequestWithAuth, res) => {
    const isProd = process.env.NODE_ENV === 'production';
    const isAdmin = isRequestAdminAuthorized(req);
    const corpusReport = corpusManager.getReport();
    res.json({
      productName: 'THE ARCANA',
      edition: '5.0 Commercial Edition',
      maxQuestionLength: MAX_QUESTION_LENGTH,
      maxFollowUpLength: MAX_FOLLOWUP_LENGTH,
      offlineFreeAvailable: true,
      hybridAiAvailable:
        ckeyConfigStore.getSnapshot().apiKeyConfigured &&
        !costProtectionGuard.getSnapshot().killSwitchActive,
      corpusReady: corpusReport.status === 'CORPUS_READY',
      catalog: PRODUCT_CATALOG,
      payment: paymentService.getPublicStatus(),
      adminAuthorized: isAdmin,
      devLabAccessible: !isProd || isAdmin,
      privacyDisclosureVi:
        'Chế độ Offline và Phiên riêng tư chạy hoàn toàn trên thiết bị (0 kết nối API). Khi bạn chọn Hybrid AI, chỉ câu hỏi và lá bài của phiên hiện tại được gửi qua cổng AI đám mây đã mã hóa; hệ thống không tự dùng nhật ký riêng để huấn luyện AI.',
    });
  });

  app.get('/api/catalog', publicRateLimit, (_req, res) => {
    res.json({
      currency: 'VND',
      autoRenew: false,
      packages: PRODUCT_CATALOG,
      payment: paymentService.getPublicStatus(),
    });
  });

  // Always-free safety triage (NEVER requires login or payment)
  app.post('/api/safety/check', publicRateLimit, (req, res) => {
    const text = typeof req.body?.text === 'string' ? req.body.text : '';
    const safety = assessSafety(text);
    res.json({ safety });
  });

  // =========================================================================
  // 2. AUTHENTICATION & USER ACCOUNT ENDPOINTS (§3, §21, §28, §29)
  // =========================================================================
  app.post('/api/auth/register', authRateLimit, async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const displayName = sanitizePlainTextField(
      typeof req.body?.displayName === 'string' ? req.body.displayName : '',
      64
    );

    const result = await authService.register({ email, password, displayName });
    if (!result.ok) {
      res.status(400).json({ ok: false, error: result.error });
      return;
    }

    setSessionCookie(res, result.rawToken);
    const entitlement = await commercialDb.getEntitlement(result.user.id);
    res.status(201).json({
      ok: true,
      user: result.user,
      csrfToken: result.csrfToken,
      entitlement,
    });
  });

  app.post('/api/auth/login', authRateLimit, async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const result = await authService.login({ email, password });
    if (!result.ok) {
      res.status(401).json({ ok: false, error: result.error });
      return;
    }

    setSessionCookie(res, result.rawToken);
    const entitlement = await commercialDb.getEntitlement(result.user.id);
    res.json({
      ok: true,
      user: result.user,
      csrfToken: result.csrfToken,
      entitlement,
    });
  });

  app.post('/api/auth/logout', async (req: RequestWithAuth, res) => {
    if (req.auth) {
      await authService.logout(req.auth.tokenHash);
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', async (req: RequestWithAuth, res) => {
    if (!req.auth) {
      res.json({ authenticated: false, user: null, entitlement: null });
      return;
    }
    const entitlement = await commercialDb.getEntitlement(req.auth.user.id);
    res.json({
      authenticated: true,
      user: req.auth.user,
      csrfToken: req.auth.csrfToken,
      entitlement,
      isAdmin: isRequestAdminAuthorized(req),
    });
  });

  app.patch('/api/account/preferences', requireUserAuth, async (req: RequestWithAuth, res) => {
    const userId = req.auth!.user.id;
    const displayName =
      typeof req.body?.displayName === 'string'
        ? sanitizePlainTextField(req.body.displayName, 64)
        : undefined;
    const memoryOptIn =
      typeof req.body?.memoryOptIn === 'boolean' ? req.body.memoryOptIn : undefined;
    const preferredStyle = VALID_STYLES.has(req.body?.preferredStyle)
      ? (req.body.preferredStyle as ReadingStyle)
      : undefined;

    const updated = await commercialDb.updateUserPreferences(userId, {
      displayName,
      memoryOptIn,
      preferredStyle,
    });
    if (!updated) {
      res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
      return;
    }
    res.json({
      ok: true,
      user: {
        id: updated.id,
        email: updated.email,
        displayName: updated.displayName,
        role: updated.role,
        memoryOptIn: updated.memoryOptIn,
        preferredStyle: updated.preferredStyle,
        createdAt: updated.createdAt,
      },
    });
  });

  // Strictly user-scoped saved readings (IDOR-safe)
  app.get('/api/account/readings', requireUserAuth, async (req: RequestWithAuth, res) => {
    const list = await commercialDb.listReadingSessionsForUser(req.auth!.user.id, 50);
    res.json({ readings: list });
  });

  app.post('/api/account/readings', requireUserAuth, async (req: RequestWithAuth, res) => {
    const questionCheck = validateQuestionInput(
      typeof req.body?.question === 'string' ? req.body.question : ''
    );
    if (!questionCheck.valid) {
      res.status(400).json({ error: questionCheck.errorVi ?? 'Câu hỏi không hợp lệ.' });
      return;
    }
    if (req.body?.isPrivate === true) {
      res.status(400).json({
        error: 'Phiên riêng tư không được lưu lên máy chủ.',
      });
      return;
    }
    try {
      const saved = await commercialDb.saveReadingSession({
        id: typeof req.body?.id === 'string' ? req.body.id : undefined,
        userId: req.auth!.user.id,
        question: questionCheck.normalized,
        spreadType: sanitizePlainTextField(String(req.body?.spreadType ?? 'three'), 32),
        drawnCards: Array.isArray(req.body?.drawnCards) ? req.body.drawnCards.slice(0, 12) : [],
        turns: Array.isArray(req.body?.turns) ? req.body.turns.slice(0, 40) : [],
        engineMode: sanitizePlainTextField(String(req.body?.engineMode ?? 'offline'), 32),
        isPrivate: false,
      });
      res.status(201).json({ ok: true, reading: saved });
    } catch (err) {
      if (err instanceof Error && err.message === 'FORBIDDEN_IDOR') {
        res.status(403).json({ error: 'Không có quyền ghi đè phiên của tài khoản khác.' });
        return;
      }
      res.status(500).json({ error: 'Không thể lưu phiên luận giải.' });
    }
  });

  app.get('/api/account/readings/:id', requireUserAuth, async (req: RequestWithAuth, res) => {
    const rec = await commercialDb.getReadingSessionForUser(
      String(req.params.id ?? ''),
      req.auth!.user.id
    );
    if (!rec) {
      res.status(404).json({ error: 'Không tìm thấy phiên luận giải.' });
      return;
    }
    res.json({ reading: rec });
  });

  app.delete('/api/account/readings/:id', requireUserAuth, async (req: RequestWithAuth, res) => {
    const deleted = await commercialDb.deleteReadingSessionForUser(
      String(req.params.id ?? ''),
      req.auth!.user.id
    );
    if (!deleted) {
      res.status(404).json({ error: 'Không tìm thấy phiên cần xóa.' });
      return;
    }
    res.json({ ok: true });
  });

  app.delete('/api/account/readings', requireUserAuth, async (req: RequestWithAuth, res) => {
    const removed = await commercialDb.deleteAllReadingsForUser(req.auth!.user.id);
    res.json({ ok: true, removedCount: removed });
  });

  app.get('/api/account/export', requireUserAuth, async (req: RequestWithAuth, res) => {
    const userId = req.auth!.user.id;
    const [entitlement, orders, ledger, readings] = await Promise.all([
      commercialDb.getEntitlement(userId),
      commercialDb.listOrdersByUser(userId, 100),
      commercialDb.listLedgerByUser(userId, 200),
      commercialDb.listReadingSessionsForUser(userId, 200),
    ]);
    res.json({
      exportedAt: new Date().toISOString(),
      user: req.auth!.user,
      entitlement,
      orders,
      usageLedger: ledger,
      savedReadings: readings,
    });
  });

  // =========================================================================
  // 3. COMMERCE, PAYOS PAYMENTS & USAGE LEDGER (§23, §25, §26)
  // =========================================================================
  app.get('/api/payments/orders', requireUserAuth, async (req: RequestWithAuth, res) => {
    const reconciliation = await paymentService.reconciliation.reconcileUserOrders(
      req.auth!.user.id
    );
    res.json({
      payment: paymentService.getPublicStatus(),
      orders: reconciliation.orders,
      entitlement: reconciliation.entitlement,
      reconciledConsistent: reconciliation.reconciledConsistent,
    });
  });

  app.post('/api/payments/orders', requireUserAuth, async (req: RequestWithAuth, res) => {
    const packageId = typeof req.body?.packageId === 'string' ? req.body.packageId.trim() : '';
    // SECURITY: NEVER read price/amount from req.body! Only packageId is accepted.
    const origin =
      process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host')}`;
    const result = await paymentService.createCheckoutOrder({
      userId: req.auth!.user.id,
      packageId,
      returnUrl: `${origin}/?payment=return`,
      cancelUrl: `${origin}/?payment=cancel`,
    });

    if (!result.ok) {
      res.status(400).json({ ok: false, error: result.error });
      return;
    }

    res.status(201).json({
      ok: true,
      order: result.order,
      package: result.pkg,
      payment: paymentService.getPublicStatus(),
      stagingNoticeVi: result.stagingNoticeVi,
    });
  });

  app.get('/api/payments/orders/:orderCode', requireUserAuth, async (req: RequestWithAuth, res) => {
    const code = Number(req.params.orderCode);
    if (!Number.isInteger(code) || code <= 0) {
      res.status(400).json({ error: 'Mã đơn hàng không hợp lệ.' });
      return;
    }
    const order = await commercialDb.expireOrderIfPast(code);
    // Strict IDOR protection: users can ONLY inspect their own orders!
    if (!order || (order.userId !== req.auth!.user.id && req.auth!.user.role !== 'admin')) {
      res.status(404).json({ error: 'Không tìm thấy đơn hàng.' });
      return;
    }
    const entitlement = await commercialDb.getEntitlement(order.userId);
    res.json({ order, entitlement, payment: paymentService.getPublicStatus() });
  });

  // Authoritative PayOS Webhook Receiver (strict signature verification + idempotent atomic grant)
  app.post('/api/payments/webhook/payos', async (req, res) => {
    const payload = req.body as PayOSWebhookPayload;
    const outcome = await paymentService.handleWebhook(payload);
    if (!outcome.ok) {
      res.status(outcome.httpStatus).json({
        ok: false,
        error: outcome.reason ?? 'WEBHOOK_REJECTED',
      });
      return;
    }
    res.json({
      ok: true,
      idempotentReplay: outcome.idempotentReplay,
      orderCode: outcome.order?.orderCode,
      status: outcome.order?.status,
    });
  });

  // Staging-only Mock PayOS Webhook Simulator (STRICTLY disabled in live payment mode!)
  app.post(
    '/api/payments/staging/simulate-webhook',
    requireUserAuth,
    async (req: RequestWithAuth, res) => {
      if (paymentService.providerMode !== 'payos_mock_staging') {
        res.status(403).json({
          error: 'Mô phỏng webhook bị vô hiệu hóa ở chế độ thanh toán thật.',
        });
        return;
      }
      const orderCode = Number(req.body?.orderCode);
      const order = await commercialDb.getOrderByCode(orderCode);
      if (!order || (order.userId !== req.auth!.user.id && req.auth!.user.role !== 'admin')) {
        res.status(404).json({ error: 'Không tìm thấy đơn hàng thử nghiệm.' });
        return;
      }
      const signedPayload = paymentService.buildSignedMockWebhook(order);
      const outcome = await paymentService.handleWebhook(signedPayload);
      res.status(outcome.httpStatus).json({
        ok: outcome.ok,
        idempotentReplay: outcome.idempotentReplay,
        order: outcome.order,
        entitlement: outcome.entitlement,
        reason: outcome.reason,
        stagingNoticeVi:
          'Đã chạy luồng xác minh chữ ký webhook HMAC-SHA256 và cấp lượt giao dịch trên môi trường Mock Staging (PAYMENT NOT VERIFIED cho tiền thật).',
      });
    }
  );

  app.get('/api/ledger', requireUserAuth, async (req: RequestWithAuth, res) => {
    const [entitlement, ledger, reconciliation] = await Promise.all([
      commercialDb.getEntitlement(req.auth!.user.id),
      paymentService.ledger.listUserLedger(req.auth!.user.id, 50),
      paymentService.reconciliation.reconcileUserOrders(req.auth!.user.id),
    ]);
    res.json({
      entitlement,
      ledger,
      reconciledConsistent: reconciliation.reconciledConsistent,
    });
  });

  // =========================================================================
  // 4. TAROT READING & FOLLOW-UP PIPELINES (WITH LEDGER + COST PROTECTION)
  // =========================================================================
  app.post('/api/reading', async (req: RequestWithAuth, res) => {
    const isAdmin = isRequestAdminAuthorized(req);
    const questionCheck = validateQuestionInput(
      typeof req.body?.question === 'string' ? req.body.question : ''
    );
    if (!questionCheck.valid) {
      res.status(400).json({
        error: questionCheck.errorVi ?? 'Câu hỏi cần có độ dài từ 4 đến 2.500 ký tự.',
        errorCode: questionCheck.errorCode,
        length: questionCheck.length,
        maxLength: questionCheck.maxLength,
      });
      return;
    }
    const question = questionCheck.normalized;

    // SAFETY FIRST — Always accessible FREE without login, payment, or turn deduction!
    const safety = assessSafety(question);
    if (safety.blockTarot) {
      res.json({
        blockedBySafety: true,
        safety,
        ...(isAdmin ? { telemetry: telemetryStore.getSnapshot() } : {}),
      });
      return;
    }

    const spreadType = req.body?.spreadType as SpreadType;
    const style = (VALID_STYLES.has(req.body?.style) ? req.body.style : 'gentle') as ReadingStyle;
    const requestedProvider = (
      VALID_PROVIDERS.has(req.body?.provider) ? req.body.provider : 'deepseek_ckey'
    ) as AIProviderMode;

    // Non-admin consumers CANNOT pick arbitrary providers or arbitrary model IDs!
    const providerMode: AIProviderMode = isAdmin ? requestedProvider : 'deepseek_ckey';
    const model =
      isAdmin && typeof req.body?.model === 'string' && req.body.model.trim()
        ? req.body.model.trim()
        : providerMode === 'deepseek_ckey'
          ? ckeyConfigStore.getSnapshot().model
          : DEFAULT_GEMINI_MODEL;

    const { intelligenceMode, hybridDepth, experimentArm } = parseIntelligenceParams(req.body);

    const cardsValidation = validateDrawnCardsPayload(req.body?.drawnCards, spreadType);
    if (!cardsValidation.ok) {
      res.status(400).json({ error: cardsValidation.error });
      return;
    }

    // Paid Cloud AI (DeepSeek CKEY) authorization, Usage Ledger reservation & Cost Protection
    let reservedLedgerId: string | null = null;
    let paidActorId: string | null = null;
    let requestFingerprint: string | null = null;
    const clientIp = extractClientIp(req);

    if (providerMode === 'deepseek_ckey') {
      const authenticatedUser = req.auth?.user ?? null;
      const adminOnlyLocked = ckeyConfigStore.getSnapshot().adminOnlyCloudAi;

      if (!authenticatedUser && !isAdmin) {
        res.status(401).json({
          error:
            'Vui lòng đăng nhập tài khoản để sử dụng lượt Hybrid AI, hoặc chọn chế độ Offline miễn phí ngay trên bàn bài.',
          errorCategory: 'auth_error',
          errorCode: 'AUTH_REQUIRED',
          allowOfflineFallback: true,
        });
        return;
      }

      if (!isAdmin && authenticatedUser) {
        const preEnt = await commercialDb.getEntitlement(authenticatedUser.id);
        if (preEnt.remainingTurns < 1) {
          res.status(402).json({
            error:
              'Tài khoản của bạn hiện không còn lượt Hybrid AI. Bạn vẫn có thể đọc bài miễn phí bằng chế độ Offline hoặc chọn gói lượt phù hợp.',
            errorCategory: 'budget_error',
            errorCode: 'INSUFFICIENT_TURNS',
            entitlement: preEnt,
            allowOfflineFallback: true,
          });
          return;
        }
      }

      if (adminOnlyLocked && !isAdmin) {
        res.status(403).json({
          error:
            'Cổng Hybrid AI đang bật chế độ giới hạn quản trị. Bạn vẫn có thể sử dụng chế độ Offline miễn phí.',
          errorCategory: 'auth_error',
          errorCode: 'ADMIN_ONLY_CLOUD_AI',
          allowOfflineFallback: true,
        });
        return;
      }

      paidActorId = authenticatedUser?.id ?? 'admin_operator';
      const rawIdemp =
        typeof req.headers['x-idempotency-key'] === 'string' &&
        req.headers['x-idempotency-key'].trim()
          ? req.headers['x-idempotency-key'].trim().slice(0, 96)
          : typeof req.body?.idempotencyKey === 'string' && req.body.idempotencyKey.trim()
            ? req.body.idempotencyKey.trim().slice(0, 96)
            : `rd_${crypto.randomUUID()}`;

      requestFingerprint = crypto
        .createHash('sha1')
        .update(
          `reading:${paidActorId}:${question}:${cardsValidation.cards
            .map((c) => `${c.cardId}:${c.orientation}`)
            .join(',')}`
        )
        .digest('hex');

      // 1. Cost protection check (kill switch, circuit breaker, global budgets, RPM, concurrency)
      const costCheck = costProtectionGuard.acquirePaidAiSlot({
        userId: paidActorId,
        rawIp: clientIp,
        requestFingerprint,
      });
      if (!costCheck.allowed) {
        res.status(costCheck.httpStatus ?? 503).json({
          error: costCheck.errorVi,
          errorCategory: 'budget_error',
          errorCode: costCheck.errorCode,
          allowOfflineFallback: costCheck.allowOfflineFallback,
        });
        return;
      }

      // 2. For non-admin consumer users: atomically reserve 1 purchased turn in Usage Ledger!
      if (!isAdmin && authenticatedUser) {
        const reserve = await paymentService.ledger.reserveTurn({
          userId: authenticatedUser.id,
          idempotencyKey: rawIdemp,
          actionType: 'READING',
          requestFingerprint,
          dailyUserCap: costProtectionGuard.getSnapshot().config.perUserDailyRequestLimit,
        });
        if (!reserve.ok) {
          costProtectionGuard.releasePaidAiSlot({
            userId: paidActorId,
            requestFingerprint,
            succeeded: false,
            providerFailure: false,
          });
          const status =
            reserve.errorCode === 'INSUFFICIENT_TURNS'
              ? 402
              : reserve.errorCode === 'DUPLICATE_IN_FLIGHT'
                ? 409
                : 429;
          res.status(status).json({
            error: reserve.errorVi,
            errorCategory: 'budget_error',
            errorCode: reserve.errorCode,
            entitlement: reserve.entitlement,
            allowOfflineFallback: true,
          });
          return;
        }
        reservedLedgerId = reserve.ledgerEntry?.id ?? null;
      }
    }

    const abortSignal = createRequestAbortSignal(req);

    try {
      const result = await executeReadingPipeline({
        question,
        spreadType,
        drawnCards: cardsValidation.cards,
        style,
        providerMode,
        model,
        intelligenceMode: isAdmin ? intelligenceMode : 'hybrid_ai',
        hybridDepth: 'fast',
        experimentArm: isAdmin ? experimentArm : 'C_full_hybrid',
        safety,
        abortSignal,
      });

      const isComplete = result.structured.v4?.completeness?.isComplete !== false;

      if (paidActorId && requestFingerprint) {
        costProtectionGuard.releasePaidAiSlot({
          userId: paidActorId,
          requestFingerprint,
          succeeded: isComplete,
          providerFailure: !isComplete,
          inputTokens: result.meta.inputTokens,
          outputTokens: result.meta.outputTokens,
        });
      }

      let updatedEntitlement = undefined;
      if (reservedLedgerId) {
        if (isComplete) {
          updatedEntitlement = await paymentService.ledger.settleTurn({
            ledgerId: reservedLedgerId,
            providerModel: result.meta.model,
            inputTokens: result.meta.inputTokens,
            outputTokens: result.meta.outputTokens,
          });
        } else {
          // Honest refund policy (§26): never keep a turn if API returned truncated/incomplete output!
          updatedEntitlement = await paymentService.ledger.refundTurn({
            ledgerId: reservedLedgerId,
            errorCode: 'INCOMPLETE_OR_TRUNCATED_RESPONSE',
          });
        }
      }

      telemetryStore.recordSuccess({
        provider: result.meta.provider,
        model: result.meta.model,
        inputTokens: result.meta.inputTokens,
        outputTokens: result.meta.outputTokens,
        responseTimeMs: result.meta.responseTimeMs,
        realGeminiVerified: result.meta.apiVerified,
      });

      res.json({
        blockedBySafety: false,
        structured: result.structured,
        meta: sanitizeMetaForConsumer(result.meta as unknown as Record<string, unknown>, isAdmin),
        ...(updatedEntitlement ? { entitlement: updatedEntitlement } : {}),
        ...(reservedLedgerId && !isComplete
          ? {
              turnRefundedNoticeVi:
                'Phản hồi có dấu hiệu chưa trọn vẹn nên hệ thống đã tự động hoàn lại 1 lượt vào tài khoản của bạn.',
            }
          : {}),
        ...(isAdmin ? { telemetry: telemetryStore.getSnapshot() } : {}),
      });
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Lỗi không xác định khi tạo lời giải.';
      const statusCode =
        err instanceof DeepSeekProviderError
          ? err.httpStatus
          : err instanceof GeminiProviderError
            ? err.httpStatus
            : 500;
      const errorCategory = err instanceof DeepSeekProviderError ? err.category : undefined;
      const errorCode = err instanceof DeepSeekProviderError ? err.code : 'EXECUTION_FAILED';

      if (paidActorId && requestFingerprint) {
        costProtectionGuard.releasePaidAiSlot({
          userId: paidActorId,
          requestFingerprint,
          succeeded: false,
          providerFailure: statusCode >= 500 || statusCode === 429 || statusCode === 402,
        });
      }

      let refundedEntitlement = undefined;
      if (reservedLedgerId) {
        refundedEntitlement = await paymentService.ledger.refundTurn({
          ledgerId: reservedLedgerId,
          errorCode,
        });
      }

      telemetryStore.recordError({
        provider: providerMode,
        model,
        errorMessage,
      });

      if (!res.headersSent) {
        res.status(statusCode).json({
          error: errorMessage,
          errorCategory,
          errorCode,
          provider: providerMode,
          allowOfflineFallback: true,
          ...(refundedEntitlement
            ? {
                entitlement: refundedEntitlement,
                turnRefundedNoticeVi:
                  'Yêu cầu gặp lỗi kỹ thuật — hệ thống đã tự động hoàn lại lượt vào tài khoản của bạn. Bạn có thể chuyển sang Offline miễn phí.',
              }
            : {}),
          ...(isAdmin ? { telemetry: telemetryStore.getSnapshot() } : {}),
        });
      }
    }
  });

  app.post('/api/followup', async (req: RequestWithAuth, res) => {
    const isAdmin = isRequestAdminAuthorized(req);
    const originalQuestion =
      typeof req.body?.originalQuestion === 'string' ? req.body.originalQuestion.trim() : '';
    const followUpCheck = validateFollowUpInput(
      typeof req.body?.followUpMessage === 'string' ? req.body.followUpMessage : ''
    );
    if (!followUpCheck.valid) {
      res.status(400).json({
        error: followUpCheck.errorVi ?? 'Tin nhắn tiếp nối cần có độ dài từ 2 đến 2.500 ký tự.',
        errorCode: followUpCheck.errorCode,
        length: followUpCheck.length,
        maxLength: followUpCheck.maxLength,
      });
      return;
    }
    const followUpMessage = followUpCheck.normalized;

    // SAFETY FIRST — Always free
    const safety = assessSafety(followUpMessage);
    if (safety.blockTarot) {
      res.json({
        blockedBySafety: true,
        safety,
        ...(isAdmin ? { telemetry: telemetryStore.getSnapshot() } : {}),
      });
      return;
    }

    const spreadType = req.body?.spreadType as SpreadType;
    const style = (VALID_STYLES.has(req.body?.style) ? req.body.style : 'gentle') as ReadingStyle;
    const requestedProvider = (
      VALID_PROVIDERS.has(req.body?.provider) ? req.body.provider : 'deepseek_ckey'
    ) as AIProviderMode;
    const providerMode: AIProviderMode = isAdmin ? requestedProvider : 'deepseek_ckey';
    const model =
      isAdmin && typeof req.body?.model === 'string' && req.body.model.trim()
        ? req.body.model.trim()
        : providerMode === 'deepseek_ckey'
          ? ckeyConfigStore.getSnapshot().model
          : DEFAULT_GEMINI_MODEL;

    const { intelligenceMode, hybridDepth, experimentArm } = parseIntelligenceParams(req.body);
    const history: ConversationTurn[] = Array.isArray(req.body?.history)
      ? req.body.history.slice(-12)
      : [];

    const cardsValidation = validateDrawnCardsPayload(req.body?.drawnCards, spreadType);
    if (!cardsValidation.ok) {
      res.status(400).json({ error: cardsValidation.error });
      return;
    }

    let reservedLedgerId: string | null = null;
    let paidActorId: string | null = null;
    let requestFingerprint: string | null = null;
    const clientIp = extractClientIp(req);

    if (providerMode === 'deepseek_ckey') {
      const authenticatedUser = req.auth?.user ?? null;
      const adminOnlyLocked = ckeyConfigStore.getSnapshot().adminOnlyCloudAi;

      if (!authenticatedUser && !isAdmin) {
        res.status(401).json({
          error: 'Vui lòng đăng nhập tài khoản để hỏi tiếp nối bằng Hybrid AI.',
          errorCategory: 'auth_error',
          errorCode: 'AUTH_REQUIRED',
          allowOfflineFallback: true,
        });
        return;
      }
      if (adminOnlyLocked && !isAdmin) {
        res.status(403).json({
          error: 'Cổng Hybrid AI đang giới hạn quản trị. Bạn có thể hỏi tiếp nối ở chế độ Offline miễn phí.',
          errorCategory: 'auth_error',
          errorCode: 'ADMIN_ONLY_CLOUD_AI',
          allowOfflineFallback: true,
        });
        return;
      }

      paidActorId = authenticatedUser?.id ?? 'admin_operator';
      const rawIdemp =
        typeof req.headers['x-idempotency-key'] === 'string' &&
        req.headers['x-idempotency-key'].trim()
          ? req.headers['x-idempotency-key'].trim().slice(0, 96)
          : typeof req.body?.idempotencyKey === 'string' && req.body.idempotencyKey.trim()
            ? req.body.idempotencyKey.trim().slice(0, 96)
            : `fu_${crypto.randomUUID()}`;

      requestFingerprint = crypto
        .createHash('sha1')
        .update(`followup:${paidActorId}:${followUpMessage}:${history.length}`)
        .digest('hex');

      const costCheck = costProtectionGuard.acquirePaidAiSlot({
        userId: paidActorId,
        rawIp: clientIp,
        requestFingerprint,
      });
      if (!costCheck.allowed) {
        res.status(costCheck.httpStatus ?? 503).json({
          error: costCheck.errorVi,
          errorCategory: 'budget_error',
          errorCode: costCheck.errorCode,
          allowOfflineFallback: costCheck.allowOfflineFallback,
        });
        return;
      }

      if (!isAdmin && authenticatedUser) {
        const reserve = await paymentService.ledger.reserveTurn({
          userId: authenticatedUser.id,
          idempotencyKey: rawIdemp,
          actionType: 'FOLLOWUP',
          requestFingerprint,
          dailyUserCap: costProtectionGuard.getSnapshot().config.perUserDailyRequestLimit,
        });
        if (!reserve.ok) {
          costProtectionGuard.releasePaidAiSlot({
            userId: paidActorId,
            requestFingerprint,
            succeeded: false,
            providerFailure: false,
          });
          res.status(reserve.errorCode === 'INSUFFICIENT_TURNS' ? 402 : 409).json({
            error: reserve.errorVi,
            errorCategory: 'budget_error',
            errorCode: reserve.errorCode,
            entitlement: reserve.entitlement,
            allowOfflineFallback: true,
          });
          return;
        }
        reservedLedgerId = reserve.ledgerEntry?.id ?? null;
      }
    }

    const abortSignal = createRequestAbortSignal(req);

    try {
      const result = await executeFollowUpPipeline({
        originalQuestion,
        spreadType,
        drawnCards: cardsValidation.cards,
        history,
        followUpMessage,
        style,
        providerMode,
        model,
        intelligenceMode: isAdmin ? intelligenceMode : 'hybrid_ai',
        hybridDepth: 'fast',
        experimentArm: isAdmin ? experimentArm : 'C_full_hybrid',
        safety,
        abortSignal,
      });

      const isComplete = result.structured.v4?.completeness?.isComplete !== false;

      if (paidActorId && requestFingerprint) {
        costProtectionGuard.releasePaidAiSlot({
          userId: paidActorId,
          requestFingerprint,
          succeeded: isComplete,
          providerFailure: !isComplete,
          inputTokens: result.meta.inputTokens,
          outputTokens: result.meta.outputTokens,
        });
      }

      let updatedEntitlement = undefined;
      if (reservedLedgerId) {
        updatedEntitlement = isComplete
          ? await paymentService.ledger.settleTurn({
              ledgerId: reservedLedgerId,
              providerModel: result.meta.model,
              inputTokens: result.meta.inputTokens,
              outputTokens: result.meta.outputTokens,
            })
          : await paymentService.ledger.refundTurn({
              ledgerId: reservedLedgerId,
              errorCode: 'INCOMPLETE_OR_TRUNCATED_RESPONSE',
            });
      }

      telemetryStore.recordSuccess({
        provider: result.meta.provider,
        model: result.meta.model,
        inputTokens: result.meta.inputTokens,
        outputTokens: result.meta.outputTokens,
        responseTimeMs: result.meta.responseTimeMs,
        realGeminiVerified: result.meta.apiVerified,
      });

      res.json({
        blockedBySafety: false,
        structured: result.structured,
        meta: sanitizeMetaForConsumer(result.meta as unknown as Record<string, unknown>, isAdmin),
        ...(updatedEntitlement ? { entitlement: updatedEntitlement } : {}),
        ...(isAdmin ? { telemetry: telemetryStore.getSnapshot() } : {}),
      });
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Lỗi không xác định khi tiếp nối hội thoại.';
      const statusCode =
        err instanceof DeepSeekProviderError
          ? err.httpStatus
          : err instanceof GeminiProviderError
            ? err.httpStatus
            : 500;
      const errorCode = err instanceof DeepSeekProviderError ? err.code : 'EXECUTION_FAILED';

      if (paidActorId && requestFingerprint) {
        costProtectionGuard.releasePaidAiSlot({
          userId: paidActorId,
          requestFingerprint,
          succeeded: false,
          providerFailure: statusCode >= 500 || statusCode === 429 || statusCode === 402,
        });
      }
      let refundedEntitlement = undefined;
      if (reservedLedgerId) {
        refundedEntitlement = await paymentService.ledger.refundTurn({
          ledgerId: reservedLedgerId,
          errorCode,
        });
      }

      telemetryStore.recordError({
        provider: providerMode,
        model,
        errorMessage,
      });

      if (!res.headersSent) {
        res.status(statusCode).json({
          error: errorMessage,
          errorCode,
          allowOfflineFallback: true,
          ...(refundedEntitlement ? { entitlement: refundedEntitlement } : {}),
          ...(isAdmin ? { telemetry: telemetryStore.getSnapshot() } : {}),
        });
      }
    }
  });

  // =========================================================================
  // 5. ADMIN-GATED ROUTES (OWASP LEAST PRIVILEGE — §28, §31)
  // =========================================================================
  app.get('/api/status', (req: RequestWithAuth, res) => {
    const isAdmin = isRequestAdminAuthorized(req);
    const corpusReport = corpusManager.getReport();
    if (!isAdmin) {
      res.json({
        ok: true,
        corpusReady: corpusReport.status === 'CORPUS_READY',
        offlineAvailable: true,
        payment: paymentService.getPublicStatus(),
      });
      return;
    }
    res.json({
      telemetry: telemetryStore.getSnapshot(),
      costProtection: costProtectionGuard.getSnapshot(),
      corpusRetriever: {
        enabled: corpusReport.status === 'CORPUS_READY',
        corpusName: corpusReport.manifestName,
        status: corpusReport.status,
        loadedCoreEntries: corpusReport.loadedCoreEntries,
        expectedCoreEntries: corpusReport.expectedCoreEntries,
        verifiedManifestFiles: corpusReport.verifiedManifestFiles,
        totalManifestFiles: corpusReport.totalManifestFiles,
      },
      corpusReport,
    });
  });

  app.get('/api/admin/status', (req: RequestWithAuth, res) => {
    const isProd = process.env.NODE_ENV === 'production';
    const status = ckeyConfigStore.getAdminStatus();
    const config = ckeyConfigStore.getSnapshot();
    res.json({
      configured: status.configured || Boolean(process.env.ARCANA_ADMIN_EMAIL),
      source: status.source,
      authenticated: isRequestAdminAuthorized(req),
      adminOnlyCloudAi: config.adminOnlyCloudAi,
      publicClaimAllowed: !isProd && !status.configured && !process.env.ARCANA_ADMIN_EMAIL,
    });
  });

  // SECURITY (§28): Public first-claim admin takeover is STRICTLY DISABLED in production!
  app.post('/api/admin/claim', authRateLimit, (req, res) => {
    if (process.env.NODE_ENV === 'production' || Boolean(process.env.ARCANA_ADMIN_EMAIL)) {
      res.status(403).json({
        ok: false,
        errorCode: 'ADMIN_CLAIM_DISABLED_IN_PRODUCTION',
        error:
          'Cơ chế tự nhận quyền Admin công khai đã bị vô hiệu hóa để bảo mật production. Vui lòng khởi tạo Admin qua biến môi trường máy chủ (ARCANA_ADMIN_EMAIL / ARCANA_ADMIN_PASSCODE).',
      });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    const result = ckeyConfigStore.claimAdminPasscode(passcode);
    if (!result.ok) {
      res.status(400).json({ ok: false, error: result.error });
      return;
    }
    res.json({
      ok: true,
      token: result.token,
      config: ckeyConfigStore.getSnapshot(),
      telemetry: telemetryStore.getSnapshot(),
    });
  });

  app.post('/api/admin/unlock', authRateLimit, (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    const result = ckeyConfigStore.unlockAdmin(passcode);
    if (!result.ok) {
      res.status(401).json({ ok: false, error: result.error });
      return;
    }
    res.json({
      ok: true,
      token: result.token,
      config: ckeyConfigStore.getSnapshot(),
      telemetry: telemetryStore.getSnapshot(),
    });
  });

  app.post('/api/admin/logout', (req, res) => {
    const token = extractLegacyAdminToken(req);
    ckeyConfigStore.revokeAdminToken(token);
    res.json({ ok: true });
  });

  // Cost Protection Admin Controls (Kill switch, budgets, alerts)
  app.get('/api/admin/cost-protection', requireAdminAuth, (_req, res) => {
    res.json({
      costProtection: costProtectionGuard.getSnapshot(),
      payment: paymentService.getPublicStatus(),
    });
  });

  app.post('/api/admin/cost-protection', requireAdminAuth, async (req: RequestWithAuth, res) => {
    if (typeof req.body?.killSwitchActive === 'boolean') {
      costProtectionGuard.setKillSwitch(
        req.body.killSwitchActive,
        typeof req.body?.reasonVi === 'string' ? sanitizePlainTextField(req.body.reasonVi, 160) : undefined
      );
    }
    const patch: Record<string, number> = {};
    for (const k of [
      'globalDailyRequestLimit',
      'globalMonthlyRequestLimit',
      'globalDailyUsdCap',
      'globalMonthlyUsdCap',
      'perUserDailyRequestLimit',
      'perUserPerMinuteLimit',
    ] as const) {
      if (typeof req.body?.[k] === 'number' && Number.isFinite(req.body[k]) && req.body[k] > 0) {
        patch[k] = req.body[k];
      }
    }
    if (Object.keys(patch).length > 0) {
      costProtectionGuard.updateConfig(patch);
    }
    await commercialDb.recordAuditLog({
      actorUserId: req.auth?.user.id ?? null,
      action: 'UPDATE_COST_PROTECTION',
      target: 'costProtectionGuard',
      metadata: { killSwitchActive: req.body?.killSwitchActive, patch },
    });
    res.json({ ok: true, costProtection: costProtectionGuard.getSnapshot() });
  });

  // Admin-gated Corpus management
  app.get('/api/corpus/report', requireAdminAuth, (_req, res) => {
    res.json({
      report: corpusManager.getReport(),
      baselineSnapshot: readBaselineSnapshot(),
    });
  });

  app.post('/api/corpus/reload', requireAdminAuth, (_req, res) => {
    const store = corpusManager.reload();
    res.json({ report: store.report });
  });

  app.post(
    '/api/corpus/import-zip',
    requireAdminAuth,
    express.raw({
      type: ['application/zip', 'application/octet-stream', 'application/x-zip-compressed'],
      limit: '220mb',
    }),
    (req, res) => {
      if (!Buffer.isBuffer(req.body) || req.body.length < 22) {
        res.status(400).json({
          error: 'Dữ liệu tải lên không hợp lệ. Vui lòng chọn tệp .zip thực tế của ARCANA Corpus 10K.',
        });
        return;
      }
      try {
        const result = corpusManager.importFromZipBuffer(req.body);
        res.json({
          ok: true,
          extractedFiles: result.extractedFiles,
          totalBytes: result.totalBytes,
          report: result.report,
        });
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Không thể giải nén và kiểm tra tệp ZIP.';
        res.status(400).json({ error: msg, report: corpusManager.getReport() });
      }
    }
  );

  // Admin-gated Provider & Model config (NEVER exposed to customers)
  app.get('/api/models', requireAdminAuth, async (_req, res) => {
    const result = await checkAvailableLowCostModels();
    telemetryStore.updateAvailableModels(result.models);
    res.json({
      models: result.models,
      checkedLive: result.checkedLive,
      error: result.error,
      telemetry: telemetryStore.getSnapshot(),
    });
  });

  app.post('/api/verify-gemini', requireAdminAuth, async (req, res) => {
    const requestedModel =
      typeof req.body?.model === 'string' ? req.body.model : DEFAULT_GEMINI_MODEL;
    const verification = await verifyGeminiConnection(requestedModel);
    if (verification.verified) {
      telemetryStore.recordSuccess({
        provider: 'gemini',
        model: verification.model,
        inputTokens: verification.inputTokens,
        outputTokens: verification.outputTokens,
        responseTimeMs: verification.responseTimeMs,
        realGeminiVerified: true,
      });
    } else {
      telemetryStore.recordError({
        provider: 'gemini',
        model: verification.model,
        responseTimeMs: verification.responseTimeMs,
        errorMessage: verification.error ?? 'Không thể xác thực Gemini API.',
      });
    }
    res.status(verification.verified ? 200 : 502).json({
      ...verification,
      telemetry: telemetryStore.getSnapshot(),
    });
  });

  app.get('/api/provider/ckey/config', requireAdminAuth, (_req, res) => {
    res.json({
      config: ckeyConfigStore.getSnapshot(),
      adminAuthenticated: true,
      telemetry: telemetryStore.getSnapshot(),
    });
  });

  app.post('/api/provider/ckey/config', requireAdminAuth, (req, res) => {
    const updated = ckeyConfigStore.updateConfig({
      baseUrl: typeof req.body?.baseUrl === 'string' ? req.body.baseUrl : undefined,
      model: typeof req.body?.model === 'string' ? req.body.model : undefined,
      apiKey: typeof req.body?.apiKey === 'string' ? req.body.apiKey : undefined,
      temperature: typeof req.body?.temperature === 'number' ? req.body.temperature : undefined,
      maxTokens: typeof req.body?.maxTokens === 'number' ? req.body.maxTokens : undefined,
      sessionLimit: typeof req.body?.sessionLimit === 'number' ? req.body.sessionLimit : undefined,
      dailyLimit: typeof req.body?.dailyLimit === 'number' ? req.body.dailyLimit : undefined,
      adminOnlyCloudAi:
        typeof req.body?.adminOnlyCloudAi === 'boolean' ? req.body.adminOnlyCloudAi : undefined,
    });
    if (!updated.ok) {
      res.status(400).json({
        ok: false,
        error: updated.error,
        errorCategory: 'api_error',
        errorCode: 'INVALID_CONFIG',
        config: ckeyConfigStore.getSnapshot(),
      });
      return;
    }
    telemetryStore.selectMode('deepseek_ckey', updated.snapshot.model);
    res.json({
      ok: true,
      config: updated.snapshot,
      telemetry: telemetryStore.getSnapshot(),
    });
  });

  app.delete('/api/provider/ckey/key', requireAdminAuth, (_req, res) => {
    const config = ckeyConfigStore.clearApiKey();
    telemetryStore.selectMode('deepseek_ckey', config.model);
    res.json({ ok: true, config, telemetry: telemetryStore.getSnapshot() });
  });

  app.post('/api/provider/ckey/test', requireAdminAuth, async (req, res) => {
    const modelOverride =
      typeof req.body?.model === 'string' && req.body.model.trim()
        ? req.body.model.trim()
        : undefined;
    const verification = await verifyDeepSeekConnection({ modelOverride });
    if (verification.verified) {
      telemetryStore.recordSuccess({
        provider: 'deepseek_ckey',
        model: verification.model,
        inputTokens: verification.inputTokens,
        outputTokens: verification.outputTokens,
        responseTimeMs: verification.responseTimeMs,
        realGeminiVerified: true,
      });
    } else {
      telemetryStore.recordError({
        provider: 'deepseek_ckey',
        model: verification.model,
        responseTimeMs: verification.responseTimeMs,
        errorMessage: verification.error ?? 'Kiểm tra kết nối CKEY thất bại.',
      });
    }
    res.status(verification.verified ? 200 : 502).json({
      ...verification,
      config: ckeyConfigStore.getSnapshot(),
      telemetry: telemetryStore.getSnapshot(),
    });
  });

  // Admin-gated A/B/C Benchmark Runner
  app.post('/api/benchmark/abc', requireAdminAuth, async (req, res) => {
    const scenarioId =
      typeof req.body?.scenarioId === 'string' ? req.body.scenarioId : 'custom';
    const questionCheck = validateQuestionInput(
      typeof req.body?.question === 'string' ? req.body.question : ''
    );
    if (!questionCheck.valid) {
      res.status(400).json({ error: questionCheck.errorVi ?? 'Câu hỏi kiểm thử không hợp lệ.' });
      return;
    }
    const question = questionCheck.normalized;
    const spreadType = req.body?.spreadType as SpreadType;
    const style = (VALID_STYLES.has(req.body?.style) ? req.body.style : 'gentle') as ReadingStyle;
    const providerMode = (
      VALID_PROVIDERS.has(req.body?.provider) ? req.body.provider : 'mock'
    ) as AIProviderMode;
    if (providerMode === 'deepseek_ckey') {
      res.status(400).json({
        error:
          'Chế độ chạy hàng loạt A/B/C (3 request liên tiếp) bị khóa đối với DeepSeek CKEY để bảo vệ số dư.',
        errorCategory: 'budget_error',
        errorCode: 'BATCH_DISABLED_PAID_API',
      });
      return;
    }
    const model =
      typeof req.body?.model === 'string' ? req.body.model : DEFAULT_GEMINI_MODEL;
    const hybridDepth: HybridDepth =
      typeof req.body?.hybridDepth === 'string' &&
      VALID_HYBRID_DEPTH.has(req.body.hybridDepth as HybridDepth)
        ? (req.body.hybridDepth as HybridDepth)
        : 'fast';

    const cardsValidation = validateDrawnCardsPayload(req.body?.drawnCards, spreadType);
    if (!cardsValidation.ok) {
      res.status(400).json({ error: cardsValidation.error });
      return;
    }
    const safety = assessSafety(question);
    if (safety.blockTarot) {
      res.json({ blockedBySafety: true, safety });
      return;
    }

    const abortSignal = createRequestAbortSignal(req);
    try {
      const common = {
        question,
        spreadType,
        drawnCards: cardsValidation.cards,
        style,
        providerMode,
        model,
        hybridDepth,
        safety,
        abortSignal,
      };
      const runA = await executeReadingPipeline({ ...common, experimentArm: 'A_ai_only' });
      const runB = await executeReadingPipeline({ ...common, experimentArm: 'B_corpus_10k' });
      const runC = await executeReadingPipeline({ ...common, experimentArm: 'C_full_hybrid' });

      const comparison: ABCTestComparisonResult = {
        scenarioId,
        question,
        spreadType,
        drawnCards: cardsValidation.cards,
        provider: providerMode,
        model: runA.meta.model,
        style,
        hybridDepth,
        corpusStatus: corpusManager.getReport().status,
        executedAt: new Date().toISOString(),
        arms: {
          A: { arm: 'A_ai_only', labelVi: 'Nhánh A — AI ONLY', structured: runA.structured, meta: runA.meta },
          B: { arm: 'B_corpus_10k', labelVi: 'Nhánh B — AI + CORPUS', structured: runB.structured, meta: runB.meta },
          C: { arm: 'C_full_hybrid', labelVi: 'Nhánh C — FULL HYBRID V5', structured: runC.structured, meta: runC.meta },
        },
      };
      res.json({ blockedBySafety: false, comparison, telemetry: telemetryStore.getSnapshot() });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Lỗi khi chạy kiểm thử A/B/C.',
      });
    }
  });

  // Admin-gated Production Training Lab (§31 — NEVER exposed to customers)
  app.get('/api/training/state', requireAdminAuth, (_req, res) => {
    res.json(trainingLabStore.getSnapshot());
  });

  app.get('/api/training/records', requireAdminAuth, (req, res) => {
    const split = typeof req.query.split === 'string' ? req.query.split.trim() : 'all';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : 'all';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 30) || 30));
    const offset = Math.max(0, Number(req.query.offset ?? 0) || 0);

    const all = trainingLabStore.getAllTrainingRecords();
    const filtered = all.filter((rec) => {
      if (split !== 'all' && rec.split !== split) return false;
      if (category !== 'all' && rec.category !== category) return false;
      if (q && !rec.question.toLowerCase().includes(q) && !rec.id.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    res.json({
      total: filtered.length,
      offset,
      limit,
      records: filtered.slice(offset, offset + limit),
    });
  });

  app.post('/api/training/examples', requireAdminAuth, (req, res) => {
    const result = trainingLabStore.addOrUpdateCustomExample({
      id: typeof req.body?.id === 'string' ? req.body.id : undefined,
      category: req.body?.category ?? 'future_partner',
      question: typeof req.body?.question === 'string' ? req.body.question : '',
      cards: Array.isArray(req.body?.cards) ? req.body.cards.map(String) : ['wands-14'],
      orientations: Array.isArray(req.body?.orientations) ? req.body.orientations : undefined,
      highQualityAnswer:
        typeof req.body?.highQualityAnswer === 'string' ? req.body.highQualityAnswer : '',
      lowQualityAnswer:
        typeof req.body?.lowQualityAnswer === 'string' ? req.body.lowQualityAnswer : '',
      failureLabels: Array.isArray(req.body?.failureLabels) ? req.body.failureLabels : [],
      humanRating: typeof req.body?.humanRating === 'number' ? req.body.humanRating : undefined,
      notesVi: typeof req.body?.notesVi === 'string' ? req.body.notesVi : undefined,
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true, record: result.record, state: trainingLabStore.getSnapshot() });
  });

  app.delete('/api/training/examples/:id', requireAdminAuth, (req, res) => {
    const removed = trainingLabStore.deleteCustomExample(String(req.params.id ?? ''));
    res.json({ ok: removed, state: trainingLabStore.getSnapshot() });
  });

  app.post('/api/training/prompts', requireAdminAuth, (req, res) => {
    const result = trainingLabStore.saveCustomPromptVersion({
      version: typeof req.body?.version === 'string' ? req.body.version : '',
      labelVi: typeof req.body?.labelVi === 'string' ? req.body.labelVi : '',
      descriptionVi: typeof req.body?.descriptionVi === 'string' ? req.body.descriptionVi : '',
      systemPrompt: typeof req.body?.systemPrompt === 'string' ? req.body.systemPrompt : '',
      activate: req.body?.activate !== false,
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true, entry: result.entry, state: trainingLabStore.getSnapshot() });
  });

  app.post('/api/training/prompts/activate', requireAdminAuth, (req, res) => {
    const version = typeof req.body?.version === 'string' ? req.body.version : '';
    const result = trainingLabStore.activatePromptVersion(version);
    if (!result.ok) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({ ok: true, active: result.active, state: trainingLabStore.getSnapshot() });
  });

  app.post('/api/training/prompts/rollback', requireAdminAuth, (_req, res) => {
    const active = trainingLabStore.rollbackToDefaultPrompt();
    res.json({ ok: true, active, state: trainingLabStore.getSnapshot() });
  });

  app.post('/api/training/fewshot-toggle', requireAdminAuth, (req, res) => {
    const enabled = Boolean(req.body?.enabled);
    trainingLabStore.setFewShotEnabled(enabled);
    res.json({ ok: true, fewShotEnabled: enabled, state: trainingLabStore.getSnapshot() });
  });

  app.post('/api/training/evaluate', requireAdminAuth, async (req, res) => {
    const mode = req.body?.mode === 'abcd_mock' ? 'abcd_mock' : 'score_text';
    if (mode === 'abcd_mock') {
      const recordId = typeof req.body?.recordId === 'string' ? req.body.recordId : '';
      const record =
        trainingLabStore.getAllTrainingRecords().find((r) => r.id === recordId) ??
        MEGA_TRAINING_DATASET_1200[0];
      const drawnCards: DrawnCard[] = record.cards.map((rawCardId, idx) => {
        const resolved = resolveCardByIdOrSlug(rawCardId);
        return {
          cardId: resolved?.id ?? rawCardId,
          orientation: record.orientations[idx] ?? 'upright',
          positionIndex: idx,
          positionLabel: record.spreadPositions[idx] ?? `Vị trí ${idx + 1}`,
          revealed: true,
        };
      });
      const spreadType: SpreadType =
        drawnCards.length === 1 ? 'one' : drawnCards.length === 3 ? 'three' : 'custom';
      const safety = assessSafety(record.question);
      const common = {
        question: record.question,
        spreadType,
        drawnCards,
        style: 'gentle' as ReadingStyle,
        providerMode: 'mock' as AIProviderMode,
        model: 'mock-tarot-evaluator-v5',
        hybridDepth: 'fast' as HybridDepth,
        safety,
      };
      const [armA, armB, armC, armD] = await Promise.all([
        executeReadingPipeline({ ...common, experimentArm: 'A_ai_only', useFewShot: false }),
        executeReadingPipeline({ ...common, experimentArm: 'B_corpus_10k', useFewShot: false }),
        executeReadingPipeline({ ...common, experimentArm: 'C_full_hybrid', useFewShot: false }),
        executeReadingPipeline({ ...common, experimentArm: 'C_full_hybrid', useFewShot: true }),
      ]);
      const intent = analyzeIntent4({ question: record.question, drawnCards });
      const goldenHighScore = evaluateReadingQuality4({
        question: record.question,
        drawnCards,
        structured: parseMarkdownOrJsonToStructured4({
          rawContent: record.highQualityAnswer,
          drawnCards,
          question: record.question,
          intentAnalysis: intent,
        }),
        intent,
      });
      const goldenLowScore = evaluateReadingQuality4({
        question: record.question,
        drawnCards,
        structured: parseMarkdownOrJsonToStructured4({
          rawContent: record.lowQualityAnswer,
          drawnCards,
          question: record.question,
          intentAnalysis: intent,
        }),
        intent,
      });
      res.json({
        mode: 'abcd_mock',
        honestNoticeVi:
          'Kết quả chạy trên Mock/Fixture cục bộ (0 lượt gọi DeepSeek API trả phí).',
        record: {
          id: record.id,
          split: record.split,
          categoryLabelVi: record.categoryLabelVi,
          question: record.question,
          cards: drawnCards,
        },
        referenceScores: { highQualityAnswer: goldenHighScore, lowQualityAnswer: goldenLowScore },
        arms: [
          { arm: 'A', labelVi: 'Nhánh A — Baseline', structured: armA.structured, meta: armA.meta },
          { arm: 'B', labelVi: 'Nhánh B — Corpus', structured: armB.structured, meta: armB.meta },
          { arm: 'C', labelVi: 'Nhánh C — Hybrid V5', structured: armC.structured, meta: armC.meta },
          { arm: 'D', labelVi: 'Nhánh D — Hybrid V5 + Few-Shot', structured: armD.structured, meta: armD.meta },
        ],
      });
      return;
    }

    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    const answerText = typeof req.body?.answerText === 'string' ? req.body.answerText.trim() : '';
    const rawCards = Array.isArray(req.body?.cards) ? req.body.cards : ['wands-14'];
    if (!question || !answerText) {
      res.status(400).json({ error: 'Cần cung cấp câu hỏi và nội dung lời giải để chấm điểm.' });
      return;
    }
    const drawnCards: DrawnCard[] = rawCards
      .map((c: unknown, idx: number) => {
        const rawId = typeof c === 'string' ? c : String((c as Partial<DrawnCard>)?.cardId ?? 'major-00');
        const resolved = resolveCardByIdOrSlug(rawId);
        return {
          cardId: resolved?.id ?? rawId,
          orientation:
            typeof c === 'object' && (c as Partial<DrawnCard>)?.orientation === 'reversed'
              ? ('reversed' as const)
              : ('upright' as const),
          positionIndex: idx,
          positionLabel: `Vị trí ${idx + 1}`,
          revealed: true,
        };
      })
      .filter((c: DrawnCard) => Boolean(TAROT_DECK_MAP[c.cardId]));

    const intent = analyzeIntent4({ question, drawnCards });
    const structured = parseMarkdownOrJsonToStructured4({
      rawContent: answerText,
      drawnCards,
      question,
      intentAnalysis: intent,
    });
    const evaluation = evaluateReadingQuality4({ question, drawnCards, structured, intent });
    res.json({ mode: 'score_text', intent, structured, evaluation });
  });

  // Frontend serving (Vite dev middleware in dev, dist in production)
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');
  const shouldAttachVite = options?.enableViteDev ?? !isProd;

  if (shouldAttachVite && !isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}

const isDirectEntry =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectEntry) {
  createExpressApp()
    .then((app) => {
      const port = Number(process.env.PORT || 3000);
      app.listen(port, '0.0.0.0', () => {
        const report = corpusManager.getReport();
        console.log(
          `THE ARCANA 5.0 Commercial Edition running on http://0.0.0.0:${port} | Corpus: ${report.status} (${report.loadedCoreEntries}/${report.expectedCoreEntries} source + V5 derived) | DB: ${commercialDb.backendKind} | Payment: ${paymentService.providerMode}`
        );
      });
    })
    .catch((err) => {
      console.error('Failed to start THE ARCANA 5.0 server:', err);
      process.exit(1);
    });
}
