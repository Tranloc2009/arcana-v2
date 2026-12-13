import React, { useEffect } from 'react';
import { FlaskConical, X } from 'lucide-react';
import { CkeySettingsSection } from '../components/CkeySettingsSection';
import { ConnectionStatusPanel } from '../components/ConnectionStatusPanel';
import { DeveloperLab } from '../components/DeveloperLab';
import type {
  AIProviderMode,
  CkeyProviderConfigSnapshot,
  ConnectionTelemetry,
  CorpusImportReport,
  HybridDepth,
  IntelligenceMode,
  ModelOption,
} from '../shared/types';
import type { EngineMode, HybridEngineSettings } from './readingEngineAdapter';

interface HybridDeveloperLabModalProps {
  open: boolean;
  onClose: () => void;
  privateMode?: boolean;
  hybridSettings?: HybridEngineSettings;
  ckeyConfig?: CkeyProviderConfigSnapshot | null;
  adminToken?: string | null;
  adminAuthenticated?: boolean;
  onAdminTokenChange?: (token: string | null) => void;
  onUpdateHybridSettings?: (patch: Partial<HybridEngineSettings>) => void;
  onCkeyConfigChange?: (config: CkeyProviderConfigSnapshot) => void;
  onNotify?: (msg: string) => void;
  engineMode: EngineMode;
  provider: AIProviderMode;
  model: string;
  hybridDepth: HybridDepth;
  telemetry: ConnectionTelemetry;
  corpusReport: CorpusImportReport | null;
  availableModels: ModelOption[];
  geminiConsentGranted: boolean;
  onSelectEngineMode: (mode: EngineMode) => void;
  onSelectProvider: (mode: AIProviderMode) => void;
  onSelectModel: (modelId: string) => void;
  onSelectHybridDepth: (depth: HybridDepth) => void;
  onToggleGeminiConsent: (granted: boolean) => void;
  onCorpusReportUpdate: (report: CorpusImportReport) => void;
  onTelemetryUpdate: (telemetry: ConnectionTelemetry) => void;
  onModelsUpdate: (models: ModelOption[]) => void;
}

export function HybridDeveloperLabModal({
  open,
  onClose,
  privateMode = false,
  hybridSettings,
  ckeyConfig = null,
  adminToken = null,
  adminAuthenticated = true,
  onAdminTokenChange,
  onUpdateHybridSettings,
  onCkeyConfigChange,
  onNotify,
  engineMode,
  provider,
  model,
  hybridDepth,
  telemetry,
  corpusReport,
  availableModels,
  geminiConsentGranted,
  onSelectEngineMode,
  onSelectProvider,
  onSelectModel,
  onSelectHybridDepth,
  onToggleGeminiConsent,
  onCorpusReportUpdate,
  onTelemetryUpdate,
  onModelsUpdate,
}: HybridDeveloperLabModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  if (!open) return null;

  const labIntelligenceMode: IntelligenceMode =
    engineMode === 'ai_only' ? 'ai_only' : 'hybrid_ai';

  return (
    <div
      className="arcana-lab-overlay fixed inset-0 z-50 flex flex-col bg-[#0A0712] text-[#F4EFE6]"
      role="dialog"
      aria-label="Developer Lab · Hybrid Intelligence & Corpus 10K"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-4 border-b border-[#D9BD83]/20 bg-[#120D1E] px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D9BD83]/30 bg-[#211332] text-[#D9BD83]">
            <FlaskConical className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate font-serif text-lg font-semibold text-[#F4EFE6] sm:text-xl">
              THE ARCANA · Hybrid Developer Lab &amp; Corpus 10K
            </h2>
            <p className="truncate text-xs text-[#F4EFE6]/60">
              Kiểm thử đối chứng A/B/C, xác thực Gemini API và quản lý 10.000 đoạn tri thức
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng Developer Lab"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#D9BD83]/25 bg-[#1B122B] px-3 py-2 text-xs font-medium text-[#F4EFE6] hover:border-[#D9BD83]/60 hover:text-[#D9BD83]"
        >
          <X className="h-4 w-4" />
          <span>Quay lại phòng Tarot</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-6">
          {hybridSettings && onUpdateHybridSettings && onCkeyConfigChange && onAdminTokenChange && (
            <div className="rounded-2xl border border-[#D9BD83]/25 bg-[#120D1E] p-4 sm:p-5">
              <CkeySettingsSection
                privateMode={privateMode}
                hybridSettings={hybridSettings}
                telemetry={telemetry}
                ckeyConfig={ckeyConfig}
                adminToken={adminToken}
                adminAuthenticated={adminAuthenticated}
                onAdminTokenChange={onAdminTokenChange}
                onUpdateHybridSettings={onUpdateHybridSettings}
                onCkeyConfigChange={onCkeyConfigChange}
                onTelemetryChange={onTelemetryUpdate}
                onNotify={onNotify ?? (() => {})}
              />
            </div>
          )}

          <ConnectionStatusPanel
            telemetry={telemetry}
            provider={provider}
            selectedModel={model}
            geminiConsentGranted={geminiConsentGranted}
            onSelectProvider={onSelectProvider}
            onSelectModel={onSelectModel}
            onToggleGeminiConsent={onToggleGeminiConsent}
            onTelemetryUpdate={onTelemetryUpdate}
            onModelsUpdate={onModelsUpdate}
          />

          <DeveloperLab
            provider={provider}
            model={model}
            intelligenceMode={labIntelligenceMode}
            hybridDepth={hybridDepth}
            corpusReport={corpusReport}
            availableModels={availableModels}
            geminiConsentGranted={geminiConsentGranted}
            onSelectProvider={onSelectProvider}
            onSelectModel={onSelectModel}
            onSelectIntelligenceMode={(mode) =>
              onSelectEngineMode(mode === 'ai_only' ? 'ai_only' : 'hybrid_ai')
            }
            onSelectHybridDepth={onSelectHybridDepth}
            onCorpusReportUpdate={onCorpusReportUpdate}
            onRequireGeminiConsent={() => onToggleGeminiConsent(true)}
            onTelemetryUpdate={onTelemetryUpdate}
          />
        </div>
      </div>
    </div>
  );
}
