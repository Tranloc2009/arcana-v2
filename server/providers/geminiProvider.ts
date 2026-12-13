import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  buildFollowUpPrompt,
  buildInitialReadingPrompt,
  MASTER_TAROT_SYSTEM_PROMPT,
} from '../../src/shared/prompts';
import type {
  ModelOption,
  TarotReadingStructured,
} from '../../src/shared/types';
import type {
  ProviderExecutionResult,
  ProviderFollowUpRequest,
  ProviderReadingRequest,
  TarotAIProvider,
} from './types';

/**
 * Low-cost, fast, non-paid-only supported Gemini models from @google/genai skill.
 * Never includes deprecated models (gemini-1.5-*, gemini-2.0-*) and never auto-upgrades
 * to paid-only models (gemini-4-neon, gemini-4-carbon, gemini-4-argon, etc.).
 */
export const PREFERRED_LOW_COST_MODELS: ModelOption[] = [
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen (Flash)',
    tier: 'low-cost-fast',
    descriptionVi: 'Tốc độ nhanh, hiểu tiếng Việt tốt, cân bằng chất lượng và chi phí thấp.',
    available: true,
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash Lite',
    tier: 'lite-fast',
    descriptionVi: 'Siêu nhẹ, độ trễ thấp nhất cho kiểm thử nhanh và tiết kiệm hạn mức.',
    available: true,
  },
];

export const ALLOWED_GEMINI_MODEL_IDS = new Set(
  PREFERRED_LOW_COST_MODELS.map((m) => m.id)
);

export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';

const REQUEST_TIMEOUT_MS = 35000;

const TAROT_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    directAnswer: {
      type: Type.STRING,
      description: 'Câu trả lời trực diện 2-3 câu vào đúng trọng tâm câu hỏi.',
    },
    reading: {
      type: Type.STRING,
      description: 'Bài giải mạch lạc kết nối các lá bài đã rút với hoàn cảnh cụ thể.',
    },
    cardInterpretations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          cardId: { type: Type.STRING },
          cardNameVi: { type: Type.STRING },
          positionLabel: { type: Type.STRING },
          orientation: { type: Type.STRING },
          interpretation: { type: Type.STRING },
        },
        required: ['cardId', 'cardNameVi', 'positionLabel', 'orientation', 'interpretation'],
      },
    },
    psychologicalInsight: {
      type: Type.STRING,
      description: 'Nhận định tâm lý tinh tế dựa trên dữ kiện câu chuyện.',
    },
    practicalGuidance: {
      type: Type.STRING,
      description: 'Gợi ý hành động thực tế hoặc mẫu tin nhắn cụ thể.',
    },
    signatureInsight: {
      type: Type.STRING,
      description: 'Một câu nhận định sâu sắc đáng nhớ (WOW moment) hoặc chuỗi rỗng nếu không cần.',
    },
    supportingFacts: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Danh sách các dữ kiện thực tế người dùng đã cung cấp.',
    },
    usedCardIds: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Danh sách chính xác các cardId đã được rút và sử dụng.',
    },
  },
  required: [
    'directAnswer',
    'reading',
    'cardInterpretations',
    'psychologicalInsight',
    'practicalGuidance',
    'signatureInsight',
    'supportingFacts',
    'usedCardIds',
  ],
};

function getServerApiKey(): string | undefined {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    return undefined;
  }
  return key;
}

export function isGeminiKeyConfigured(): boolean {
  return Boolean(getServerApiKey());
}

function createServerClient(): GoogleGenAI {
  const apiKey = getServerApiKey();
  if (!apiKey) {
    throw new GeminiProviderError(
      'KEY_MISSING',
      'Chưa cấu hình GEMINI_API_KEY trong Secrets phía server. Hãy dùng Mock Mode hoặc cấu hình biến môi trường trên server.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export class GeminiProviderError extends Error {
  readonly code: 'KEY_MISSING' | 'AUTH_ERROR' | 'QUOTA_EXCEEDED' | 'TIMEOUT' | 'MODEL_NOT_FOUND' | 'INVALID_RESPONSE' | 'NETWORK_ERROR';
  readonly httpStatus: number;

  constructor(
    code: GeminiProviderError['code'],
    message: string,
    httpStatus = 502
  ) {
    super(message);
    this.name = 'GeminiProviderError';
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

function sanitizeErrorMessage(rawMessage: string): string {
  // Never leak any API key pattern in error strings
  return rawMessage.replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED]');
}

function mapSdkError(err: unknown): GeminiProviderError {
  if (err instanceof GeminiProviderError) return err;
  const raw = sanitizeErrorMessage(err instanceof Error ? err.message : String(err));
  const lower = raw.toLowerCase();

  if (lower.includes('timeout') || lower.includes('aborted')) {
    return new GeminiProviderError(
      'TIMEOUT',
      'Yêu cầu tới Gemini API quá thời gian chờ (35 giây). Hệ thống không tự retry để tránh tiêu tốn quota.',
      504
    );
  }
  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return new GeminiProviderError(
      'QUOTA_EXCEEDED',
      'Đã chạm giới hạn hạn mức (429 RESOURCE_EXHAUSTED) của Gemini API. Vui lòng thử lại sau hoặc chuyển sang Mock Mode.',
      429
    );
  }
  if (lower.includes('401') || lower.includes('403') || lower.includes('permission_denied') || lower.includes('api_key_invalid')) {
    return new GeminiProviderError(
      'AUTH_ERROR',
      'Xác thực Gemini API thất bại (401/403). Vui lòng kiểm tra GEMINI_API_KEY trong phần Settings > Secrets.',
      403
    );
  }
  if (lower.includes('404') || lower.includes('not_found')) {
    return new GeminiProviderError(
      'MODEL_NOT_FOUND',
      'Model được chọn hiện không khả dụng trên dự án này (404 NOT_FOUND). Hãy kiểm tra danh sách model khả dụng.',
      404
    );
  }
  return new GeminiProviderError(
    'NETWORK_ERROR',
    `Lỗi kết nối Gemini API: ${raw.slice(0, 220)}`,
    502
  );
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new GeminiProviderError('TIMEOUT', 'Gemini API timeout', 504));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function resolveSafeModel(requestedModel?: string): string {
  if (requestedModel && ALLOWED_GEMINI_MODEL_IDS.has(requestedModel)) {
    return requestedModel;
  }
  return DEFAULT_GEMINI_MODEL;
}

/**
 * Checks real available models from Gemini API and intersects with our low-cost,
 * fast, non-deprecated allowlist (never fabricating model IDs and never auto-upgrading
 * to paid-only models).
 */
export async function checkAvailableLowCostModels(): Promise<{
  models: ModelOption[];
  checkedLive: boolean;
  error: string | null;
}> {
  if (!isGeminiKeyConfigured()) {
    return {
      models: PREFERRED_LOW_COST_MODELS.map((m) => ({ ...m, available: false })),
      checkedLive: false,
      error: null,
    };
  }

  try {
    const ai = createServerClient();
    const discoveredNames = new Set<string>();
    const pager = await withTimeout(ai.models.list(), 12000);
    for await (const modelInfo of pager) {
      const cleanName = (modelInfo.name ?? '').replace(/^models\//, '');
      if (cleanName) discoveredNames.add(cleanName);
    }

    const mapped = PREFERRED_LOW_COST_MODELS.map((opt) => ({
      ...opt,
      available: discoveredNames.size === 0 ? true : discoveredNames.has(opt.id),
    }));

    return {
      models: mapped,
      checkedLive: true,
      error: null,
    };
  } catch (err) {
    const mappedErr = mapSdkError(err);
    return {
      models: PREFERRED_LOW_COST_MODELS.map((m) => ({ ...m, available: true })),
      checkedLive: false,
      error: mappedErr.message,
    };
  }
}

/**
 * Executes a single lightweight real Gemini request to confirm connectivity.
 * Only called on explicit user action.
 */
export async function verifyGeminiConnection(requestedModel?: string): Promise<{
  verified: boolean;
  model: string;
  inputTokens: number;
  outputTokens: number;
  responseTimeMs: number;
  error: string | null;
}> {
  const model = resolveSafeModel(requestedModel);
  const startedAt = Date.now();
  try {
    const ai = createServerClient();
    const response = await withTimeout(
      ai.models.generateContent({
        model,
        contents: 'Trả lời duy nhất hai chữ: SẴN SÀNG',
        config:
          model === 'gemini-4-hydrogen'
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : undefined,
      }),
      15000
    );

    const text = response.text?.trim();
    if (!text) {
      throw new GeminiProviderError(
        'INVALID_RESPONSE',
        'Gemini API phản hồi rỗng khi kiểm tra kết nối.'
      );
    }

    return {
      verified: true,
      model,
      inputTokens: response.usageMetadata?.promptTokenCount ?? 0,
      outputTokens: response.usageMetadata?.candidatesTokenCount ?? 0,
      responseTimeMs: Date.now() - startedAt,
      error: null,
    };
  } catch (err) {
    const mapped = mapSdkError(err);
    return {
      verified: false,
      model,
      inputTokens: 0,
      outputTokens: 0,
      responseTimeMs: Date.now() - startedAt,
      error: mapped.message,
    };
  }
}

const DEEP_CONTEXT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    coreQuestion: { type: Type.STRING },
    intent: { type: Type.STRING },
    topic: { type: Type.STRING },
    entities: { type: Type.ARRAY, items: { type: Type.STRING } },
    confirmedFacts: { type: Type.ARRAY, items: { type: Type.STRING } },
    timelineMarkers: { type: Type.ARRAY, items: { type: Type.STRING } },
    desires: { type: Type.ARRAY, items: { type: Type.STRING } },
    constraints: { type: Type.ARRAY, items: { type: Type.STRING } },
    emotions: { type: Type.ARRAY, items: { type: Type.STRING } },
    negatedEvents: { type: Type.ARRAY, items: { type: Type.STRING } },
    assumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
    unknowns: { type: Type.ARRAY, items: { type: Type.STRING } },
    contradictions: { type: Type.ARRAY, items: { type: Type.STRING } },
    corrections: { type: Type.ARRAY, items: { type: Type.STRING } },
    decisionShift: { type: Type.STRING },
  },
  required: [
    'coreQuestion',
    'intent',
    'topic',
    'confirmedFacts',
    'negatedEvents',
    'emotions',
  ],
};

async function withTimeoutAndAbort<T>(
  promise: Promise<T>,
  timeoutMs: number,
  abortSignal?: AbortSignal
): Promise<T> {
  if (abortSignal?.aborted) {
    throw new GeminiProviderError('TIMEOUT', 'Yêu cầu đã được hủy bởi người dùng.', 499);
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  let onAbort: (() => void) | undefined;

  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new GeminiProviderError('TIMEOUT', 'Gemini API timeout', 504));
        }, timeoutMs);
        if (abortSignal) {
          onAbort = () => {
            reject(new GeminiProviderError('TIMEOUT', 'Yêu cầu đã được hủy bởi người dùng.', 499));
          };
          abortSignal.addEventListener('abort', onAbort, { once: true });
        }
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
    if (abortSignal && onAbort) {
      abortSignal.removeEventListener('abort', onAbort);
    }
  }
}

export interface DeepContextExtractionOutput {
  partial: {
    coreQuestion?: string;
    intent?: string;
    topic?: string;
    entities?: string[];
    confirmedFacts?: string[];
    timelineMarkers?: string[];
    desires?: string[];
    constraints?: string[];
    emotions?: string[];
    negatedEvents?: string[];
    assumptions?: string[];
    unknowns?: string[];
    contradictions?: string[];
    corrections?: string[];
    decisionShift?: string;
  };
  inputTokens: number;
  outputTokens: number;
  responseTimeMs: number;
}

/**
 * DEEP HYBRID Step 1: Optional lightweight AI Context Understanding call.
 * Strictly capped at 1 call with ThinkingLevel.LOW and no retries on quota/auth errors.
 */
export async function analyzeContextWithGemini(params: {
  modelId: string;
  prompt: string;
  abortSignal?: AbortSignal;
}): Promise<DeepContextExtractionOutput> {
  const model = resolveSafeModel(params.modelId);
  const startedAt = Date.now();
  try {
    const ai = createServerClient();
    const response = await withTimeoutAndAbort(
      ai.models.generateContent({
        model,
        contents: params.prompt,
        config: {
          systemInstruction:
            'Bạn là bộ phân tích ngữ cảnh tiếng Việt chính xác. Chỉ trích xuất dữ kiện có thật trong văn bản, không suy diễn, trả về đúng JSON schema.',
          responseMimeType: 'application/json',
          responseSchema: DEEP_CONTEXT_SCHEMA,
          ...(model === 'gemini-4-hydrogen'
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
        },
      }),
      18000,
      params.abortSignal
    );

    const rawText = (response.text ?? '').trim();
    const parsed = rawText ? (JSON.parse(rawText) as DeepContextExtractionOutput['partial']) : {};
    return {
      partial: parsed,
      inputTokens: response.usageMetadata?.promptTokenCount ?? 0,
      outputTokens: response.usageMetadata?.candidatesTokenCount ?? 0,
      responseTimeMs: Date.now() - startedAt,
    };
  } catch (err) {
    throw mapSdkError(err);
  }
}

export class GeminiTarotProvider implements TarotAIProvider {
  readonly mode = 'gemini' as const;

  private async executeStructuredPrompt(
    modelId: string,
    userPrompt: string,
    systemInstruction = MASTER_TAROT_SYSTEM_PROMPT,
    abortSignal?: AbortSignal
  ): Promise<ProviderExecutionResult> {
    const model = resolveSafeModel(modelId);
    const startedAt = Date.now();

    const invokeOnce = async (): Promise<ProviderExecutionResult> => {
      const ai = createServerClient();
      const response = await withTimeoutAndAbort(
        ai.models.generateContent({
          model,
          contents: userPrompt,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: TAROT_RESPONSE_SCHEMA,
            ...(model === 'gemini-4-hydrogen'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
          },
        }),
        REQUEST_TIMEOUT_MS,
        abortSignal
      );

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new GeminiProviderError(
          'INVALID_RESPONSE',
          'Model trả về nội dung rỗng. Vui lòng thử lại.',
          502
        );
      }

      let parsed: TarotReadingStructured;
      try {
        parsed = JSON.parse(rawText) as TarotReadingStructured;
      } catch {
        throw new GeminiProviderError(
          'INVALID_RESPONSE',
          'Phản hồi JSON từ Gemini không đúng cấu trúc dự kiến.',
          502
        );
      }

      return {
        provider: 'gemini',
        isMock: false,
        model,
        structured: parsed,
        inputTokens: response.usageMetadata?.promptTokenCount ?? 0,
        outputTokens: response.usageMetadata?.candidatesTokenCount ?? 0,
        responseTimeMs: Date.now() - startedAt,
      };
    };

    try {
      return await invokeOnce();
    } catch (err) {
      const mapped = mapSdkError(err);
      // Bounded single retry ONLY on transient 503/network glitches — NEVER retry 429/401/403/404/timeout
      const isTransientNetwork =
        mapped.code === 'NETWORK_ERROR' &&
        (mapped.message.includes('503') || mapped.message.toLowerCase().includes('unavailable')) &&
        !abortSignal?.aborted;

      if (isTransientNetwork) {
        await new Promise((r) => setTimeout(r, 600));
        try {
          return await invokeOnce();
        } catch (retryErr) {
          throw mapSdkError(retryErr);
        }
      }
      throw mapped;
    }
  }

  async generateReading(req: ProviderReadingRequest): Promise<ProviderExecutionResult> {
    const prompt =
      req.promptOverride ??
      buildInitialReadingPrompt({
        question: req.question,
        spreadType: req.spreadType,
        drawnCards: req.drawnCards,
        style: req.style,
        safetyNote: req.safetyNote,
      });
    return this.executeStructuredPrompt(
      req.model,
      prompt,
      req.systemInstructionOverride ?? MASTER_TAROT_SYSTEM_PROMPT,
      req.abortSignal
    );
  }

  async generateFollowUp(req: ProviderFollowUpRequest): Promise<ProviderExecutionResult> {
    const prompt =
      req.promptOverride ??
      buildFollowUpPrompt({
        originalQuestion: req.originalQuestion,
        spreadType: req.spreadType,
        drawnCards: req.drawnCards,
        history: req.history,
        followUpMessage: req.followUpMessage,
        style: req.style,
        safetyNote: req.safetyNote,
      });
    return this.executeStructuredPrompt(
      req.model,
      prompt,
      req.systemInstructionOverride ?? MASTER_TAROT_SYSTEM_PROMPT,
      req.abortSignal
    );
  }
}

export const geminiTarotProvider = new GeminiTarotProvider();
