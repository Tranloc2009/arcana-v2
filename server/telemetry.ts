import type {
  AIProviderMode,
  ConnectionTelemetry,
  ModelOption,
} from '../src/shared/types';
import { ckeyConfigStore, DEFAULT_CKEY_MODEL } from './providers/ckeyConfigStore';
import {
  DEFAULT_GEMINI_MODEL,
  isGeminiKeyConfigured,
  PREFERRED_LOW_COST_MODELS,
} from './providers/geminiProvider';

const DEEPSEEK_MODEL_OPTION: ModelOption = {
  id: DEFAULT_CKEY_MODEL,
  label: 'DeepSeek V4.1 Flash (CKEY / XAH.IO)',
  tier: 'low-cost-fast',
  provider: 'deepseek_ckey',
  descriptionVi: 'Model DeepSeek V4.1 Flash qua cổng OpenAI-compatible CKEY / XAH.IO.',
  available: true,
};

class TelemetryStore {
  private state: ConnectionTelemetry = {
    provider: 'mock',
    model: 'mock-tarot-simulator-v1',
    connectionStatus: 'MOCK_READY',
    apiVerified: false,
    apiKeyConfigured: isGeminiKeyConfigured(),
    requestCount: 0,
    inputTokens: 0,
    outputTokens: 0,
    responseTimeMs: 0,
    errorStatus: null,
    availableModels: [
      DEEPSEEK_MODEL_OPTION,
      ...PREFERRED_LOW_COST_MODELS.map((m) => ({ ...m, provider: 'gemini' as const })),
    ],
    lastUpdatedAt: new Date().toISOString(),
  };

  getSnapshot(): ConnectionTelemetry {
    const ckey = ckeyConfigStore.getSnapshot();
    const geminiConfigured = isGeminiKeyConfigured();

    if (this.state.provider === 'deepseek_ckey') {
      this.state.apiKeyConfigured = ckey.apiKeyConfigured;
      this.state.apiVerified = ckey.apiVerified;
      this.state.connectionStatus = !ckey.apiKeyConfigured
        ? 'KEY_MISSING'
        : ckey.connectionStatus === 'CONNECTED'
          ? 'DEEPSEEK_CONNECTED'
          : ckey.connectionStatus === 'ERROR'
            ? 'ERROR'
            : 'DEEPSEEK_UNVERIFIED';
    } else if (this.state.provider === 'gemini') {
      this.state.apiKeyConfigured = geminiConfigured;
      if (!geminiConfigured) {
        this.state.connectionStatus = 'KEY_MISSING';
        this.state.apiVerified = false;
      }
    } else {
      this.state.apiKeyConfigured = geminiConfigured || ckey.apiKeyConfigured;
    }

    return {
      ...this.state,
      ckey,
    };
  }

  updateAvailableModels(models: ModelOption[]) {
    const hasDeepSeek = models.some((m) => m.id === ckeyConfigStore.getSnapshot().model);
    this.state.availableModels = hasDeepSeek
      ? models
      : [
          { ...DEEPSEEK_MODEL_OPTION, id: ckeyConfigStore.getSnapshot().model },
          ...models.map((m) => ({ ...m, provider: m.provider ?? ('gemini' as const) })),
        ];
    this.state.lastUpdatedAt = new Date().toISOString();
  }

  recordSuccess(params: {
    provider: AIProviderMode;
    model: string;
    inputTokens: number;
    outputTokens: number;
    responseTimeMs: number;
    realGeminiVerified: boolean;
  }) {
    this.state.provider = params.provider;
    this.state.model = params.model;
    this.state.requestCount += 1;
    this.state.inputTokens += params.inputTokens;
    this.state.outputTokens += params.outputTokens;
    this.state.responseTimeMs = params.responseTimeMs;
    this.state.errorStatus = null;

    if (params.provider === 'deepseek_ckey') {
      const ckey = ckeyConfigStore.getSnapshot();
      this.state.apiKeyConfigured = ckey.apiKeyConfigured;
      this.state.apiVerified = true;
      this.state.connectionStatus = 'DEEPSEEK_CONNECTED';
    } else if (params.provider === 'gemini' && params.realGeminiVerified) {
      this.state.apiKeyConfigured = isGeminiKeyConfigured();
      this.state.apiVerified = true;
      this.state.connectionStatus = 'GEMINI_CONNECTED';
    } else if (params.provider === 'mock') {
      this.state.connectionStatus = 'MOCK_READY';
    }
    this.state.lastUpdatedAt = new Date().toISOString();
  }

  recordError(params: {
    provider: AIProviderMode;
    model?: string;
    responseTimeMs?: number;
    errorMessage: string;
  }) {
    this.state.provider = params.provider;
    if (params.model) this.state.model = params.model;
    this.state.responseTimeMs = params.responseTimeMs ?? 0;
    this.state.errorStatus = params.errorMessage;
    if (params.provider === 'deepseek_ckey') {
      const ckey = ckeyConfigStore.getSnapshot();
      this.state.apiKeyConfigured = ckey.apiKeyConfigured;
      this.state.apiVerified = ckey.apiVerified;
      this.state.connectionStatus = ckey.apiKeyConfigured ? 'ERROR' : 'KEY_MISSING';
    } else if (params.provider === 'gemini') {
      const keyConfigured = isGeminiKeyConfigured();
      this.state.apiKeyConfigured = keyConfigured;
      this.state.apiVerified = false;
      this.state.connectionStatus = keyConfigured ? 'ERROR' : 'KEY_MISSING';
    } else {
      this.state.connectionStatus = 'ERROR';
    }
    this.state.lastUpdatedAt = new Date().toISOString();
  }

  selectMode(provider: AIProviderMode, model?: string) {
    this.state.provider = provider;
    if (provider === 'mock') {
      this.state.model = 'mock-tarot-simulator-v1';
      this.state.connectionStatus = 'MOCK_READY';
      this.state.errorStatus = null;
    } else if (provider === 'deepseek_ckey') {
      const ckey = ckeyConfigStore.getSnapshot();
      this.state.model = model || ckey.model;
      this.state.apiKeyConfigured = ckey.apiKeyConfigured;
      this.state.apiVerified = ckey.apiVerified;
      this.state.connectionStatus = !ckey.apiKeyConfigured
        ? 'KEY_MISSING'
        : ckey.apiVerified
          ? 'DEEPSEEK_CONNECTED'
          : 'DEEPSEEK_UNVERIFIED';
    } else {
      const keyConfigured = isGeminiKeyConfigured();
      this.state.apiKeyConfigured = keyConfigured;
      this.state.model = model || DEFAULT_GEMINI_MODEL;
      if (!keyConfigured) {
        this.state.connectionStatus = 'KEY_MISSING';
        this.state.apiVerified = false;
      } else {
        this.state.connectionStatus = this.state.apiVerified
          ? 'GEMINI_CONNECTED'
          : 'GEMINI_UNVERIFIED';
      }
    }
    this.state.lastUpdatedAt = new Date().toISOString();
  }
}

export const telemetryStore = new TelemetryStore();
