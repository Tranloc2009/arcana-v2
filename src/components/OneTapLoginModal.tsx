import React, { useEffect } from 'react';
import { MoonStar, X } from 'lucide-react';
import type { ConsumerAuthState, ConsumerPublicConfig } from '../lib/commercialClient';
import { GoogleSignInButton } from './GoogleSignInButton';
import type { LegalTopicId } from './CommercialPanels';

interface OneTapLoginModalProps {
  open: boolean;
  publicConfig: ConsumerPublicConfig | null;
  onClose: () => void;
  onAuthenticated: (auth: ConsumerAuthState & { isNewUser?: boolean }) => void;
  onOpenLegal: (topic: LegalTopicId) => void;
  onNotify: (msg: string) => void;
}

/**
 * Minimal Luxury Obsidian-Glass Google One-Tap Login Modal (§1 & §5).
 *
 * - Frosted obsidian purple-black backdrop & champagne-gold border.
 * - ARCANA MoonStar emblem + ONE official Google button.
 * - Zero password fields, zero registration forms, zero email verification friction,
 *   zero Developer Lab or technical parameters.
 */
export function OneTapLoginModal({
  open,
  publicConfig,
  onClose,
  onAuthenticated,
  onOpenLegal,
  onNotify,
}: OneTapLoginModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="arcana-onetap-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="arcana-onetap-title"
      data-testid="onetap-login-modal"
      onClick={onClose}
    >
      <div className="arcana-onetap-card" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="arcana-onetap-close"
          aria-label="Đóng cửa sổ đăng nhập"
          onClick={onClose}
        >
          <X size={18} />
        </button>

        <div className="arcana-onetap-brand">
          <div className="arcana-onetap-emblem" aria-hidden="true">
            <MoonStar size={24} strokeWidth={1.6} />
          </div>
          <span className="arcana-onetap-brand-name">THE ARCANA</span>
        </div>

        <h2 id="arcana-onetap-title" className="arcana-onetap-title">
          Tiếp tục hành trình Tarot của bạn
        </h2>

        <p className="arcana-onetap-sub">
          Đăng nhập một chạm để nhận miễn phí <strong>150 điểm AI / 5 giờ</strong> và{' '}
          <strong>200 điểm / tuần</strong>, tự động đồng bộ hạn mức và trải bài trên mọi thiết bị.
        </p>

        <GoogleSignInButton
          publicConfig={publicConfig}
          enableOneTap
          label="Tiếp tục với Google"
          onAuthenticated={(authState) => {
            onAuthenticated(authState);
            onNotify(
              authState.isNewUser
                ? 'Chào mừng đến với THE ARCANA — gói FREE miễn phí (150đ/5h · 200đ/tuần) đã sẵn sàng.'
                : `Chào mừng ${authState.user?.displayName || 'bạn'} quay lại THE ARCANA.`
            );
            onClose();
          }}
          onError={(msg) => onNotify(msg)}
        />

        <p className="arcana-onetap-assurance">
          Không cần mật khẩu. Không cần xác minh email với ARCANA. Không cần thanh toán.
        </p>

        <div className="arcana-onetap-legal">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenLegal('privacy');
            }}
          >
            Chính sách bảo mật
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenLegal('terms');
            }}
          >
            Điều khoản sử dụng
          </button>
        </div>
      </div>
    </div>
  );
}
