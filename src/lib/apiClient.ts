import type {
  ABCTestComparisonResult,
  AIProviderMode,
  CkeyProviderConfigSnapshot,
  ConnectionTelemetry,
  ConversationTurn,
  CorpusImportReport,
  CorpusStatus,
  DeepSeekErrorCategory,
  DrawnCard,
  ExperimentArm,
  HybridDepth,
  IntelligenceMode,
  ModelOption,
  ReadingResponseMeta,
  ReadingStyle,
  RetrievalMode,
  SafetyAssessment,
  SpreadType,
  TarotReadingStructured,
} from '../shared/types';
import type { IntelligenceBudgetMode, UsageQuotaSnapshot } from '../shared/usageEconomy';

export interface StatusResponse {
  telemetry: ConnectionTelemetry;
  corpusRetriever: {
    enabled: boolean;
    corpusName: string;
    status: CorpusStatus;
    loadedCoreEntries: number;
    expectedCoreEntries: number;
    verifiedManifestFiles: number;
    totalManifestFiles: number;
  };
  corpusReport: CorpusImportReport;
}

export interface CorpusReportResponse {
  report: CorpusImportReport;
  baselineSnapshot: Record<string, unknown> | null;
}

export interface CorpusZipImportResponse {
  ok?: boolean;
  extractedFiles?: number;
  totalBytes?: number;
  report: CorpusImportReport;
  error?: string;
}

export interface ModelsResponse {
  models: ModelOption[];
  checkedLive: boolean;
  error: string | null;
  telemetry: ConnectionTelemetry;
}

export interface VerifyGeminiResponse {
  verified: boolean;
  model: string;
  inputTokens: number;
  outputTokens: number;
  responseTimeMs: number;
  error: string | null;
  telemetry: ConnectionTelemetry;
}

export interface AdminStatusResponse {
  configured: boolean;
  source: 'env' | 'claimed' | 'unclaimed';
  authenticated: boolean;
  adminOnlyCloudAi: boolean;
  publicClaimAllowed?: boolean;
}

export interface AdminAuthResponse {
  ok: boolean;
  token?: string;
  error?: string;
  config?: CkeyProviderConfigSnapshot;
  telemetry?: ConnectionTelemetry;
}

export interface CkeyConfigResponse {
  ok?: boolean;
  config: CkeyProviderConfigSnapshot;
  adminAuthenticated?: boolean;
  telemetry?: ConnectionTelemetry;
  error?: string;
  errorCategory?: DeepSeekErrorCategory;
  errorCode?: string;
}

export interface CkeyTestResponse {
  verified: boolean;
  model: string;
  replyPreview?: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens?: number;
  usageReported?: boolean;
  responseTimeMs: number;
  error: string | null;
  errorCategory?: DeepSeekErrorCategory | null;
  errorCode?: string | null;
  config?: CkeyProviderConfigSnapshot;
  telemetry?: ConnectionTelemetry;
}

export interface ReadingApiResponse {
  blockedBySafety: boolean;
  safety?: SafetyAssessment;
  structured?: TarotReadingStructured;
  meta?: ReadingResponseMeta;
  telemetry?: ConnectionTelemetry;
  quota?: UsageQuotaSnapshot;
  usageReceipt?: {
    budgetMode: IntelligenceBudgetMode;
    reservedPoints: number;
    actualPoints: number;
    refundedExcessPoints: number;
    usageSource: 'provider' | 'estimated';
    formulaVersion: string;
  };
  resetAt?: string | null;
  suggestedModes?: Array<{ mode: IntelligenceBudgetMode; labelVi: string; estimatedPoints: number }>;
  turnRefundedNoticeVi?: string;
  error?: string;
  errorCategory?: DeepSeekErrorCategory;
  errorCode?: string;
}

export interface ABCBenchmarkApiResponse {
  blockedBySafety: boolean;
  safety?: SafetyAssessment;
  comparison?: ABCTestComparisonResult;
  telemetry: ConnectionTelemetry;
  error?: string;
  errorCategory?: DeepSeekErrorCategory;
  errorCode?: string;
}

export interface ApiErrorWithMeta extends Error {
  telemetry?: ConnectionTelemetry;
  errorCategory?: DeepSeekErrorCategory;
  errorCode?: string;
  quota?: UsageQuotaSnapshot;
  resetAt?: string | null;
  suggestedModes?: Array<{ mode: IntelligenceBudgetMode; labelVi: string; estimatedPoints: number }>;
}

function buildHeaders(
  adminToken?: string | null,
  extra?: Record<string, string>
): Record<string, string> {
  const headers: Record<string, string> = { ...(extra ?? {}) };
  if (adminToken && adminToken.trim()) {
    headers['X-Arcana-Admin-Token'] = adminToken.trim();
  }
  return headers;
}

async function parseJsonSafe<T>(res: Response): Promise<T> {
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`Phản hồi từ server không hợp lệ (HTTP ${res.status}).`);
  }
}

export async function fetchApiStatus(): Promise<StatusResponse> {
  const res = await fetch('/api/status');
  const data = await parseJsonSafe<StatusResponse>(res);
  if (!res.ok) {
    throw new Error('Không thể tải trạng thái kết nối từ server.');
  }
  return data;
}

export async function fetchCorpusReport(): Promise<CorpusReportResponse> {
  const res = await fetch('/api/corpus/report', { credentials: 'include' });
  const data = await parseJsonSafe<CorpusReportResponse>(res);
  if (!res.ok) {
    throw new Error('Không thể tải báo cáo Corpus 10K.');
  }
  return data;
}

export async function reloadCorpusFromDisk(): Promise<{ report: CorpusImportReport }> {
  const res = await fetch('/api/corpus/reload', { method: 'POST', credentials: 'include' });
  const data = await parseJsonSafe<{ report: CorpusImportReport }>(res);
  if (!res.ok) {
    throw new Error('Không thể nạp lại dữ liệu Corpus 10K.');
  }
  return data;
}

export async function uploadCorpusZipFile(file: File): Promise<CorpusZipImportResponse> {
  const buffer = await file.arrayBuffer();
  const res = await fetch('/api/corpus/import-zip', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/zip' },
    body: buffer,
  });
  const data = await parseJsonSafe<CorpusZipImportResponse>(res);
  if (!res.ok) {
    throw new Error(data.error || `Không thể nhập tệp ZIP (HTTP ${res.status}).`);
  }
  return data;
}

export async function fetchAvailableModels(): Promise<ModelsResponse> {
  const res = await fetch('/api/models', { credentials: 'include' });
  const data = await parseJsonSafe<ModelsResponse>(res);
  if (!res.ok) {
    throw new Error(data.error || 'Không thể kiểm tra danh sách model khả dụng.');
  }
  return data;
}

export async function verifyGeminiApi(model: string): Promise<VerifyGeminiResponse> {
  const res = await fetch('/api/verify-gemini', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model }),
  });
  return parseJsonSafe<VerifyGeminiResponse>(res);
}

export async function fetchAdminStatus(
  adminToken?: string | null
): Promise<AdminStatusResponse> {
  const res = await fetch('/api/admin/status', {
    credentials: 'include',
    headers: buildHeaders(adminToken),
  });
  const data = await parseJsonSafe<AdminStatusResponse>(res);
  if (!res.ok) {
    throw new Error('Không thể kiểm tra trạng thái quyền quản trị.');
  }
  return data;
}

export async function loginAdminEmailApi(input: {
  email: string;
  password: string;
}): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await parseJsonSafe<{ ok: boolean; error?: string }>(res);
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Đăng nhập quản trị viên không thành công.');
  }
  return data;
}

export async function claimAdminPasscodeApi(passcode: string): Promise<AdminAuthResponse> {
  const res = await fetch('/api/admin/claim', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  const data = await parseJsonSafe<AdminAuthResponse>(res);
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Không thể thiết lập mã quản trị viên.');
  }
  return data;
}

export async function unlockAdminApi(passcode: string): Promise<AdminAuthResponse> {
  const res = await fetch('/api/admin/unlock', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  const data = await parseJsonSafe<AdminAuthResponse>(res);
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Mã quản trị viên không chính xác.');
  }
  return data;
}

export async function logoutAdminApi(adminToken?: string | null): Promise<void> {
  await fetch('/api/admin/logout', {
    method: 'POST',
    credentials: 'include',
    headers: buildHeaders(adminToken),
  });
}

export async function fetchCkeyConfig(
  adminToken?: string | null
): Promise<CkeyConfigResponse> {
  const res = await fetch('/api/provider/ckey/config', {
    credentials: 'include',
    headers: buildHeaders(adminToken),
  });
  const data = await parseJsonSafe<CkeyConfigResponse>(res);
  if (!res.ok) {
    throw new Error(data.error || 'Không thể tải cấu hình CKEY / DeepSeek.');
  }
  return data;
}

export async function saveCkeyConfig(
  patch: {
    baseUrl?: string;
    model?: string;
    apiKey?: string;
    temperature?: number;
    maxTokens?: number;
    sessionLimit?: number;
    dailyLimit?: number;
    adminOnlyCloudAi?: boolean;
  },
  adminToken?: string | null
): Promise<CkeyConfigResponse> {
  const res = await fetch('/api/provider/ckey/config', {
    method: 'POST',
    credentials: 'include',
    headers: buildHeaders(adminToken, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(patch),
  });
  const data = await parseJsonSafe<CkeyConfigResponse>(res);
  if (!res.ok) {
    const err = new Error(data.error || `Lưu cấu hình CKEY thất bại (HTTP ${res.status}).`) as ApiErrorWithMeta;
    err.errorCategory = data.errorCategory;
    err.errorCode = data.errorCode;
    err.telemetry = data.telemetry;
    throw err;
  }
  return data;
}

export async function clearCkeyApiKey(
  adminToken?: string | null
): Promise<CkeyConfigResponse> {
  const res = await fetch('/api/provider/ckey/key', {
    method: 'DELETE',
    credentials: 'include',
    headers: buildHeaders(adminToken),
  });
  const data = await parseJsonSafe<CkeyConfigResponse>(res);
  if (!res.ok) {
    const err = new Error(data.error || `Không thể xóa API Key (HTTP ${res.status}).`) as ApiErrorWithMeta;
    err.errorCategory = data.errorCategory;
    err.errorCode = data.errorCode;
    err.telemetry = data.telemetry;
    throw err;
  }
  return data;
}

export async function testCkeyConnection(options?: {
  model?: string;
  adminToken?: string | null;
}): Promise<CkeyTestResponse> {
  const res = await fetch('/api/provider/ckey/test', {
    method: 'POST',
    credentials: 'include',
    headers: buildHeaders(options?.adminToken, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ model: options?.model }),
  });
  return parseJsonSafe<CkeyTestResponse>(res);
}

export async function requestTarotReading(
  payload: {
    question: string;
    spreadType: SpreadType;
    drawnCards: DrawnCard[];
    style: ReadingStyle;
    provider: AIProviderMode;
    model: string;
    retrievalMode?: RetrievalMode;
    intelligenceMode?: IntelligenceMode;
    hybridDepth?: HybridDepth;
    experimentArm?: ExperimentArm;
    budgetMode?: IntelligenceBudgetMode;
    idempotencyKey?: string;
  },
  signal?: AbortSignal,
  adminToken?: string | null,
  csrfToken?: string | null
): Promise<ReadingApiResponse> {
  const extraHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
  if (csrfToken && csrfToken.trim()) extraHeaders['X-ARCANA-CSRF'] = csrfToken.trim();
  if (payload.idempotencyKey) extraHeaders['X-IDEMPOTENCY-KEY'] = payload.idempotencyKey;

  const res = await fetch('/api/reading', {
    method: 'POST',
    credentials: 'include',
    headers: buildHeaders(adminToken, extraHeaders),
    body: JSON.stringify(payload),
    signal,
  });
  const data = await parseJsonSafe<ReadingApiResponse>(res);
  if (!res.ok) {
    const err = new Error(
      data.error || `Yêu cầu giải bài thất bại (HTTP ${res.status}).`
    ) as ApiErrorWithMeta;
    err.telemetry = data.telemetry;
    err.errorCategory = data.errorCategory;
    err.errorCode = data.errorCode;
    err.quota = data.quota;
    err.resetAt = data.resetAt;
    err.suggestedModes = data.suggestedModes;
    throw err;
  }
  return data;
}

export async function requestFollowUpReading(
  payload: {
    originalQuestion: string;
    spreadType: SpreadType;
    drawnCards: DrawnCard[];
    history: ConversationTurn[];
    followUpMessage: string;
    style: ReadingStyle;
    provider: AIProviderMode;
    model: string;
    retrievalMode?: RetrievalMode;
    intelligenceMode?: IntelligenceMode;
    hybridDepth?: HybridDepth;
    experimentArm?: ExperimentArm;
    budgetMode?: IntelligenceBudgetMode;
    idempotencyKey?: string;
  },
  signal?: AbortSignal,
  adminToken?: string | null,
  csrfToken?: string | null
): Promise<ReadingApiResponse> {
  const extraHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
  if (csrfToken && csrfToken.trim()) extraHeaders['X-ARCANA-CSRF'] = csrfToken.trim();
  if (payload.idempotencyKey) extraHeaders['X-IDEMPOTENCY-KEY'] = payload.idempotencyKey;

  const res = await fetch('/api/followup', {
    method: 'POST',
    credentials: 'include',
    headers: buildHeaders(adminToken, extraHeaders),
    body: JSON.stringify(payload),
    signal,
  });
  const data = await parseJsonSafe<ReadingApiResponse>(res);
  if (!res.ok) {
    const err = new Error(
      data.error || `Yêu cầu hội thoại tiếp nối thất bại (HTTP ${res.status}).`
    ) as ApiErrorWithMeta;
    err.telemetry = data.telemetry;
    err.errorCategory = data.errorCategory;
    err.errorCode = data.errorCode;
    err.quota = data.quota;
    err.resetAt = data.resetAt;
    err.suggestedModes = data.suggestedModes;
    throw err;
  }
  return data;
}

export async function requestABCBenchmark(
  payload: {
    scenarioId: string;
    question: string;
    spreadType: SpreadType;
    drawnCards: DrawnCard[];
    style: ReadingStyle;
    provider: AIProviderMode;
    model: string;
    hybridDepth: HybridDepth;
  },
  signal?: AbortSignal,
  adminToken?: string | null
): Promise<ABCBenchmarkApiResponse> {
  const res = await fetch('/api/benchmark/abc', {
    method: 'POST',
    headers: buildHeaders(adminToken, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
    signal,
  });
  const data = await parseJsonSafe<ABCBenchmarkApiResponse>(res);
  if (!res.ok) {
    const err = new Error(
      data.error || `Kiểm thử đối chứng A/B/C thất bại (HTTP ${res.status}).`
    ) as ApiErrorWithMeta;
    err.telemetry = data.telemetry;
    err.errorCategory = data.errorCategory;
    err.errorCode = data.errorCode;
    throw err;
  }
  return data;
}

export interface TrainingLabSnapshot {
  dataset: {
    version: string;
    total: number;
    bySplit: { dev: number; validation: number; holdout: number };
    byCategory: Record<string, number>;
    syntheticOnly: boolean;
    noteVi: string;
  };
  datasetVersion: string;
  preferencePairsCount: number;
  preferencePairs: Array<{
    id: string;
    titleVi: string;
    failureType: string;
    failureLabelVi: string;
    category: string;
    question: string;
    cardsSummary: string;
    highQualityAnswer: string;
    lowQualityAnswer: string;
    whyHighWinsVi: string;
    whyLowFailsVi: string;
  }>;
  activePromptVersion: string;
  activePrompt: {
    version: string;
    labelVi: string;
    descriptionVi: string;
    systemPrompt: string;
    createdAt: string;
    isDefault?: boolean;
  };
  promptVersions: Array<{
    version: string;
    labelVi: string;
    descriptionVi: string;
    systemPrompt: string;
    createdAt: string;
    isDefault?: boolean;
  }>;
  fewShotEnabled: boolean;
  customExamplesCount: number;
  customExamples: Array<{
    id: string;
    split: string;
    category: string;
    question: string;
    cards: string[];
    highQualityAnswer: string;
    lowQualityAnswer: string;
    failureLabels: string[];
    humanRating?: number;
    notesVi?: string;
  }>;
  updatedAt: string;
}

export async function fetchTrainingState(): Promise<TrainingLabSnapshot> {
  const res = await fetch('/api/training/state');
  const data = await parseJsonSafe<TrainingLabSnapshot>(res);
  if (!res.ok) throw new Error('Không thể tải trạng thái Training Lab 4.0.');
  return data;
}

export async function fetchTrainingRecords(params: {
  split?: string;
  category?: string;
  q?: string;
  limit?: number;
  offset?: number;
}): Promise<{
  total: number;
  offset: number;
  limit: number;
  records: Array<{
    id: string;
    split: string;
    category: string;
    categoryLabelVi: string;
    question: string;
    cards: string[];
    orientations: string[];
    highQualityAnswer: string;
    lowQualityAnswer: string;
    failureLabels: string[];
    source: string;
    humanRating?: number;
  }>;
}> {
  const qs = new URLSearchParams();
  if (params.split) qs.set('split', params.split);
  if (params.category) qs.set('category', params.category);
  if (params.q) qs.set('q', params.q);
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.offset) qs.set('offset', String(params.offset));
  const res = await fetch(`/api/training/records?${qs.toString()}`);
  const data = await parseJsonSafe<any>(res);
  if (!res.ok) throw new Error('Không thể tải danh sách dữ liệu huấn luyện.');
  return data;
}

export async function saveTrainingExample(payload: {
  category: string;
  question: string;
  cards: string[];
  highQualityAnswer: string;
  lowQualityAnswer?: string;
  failureLabels?: string[];
  humanRating?: number;
  notesVi?: string;
}): Promise<{ ok: boolean; state: TrainingLabSnapshot }> {
  const res = await fetch('/api/training/examples', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe<any>(res);
  if (!res.ok) throw new Error(data.error || 'Không thể lưu ví dụ huấn luyện.');
  return data;
}

export async function deleteTrainingExample(id: string): Promise<{ ok: boolean; state: TrainingLabSnapshot }> {
  const res = await fetch(`/api/training/examples/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  const data = await parseJsonSafe<any>(res);
  if (!res.ok) throw new Error('Không thể xóa ví dụ.');
  return data;
}

export async function savePromptVersionApi(payload: {
  version: string;
  labelVi: string;
  descriptionVi: string;
  systemPrompt: string;
}): Promise<{ ok: boolean; state: TrainingLabSnapshot }> {
  const res = await fetch('/api/training/prompts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe<any>(res);
  if (!res.ok) throw new Error(data.error || 'Không thể lưu phiên bản prompt.');
  return data;
}

export async function activatePromptVersionApi(
  version: string
): Promise<{ ok: boolean; state: TrainingLabSnapshot }> {
  const res = await fetch('/api/training/prompts/activate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ version }),
  });
  const data = await parseJsonSafe<any>(res);
  if (!res.ok) throw new Error(data.error || 'Không thể kích hoạt phiên bản prompt.');
  return data;
}

export async function rollbackPromptVersionApi(): Promise<{ ok: boolean; state: TrainingLabSnapshot }> {
  const res = await fetch('/api/training/prompts/rollback', { method: 'POST' });
  const data = await parseJsonSafe<any>(res);
  if (!res.ok) throw new Error('Không thể rollback về Master Prompt 4.0 mặc định.');
  return data;
}

export async function toggleFewShotApi(
  enabled: boolean
): Promise<{ ok: boolean; state: TrainingLabSnapshot }> {
  const res = await fetch('/api/training/fewshot-toggle', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled }),
  });
  const data = await parseJsonSafe<any>(res);
  if (!res.ok) throw new Error('Không thể cập nhật trạng thái Dynamic Few-Shot.');
  return data;
}

export async function runTrainingEvaluateApi(payload: {
  mode: 'abcd_mock' | 'score_text';
  recordId?: string;
  question?: string;
  answerText?: string;
  cards?: string[];
}): Promise<any> {
  const res = await fetch('/api/training/evaluate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe<any>(res);
  if (!res.ok) throw new Error(data.error || 'Không thể chạy đánh giá chất lượng cục bộ.');
  return data;
}

