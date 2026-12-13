import crypto from 'node:crypto';
import { TAROT_DECK_MAP } from '../../src/shared/deck';
import {
  buildFollowUpPrompt,
  buildInitialReadingPrompt,
  MASTER_TAROT_SYSTEM_PROMPT,
} from '../../src/shared/prompts';
import { parseMarkdownOrJsonToStructured4 } from '../../src/shared/readingResponse4';
import type {
  DeepSeekErrorCategory,
  DrawnCard,
  GoldenInsightItem,
  IntentAnalysis4,
  TarotReadingStructured,
} from '../../src/shared/types';
import {
  ckeyConfigStore,
  DEFAULT_CKEY_TIMEOUT_MS,
  type CkeyConfigStore,
} from './ckeyConfigStore';
import type {
  ProviderExecutionResult,
  ProviderFollowUpRequest,
  ProviderReadingRequest,
  TarotAIProvider,
} from './types';

export type FetchLike = typeof fetch;

export class DeepSeekProviderError extends Error {
  readonly httpStatus: number;
  readonly category: DeepSeekErrorCategory;
  readonly code: string;
  readonly upstreamStatus?: number;

  constructor(params: {
    message: string;
    httpStatus: number;
    category: DeepSeekErrorCategory;
    code: string;
    upstreamStatus?: number;
  }) {
    super(params.message);
    this.name = 'DeepSeekProviderError';
    this.httpStatus = params.httpStatus;
    this.category = params.category;
    this.code = params.code;
    this.upstreamStatus = params.upstreamStatus;
  }
}

export interface OpenAIChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ExtractedOpenAIResponse {
  content: string;
  reasoningContentPresent: boolean;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  usageReported: boolean;
  model: string;
  finishReason: string | null;
}

/**
 * Classifies HTTP & balance errors from OpenAI-compatible CKEY / XAH.IO gateway.
 * Clearly distinguishes HTTP 400 / 401 / 402 / 403 / 429 / 500+ and insufficient balance.
 */
export function classifyUpstreamHttpError(
  status: number,
  rawBody: string
): DeepSeekProviderError {
  let upstreamMsg = '';
  let upstreamCode = '';
  try {
    const parsed = JSON.parse(rawBody) as {
      error?: { message?: string; code?: string; type?: string } | string;
      message?: string;
    };
    if (typeof parsed.error === 'string') {
      upstreamMsg = parsed.error;
    } else if (parsed.error && typeof parsed.error === 'object') {
      upstreamMsg = String(parsed.error.message ?? '');
      upstreamCode = String(parsed.error.code ?? parsed.error.type ?? '');
    } else if (typeof parsed.message === 'string') {
      upstreamMsg = parsed.message;
    }
  } catch {
    upstreamMsg = rawBody.slice(0, 220).trim();
  }

  const combined = `${upstreamMsg} ${upstreamCode} ${rawBody.slice(0, 220)}`.toLowerCase();
  const isBalanceError =
    status === 402 ||
    combined.includes('insufficient') ||
    combined.includes('balance') ||
    combined.includes('quota') ||
    combined.includes('credit') ||
    combined.includes('het tien') ||
    combined.includes('so du');

  if (isBalanceError) {
    return new DeepSeekProviderError({
      message:
        'Tài khoản CKEY / XAH.IO không đủ số dư hoặc đã hết hạn mức (HTTP 402 / Insufficient Balance). Hệ thống dừng gọi API để không lỗi lặp.',
      httpStatus: 402,
      category: 'api_error',
      code: 'INSUFFICIENT_BALANCE',
      upstreamStatus: status,
    });
  }

  if (status === 401) {
    return new DeepSeekProviderError({
      message:
        'API Key CKEY không hợp lệ hoặc đã bị thu hồi (HTTP 401). Vui lòng kiểm tra lại khóa trong Cài đặt.',
      httpStatus: 401,
      category: 'api_error',
      code: 'UNAUTHORIZED_API_KEY',
      upstreamStatus: status,
    });
  }

  if (status === 403) {
    return new DeepSeekProviderError({
      message:
        'Không có quyền truy cập model hoặc endpoint CKEY (HTTP 403). Kiểm tra quyền của API Key hoặc tên model.',
      httpStatus: 403,
      category: 'api_error',
      code: 'FORBIDDEN',
      upstreamStatus: status,
    });
  }

  if (status === 429) {
    return new DeepSeekProviderError({
      message:
        'CKEY / XAH.IO đang giới hạn tần suất request (HTTP 429). Hệ thống không tự động retry để tránh tốn phí — hãy thử lại sau ít phút.',
      httpStatus: 429,
      category: 'api_error',
      code: 'RATE_LIMITED',
      upstreamStatus: status,
    });
  }

  if (status === 400) {
    return new DeepSeekProviderError({
      message: `Yêu cầu gửi tới CKEY không hợp lệ (HTTP 400)${upstreamMsg ? `: ${upstreamMsg.slice(0, 180)}` : '.'}`,
      httpStatus: 400,
      category: 'api_error',
      code: 'BAD_REQUEST',
      upstreamStatus: status,
    });
  }

  if (status >= 500) {
    return new DeepSeekProviderError({
      message: `Máy chủ CKEY / XAH.IO đang gặp sự cố tạm thời (HTTP ${status}). Không tự retry — bạn có thể chuyển sang Offline để giữ nguyên trải bài.`,
      httpStatus: 502,
      category: 'api_error',
      code: 'UPSTREAM_SERVER_ERROR',
      upstreamStatus: status,
    });
  }

  return new DeepSeekProviderError({
    message: `CKEY / XAH.IO trả về lỗi HTTP ${status}${upstreamMsg ? `: ${upstreamMsg.slice(0, 160)}` : '.'}`,
    httpStatus: status >= 400 && status < 600 ? status : 502,
    category: 'api_error',
    code: `HTTP_${status}`,
    upstreamStatus: status,
  });
}

/**
 * Strictly extracts choices[0].message.content (NEVER substitutes reasoning_content!).
 * Separates parser errors cleanly from upstream API errors.
 */
export function extractOpenAIChatCompletion(
  rawJson: unknown,
  fallbackModel: string
): ExtractedOpenAIResponse {
  if (!rawJson || typeof rawJson !== 'object' || Array.isArray(rawJson)) {
    throw new DeepSeekProviderError({
      message: 'Định dạng phản hồi từ API không phải JSON object hợp lệ (Invalid response format).',
      httpStatus: 502,
      category: 'parser_error',
      code: 'INVALID_RESPONSE_FORMAT',
    });
  }

  const obj = rawJson as Record<string, unknown>;
  if (obj.error) {
    const errMsg =
      typeof obj.error === 'string'
        ? obj.error
        : typeof (obj.error as Record<string, unknown>).message === 'string'
          ? String((obj.error as Record<string, unknown>).message)
          : 'API trả về đối tượng lỗi.';
    throw classifyUpstreamHttpError(
      errMsg.toLowerCase().includes('balance') || errMsg.toLowerCase().includes('insufficient')
        ? 402
        : 502,
      JSON.stringify({ error: obj.error })
    );
  }

  const choices = obj.choices;
  if (!Array.isArray(choices) || choices.length === 0) {
    throw new DeepSeekProviderError({
      message: 'Phản hồi API thiếu mảng choices[0] (Invalid response format).',
      httpStatus: 502,
      category: 'parser_error',
      code: 'INVALID_RESPONSE_FORMAT',
    });
  }

  const firstChoice = choices[0] as Record<string, unknown> | null;
  const message =
    firstChoice && typeof firstChoice === 'object'
      ? (firstChoice.message as Record<string, unknown> | undefined)
      : undefined;

  if (!message || typeof message !== 'object') {
    throw new DeepSeekProviderError({
      message: 'Phản hồi API thiếu choices[0].message (Invalid response format).',
      httpStatus: 502,
      category: 'parser_error',
      code: 'INVALID_RESPONSE_FORMAT',
    });
  }

  // Strictly read message.content — NEVER fall back to message.reasoning_content!
  const rawContent = message.content;
  const content =
    typeof rawContent === 'string'
      ? rawContent.trim()
      : Array.isArray(rawContent)
        ? rawContent
            .map((part) => {
              if (typeof part === 'string') return part;
              if (part && typeof part === 'object' && (part as Record<string, unknown>).type === 'text') {
                return String((part as Record<string, unknown>).text ?? '');
              }
              return '';
            })
            .join('\n')
            .trim()
        : '';

  const reasoningRaw = message.reasoning_content;
  const reasoningContentPresent =
    typeof reasoningRaw === 'string' && reasoningRaw.trim().length > 0;

  if (!content) {
    if (reasoningContentPresent) {
      throw new DeepSeekProviderError({
        message:
          'Model chỉ trả về reasoning_content mà không có choices[0].message.content cuối cùng. Hệ thống chặn không hiển thị chuỗi suy luận nội bộ.',
        httpStatus: 502,
        category: 'parser_error',
        code: 'EMPTY_CONTENT_REASONING_ONLY',
      });
    }
    throw new DeepSeekProviderError({
      message: 'API trả về nội dung rỗng (choices[0].message.content trống).',
      httpStatus: 502,
      category: 'parser_error',
      code: 'EMPTY_RESPONSE',
    });
  }

  const usage = obj.usage as Record<string, unknown> | undefined;
  const promptTokens = Number(usage?.prompt_tokens ?? usage?.input_tokens);
  const completionTokens = Number(usage?.completion_tokens ?? usage?.output_tokens);
  const totalTokensRaw = Number(usage?.total_tokens);
  const usageReported =
    (Number.isFinite(promptTokens) && promptTokens >= 0) ||
    (Number.isFinite(completionTokens) && completionTokens >= 0);

  const inputTokens = Number.isFinite(promptTokens) && promptTokens > 0 ? Math.round(promptTokens) : 0;
  const outputTokens =
    Number.isFinite(completionTokens) && completionTokens > 0 ? Math.round(completionTokens) : 0;
  const totalTokens =
    Number.isFinite(totalTokensRaw) && totalTokensRaw > 0
      ? Math.round(totalTokensRaw)
      : inputTokens + outputTokens;

  return {
    content,
    reasoningContentPresent,
    inputTokens,
    outputTokens,
    totalTokens,
    usageReported,
    model: typeof obj.model === 'string' && obj.model.trim() ? obj.model.trim() : fallbackModel,
    finishReason:
      typeof firstChoice?.finish_reason === 'string' ? firstChoice.finish_reason : null,
  };
}

/**
 * Parses DeepSeek's response WITHOUT requiring strict JSON mode:
 * - Single Source of Truth via `parseMarkdownOrJsonToStructured4`.
 * - Eliminates duplicate sections ("Góc nhìn tâm lý" / "Gợi ý thực tế"), fixes broken `**` markers,
 *   and detects truncation (`finish_reason === 'length'` or dangling sentences).
 */
export function parseDeepSeekTarotContent(
  content: string,
  drawnCards: DrawnCard[],
  question: string,
  options?: {
    finishReason?: string | null;
    intentAnalysis?: IntentAnalysis4;
    promptVersion?: string;
    goldenCandidate?: GoldenInsightItem | null;
    tokenUsage?: {
      inputTokens?: number;
      outputTokens?: number;
      totalTokens?: number;
      usageReportedByApi?: boolean;
    };
  }
): TarotReadingStructured {
  const cleaned = content.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  if (!cleaned) {
    throw new DeepSeekProviderError({
      message: 'Nội dung lời giải sau khi lọc suy luận nội bộ bị trống.',
      httpStatus: 502,
      category: 'parser_error',
      code: 'EMPTY_RESPONSE',
    });
  }

  return parseMarkdownOrJsonToStructured4({
    rawContent: cleaned,
    drawnCards,
    question,
    finishReason: options?.finishReason ?? null,
    intentAnalysis: options?.intentAnalysis,
    promptVersion: options?.promptVersion,
    goldenCandidate: options?.goldenCandidate ?? null,
    tokenUsage: options?.tokenUsage,
  });
}

/**
 * Natural prose formatting instructions for DeepSeek (NO JSON mode required).
 * Preserves V4 adaptive prompt formatting when already present.
 */
function adaptPromptForNaturalDeepSeek(basePrompt: string): string {
  if (basePrompt.includes('CẤU TRÚC TRÌNH BÀY 4.0')) {
    return basePrompt;
  }
  const withoutJsonSpec = basePrompt.replace(/YÊU CẦU ĐẦU RA JSON:[\s\S]*$/i, '').trim();
  return [
    withoutJsonSpec,
    `CÁCH TRÌNH BÀY LỜI GIẢI (TIẾNG VIỆT TỰ NHIÊN, KHÔNG TRẢ VỀ JSON HAY THUẬT NGỮ KỸ THUẬT):
Viết gọn sắc sảo (260-440 từ), mỗi mục chỉ xuất hiện ĐÚNG 1 LẦN, dùng gạch đầu dòng "- **Từ khóa:** giải thích ngắn" ở nơi cần ý phân tích, không để thừa ký hiệu **:
## Tổng quan
(2-3 câu trả lời trực diện vào câu hỏi chính)
## Luận giải trải bài
(Kết nối các lá bài đã rút thành một mạch thống nhất, đúng chiều xuôi/ngược, không nhắc lá ngoài trải bài)
## Gợi ý thực tế
(2-3 gạch đầu dòng rõ ràng, cụ thể)
## Điểm chạm sâu sắc
(1 câu đúc kết tự nhiên, khác biệt với các đoạn trên)`,
  ].join('\n\n');
}

function adaptSystemPromptForNaturalDeepSeek(systemPrompt: string): string {
  return systemPrompt.replace(
    /Luôn trả về đúng JSON hợp lệ theo schema được yêu cầu, viết hoàn toàn bằng tiếng Việt tự nhiên[^.]*\./i,
    'Trả lời hoàn toàn bằng tiếng Việt tự nhiên, mạch lạc, không dùng JSON, không dùng thuật ngữ kỹ thuật hay mã ID trong bài giải.'
  );
}

async function performSingleChatCompletion(params: {
  store: CkeyConfigStore;
  fetchFn: FetchLike;
  modelOverride?: string;
  messages: OpenAIChatMessage[];
  maxTokens?: number;
  temperature?: number;
  fingerprint: string;
  abortSignal?: AbortSignal;
}): Promise<{
  extracted: ExtractedOpenAIResponse;
  latencyMs: number;
}> {
  const snap = params.store.getSnapshot();
  const resolved = params.store.getResolvedApiKey();
  if (!resolved.key) {
    throw new DeepSeekProviderError({
      message:
        'Chưa cấu hình API Key CKEY phía server. Hãy mở Cài đặt → Kết nối DeepSeek CKEY để nhập khóa.',
      httpStatus: 400,
      category: 'auth_error',
      code: 'KEY_MISSING',
    });
  }

  const slot = params.store.reservePaidCallSlot(params.fingerprint);
  if (!slot.ok) {
    throw new DeepSeekProviderError({
      message: slot.error,
      httpStatus: 429,
      category: 'budget_error',
      code: slot.code,
    });
  }

  const startedAt = Date.now();
  const timeoutMs = snap.timeoutMs || DEFAULT_CKEY_TIMEOUT_MS;
  const timeoutController = new AbortController();
  const timeoutHandle = setTimeout(() => timeoutController.abort(), timeoutMs);

  const onExternalAbort = () => timeoutController.abort();
  params.abortSignal?.addEventListener('abort', onExternalAbort, { once: true });

  const targetModel =
    params.modelOverride && params.modelOverride.trim() && !params.modelOverride.startsWith('gemini') && !params.modelOverride.startsWith('mock')
      ? params.modelOverride.trim()
      : snap.model;

  const payload: Record<string, unknown> = {
    model: targetModel,
    messages: params.messages,
    stream: false,
  };

  const effectiveTemp = params.temperature ?? snap.temperature;
  if (typeof effectiveTemp === 'number' && Number.isFinite(effectiveTemp)) {
    payload.temperature = effectiveTemp;
  }
  const effectiveMaxTokens = params.maxTokens ?? snap.maxTokens;
  if (typeof effectiveMaxTokens === 'number' && Number.isFinite(effectiveMaxTokens)) {
    payload.max_tokens = Math.round(effectiveMaxTokens);
  }

  try {
    const response = await params.fetchFn(snap.endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resolved.key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: timeoutController.signal,
    });

    const latencyMs = Date.now() - startedAt;
    const rawText = await response.text();

    if (!response.ok) {
      const apiErr = classifyUpstreamHttpError(response.status, rawText);
      params.store.recordFailure({
        category: apiErr.category,
        code: apiErr.code,
        message: apiErr.message,
        latencyMs,
        countAgainstBudget: false,
      });
      throw apiErr;
    }

    if (!rawText || !rawText.trim()) {
      const emptyErr = new DeepSeekProviderError({
        message: 'Máy chủ CKEY trả về phản hồi rỗng (HTTP 200 nhưng body trống).',
        httpStatus: 502,
        category: 'parser_error',
        code: 'EMPTY_RESPONSE',
      });
      params.store.recordFailure({
        category: emptyErr.category,
        code: emptyErr.code,
        message: emptyErr.message,
        latencyMs,
      });
      throw emptyErr;
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      const parseErr = new DeepSeekProviderError({
        message: 'Phản hồi từ CKEY không phải JSON hợp lệ (Invalid response format).',
        httpStatus: 502,
        category: 'parser_error',
        code: 'INVALID_RESPONSE_FORMAT',
      });
      params.store.recordFailure({
        category: parseErr.category,
        code: parseErr.code,
        message: parseErr.message,
        latencyMs,
      });
      throw parseErr;
    }

    const extracted = extractOpenAIChatCompletion(parsedJson, targetModel);
    params.store.recordSuccess({
      inputTokens: extracted.inputTokens,
      outputTokens: extracted.outputTokens,
      totalTokens: extracted.totalTokens,
      usageReported: extracted.usageReported,
      latencyMs,
      verified: true,
    });

    return { extracted, latencyMs };
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    if (err instanceof DeepSeekProviderError) {
      throw err;
    }

    const isTimeoutOrAbort =
      (err instanceof Error && err.name === 'AbortError') ||
      timeoutController.signal.aborted;

    if (params.abortSignal?.aborted) {
      throw new DeepSeekProviderError({
        message: 'Đã hủy yêu cầu gọi DeepSeek.',
        httpStatus: 499,
        category: 'api_error',
        code: 'REQUEST_ABORTED',
      });
    }

    if (isTimeoutOrAbort) {
      const timeoutErr = new DeepSeekProviderError({
        message: `Quá thời gian chờ ${Math.round(timeoutMs / 1000)} giây từ CKEY / XAH.IO (Timeout). Hệ thống không tự retry để tránh trừ phí hai lần.`,
        httpStatus: 504,
        category: 'api_error',
        code: 'REQUEST_TIMEOUT',
      });
      params.store.recordFailure({
        category: timeoutErr.category,
        code: timeoutErr.code,
        message: timeoutErr.message,
        latencyMs,
      });
      throw timeoutErr;
    }

    const netErr = new DeepSeekProviderError({
      message: `Lỗi kết nối mạng tới CKEY / XAH.IO: ${err instanceof Error ? err.message : 'Không xác định'}.`,
      httpStatus: 502,
      category: 'api_error',
      code: 'NETWORK_ERROR',
    });
    params.store.recordFailure({
      category: netErr.category,
      code: netErr.code,
      message: netErr.message,
      latencyMs,
    });
    throw netErr;
  } finally {
    clearTimeout(timeoutHandle);
    params.abortSignal?.removeEventListener('abort', onExternalAbort);
    params.store.releasePaidCallSlot(params.fingerprint);
  }
}

export interface DeepSeekVerificationResult {
  verified: boolean;
  model: string;
  replyPreview: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  usageReported: boolean;
  responseTimeMs: number;
  error: string | null;
  errorCategory: DeepSeekErrorCategory | null;
  errorCode: string | null;
}

/**
 * TEST 1: Single minimal connection verification request ("Trả lời đúng một từ: OK").
 * Never retries automatically.
 */
export async function verifyDeepSeekConnection(
  options?: {
    store?: CkeyConfigStore;
    fetchFn?: FetchLike;
    modelOverride?: string;
  }
): Promise<DeepSeekVerificationResult> {
  const store = options?.store ?? ckeyConfigStore;
  const fetchFn = options?.fetchFn ?? fetch;
  const snap = store.getSnapshot();
  const fingerprint = `ckey-test:${snap.baseUrl}:${options?.modelOverride || snap.model}`;

  try {
    const { extracted, latencyMs } = await performSingleChatCompletion({
      store,
      fetchFn,
      modelOverride: options?.modelOverride,
      messages: [
        {
          role: 'user',
          content: 'Reply with exactly one word: OK',
        },
      ],
      maxTokens: 16,
      temperature: 0,
      fingerprint,
    });

    return {
      verified: true,
      model: extracted.model,
      replyPreview: extracted.content.slice(0, 60),
      inputTokens: extracted.inputTokens,
      outputTokens: extracted.outputTokens,
      totalTokens: extracted.totalTokens,
      usageReported: extracted.usageReported,
      responseTimeMs: latencyMs,
      error: null,
      errorCategory: null,
      errorCode: null,
    };
  } catch (err) {
    const dsErr =
      err instanceof DeepSeekProviderError
        ? err
        : new DeepSeekProviderError({
            message: err instanceof Error ? err.message : 'Kiểm tra kết nối CKEY thất bại.',
            httpStatus: 502,
            category: 'api_error',
            code: 'UNKNOWN_ERROR',
          });
    return {
      verified: false,
      model: options?.modelOverride || snap.model,
      replyPreview: '',
      inputTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      usageReported: false,
      responseTimeMs: 0,
      error: dsErr.message,
      errorCategory: dsErr.category,
      errorCode: dsErr.code,
    };
  }
}

export class DeepSeekTarotProvider implements TarotAIProvider {
  readonly mode = 'deepseek_ckey' as const;
  private readonly store: CkeyConfigStore;
  private readonly fetchFn: FetchLike;

  constructor(options?: { store?: CkeyConfigStore; fetchFn?: FetchLike }) {
    this.store = options?.store ?? ckeyConfigStore;
    this.fetchFn = options?.fetchFn ?? fetch;
  }

  async generateReading(req: ProviderReadingRequest): Promise<ProviderExecutionResult> {
    const basePrompt =
      req.promptOverride ??
      buildInitialReadingPrompt({
        question: req.question,
        spreadType: req.spreadType,
        drawnCards: req.drawnCards,
        style: req.style,
        safetyNote: req.safetyNote,
      });

    const systemPrompt = adaptSystemPromptForNaturalDeepSeek(
      req.systemInstructionOverride ?? MASTER_TAROT_SYSTEM_PROMPT
    );
    const userPrompt = adaptPromptForNaturalDeepSeek(basePrompt);

    const fingerprint = crypto
      .createHash('sha1')
      .update(
        `reading:${req.experimentArm ?? 'default'}:${req.model}:${req.question}:${req.drawnCards
          .map((c) => `${c.cardId}:${c.orientation}`)
          .join(',')}`
      )
      .digest('hex');

    const { extracted, latencyMs } = await performSingleChatCompletion({
      store: this.store,
      fetchFn: this.fetchFn,
      modelOverride: req.model,
      maxTokens: req.maxOutputTokens,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      fingerprint,
      abortSignal: req.abortSignal,
    });

    const structured = parseDeepSeekTarotContent(
      extracted.content,
      req.drawnCards,
      req.question,
      {
        finishReason: extracted.finishReason,
        intentAnalysis: req.intentAnalysis4,
        promptVersion: req.promptVersion,
        goldenCandidate: req.goldenCandidate,
        tokenUsage: {
          inputTokens: extracted.inputTokens,
          outputTokens: extracted.outputTokens,
          totalTokens: extracted.totalTokens,
          usageReportedByApi: extracted.usageReported,
        },
      }
    );

    return {
      provider: 'deepseek_ckey',
      isMock: false,
      model: extracted.model,
      structured,
      inputTokens: extracted.inputTokens,
      outputTokens: extracted.outputTokens,
      responseTimeMs: latencyMs,
      finishReason: extracted.finishReason,
    };
  }

  async generateFollowUp(req: ProviderFollowUpRequest): Promise<ProviderExecutionResult> {
    const basePrompt =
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

    const systemPrompt = adaptSystemPromptForNaturalDeepSeek(
      req.systemInstructionOverride ?? MASTER_TAROT_SYSTEM_PROMPT
    );
    const userPrompt = adaptPromptForNaturalDeepSeek(basePrompt);

    const fingerprint = crypto
      .createHash('sha1')
      .update(
        `followup:${req.experimentArm ?? 'default'}:${req.model}:${req.followUpMessage}:${req.drawnCards
          .map((c) => `${c.cardId}:${c.orientation}`)
          .join(',')}`
      )
      .digest('hex');

    const { extracted, latencyMs } = await performSingleChatCompletion({
      store: this.store,
      fetchFn: this.fetchFn,
      modelOverride: req.model,
      maxTokens: req.maxOutputTokens,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      fingerprint,
      abortSignal: req.abortSignal,
    });

    const structured = parseDeepSeekTarotContent(
      extracted.content,
      req.drawnCards,
      `${req.originalQuestion} ${req.followUpMessage}`,
      {
        finishReason: extracted.finishReason,
        intentAnalysis: req.intentAnalysis4,
        promptVersion: req.promptVersion,
        goldenCandidate: req.goldenCandidate,
        tokenUsage: {
          inputTokens: extracted.inputTokens,
          outputTokens: extracted.outputTokens,
          totalTokens: extracted.totalTokens,
          usageReportedByApi: extracted.usageReported,
        },
      }
    );

    return {
      provider: 'deepseek_ckey',
      isMock: false,
      model: extracted.model,
      structured,
      inputTokens: extracted.inputTokens,
      outputTokens: extracted.outputTokens,
      responseTimeMs: latencyMs,
      finishReason: extracted.finishReason,
    };
  }
}

export const deepSeekTarotProvider = new DeepSeekTarotProvider();
