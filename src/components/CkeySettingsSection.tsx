import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  Trash2,
  Unlock,
  Wifi,
  AlertTriangle,
} from 'lucide-react';
import {
  claimAdminPasscodeApi,
  clearCkeyApiKey,
  logoutAdminApi,
  saveCkeyConfig,
  testCkeyConnection,
  unlockAdminApi,
} from '../lib/apiClient';
import type {
  AIProviderMode,
  CkeyProviderConfigSnapshot,
  ConnectionTelemetry,
  DeepSeekErrorCategory,
} from '../shared/types';
import type { EngineMode, HybridEngineSettings } from '../hybrid/readingEngineAdapter';

interface CkeySettingsSectionProps {
  privateMode: boolean;
  hybridSettings: HybridEngineSettings;
  telemetry: ConnectionTelemetry;
  ckeyConfig: CkeyProviderConfigSnapshot | null;
  adminToken: string | null;
  adminAuthenticated: boolean;
  onAdminTokenChange: (token: string | null) => void;
  onUpdateHybridSettings: (patch: Partial<HybridEngineSettings>) => void;
  onCkeyConfigChange: (config: CkeyProviderConfigSnapshot) => void;
  onTelemetryChange: (telemetry: ConnectionTelemetry) => void;
  onNotify: (msg: string) => void;
}

const ERROR_CATEGORY_LABELS: Record<DeepSeekErrorCategory, string> = {
  api_error: 'Lỗi API / Kết nối',
  parser_error: 'Lỗi Parser phản hồi',
  validator_error: 'Lỗi Grounding Validator',
  budget_error: 'Giới hạn ngân sách / Chống bấm đúp',
  auth_error: 'Quyền quản trị / Thiếu khóa',
};

const CONNECTION_BADGE_TEXT: Record<CkeyProviderConfigSnapshot['connectionStatus'], string> = {
  NOT_CONFIGURED: 'CHƯA CẤU HÌNH KEY',
  CONFIGURED_UNVERIFIED: 'ĐÃ LƯU KEY · CHƯA TEST',
  CONNECTED: 'ĐÃ KẾT NỐI · API VERIFIED',
  ERROR: 'LỖI KẾT NỐI',
};

export function CkeySettingsSection({
  privateMode,
  hybridSettings,
  telemetry,
  ckeyConfig,
  adminToken,
  adminAuthenticated,
  onAdminTokenChange,
  onUpdateHybridSettings,
  onCkeyConfigChange,
  onTelemetryChange,
  onNotify,
}: CkeySettingsSectionProps) {
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [baseUrlInput, setBaseUrlInput] = useState(
    ckeyConfig?.baseUrl || 'https://api.xah.io/v1'
  );
  const [modelInput, setModelInput] = useState(
    ckeyConfig?.model || 'deepseek-v4.1-flash'
  );
  const [sessionLimitInput, setSessionLimitInput] = useState(
    String(ckeyConfig?.sessionLimit ?? 10)
  );
  const [dailyLimitInput, setDailyLimitInput] = useState(
    String(ckeyConfig?.dailyLimit ?? 30)
  );
  const [adminOnlyCloudAi, setAdminOnlyCloudAi] = useState(
    ckeyConfig?.adminOnlyCloudAi ?? true
  );

  const [passcodeInput, setPasscodeInput] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [testBusy, setTestBusy] = useState(false);
  const [clearBusy, setClearBusy] = useState(false);
  const [inlineNotice, setInlineNotice] = useState<{
    tone: 'ok' | 'err' | 'info';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!ckeyConfig) return;
    setBaseUrlInput(ckeyConfig.baseUrl);
    setModelInput(ckeyConfig.model);
    setSessionLimitInput(String(ckeyConfig.sessionLimit));
    setDailyLimitInput(String(ckeyConfig.dailyLimit));
    setAdminOnlyCloudAi(ckeyConfig.adminOnlyCloudAi);
  }, [
    ckeyConfig?.baseUrl,
    ckeyConfig?.model,
    ckeyConfig?.sessionLimit,
    ckeyConfig?.dailyLimit,
    ckeyConfig?.adminOnlyCloudAi,
  ]);

  const adminConfigured = ckeyConfig?.adminConfigured ?? false;

  async function handleAdminSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!passcodeInput.trim() || authBusy) return;
    setAuthBusy(true);
    setInlineNotice(null);
    try {
      const res = adminConfigured
        ? await unlockAdminApi(passcodeInput.trim())
        : await claimAdminPasscodeApi(passcodeInput.trim());
      if (res.token) {
        onAdminTokenChange(res.token);
      }
      if (res.config) onCkeyConfigChange(res.config);
      if (res.telemetry) onTelemetryChange(res.telemetry);
      setPasscodeInput('');
      setInlineNotice({
        tone: 'ok',
        text: adminConfigured
          ? 'Đã mở khóa quyền quản trị viên cho phiên hiện tại.'
          : 'Đã tạo mã quản trị viên và mở khóa quyền cấu hình Cloud AI.',
      });
    } catch (err) {
      setInlineNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Xác thực quản trị viên thất bại.',
      });
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleAdminLogout() {
    await logoutAdminApi(adminToken).catch(() => {});
    onAdminTokenChange(null);
    setInlineNotice({
      tone: 'info',
      text: 'Đã khóa lại quyền quản trị viên.',
    });
  }

  async function handleSaveConfig(): Promise<boolean> {
    if (saveBusy) return false;
    setSaveBusy(true);
    setInlineNotice(null);
    try {
      const parsedSession = Math.max(1, Math.min(200, Number(sessionLimitInput) || 10));
      const parsedDaily = Math.max(1, Math.min(500, Number(dailyLimitInput) || 30));
      const res = await saveCkeyConfig(
        {
          baseUrl: baseUrlInput.trim(),
          model: modelInput.trim(),
          apiKey: apiKeyInput.trim() ? apiKeyInput.trim() : undefined,
          sessionLimit: parsedSession,
          dailyLimit: parsedDaily,
          adminOnlyCloudAi,
        },
        adminToken
      );
      onCkeyConfigChange(res.config);
      if (res.telemetry) onTelemetryChange(res.telemetry);
      onUpdateHybridSettings({
        provider: 'deepseek_ckey',
        model: res.config.model,
        hybridDepth: 'fast',
      });
      setApiKeyInput('');
      setInlineNotice({
        tone: 'ok',
        text: 'Đã lưu cấu hình CKEY an toàn phía server (không lưu trên trình duyệt).',
      });
      onNotify('Đã lưu cấu hình DeepSeek CKEY phía server.');
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể lưu cấu hình CKEY.';
      setInlineNotice({ tone: 'err', text: msg });
      onNotify(msg);
      return false;
    } finally {
      setSaveBusy(false);
    }
  }

  async function handleTestConnection() {
    if (testBusy) return;
    setTestBusy(true);
    setInlineNotice(null);
    try {
      // If the user typed a fresh API Key or edited Base URL/Model without clicking Save first, save first!
      const hasUnsavedChanges =
        apiKeyInput.trim().length > 0 ||
        (ckeyConfig &&
          (baseUrlInput.trim() !== ckeyConfig.baseUrl ||
            modelInput.trim() !== ckeyConfig.model));
      if (hasUnsavedChanges) {
        const savedOk = await handleSaveConfig();
        if (!savedOk) return;
      }

      const res = await testCkeyConnection({
        model: modelInput.trim() || 'deepseek-v4.1-flash',
        adminToken,
      });
      if (res.config) onCkeyConfigChange(res.config);
      if (res.telemetry) onTelemetryChange(res.telemetry);

      if (res.verified) {
        const tokenNote = res.usageReported
          ? `${res.inputTokens} in / ${res.outputTokens} out tokens`
          : 'API không trả trường usage';
        const msg = `Kết nối thành công tới ${res.model} (${res.responseTimeMs} ms · ${tokenNote} · Phản hồi: "${res.replyPreview || 'OK'}").`;
        setInlineNotice({ tone: 'ok', text: msg });
        onNotify('Kết nối DeepSeek V4.1 Flash (CKEY) thành công.');
      } else {
        const catLabel = res.errorCategory
          ? `[${ERROR_CATEGORY_LABELS[res.errorCategory]}] `
          : '';
        const msg = `${catLabel}${res.error || 'Kiểm tra kết nối thất bại.'}`;
        setInlineNotice({ tone: 'err', text: msg });
      }
    } catch (err) {
      setInlineNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Lỗi khi kiểm tra kết nối CKEY.',
      });
    } finally {
      setTestBusy(false);
    }
  }

  async function handleClearApiKey() {
    if (clearBusy) return;
    setClearBusy(true);
    setInlineNotice(null);
    try {
      const res = await clearCkeyApiKey(adminToken);
      onCkeyConfigChange(res.config);
      if (res.telemetry) onTelemetryChange(res.telemetry);
      setApiKeyInput('');
      setInlineNotice({
        tone: 'info',
        text:
          res.config.apiKeySource === 'env'
            ? 'Đã xóa khóa lưu trong file server (hệ thống vẫn đang có biến môi trường CKEY_API_KEY).'
            : 'Đã xóa sạch API Key CKEY khỏi server.',
      });
      onNotify('Đã xóa API Key CKEY.');
    } catch (err) {
      setInlineNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Không thể xóa API Key.',
      });
    } finally {
      setClearBusy(false);
    }
  }

  function handleEngineModeChange(nextMode: EngineMode) {
    if (nextMode === 'offline') {
      onUpdateHybridSettings({ engineMode: 'offline' });
      return;
    }
    const nextProvider = hybridSettings.provider;
    const nextModel =
      nextProvider === 'deepseek_ckey'
        ? ckeyConfig?.model || 'deepseek-v4.1-flash'
        : hybridSettings.model;
    onUpdateHybridSettings({
      engineMode: nextMode,
      model: nextModel,
      hybridDepth: nextProvider === 'deepseek_ckey' ? 'fast' : hybridSettings.hybridDepth,
    });
  }

  function handleProviderChange(nextProvider: AIProviderMode) {
    if (nextProvider === 'deepseek_ckey') {
      onUpdateHybridSettings({
        provider: 'deepseek_ckey',
        model: ckeyConfig?.model || 'deepseek-v4.1-flash',
        hybridDepth: 'fast',
      });
    } else if (nextProvider === 'gemini') {
      onUpdateHybridSettings({
        provider: 'gemini',
        model: 'gemini-4-hydrogen',
      });
    } else {
      onUpdateHybridSettings({
        provider: 'mock',
        model: 'mock-tarot-simulator-v1',
      });
    }
  }

  return (
    <div className="ckey-panel">
      {/* 1. Three Reading Modes (§3) */}
      <div className="ckey-field">
        <span className="ckey-label">Chế độ luận giải (3 chế độ)</span>
        <select
          aria-label="Chế độ luận giải"
          disabled={privateMode}
          value={privateMode ? 'offline' : hybridSettings.engineMode}
          onChange={(e) => handleEngineModeChange(e.target.value as EngineMode)}
          className="ckey-select"
        >
          <option value="offline">
            1. OFFLINE INTELLIGENCE (Mặc định · 0 API · Corpus 10K)
          </option>
          <option value="ai_only">
            2. DEEPSEEK AI ONLY (Đối chứng · Không Corpus)
          </option>
          <option value="hybrid_ai">
            3. DEEPSEEK HYBRID (DeepSeek + Corpus 10K + Tâm lý + WOW + KG)
          </option>
        </select>
      </div>

      {/* 2. Provider Selector */}
      {!privateMode && (
        <div className="ckey-field">
          <span className="ckey-label">Nhà cung cấp AI (Provider)</span>
          <select
            aria-label="Nhà cung cấp AI"
            value={hybridSettings.provider}
            onChange={(e) => handleProviderChange(e.target.value as AIProviderMode)}
            className="ckey-select"
          >
            <option value="deepseek_ckey">
              CKEY / XAH.IO — DeepSeek V4.1 Flash (OpenAI-compatible)
            </option>
            <option value="gemini">
              Gemini API (Google GenAI SDK phía server)
            </option>
            <option value="mock">
              Mock Mode (Mô phỏng nội bộ · 0 phí)
            </option>
          </select>
        </div>
      )}

      {/* 3. CKEY / DeepSeek Server-side API Settings (§1, §2, §5, §7) */}
      {!privateMode && hybridSettings.provider === 'deepseek_ckey' && (
        <div className="ckey-card">
          <div className="ckey-card-head">
            <span className="ckey-card-title">
              <KeyRound size={14} />
              Cấu hình CKEY / XAH.IO (DeepSeek V4.1 Flash)
            </span>
            <span
              className={`ckey-status-tag ${
                ckeyConfig?.connectionStatus === 'CONNECTED'
                  ? 'is-ok'
                  : ckeyConfig?.connectionStatus === 'ERROR'
                    ? 'is-err'
                    : 'is-muted'
              }`}
            >
              {CONNECTION_BADGE_TEXT[ckeyConfig?.connectionStatus ?? 'NOT_CONFIGURED']}
            </span>
          </div>

          {/* Admin Gate (§5 & Security) */}
          <div className="ckey-admin-box">
            <div className="ckey-admin-row">
              <span className="ckey-admin-title">
                {adminAuthenticated ? <Unlock size={13} /> : <Lock size={13} />}
                {adminAuthenticated
                  ? 'Quản trị viên đã mở khóa (chỉ lưu trong phiên RAM)'
                  : adminConfigured
                    ? 'Khóa bảo vệ quản trị viên · Nhập mã để lưu key & gọi Cloud AI'
                    : 'Thiết lập mã quản trị viên lần đầu (bảo vệ key CKEY trả phí)'}
              </span>
              {adminAuthenticated && (
                <button
                  type="button"
                  className="ckey-btn-ghost"
                  onClick={handleAdminLogout}
                >
                  Khóa lại
                </button>
              )}
            </div>

            {!adminAuthenticated && (
              <form className="ckey-admin-form" onSubmit={handleAdminSubmit}>
                <input
                  type="password"
                  autoComplete="off"
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder={
                    adminConfigured
                      ? 'Nhập mã quản trị viên…'
                      : 'Tạo mã quản trị mới (≥ 4 ký tự)…'
                  }
                  className="ckey-input"
                />
                <button
                  type="submit"
                  disabled={authBusy || passcodeInput.trim().length < 4}
                  className="ckey-btn-gold"
                >
                  {authBusy ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <ShieldCheck size={13} />
                  )}
                  {adminConfigured ? 'Mở khóa' : 'Tạo mã quản trị'}
                </button>
              </form>
            )}
          </div>

          {/* API Key (Password), Base URL (pre-filled), Model ID (pre-filled) */}
          <div className="ckey-grid">
            <div className="ckey-field">
              <span className="ckey-label">
                API Key CKEY (lưu mã hóa phía server)
                {ckeyConfig?.apiKeyMasked && (
                  <strong className="ckey-masked"> · Đã lưu: {ckeyConfig.apiKeyMasked}</strong>
                )}
              </span>
              <input
                type="password"
                aria-label="CKEY API Key"
                autoComplete="new-password"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder={
                  ckeyConfig?.apiKeyConfigured
                    ? 'Nhập API Key mới nếu muốn thay đổi…'
                    : 'Dán API Key CKEY.VN (sk-...) rồi bấm Test Connection'
                }
                className="ckey-input"
              />
            </div>

            <div className="ckey-two-col">
              <div className="ckey-field">
                <span className="ckey-label">Base URL</span>
                <input
                  type="text"
                  aria-label="CKEY Base URL"
                  value={baseUrlInput}
                  onChange={(e) => setBaseUrlInput(e.target.value)}
                  className="ckey-input ckey-mono"
                />
              </div>
              <div className="ckey-field">
                <span className="ckey-label">Model ID</span>
                <input
                  type="text"
                  aria-label="CKEY Model ID"
                  value={modelInput}
                  onChange={(e) => setModelInput(e.target.value)}
                  className="ckey-input ckey-mono"
                />
              </div>
            </div>

            {/* Budget Controls (§5) */}
            <div className="ckey-two-col">
              <div className="ckey-field">
                <span className="ckey-label">Giới hạn lượt / phiên</span>
                <input
                  type="number"
                  min={1}
                  max={200}
                  aria-label="Giới hạn lượt mỗi phiên"
                  value={sessionLimitInput}
                  onChange={(e) => setSessionLimitInput(e.target.value)}
                  className="ckey-input ckey-mono"
                />
              </div>
              <div className="ckey-field">
                <span className="ckey-label">Giới hạn lượt / ngày</span>
                <input
                  type="number"
                  min={1}
                  max={500}
                  aria-label="Giới hạn lượt mỗi ngày"
                  value={dailyLimitInput}
                  onChange={(e) => setDailyLimitInput(e.target.value)}
                  className="ckey-input ckey-mono"
                />
              </div>
            </div>

            <div className="ckey-check-row">
              <input
                id="ckey-admin-only-toggle"
                type="checkbox"
                checked={adminOnlyCloudAi}
                onChange={(e) => setAdminOnlyCloudAi(e.target.checked)}
              />
              <label htmlFor="ckey-admin-only-toggle" className="ckey-check-label">
                Chỉ quản trị viên đã mở khóa mới được gọi Cloud AI trả phí
              </label>
            </div>
          </div>

          {/* Action Buttons: Test Connection, Save Configuration, Clear API Key */}
          <div className="ckey-actions">
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testBusy || saveBusy || !adminAuthenticated}
              className="ckey-btn-gold"
            >
              {testBusy ? <Loader2 size={13} className="animate-spin" /> : <Wifi size={13} />}
              Test Connection
            </button>
            <button
              type="button"
              onClick={handleSaveConfig}
              disabled={saveBusy || testBusy || !adminAuthenticated}
              className="ckey-btn-secondary"
            >
              {saveBusy ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <CheckCircle2 size={13} />
              )}
              Save Configuration
            </button>
            <button
              type="button"
              onClick={handleClearApiKey}
              disabled={clearBusy || !adminAuthenticated || !ckeyConfig?.apiKeyConfigured}
              className="ckey-btn-danger"
            >
              {clearBusy ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
              Clear API Key
            </button>
          </div>

          {/* Inline Notice */}
          {inlineNotice && (
            <p
              className={`ckey-notice ${
                inlineNotice.tone === 'ok'
                  ? 'is-ok'
                  : inlineNotice.tone === 'err'
                    ? 'is-err'
                    : 'is-info'
              }`}
            >
              {inlineNotice.text}
            </p>
          )}

          {/* Honest Server Telemetry & Budget Readout */}
          <div className="ckey-stats">
            <div>
              <span>Request counter</span>
              <strong>
                Phiên {ckeyConfig?.sessionRequestCount ?? 0}/{ckeyConfig?.sessionLimit ?? 10} · Ngày{' '}
                {ckeyConfig?.dailyRequestCount ?? 0}/{ckeyConfig?.dailyLimit ?? 30}
              </strong>
            </div>
            <div>
              <span>Token usage (API trả về)</span>
              <strong>
                {ckeyConfig?.usageReportedByApi
                  ? `${ckeyConfig.totalInputTokens} in / ${ckeyConfig.totalOutputTokens} out (${ckeyConfig.totalTokens} tổng)`
                  : '0 (chưa có request thành công)'}
              </strong>
            </div>
            <div>
              <span>Cơ chế tiết kiệm phí</span>
              <strong>1 request/lượt · Không auto-retry · Timeout 90s · stream: false</strong>
            </div>
            {ckeyConfig?.lastError && (
              <div className="ckey-last-err">
                <AlertTriangle size={13} />
                <span>
                  {ckeyConfig.lastErrorCategory
                    ? `[${ERROR_CATEGORY_LABELS[ckeyConfig.lastErrorCategory]}] `
                    : ''}
                  {ckeyConfig.lastError}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. Legacy Gemini Model Selector (preserved when user switches back to Gemini) */}
      {!privateMode && hybridSettings.provider === 'gemini' && (
        <div className="ckey-two-col">
          <div className="ckey-field">
            <span className="ckey-label">Model Gemini</span>
            <select
              value={hybridSettings.model}
              onChange={(e) => onUpdateHybridSettings({ model: e.target.value })}
              className="ckey-select"
            >
              {telemetry.availableModels
                .filter((m) => m.provider !== 'deepseek_ckey')
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.id}
                  </option>
                ))}
            </select>
          </div>
          {hybridSettings.engineMode === 'hybrid_ai' && (
            <div className="ckey-field">
              <span className="ckey-label">Tối ưu Hybrid</span>
              <select
                value={hybridSettings.hybridDepth}
                onChange={(e) =>
                  onUpdateHybridSettings({
                    hybridDepth: e.target.value as 'fast' | 'deep',
                  })
                }
                className="ckey-select"
              >
                <option value="fast">FAST (1 call)</option>
                <option value="deep">DEEP (2 calls)</option>
              </select>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
