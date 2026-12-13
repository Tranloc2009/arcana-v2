import React, { useEffect, useState } from 'react';
import { KeyRound, Loader2, Lock, ShieldCheck, X } from 'lucide-react';
import {
  claimAdminPasscodeApi,
  fetchAdminStatus,
  fetchCkeyConfig,
  loginAdminEmailApi,
  unlockAdminApi,
  type AdminStatusResponse,
} from '../lib/apiClient';
import { fetchCurrentAuth, type ConsumerAuthState } from '../lib/commercialClient';
import type { CkeyProviderConfigSnapshot, ConnectionTelemetry } from '../shared/types';

interface AdminPortalModalProps {
  open: boolean;
  adminToken: string | null;
  onClose: () => void;
  onAdminTokenChange: (token: string | null) => void;
  onAuthRefreshed: (auth: ConsumerAuthState) => void;
  onCkeyConfigLoaded: (config: CkeyProviderConfigSnapshot) => void;
  onTelemetryLoaded: (telemetry: ConnectionTelemetry) => void;
  onNotify: (msg: string) => void;
}

/**
 * Dedicated Server-Verified Admin Login Gate (`/admin` or `#admin`) (§18, §21, §28).
 *
 * Security Invariants:
 * - Never linked or rendered on the consumer homepage (`/`).
 * - Public first-claim is STRICTLY rejected (`403`) in production by the server;
 *   production Admins authenticate via server-bootstrapped `ARCANA_ADMIN_EMAIL` +
 *   `ARCANA_ADMIN_PASSWORD` or `ARCANA_ADMIN_PASSCODE`.
 * - Admin token lives strictly in RAM (never `localStorage`).
 */
export function AdminPortalModal({
  open,
  adminToken,
  onClose,
  onAdminTokenChange,
  onAuthRefreshed,
  onCkeyConfigLoaded,
  onTelemetryLoaded,
  onNotify,
}: AdminPortalModalProps) {
  const [status, setStatus] = useState<AdminStatusResponse | null>(null);
  const [mode, setMode] = useState<'passcode' | 'email'>('passcode');
  const [passcode, setPasscode] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    fetchAdminStatus(adminToken)
      .then((res) => {
        setStatus(res);
        if (res.source === 'unclaimed' && res.configured) {
          setMode('email');
        }
      })
      .catch(() => {});
  }, [open, adminToken]);

  if (!open) return null;

  const canClaimDev = Boolean(status?.publicClaimAllowed);

  async function handlePasscodeSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!passcode.trim() || busy) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const res = canClaimDev
        ? await claimAdminPasscodeApi(passcode.trim())
        : await unlockAdminApi(passcode.trim());
      if (res.token) onAdminTokenChange(res.token);
      if (res.config) onCkeyConfigLoaded(res.config);
      if (res.telemetry) onTelemetryLoaded(res.telemetry);
      setPasscode('');
      onNotify('Đã mở khóa Cổng Quản Trị THE ARCANA. Bạn có thể nhập CKEY API Key ngay bây giờ.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Xác thực mã quản trị thất bại.');
    } finally {
      setBusy(false);
    }
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password || busy) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await loginAdminEmailApi({ email: email.trim(), password });
      const [me, ckey] = await Promise.all([
        fetchCurrentAuth(),
        fetchCkeyConfig(null).catch(() => null),
      ]);
      onAuthRefreshed(me);
      if (ckey?.config) onCkeyConfigLoaded(ckey.config);
      if (ckey?.telemetry) onTelemetryLoaded(ckey.telemetry);
      setPassword('');
      onNotify('Đăng nhập tài khoản Admin thành công.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Đăng nhập quản trị thất bại.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="arcana-onetap-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="arcana-admin-gate-title"
      data-testid="admin-portal-gate"
      onClick={onClose}
    >
      <div className="arcana-onetap-card" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="arcana-onetap-close"
          aria-label="Đóng cổng quản trị"
          onClick={onClose}
        >
          <X size={18} />
        </button>

        <div className="arcana-onetap-brand">
          <div className="arcana-onetap-emblem" aria-hidden="true">
            <KeyRound size={22} strokeWidth={1.6} />
          </div>
          <span className="arcana-onetap-brand-name">ADMIN CONSOLE</span>
        </div>

        <h2 id="arcana-admin-gate-title" className="arcana-onetap-title">
          Cổng Quản Trị &amp; Cấu Hình API Key
        </h2>

        <p className="arcana-onetap-sub">
          Khu vực riêng dành cho chủ dự án để nhập <strong>CKEY API Key</strong> (mã hóa AES-256-GCM
          phía server), kiểm tra DeepSeek và quản lý quota/doanh thu. Khách hàng phổ thông không bao
          giờ thấy cổng này.
        </p>

        <div className="arcana-auth-tabs" style={{ width: '100%' }}>
          <button
            type="button"
            className={mode === 'passcode' ? 'gold' : ''}
            onClick={() => {
              setMode('passcode');
              setErrorMsg('');
            }}
          >
            <Lock size={13} /> Mã quản trị (Passcode)
          </button>
          <button
            type="button"
            className={mode === 'email' ? 'gold' : ''}
            onClick={() => {
              setMode('email');
              setErrorMsg('');
            }}
          >
            <ShieldCheck size={13} /> Tài khoản Admin
          </button>
        </div>

        {mode === 'passcode' ? (
          <form className="arcana-auth-form" style={{ width: '100%' }} onSubmit={handlePasscodeSubmit}>
            <label style={{ textAlign: 'left' }}>
              <span>
                {canClaimDev
                  ? 'Tạo mã quản trị cục bộ (Dev Only · ≥ 4 ký tự)'
                  : 'Nhập ARCANA_ADMIN_PASSCODE'}
              </span>
              <input
                type="password"
                autoComplete="off"
                required
                minLength={4}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Nhập mã quản trị viên…"
              />
            </label>
            {errorMsg && (
              <p className="arcana-inline-error" role="alert">
                {errorMsg}
              </p>
            )}
            <button type="submit" className="gold" disabled={busy || passcode.trim().length < 4}>
              {busy ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <ShieldCheck size={14} />
              )}{' '}
              {canClaimDev ? 'Thiết lập & Mở khóa Admin' : 'Mở khóa Cổng Quản Trị'}
            </button>
          </form>
        ) : (
          <form className="arcana-auth-form" style={{ width: '100%' }} onSubmit={handleEmailSubmit}>
            <label style={{ textAlign: 'left' }}>
              <span>Email quản trị (ARCANA_ADMIN_EMAIL)</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@arcana.vn"
                autoComplete="username"
              />
            </label>
            <label style={{ textAlign: 'left' }}>
              <span>Mật khẩu quản trị (ARCANA_ADMIN_PASSWORD)</span>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                autoComplete="current-password"
              />
            </label>
            {errorMsg && (
              <p className="arcana-inline-error" role="alert">
                {errorMsg}
              </p>
            )}
            <button type="submit" className="gold" disabled={busy}>
              {busy ? 'Đang xác thực…' : 'Đăng nhập Quản trị viên'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
