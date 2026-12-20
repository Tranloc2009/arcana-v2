import React, { useEffect } from 'react';
import { authenticateEmail } from '../lib/commercialClient';
import { MoonStar, X, Eye, EyeOff } from 'lucide-react';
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


export function OneTapLoginModal({
  open,
  publicConfig,
  onClose,
  onAuthenticated,
  onOpenLegal,
  onNotify,
}: OneTapLoginModalProps) {
  const [signup, setSignup] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [show, setShow] = React.useState(false);
  const [error, setError] = React.useState('');

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password') || '');
    if (signup && password !== form.get('repeat')) {
      setError('Hai mật khẩu chưa khớp.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const next = await authenticateEmail(signup ? 'register' : 'login', String(form.get('email')), password);
      onAuthenticated(next);
      onNotify(signup ? 'Tài khoản của bạn đã sẵn sàng.' : 'Chào mừng bạn quay lại!');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kết nối bị gián đoạn. Hãy thử lại.');
    } finally {
      setBusy(false);
    }
  }
  const field: React.CSSProperties = {
    display: 'block', width: '100%', marginTop: 5, padding: '11px 14px',
    color: '#fff', background: 'rgba(0,0,0,.24)', fontSize: 16,
    border: '1px solid #ffffff40', borderRadius: 12, boxSizing: 'border-box',
  };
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
      <div className="arcana-onetap-card" style={{ maxHeight: '92dvh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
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
          {signup ? 'Tạo tài khoản' : 'Đăng nhập'}
        </h2>
        {publicConfig?.googleAuth?.configured && !busy && (
          <>
            <GoogleSignInButton publicConfig={publicConfig} onAuthenticated={(next) => {
              onAuthenticated(next);
              onClose();
            }} onError={setError} />
            <p className="arcana-onetap-assurance">hoặc dùng email</p>
          </>
        )}
        <form onSubmit={submit} style={{display:'grid', gap:13, textAlign:'left', fontSize:14, color:'#f7ecdf', margin:'16px 0'}}>
          <label>Email
            <input style={field} type="email" name="email" autoComplete="username" required maxLength={120} placeholder="ban@example.com" />
          </label>
          <div style={{position:'relative'}}>
            <label>Mật khẩu
              <input key={String(signup)} style={{...field,paddingRight:48}} name="password" type={show ? 'text' : 'password'}
                autoComplete={signup ? 'new-password' : 'current-password'} required minLength={signup ? 8 : 1}
                maxLength={128} placeholder={signup ? 'Tối thiểu 8 ký tự' : 'Nhập mật khẩu'} />
            </label>
            <button type="button" aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} onClick={() => setShow(!show)}
              style={{position:'absolute',right:0,bottom:0,height:44,width:44,display:'grid',placeItems:'center',color:'inherit'}}>
              {show ? <EyeOff size={18}/> : <Eye size={18}/>}
            </button>
          </div>
          {signup && <label>Nhập lại mật khẩu
            <input style={field} type={show ? 'text' : 'password'} name="repeat" required autoComplete="new-password" maxLength={128} />
          </label>}
          {error && <div role="alert" style={{color:'#ffb9bc'}}>{error}</div>}
          <button type="submit" disabled={busy} style={{borderRadius:24,background:'#ecd09e',color:'#24192a',padding:12,fontWeight:700}}>
            {busy ? 'Đang xử lý…' : signup ? 'Tạo tài khoản' : 'Đăng nhập'}
          </button>
          <button type="button" disabled={busy} style={{color:'#f0d6ae',padding:5}} onClick={() => {
            setSignup(!signup);
            setShow(false);
            setError('');
          }}>{signup ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Tạo tài khoản'}</button>
        </form>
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
