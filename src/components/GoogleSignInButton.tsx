import React, { useEffect, useRef, useState } from 'react';
import {
  loginWithStagingMockGoogle,
  verifyGoogleIdToken,
  type ConsumerAuthState,
  type ConsumerPublicConfig,
} from '../lib/commercialClient';
import {
  cancelGoogleOneTap,
  initializeGoogleIdentity,
  renderOfficialGoogleButton,
} from '../lib/googleIdentity';

interface GoogleSignInButtonProps {
  publicConfig: ConsumerPublicConfig | null;
  enableOneTap?: boolean;
  label?: string;
  disabled?: boolean;
  onAuthenticated: (
    auth: ConsumerAuthState & { isNewUser?: boolean; stagingMock?: boolean }
  ) => Promise<void> | void;
  onError?: (msg: string) => void;
}

function GoogleMark() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      aria-hidden="true"
      className="arcana-google-mark"
    >
      <path
        fill="#4285F4"
        d="M17.64 9.205c0-.639-.057-1.252-.164-1.841H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z"
      />
    </svg>
  );
}

/**
 * Official Google Identity Services One-Tap & Continue with Google Button (§2 & §5).
 *
 * - Live mode (`GOOGLE_CLIENT_ID` configured): renders official Google Identity button &
 *   triggers One Tap when `enableOneTap` is enabled.
 * - Staging mock mode (`ARCANA_GOOGLE_MOCK_STAGING=true` & no client ID): executes the exact
 *   same server-side `google_sub` + 30-day HttpOnly session pipeline with 1 click for QA.
 * - Unconfigured production mode: displays honest setup notice — NEVER falls back to
 *   unverified email/password signup.
 */
export function GoogleSignInButton({
  publicConfig,
  enableOneTap = false,
  label = 'Tiếp tục với Google',
  disabled = false,
  onAuthenticated,
  onError,
}: GoogleSignInButtonProps) {
  const officialBtnRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [gisFailed, setGisFailed] = useState(false);
  const [inlineMsg, setInlineMsg] = useState('');

  const googleCfg = publicConfig?.googleAuth;
  const isLiveGoogle = Boolean(googleCfg?.configured && googleCfg.clientId);
  const isStagingMock = Boolean(!isLiveGoogle && googleCfg?.stagingMockEnabled);

  useEffect(() => {
    if (!isLiveGoogle || !googleCfg?.clientId) return;
    let active = true;

    const handleCredential = async (credential: string) => {
      if (!active) return;
      setBusy(true);
      setInlineMsg('');
      try {
        const authState = await verifyGoogleIdToken(credential);
        await onAuthenticated(authState);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Xác thực Google không thành công. Vui lòng thử lại.';
        setInlineMsg(msg);
        onError?.(msg);
      } finally {
        if (active) setBusy(false);
      }
    };

    initializeGoogleIdentity({
      clientId: googleCfg.clientId,
      onCredential: handleCredential,
      triggerOneTap: enableOneTap,
    }).then((ok) => {
      if (!active) return;
      if (!ok || !officialBtnRef.current) {
        setGisFailed(true);
        return;
      }
      const rendered = renderOfficialGoogleButton(officialBtnRef.current, {
        width: Math.min(320, Math.max(240, officialBtnRef.current.clientWidth || 300)),
      });
      if (!rendered) {
        setGisFailed(true);
      }
    });

    return () => {
      active = false;
      cancelGoogleOneTap();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLiveGoogle, googleCfg?.clientId, enableOneTap]);

  async function handleFallbackClick() {
    if (busy || disabled) return;
    setInlineMsg('');

    if (isStagingMock) {
      setBusy(true);
      try {
        const authState = await loginWithStagingMockGoogle();
        await onAuthenticated(authState);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Không thể hoàn tất đăng nhập Google (Staging).';
        setInlineMsg(msg);
        onError?.(msg);
      } finally {
        setBusy(false);
      }
      return;
    }

    if (isLiveGoogle && gisFailed) {
      const msg =
        'Trình duyệt đang chặn script Google Identity Services. Vui lòng tắt trình chặn script cho accounts.google.com rồi thử lại.';
      setInlineMsg(msg);
      onError?.(msg);
      return;
    }

    const msg =
      'Đăng nhập Google đang chờ quản trị viên cấu hình GOOGLE_CLIENT_ID trên máy chủ.';
    setInlineMsg(msg);
    onError?.(msg);
  }

  return (
    <div className="arcana-google-auth-wrap" data-testid="google-signin-container">
      {isLiveGoogle && !gisFailed ? (
        <div
          className={`arcana-gis-button-slot ${busy ? 'is-busy' : ''}`}
          ref={officialBtnRef}
          aria-busy={busy}
        />
      ) : (
        <button
          type="button"
          className="arcana-google-cta"
          data-testid="google-signin-btn"
          disabled={disabled || busy}
          onClick={handleFallbackClick}
        >
          <GoogleMark />
          <span>{busy ? 'Đang xác thực với Google…' : label}</span>
        </button>
      )}

      {isStagingMock && (
        <span className="arcana-staging-pill" data-testid="google-staging-pill">
          Chế độ kiểm thử Staging · Không cần mật khẩu
        </span>
      )}

      {inlineMsg && (
        <p className="arcana-inline-error" role="alert">
          {inlineMsg}
        </p>
      )}
    </div>
  );
}
