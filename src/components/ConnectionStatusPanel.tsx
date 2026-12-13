import React, { useState } from 'react';
import { CheckCircle2, Loader2, RefreshCw, ShieldCheck, Zap } from 'lucide-react';
import { fetchAvailableModels, verifyGeminiApi } from '../lib/apiClient';
import type {
  AIProviderMode,
  ConnectionTelemetry,
  ModelOption,
} from '../shared/types';

interface ConnectionStatusPanelProps {
  telemetry: ConnectionTelemetry;
  provider: AIProviderMode;
  selectedModel: string;
  geminiConsentGranted: boolean;
  onSelectProvider: (mode: AIProviderMode) => void;
  onSelectModel: (modelId: string) => void;
  onToggleGeminiConsent: (granted: boolean) => void;
  onTelemetryUpdate: (telemetry: ConnectionTelemetry) => void;
  onModelsUpdate: (models: ModelOption[]) => void;
}

const CONNECTION_LABELS: Record<ConnectionTelemetry['connectionStatus'], string> = {
  MOCK_READY: 'MOCK_READY (Mô phỏng cục bộ)',
  GEMINI_CONNECTED: 'GEMINI_CONNECTED (Đã kết nối thật)',
  GEMINI_UNVERIFIED: 'GEMINI_UNVERIFIED (Chưa xác thực request thật)',
  DEEPSEEK_CONNECTED: 'DEEPSEEK_CONNECTED (CKEY / XAH.IO đã xác thực)',
  DEEPSEEK_UNVERIFIED: 'DEEPSEEK_UNVERIFIED (Đã lưu CKEY, chưa Test Connection)',
  KEY_MISSING: 'KEY_MISSING (Chưa cấu hình API Key phía server)',
  ERROR: 'ERROR (Lỗi kết nối gần nhất)',
};

export function ConnectionStatusPanel({
  telemetry,
  provider,
  selectedModel,
  geminiConsentGranted,
  onSelectProvider,
  onSelectModel,
  onToggleGeminiConsent,
  onTelemetryUpdate,
  onModelsUpdate,
}: ConnectionStatusPanelProps) {
  const [isCheckingModels, setIsCheckingModels] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const handleCheckModels = async () => {
    setIsCheckingModels(true);
    setActionNotice(null);
    try {
      const res = await fetchAvailableModels();
      onModelsUpdate(res.models);
      onTelemetryUpdate(res.telemetry);
      setActionNotice(
        res.checkedLive
          ? 'Đã đối chiếu danh sách model chi phí thấp khả dụng trực tiếp từ Gemini API.'
          : res.error || 'Chưa có GEMINI_API_KEY phía server để truy vấn danh sách model trực tiếp.'
      );
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Không thể kiểm tra model.');
    } finally {
      setIsCheckingModels(false);
    }
  };

  const handleVerifyRealGemini = async () => {
    if (!geminiConsentGranted) {
      setActionNotice('Vui lòng xác nhận điều khoản dữ liệu giả lập trước khi gửi request thử nghiệm tới Gemini.');
      return;
    }
    setIsVerifying(true);
    setActionNotice(null);
    try {
      const res = await verifyGeminiApi(selectedModel);
      onTelemetryUpdate(res.telemetry);
      if (res.verified) {
        onSelectProvider('gemini');
        setActionNotice(
          `API_VERIFIED: Request thử nghiệm tới ${res.model} thành công (${res.responseTimeMs} ms, ${res.inputTokens} in / ${res.outputTokens} out tokens).`
        );
      } else {
        setActionNotice(res.error || 'Xác thực Gemini API thất bại.');
      }
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Lỗi xác thực Gemini API.');
    } finally {
      setIsVerifying(false);
    }
  };

  const statusRows = [
    {
      label: 'Provider đang chọn',
      value:
        provider === 'mock'
          ? 'MOCK (Mô phỏng cục bộ)'
          : provider === 'deepseek_ckey'
            ? 'CKEY / XAH.IO (DeepSeek OpenAI-compatible)'
            : 'GEMINI (Server-side SDK)',
    },
    {
      label: 'Model',
      value: provider === 'mock' ? 'mock-tarot-simulator-v1' : selectedModel,
    },
    {
      label: 'Connection Status',
      value: CONNECTION_LABELS[telemetry.connectionStatus],
    },
    {
      label: 'API Verified',
      value: telemetry.apiVerified ? 'API_VERIFIED' : 'CHƯA XÁC THỰC (FALSE)',
      highlight: telemetry.apiVerified ? 'verified' : 'muted',
    },
    {
      label: 'Request Count',
      value: String(telemetry.requestCount),
      mono: true,
    },
    {
      label: 'Input Tokens',
      value: String(telemetry.inputTokens),
      mono: true,
    },
    {
      label: 'Output Tokens',
      value: String(telemetry.outputTokens),
      mono: true,
    },
    {
      label: 'Response Time',
      value: `${telemetry.responseTimeMs} ms`,
      mono: true,
    },
    {
      label: 'Error Status',
      value: telemetry.errorStatus ?? 'Không có lỗi',
      highlight: telemetry.errorStatus ? 'error' : 'none',
    },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 sm:py-12">
      <div className="space-y-2 border-b border-[#D9BD83]/15 pb-5">
        <p className="text-xs tracking-[0.18em] text-[#D9BD83]/85">
          BẢO MẬT SERVER-SIDE & GIÁM SÁT KẾT NỐI
        </p>
        <h1 className="font-serif text-3xl font-semibold text-[#F4EFE6] sm:text-4xl">
          Trạng thái kết nối AI Provider
        </h1>
        <p className="max-w-2xl text-sm text-[#F4EFE6]/65">
          Khóa GEMINI_API_KEY được quản lý hoàn toàn bằng biến môi trường phía server — không nhúng vào frontend, không lưu trên trình duyệt và không hiển thị trong phản hồi mạng.
        </p>
      </div>

      {/* Mode Switch & Privacy Guardrail */}
      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-[#D9BD83]/22 bg-[#150D22]/85 p-6 space-y-4">
          <h2 className="font-serif text-2xl font-semibold text-[#F4EFE6]">
            Chọn chế độ AI Provider
          </h2>

          <div className="grid gap-3">
            <button
              type="button"
              onClick={() => onSelectProvider('mock')}
              aria-pressed={provider === 'mock'}
              className={`rounded-xl border p-4 text-left transition-colors ${
                provider === 'mock'
                  ? 'border-[#D9BD83] bg-[#211332]'
                  : 'border-[#D9BD83]/20 bg-[#0A0712]/60 hover:border-[#D9BD83]/45'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#D9BD83]">
                  MOCK MODE (Mặc định)
                </span>
                {provider === 'mock' && (
                  <CheckCircle2 className="h-4 w-4 text-[#D9BD83]" aria-hidden="true" />
                )}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#F4EFE6]/70">
                Chạy mô phỏng hoàn toàn cục bộ, không gọi Gemini API, không tiêu tốn hạn mức và luôn hiển thị rõ nhãn mô phỏng.
              </p>
            </button>

            <div
              className={`rounded-xl border p-4 transition-colors ${
                provider === 'gemini'
                  ? 'border-emerald-400/60 bg-[#1B1730]'
                  : 'border-[#D9BD83]/20 bg-[#0A0712]/60'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#F4EFE6]">
                  GEMINI MODE (SDK Google GenAI chính thức)
                </span>
                <span className="text-[11px] text-[#F4EFE6]/60">
                  {telemetry.apiKeyConfigured
                    ? 'Server đã có GEMINI_API_KEY'
                    : 'Chưa cấu hình GEMINI_API_KEY'}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#F4EFE6]/70">
                Không tự kích hoạt. Chỉ sử dụng trong môi trường thử nghiệm phù hợp với các tình huống giả lập đã chuẩn bị, không gửi dữ liệu cá nhân thật.
              </p>

              <label className="mt-3 flex items-start gap-2.5 text-xs text-[#F4EFE6]/85 cursor-pointer">
                <input
                  type="checkbox"
                  checked={geminiConsentGranted}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    onToggleGeminiConsent(checked);
                    if (!checked && provider === 'gemini') {
                      onSelectProvider('mock');
                    }
                  }}
                  className="mt-0.5 h-4 w-4 rounded border-[#D9BD83]/50 accent-[#D9BD83]"
                />
                <span>
                  Tôi xác nhận chỉ dùng tình huống giả lập thử nghiệm, không gửi thông tin riêng tư thật khi bật Gemini Mode.
                </span>
              </label>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!geminiConsentGranted}
                  onClick={() => onSelectProvider('gemini')}
                  className="rounded-lg border border-[#D9BD83]/50 bg-[#211332] px-3.5 py-2 text-xs font-medium text-[#F4EFE6] hover:border-[#D9BD83] disabled:opacity-40"
                >
                  Kích hoạt Gemini Mode
                </button>
                <button
                  type="button"
                  disabled={!geminiConsentGranted || isVerifying}
                  onClick={handleVerifyRealGemini}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D9BD83] px-3.5 py-2 text-xs font-semibold text-[#0A0712] hover:bg-[#e4cc9a] disabled:opacity-40"
                >
                  {isVerifying ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Gửi 1 request xác thực thực tế
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Verified Low-Cost Models Selector */}
        <section className="rounded-2xl border border-[#D9BD83]/22 bg-[#150D22]/85 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif text-2xl font-semibold text-[#F4EFE6]">
              Model chi phí thấp khả dụng
            </h2>
            <button
              type="button"
              onClick={handleCheckModels}
              disabled={isCheckingModels}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9BD83]/35 px-3 py-1.5 text-xs text-[#D9BD83] hover:border-[#D9BD83] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isCheckingModels ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Kiểm tra model
            </button>
          </div>
          <p className="text-xs leading-relaxed text-[#F4EFE6]/65">
            Ưu tiên mô hình tốc độ tốt, chi phí thấp; tuyệt đối không tự bịa model ID và không tự động nâng cấp sang model trả phí.
          </p>

          <div className="space-y-2.5">
            {telemetry.availableModels.map((m) => {
              const active = selectedModel === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectModel(m.id)}
                  aria-pressed={active}
                  className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                    active
                      ? 'border-[#D9BD83] bg-[#211332]'
                      : 'border-[#D9BD83]/18 bg-[#0A0712]/55 hover:border-[#D9BD83]/45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-medium text-[#D9BD83]">
                      {m.id}
                    </span>
                    <span className="text-[11px] text-[#F4EFE6]/65">
                      {m.available ? 'Khả dụng' : 'Chưa xác nhận'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#F4EFE6]/85">{m.label}</p>
                  <p className="mt-0.5 text-[11px] text-[#F4EFE6]/55">{m.descriptionVi}</p>
                </button>
              );
            })}
          </div>

          {actionNotice && (
            <p className="rounded-lg border border-[#D9BD83]/25 bg-[#0A0712]/80 px-3.5 py-2.5 text-xs leading-relaxed text-[#F4EFE6]/90">
              {actionNotice}
            </p>
          )}
        </section>
      </div>

      {/* Exact Connection Status Table (§8) */}
      <section className="rounded-2xl border border-[#D9BD83]/22 bg-[#150D22]/90 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D9BD83]/15 px-6 py-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#D9BD83]" aria-hidden="true" />
            <h2 className="font-serif text-2xl font-semibold text-[#F4EFE6]">
              Bảng trạng thái kết nối thực tế
            </h2>
          </div>
          <span className="text-xs text-[#F4EFE6]/50">
            Chỉ báo API_VERIFIED khi có request Gemini thực tế thành công
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#D9BD83]/15 text-xs text-[#D9BD83]/85">
                <th className="px-6 py-3 font-medium">Chỉ số</th>
                <th className="px-6 py-3 font-medium">Giá trị hiện tại</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9BD83]/10">
              {statusRows.map((row) => (
                <tr key={row.label} className="hover:bg-[#211332]/40">
                  <td className="px-6 py-3 text-xs font-medium text-[#F4EFE6]/70">
                    {row.label}
                  </td>
                  <td
                    className={`px-6 py-3 text-xs ${
                      row.mono ? 'font-mono tabular-nums' : ''
                    } ${
                      row.highlight === 'verified'
                        ? 'font-mono font-semibold text-emerald-300'
                        : row.highlight === 'error'
                          ? 'text-rose-300'
                          : row.highlight === 'muted'
                            ? 'font-mono text-[#D9BD83]'
                            : 'text-[#F4EFE6]'
                    }`}
                  >
                    {row.value}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
