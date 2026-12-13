import React, { useState } from 'react';
import {
  AlertTriangle,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import {
  unlockWelcomeReading,
  type ConsumerAuthState,
  type ConsumerPublicConfig,
  type WelcomeUnlockApiResponse,
} from '../lib/commercialClient';
import type { WelcomePreviewPayload } from '../shared/usageEconomy';
import { GoogleSignInButton } from './GoogleSignInButton';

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
 * Server-Trimmed Welcome Reading Preview + Google One-Tap LoginUnlockCard (§4, §8 & §9).
 *
 * Security Invariants:
 * - Renders ONLY the server-approved preview (cards, title, overview, 2–3 points, unmasked safety).
 * - Locked region uses pure visual skeleton bars — ZERO CSS-blurred locked full text in DOM.
 * - Single-tap Google sign-in unlocks the server-cached full reading immediately in-place with
 *   ZERO extra DeepSeek API calls, ZERO Free quota deduction, and zero password/email forms.
 */
export function WelcomePreviewCard({
  preview,
  publicConfig,
  onUnlocked,
  onSwitchOffline,
  onNotify,
}: WelcomePreviewCardProps) {
  const [unlocking, setUnlocking] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleGoogleAuthenticated(authState: ConsumerAuthState) {
    if (!authState.csrfToken) {
      setErrorMsg('Không thể khởi tạo phiên xác thực. Vui lòng thử lại.');
      return;
    }
    setErrorMsg('');
    setUnlocking(true);
    try {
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
      const msg = err instanceof Error ? err.message : 'Không thể mở khóa trải bài.';
      setErrorMsg(msg);
      onNotify(msg);
    } finally {
      setUnlocking(false);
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

        {/* One-Tap Google LoginUnlockCard (§4) */}
        <div className="arcana-unlock-card" data-testid="login-unlock-card">
          <div className="arcana-unlock-icon" aria-hidden="true">
            <LockKeyhole size={20} />
          </div>
          <h4>✦ Trải bài của bạn đã sẵn sàng</h4>
          <p className="arcana-unlock-sub">
            Đăng nhập miễn phí để đọc toàn bộ lời giải.
          </p>
          <p className="arcana-unlock-depth-pill">
            Bao gồm {preview.lockedSectionCount} phần phân tích chi tiết ·{' '}
            {preview.lockedCardBreakdownCount} lá bài · {preview.lockedGoldenInsightCount} Golden
            Insight
          </p>

          <GoogleSignInButton
            publicConfig={publicConfig}
            enableOneTap
            label={unlocking ? 'Đang mở khóa trải bài…' : 'Tiếp tục với Google'}
            disabled={unlocking}
            onAuthenticated={handleGoogleAuthenticated}
            onError={(msg) => setErrorMsg(msg)}
          />

          {errorMsg && (
            <p className="arcana-inline-error" role="alert">
              {errorMsg}
            </p>
          )}

          <p className="arcana-unlock-free-note">
            Không cần mật khẩu. Không cần xác minh email với ARCANA. Không cần thanh toán.
          </p>

          <button
            type="button"
            className="arcana-offline-alt-btn"
            onClick={onSwitchOffline}
            disabled={unlocking}
          >
            <WifiOff size={14} />
            <span>Hoặc đọc ngay bằng chế độ Offline miễn phí</span>
          </button>
        </div>
      </div>
    </div>
  );
}
