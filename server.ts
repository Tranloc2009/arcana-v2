import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  validateFollowUpInput,
  validateQuestionInput,
} from './src/shared/inputLimits';
import { resolveCardByIdOrSlug, TAROT_DECK_MAP } from './src/shared/deck';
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
import { analyzeIntent4 } from './src/shared/intentRouter4';
import { evaluateReadingQuality4 } from './src/shared/qualityEvaluator4';
import { parseMarkdownOrJsonToStructured4 } from './src/shared/readingResponse4';
import { corpusManager } from './server/corpus/corpusLoader';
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
import { telemetryStore } from './server/telemetry';
import { GOLDEN_TRAINING_DATASET_300 } from './server/training/goldenDataset300';
import { trainingLabStore } from './server/training/trainingStore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_STYLES = new Set<ReadingStyle>(['gentle', 'direct', 'deep']);
const VALID_PROVIDERS = new Set<AIProviderMode>(['mock', 'gemini', 'deepseek_ckey']);
const VALID_INTELLIGENCE = new Set<IntelligenceMode>(['ai_only', 'hybrid_ai']);
const VALID_HYBRID_DEPTH = new Set<HybridDepth>(['fast', 'deep']);
const VALID_ARMS = new Set<ExperimentArm>(['A_ai_only', 'B_corpus_10k', 'C_full_hybrid']);

function extractAdminToken(req: express.Request): string | null {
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
        ? item.positionLabel.trim().slice(0, 64)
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
  let intelligenceMode: IntelligenceMode = 'ai_only';
  if (typeof rawIntel === 'string' && VALID_INTELLIGENCE.has(rawIntel as IntelligenceMode)) {
    intelligenceMode = rawIntel as IntelligenceMode;
  } else if (rawRetrieval === 'hybrid_rag') {
    intelligenceMode = 'hybrid_ai';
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

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  // 1. Telemetry, connection status & real Corpus 10K status (never leaks API key)
  app.get('/api/status', (_req, res) => {
    const corpusReport = corpusManager.getReport();
    res.json({
      telemetry: telemetryStore.getSnapshot(),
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

  // 2. Detailed Corpus 10K Manifest & Audit Report + V1.0 Baseline Snapshot
  app.get('/api/corpus/report', (_req, res) => {
    res.json({
      report: corpusManager.getReport(),
      baselineSnapshot: readBaselineSnapshot(),
    });
  });

  // 3. Re-scan /data/corpus and re-verify against manifest SHA-256
  app.post('/api/corpus/reload', (_req, res) => {
    const store = corpusManager.reload();
    res.json({
      report: store.report,
    });
  });

  // 4. Safe server-side ZIP import for ARCANA-KNOWLEDGE-CORPUS-10K-V3.1-RC2-HOTFIX.zip
  app.post(
    '/api/corpus/import-zip',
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

  // 5. Real model availability check
  app.get('/api/models', async (_req, res) => {
    const result = await checkAvailableLowCostModels();
    telemetryStore.updateAvailableModels(result.models);
    res.json({
      models: result.models,
      checkedLive: result.checkedLive,
      error: result.error,
      telemetry: telemetryStore.getSnapshot(),
    });
  });

  // 6. Explicit Gemini verification ping (never auto-triggered)
  app.post('/api/verify-gemini', async (req, res) => {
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
      verified: verification.verified,
      model: verification.model,
      inputTokens: verification.inputTokens,
      outputTokens: verification.outputTokens,
      responseTimeMs: verification.responseTimeMs,
      error: verification.error,
      telemetry: telemetryStore.getSnapshot(),
    });
  });

  // 6b. Admin Gate endpoints (protects CKEY secret mutations & paid Cloud AI calls)
  app.get('/api/admin/status', (req, res) => {
    const token = extractAdminToken(req);
    const status = ckeyConfigStore.getAdminStatus();
    const config = ckeyConfigStore.getSnapshot();
    res.json({
      configured: status.configured,
      source: status.source,
      authenticated: ckeyConfigStore.verifyAdminToken(token),
      adminOnlyCloudAi: config.adminOnlyCloudAi,
    });
  });

  app.post('/api/admin/claim', (req, res) => {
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

  app.post('/api/admin/unlock', (req, res) => {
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
    const token = extractAdminToken(req);
    ckeyConfigStore.revokeAdminToken(token);
    res.json({ ok: true });
  });

  // 6c. CKEY / XAH.IO DeepSeek V4.1 Flash server-side settings & connection test
  app.get('/api/provider/ckey/config', (req, res) => {
    const token = extractAdminToken(req);
    res.json({
      config: ckeyConfigStore.getSnapshot(),
      adminAuthenticated: ckeyConfigStore.verifyAdminToken(token),
      telemetry: telemetryStore.getSnapshot(),
    });
  });

  app.post('/api/provider/ckey/config', (req, res) => {
    const token = extractAdminToken(req);
    const access = ckeyConfigStore.checkAdminAccess(token, true);
    if (!access.ok) {
      res.status(401).json({
        ok: false,
        error: access.error,
        errorCategory: 'auth_error',
        errorCode: access.code,
        config: ckeyConfigStore.getSnapshot(),
      });
      return;
    }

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

  app.delete('/api/provider/ckey/key', (req, res) => {
    const token = extractAdminToken(req);
    const access = ckeyConfigStore.checkAdminAccess(token, true);
    if (!access.ok) {
      res.status(401).json({
        ok: false,
        error: access.error,
        errorCategory: 'auth_error',
        errorCode: access.code,
        config: ckeyConfigStore.getSnapshot(),
      });
      return;
    }

    const config = ckeyConfigStore.clearApiKey();
    telemetryStore.selectMode('deepseek_ckey', config.model);
    res.json({
      ok: true,
      config,
      telemetry: telemetryStore.getSnapshot(),
    });
  });

  app.post('/api/provider/ckey/test', async (req, res) => {
    const token = extractAdminToken(req);
    const access = ckeyConfigStore.checkAdminAccess(token, true);
    if (!access.ok) {
      res.status(401).json({
        verified: false,
        error: access.error,
        errorCategory: 'auth_error',
        errorCode: access.code,
        config: ckeyConfigStore.getSnapshot(),
        telemetry: telemetryStore.getSnapshot(),
      });
      return;
    }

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

  // 7. Generate initial Tarot reading (supports AI_ONLY baseline & HYBRID_AI V2.0)
  app.post('/api/reading', async (req, res) => {
    const rawQuestion = typeof req.body?.question === 'string' ? req.body.question : '';
    const spreadType = req.body?.spreadType as SpreadType;
    const style = (VALID_STYLES.has(req.body?.style) ? req.body.style : 'gentle') as ReadingStyle;
    const providerMode = (
      VALID_PROVIDERS.has(req.body?.provider) ? req.body.provider : 'mock'
    ) as AIProviderMode;
    const model =
      typeof req.body?.model === 'string' && req.body.model.trim()
        ? req.body.model.trim()
        : providerMode === 'deepseek_ckey'
          ? ckeyConfigStore.getSnapshot().model
          : DEFAULT_GEMINI_MODEL;
    const { intelligenceMode, hybridDepth, experimentArm } = parseIntelligenceParams(req.body);

    if (providerMode === 'deepseek_ckey') {
      const adminCheck = ckeyConfigStore.checkAdminAccess(extractAdminToken(req), false);
      if (!adminCheck.ok) {
        res.status(401).json({
          error: adminCheck.error,
          errorCategory: 'auth_error',
          errorCode: adminCheck.code,
          provider: providerMode,
          telemetry: telemetryStore.getSnapshot(),
        });
        return;
      }
    }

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

    const cardsValidation = validateDrawnCardsPayload(req.body?.drawnCards, spreadType);
    if (!cardsValidation.ok) {
      res.status(400).json({ error: cardsValidation.error });
      return;
    }

    const safety = assessSafety(question);
    if (safety.blockTarot) {
      res.json({
        blockedBySafety: true,
        safety,
        telemetry: telemetryStore.getSnapshot(),
      });
      return;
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
        intelligenceMode,
        hybridDepth,
        experimentArm,
        safety,
        abortSignal,
      });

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
        meta: result.meta,
        telemetry: telemetryStore.getSnapshot(),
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
      const errorCode = err instanceof DeepSeekProviderError ? err.code : undefined;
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
          telemetry: telemetryStore.getSnapshot(),
        });
      }
    }
  });

  // 8. Follow-up conversation within current session (no new card draw required)
  app.post('/api/followup', async (req, res) => {
    const originalQuestion =
      typeof req.body?.originalQuestion === 'string' ? req.body.originalQuestion.trim() : '';
    const rawFollowUp =
      typeof req.body?.followUpMessage === 'string' ? req.body.followUpMessage : '';
    const spreadType = req.body?.spreadType as SpreadType;
    const style = (VALID_STYLES.has(req.body?.style) ? req.body.style : 'gentle') as ReadingStyle;
    const providerMode = (
      VALID_PROVIDERS.has(req.body?.provider) ? req.body.provider : 'mock'
    ) as AIProviderMode;
    const model =
      typeof req.body?.model === 'string' && req.body.model.trim()
        ? req.body.model.trim()
        : providerMode === 'deepseek_ckey'
          ? ckeyConfigStore.getSnapshot().model
          : DEFAULT_GEMINI_MODEL;
    const { intelligenceMode, hybridDepth, experimentArm } = parseIntelligenceParams(req.body);
    const history: ConversationTurn[] = Array.isArray(req.body?.history)
      ? req.body.history.slice(-12)
      : [];

    if (providerMode === 'deepseek_ckey') {
      const adminCheck = ckeyConfigStore.checkAdminAccess(extractAdminToken(req), false);
      if (!adminCheck.ok) {
        res.status(401).json({
          error: adminCheck.error,
          errorCategory: 'auth_error',
          errorCode: adminCheck.code,
          provider: providerMode,
          telemetry: telemetryStore.getSnapshot(),
        });
        return;
      }
    }

    const followUpCheck = validateFollowUpInput(rawFollowUp);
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

    const cardsValidation = validateDrawnCardsPayload(req.body?.drawnCards, spreadType);
    if (!cardsValidation.ok) {
      res.status(400).json({ error: cardsValidation.error });
      return;
    }

    const safety = assessSafety(followUpMessage);
    if (safety.blockTarot) {
      res.json({
        blockedBySafety: true,
        safety,
        telemetry: telemetryStore.getSnapshot(),
      });
      return;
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
        intelligenceMode,
        hybridDepth,
        experimentArm,
        safety,
        abortSignal,
      });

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
        meta: result.meta,
        telemetry: telemetryStore.getSnapshot(),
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
      const errorCategory = err instanceof DeepSeekProviderError ? err.category : undefined;
      const errorCode = err instanceof DeepSeekProviderError ? err.code : undefined;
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
          telemetry: telemetryStore.getSnapshot(),
        });
      }
    }
  });

  // 9. Controlled A/B/C Test Runner (identical model, question, cards, orientation, positions)
  app.post('/api/benchmark/abc', async (req, res) => {
    const scenarioId =
      typeof req.body?.scenarioId === 'string' ? req.body.scenarioId : 'custom';
    const rawQuestion = typeof req.body?.question === 'string' ? req.body.question : '';
    const spreadType = req.body?.spreadType as SpreadType;
    const style = (VALID_STYLES.has(req.body?.style) ? req.body.style : 'gentle') as ReadingStyle;
    const providerMode = (
      VALID_PROVIDERS.has(req.body?.provider) ? req.body.provider : 'mock'
    ) as AIProviderMode;
    if (providerMode === 'deepseek_ckey') {
      res.status(400).json({
        error:
          'Chế độ chạy hàng loạt A/B/C (3 request liên tiếp) bị khóa đối với DeepSeek CKEY để bảo vệ số dư. Hãy kiểm thử từng chế độ đơn lẻ (AI Only hoặc Hybrid) trên bàn trải bài.',
        errorCategory: 'budget_error',
        errorCode: 'BATCH_DISABLED_PAID_API',
        telemetry: telemetryStore.getSnapshot(),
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

    const questionCheck = validateQuestionInput(rawQuestion);
    if (!questionCheck.valid) {
      res.status(400).json({ error: questionCheck.errorVi ?? 'Câu hỏi kiểm thử không hợp lệ.' });
      return;
    }
    const question = questionCheck.normalized;

    const cardsValidation = validateDrawnCardsPayload(req.body?.drawnCards, spreadType);
    if (!cardsValidation.ok) {
      res.status(400).json({ error: cardsValidation.error });
      return;
    }

    const safety = assessSafety(question);
    if (safety.blockTarot) {
      res.json({
        blockedBySafety: true,
        safety,
        telemetry: telemetryStore.getSnapshot(),
      });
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

      for (const r of [runA, runB, runC]) {
        telemetryStore.recordSuccess({
          provider: r.meta.provider,
          model: r.meta.model,
          inputTokens: r.meta.inputTokens,
          outputTokens: r.meta.outputTokens,
          responseTimeMs: r.meta.responseTimeMs,
          realGeminiVerified: r.meta.apiVerified,
        });
      }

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
          A: {
            arm: 'A_ai_only',
            labelVi: 'Nhánh A — AI ONLY (Đối chứng V1.0)',
            structured: runA.structured,
            meta: runA.meta,
          },
          B: {
            arm: 'B_corpus_10k',
            labelVi: 'Nhánh B — AI + CORPUS 10K',
            structured: runB.structured,
            meta: runB.meta,
          },
          C: {
            arm: 'C_full_hybrid',
            labelVi: 'Nhánh C — AI + CORPUS 10K + TÂM LÝ + WOW + SIGNATURE',
            structured: runC.structured,
            meta: runC.meta,
          },
        },
      };

      res.json({
        blockedBySafety: false,
        comparison,
        telemetry: telemetryStore.getSnapshot(),
      });
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : 'Lỗi khi chạy kiểm thử đối chứng A/B/C.';
      const statusCode = err instanceof GeminiProviderError ? err.httpStatus : 500;
      telemetryStore.recordError({
        provider: providerMode,
        model,
        errorMessage,
      });
      if (!res.headersSent) {
        res.status(statusCode).json({
          error: errorMessage,
          telemetry: telemetryStore.getSnapshot(),
        });
      }
    }
  });

  // =========================================================================
  // 10. TAROT READER INTELLIGENCE 4.0 — TRAINING LAB & LOCAL EVALUATOR API
  //     (100% local, zero paid DeepSeek API calls, sanitized exports)
  // =========================================================================
  app.get('/api/training/state', (_req, res) => {
    res.json(trainingLabStore.getSnapshot());
  });

  app.get('/api/training/records', (req, res) => {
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

  app.post('/api/training/examples', (req, res) => {
    const result = trainingLabStore.addOrUpdateCustomExample({
      id: typeof req.body?.id === 'string' ? req.body.id : undefined,
      category: req.body?.category ?? 'future_partner',
      question: typeof req.body?.question === 'string' ? req.body.question : '',
      cards: Array.isArray(req.body?.cards) ? req.body.cards.map(String) : ['king-of-wands'],
      orientations: Array.isArray(req.body?.orientations) ? req.body.orientations : undefined,
      highQualityAnswer:
        typeof req.body?.highQualityAnswer === 'string' ? req.body.highQualityAnswer : '',
      lowQualityAnswer:
        typeof req.body?.lowQualityAnswer === 'string' ? req.body.lowQualityAnswer : '',
      failureLabels: Array.isArray(req.body?.failureLabels) ? req.body.failureLabels : [],
      humanRating:
        typeof req.body?.humanRating === 'number' ? req.body.humanRating : undefined,
      notesVi: typeof req.body?.notesVi === 'string' ? req.body.notesVi : undefined,
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true, record: result.record, state: trainingLabStore.getSnapshot() });
  });

  app.delete('/api/training/examples/:id', (req, res) => {
    const removed = trainingLabStore.deleteCustomExample(String(req.params.id ?? ''));
    res.json({ ok: removed, state: trainingLabStore.getSnapshot() });
  });

  app.post('/api/training/prompts', (req, res) => {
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

  app.post('/api/training/prompts/activate', (req, res) => {
    const version = typeof req.body?.version === 'string' ? req.body.version : '';
    const result = trainingLabStore.activatePromptVersion(version);
    if (!result.ok) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({ ok: true, active: result.active, state: trainingLabStore.getSnapshot() });
  });

  app.post('/api/training/prompts/rollback', (_req, res) => {
    const active = trainingLabStore.rollbackToDefaultPrompt();
    res.json({ ok: true, active, state: trainingLabStore.getSnapshot() });
  });

  app.post('/api/training/fewshot-toggle', (req, res) => {
    const enabled = Boolean(req.body?.enabled);
    trainingLabStore.setFewShotEnabled(enabled);
    res.json({ ok: true, fewShotEnabled: enabled, state: trainingLabStore.getSnapshot() });
  });

  /**
   * Runs local 100-point AI Quality Evaluator on either:
   * - Custom answer text, OR
   * - A free 4-arm A/B/C/D comparison on a Golden Dataset case using Mock mode ($0 paid API cost!).
   */
  app.post('/api/training/evaluate', async (req, res) => {
    const mode = req.body?.mode === 'abcd_mock' ? 'abcd_mock' : 'score_text';

    if (mode === 'abcd_mock') {
      const recordId = typeof req.body?.recordId === 'string' ? req.body.recordId : '';
      const record =
        trainingLabStore.getAllTrainingRecords().find((r) => r.id === recordId) ??
        GOLDEN_TRAINING_DATASET_300[0];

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
        model: 'mock-tarot-evaluator-v4',
        hybridDepth: 'fast' as HybridDepth,
        safety,
      };

      const armA = await executeReadingPipeline({
        ...common,
        experimentArm: 'A_ai_only',
        useFewShot: false,
      });
      const armB = await executeReadingPipeline({
        ...common,
        experimentArm: 'B_corpus_10k',
        useFewShot: false,
      });
      const armC = await executeReadingPipeline({
        ...common,
        experimentArm: 'C_full_hybrid',
        useFewShot: false,
      });
      const armD = await executeReadingPipeline({
        ...common,
        experimentArm: 'C_full_hybrid',
        useFewShot: true,
      });

      const intent = analyzeIntent4({
        question: record.question,
        drawnCards,
      });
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
          'Kết quả chạy trên Mock/Fixture cục bộ (0 lượt gọi DeepSeek API trả phí). Điểm số dùng để kiểm chứng kiến trúc 4 nhánh và bộ chấm điểm nội bộ, không thay thế kiểm định trực tiếp bằng DeepSeek key thật.',
        record: {
          id: record.id,
          split: record.split,
          categoryLabelVi: record.categoryLabelVi,
          question: record.question,
          cards: drawnCards,
        },
        referenceScores: {
          highQualityAnswer: goldenHighScore,
          lowQualityAnswer: goldenLowScore,
        },
        arms: [
          {
            arm: 'A',
            labelVi: 'Nhánh A — DeepSeek/AI Only (Baseline)',
            structured: armA.structured,
            meta: armA.meta,
          },
          {
            arm: 'B',
            labelVi: 'Nhánh B — AI + Corpus 10K',
            structured: armB.structured,
            meta: armB.meta,
          },
          {
            arm: 'C',
            labelVi: 'Nhánh C — Hybrid 4.0 (Chưa bật Few-Shot)',
            structured: armC.structured,
            meta: armC.meta,
          },
          {
            arm: 'D',
            labelVi: 'Nhánh D — Hybrid 4.0 + Dynamic Few-Shot',
            structured: armD.structured,
            meta: armD.meta,
          },
        ],
      });
      return;
    }

    // Direct text evaluation (0 API calls)
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    const answerText = typeof req.body?.answerText === 'string' ? req.body.answerText.trim() : '';
    const rawCards = Array.isArray(req.body?.cards) ? req.body.cards : ['king-of-wands'];
    if (!question || !answerText) {
      res.status(400).json({ error: 'Cần cung cấp câu hỏi và nội dung lời giải để chấm điểm.' });
      return;
    }
    const drawnCards: DrawnCard[] = rawCards
      .map((c: unknown, idx: number) => {
        if (typeof c === 'string') {
          const resolved = resolveCardByIdOrSlug(c);
          return {
            cardId: resolved?.id ?? c,
            orientation: 'upright' as const,
            positionIndex: idx,
            positionLabel: `Vị trí ${idx + 1}`,
            revealed: true,
          };
        }
        const obj = c as Partial<DrawnCard>;
        const rawId = String(obj.cardId ?? 'major-00');
        const resolved = resolveCardByIdOrSlug(rawId);
        return {
          cardId: resolved?.id ?? rawId,
          orientation: obj.orientation === 'reversed' ? ('reversed' as const) : ('upright' as const),
          positionIndex: idx,
          positionLabel: String(obj.positionLabel ?? `Vị trí ${idx + 1}`),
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
    const evaluation = evaluateReadingQuality4({
      question,
      drawnCards,
      structured,
      intent,
    });
    res.json({ mode: 'score_text', intent, structured, evaluation });
  });

  // Frontend serving (Vite dev middleware in dev, dist in production)
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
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

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    const report = corpusManager.getReport();
    console.log(
      `ARCANA MINI V2.0 server running on http://0.0.0.0:${port} | Corpus: ${report.status} (${report.loadedCoreEntries}/${report.expectedCoreEntries} entries)`
    );
  });
}

createApp().catch((err) => {
  console.error('Failed to start ARCANA MINI server:', err);
  process.exit(1);
});
