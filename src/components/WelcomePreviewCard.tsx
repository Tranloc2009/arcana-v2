import React, { useState } from 'react';
import {
  AlertTriangle,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import {
  loginConsumerAccount,
  registerConsumerAccount,
  unlockWelcomeReading,
  type ConsumerAuthState,
  type ConsumerPublicConfig,
  type WelcomeUnlockApiResponse,
} from '../lib/commercialClient';
import type { WelcomePreviewPayload } from '../shared/usageEconomy';

interface WelcomePreviewCardProps {
  preview: WelcomePreviewPayload;
  publicConfig: ConsumerPublicConfig | null;
  onUnlocked: (
    auth: ConsumerAuthState,
    unlocked: NonNullable<WelcomeUnlockApiResponse['reading']>
  ) => void;
  onSwitchOffline: () => void;
  onNotify: (msg: string) => void;
}

/**
 * Server-Trimmed Welcome Reading Preview + LoginUnlockCard (§8 & §9).
 *
 * Security Invariants:
 * - Renders ONLY the server-approved preview (cards, title, overview, 2–3 points, unmasked safety).
 * - Locked area below uses pure UI skeleton placeholders — ZERO CSS-blurred full reading text.
 * - After free login/registration, unlocks full server-cached reading with ZERO extra AI calls
 *   and ZERO Free quota deduction.
 */
export function WelcomePreviewCard({
  preview,
  publicConfig,
  onUnlocked,
  onSwitchOffline,
  onNotify,
}: WelcomePreviewCardProps) {
  const [authTab, setAuthTab] = useState<'register' | 'login'>('register');
  const [showEmailForm, setShowEmailForm] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [googleHint, setGoogleHint] = useState('');

  async function handleGoogleClick() {
    if (publicConfig?.googleOAuthConfigured) {
      window.location.href = '/api/auth/google';
      return;
    }
    setGoogleHint(
      'Đăng nhập Google đang chờ cấu hình OAuth trên máy chủ. Bạn có thể dùng phương thức Email miễn phí ngay bên dưới để mở khóa trải bài lập tức.'
    );
    setShowEmailForm(true);
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setBusy(true);
    try {
      const authState =
        authTab === 'register'
          ? await registerConsumerAccount({
              email: email.trim(),
              password,
              displayName: displayName.trim() || 'Người xem Tarot',
            })
          : await loginConsumerAccount({
              email: email.trim(),
              password,
            });

      if (!authState.csrfToken) {
        throw new Error('Không thể khởi tạo phiên xác thực.');
      }

      const unlockRes = await unlockWelcomeReading(preview.welcomeId, authState.csrfToken);
      if (!unlockRes.ok || !unlockRes.reading) {
        throw new Error(unlockRes.error || 'Không thể mở khóa trải bài lúc này.');
      }

      const mergedAuth: ConsumerAuthState = {
        ...authState,
        quota: unlockRes.quota ?? authState.quota,
      };
      onUnlocked(mergedAuth, unlockRes.reading);
      onNotify(
        'Đã mở khóa toàn bộ trải bài miễn phí (không trừ quota gói Free). Bạn hiện có 150 điểm/5 giờ & 200 điểm/tuần.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Đăng nhập không thành công.';
      setErrorMsg(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="arcana-welcome-preview" data-testid="welcome-preview-card">
      {/* Safety notices are NEVER hidden, trimmed, or blurred (§8) */}
      {preview.safetyNoticeVi && (
        <div className="arcana-welcome-safety" role="alert">
          <AlertTriangle size={16} />
          <span>{preview.safetyNoticeVi}</span>
        </div>
      )}

      {preview.stagingNoticeVi && (
        <div className="arcana-staging-notice" role="note">
          <ShieldCheck size={15} />
          <span>{preview.stagingNoticeVi}</span>
        </div>
      )}

      <div className="arcana-welcome-head">
        <span className="arcana-eyebrow">
          <Sparkles size={12} /> XEM TRƯỚC TRẢI BÀI MIỄN PHÍ
        </span>
        <h3>{preview.title}</h3>
      </div>

      {/* Drawn cards summary */}
      <div className="arcana-welcome-cards">
        {preview.cards.map((c, idx) => (
          <div key={`${c.cardId}-${idx}`} className="arcana-welcome-card-pill">
            <span>{c.positionLabel}</span>
            <strong>
              {c.cardNameVi} ({c.orientation === 'reversed' ? 'Ngược' : 'Xuôi'})
            </strong>
          </div>
        ))}
      </div>

      {/* Overview & 2-3 real value preview points */}
      <p className="arcana-welcome-overview">{preview.overview}</p>

      <ul className="arcana-welcome-points">
        {preview.previewPoints.map((pt, idx) => (
          <li key={idx}>{pt}</li>
        ))}
      </ul>

      {/* Locked placeholder zone: pure visual skeleton bars (ZERO locked real text in DOM!) */}
      <div className="arcana-locked-region" aria-label="Phần phân tích chuyên sâu đang chờ mở khóa">
        <div className="arcana-locked-skeleton" aria-hidden="true">
          <div className="skel-line w-60" />
          <div className="skel-line w-95" />
          <div className="skel-line w-85" />
          <div className="skel-line w-70" />
          <div className="skel-card-box">
            <div className="skel-line w-45" />
            <div className="skel-line w-90" />
          </div>
        </div>
        <div className="arcana-locked-fade" />

        {/* LoginUnlockCard (§8) */}
        <div className="arcana-unlock-card" data-testid="login-unlock-card">
          <div className="arcana-unlock-icon">
            <LockKeyhole size={20} />
          </div>
          <h4>Trải bài của bạn đã sẵn sàng</h4>
          <p className="arcana-unlock-sub">
            Đăng nhập miễn phí để khám phá toàn bộ lời giải (
            {preview.lockedSectionCount} phần phân tích chi tiết, {preview.lockedCardBreakdownCount}{' '}
            lá bài và {preview.lockedGoldenInsightCount} Golden Insight).
          </p>

          <button
            type="button"
            className="gold arcana-google-btn"
            onClick={handleGoogleClick}
            disabled={busy}
          >
            <span>Tiếp tục với Google</span>
          </button>

          {googleHint && <p className="arcana-muted-note">{googleHint}</p>}

          <div className="arcana-unlock-divider">
            <button
              type="button"
              className="arcana-link-btn"
              onClick={() => setShowEmailForm((v) => !v)}
            >
              <Mail size={14} />
              <span>{showEmailForm ? 'Đăng nhập / Tạo tài khoản bằng Email' : 'Dùng Email miễn phí'}</span>
            </button>
          </div>

          {showEmailForm && (
            <form className="arcana-auth-form arcana-unlock-form" onSubmit={handleEmailSubmit}>
              <div className="arcana-auth-tabs">
                <button
                  type="button"
                  className={authTab === 'register' ? 'gold' : ''}
                  onClick={() => setAuthTab('register')}
                >
                  Tạo tài khoản mới
                </button>
                <button
                  type="button"
                  className={authTab === 'login' ? 'gold' : ''}
                  onClick={() => setAuthTab('login')}
                >
                  Đã có tài khoản
                </button>
              </div>

              {authTab === 'register' && (
                <label>
                  <span>Tên hiển thị</span>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ví dụ: Minh Anh"
                    maxLength={64}
                  />
                </label>
              )}

              <label>
                <span>Email</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ban@example.com"
                  autoComplete="email"
                />
              </label>

              <label>
                <span>Mật khẩu (tối thiểu 8 ký tự)</span>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete={authTab === 'login' ? 'current-password' : 'new-password'}
                />
              </label>

              {errorMsg && (
                <p className="arcana-inline-error" role="alert">
                  {errorMsg}
                </p>
              )}

              <button type="submit" className="gold" disabled={busy}>
                {busy
                  ? 'Đang mở khóa trải bài…'
                  : authTab === 'register'
                    ? 'Đăng ký miễn phí & Mở khóa toàn bộ'
                    : 'Đăng nhập & Mở khóa toàn bộ'}
              </button>
            </form>
          )}

          <p className="arcana-unlock-free-note">
            Miễn phí 100% · Không cần thanh toán · Không trừ quota gói Free
          </p>

          <button
            type="button"
            className="arcana-offline-alt-btn"
            onClick={onSwitchOffline}
            disabled={busy}
          >
            <WifiOff size={14} />
            <span>Hoặc đọc ngay bằng chế độ Offline miễn phí</span>
          </button>
        </div>
      </div>
    </div>
  );
}
