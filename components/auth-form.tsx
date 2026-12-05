'use client';

import Script from 'next/script';
import { Lightbulb, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { auth, googleClientId } from '../lib/auth';
import { useProgress } from './progress-provider';

type GoogleApi = { accounts: { id: {
  initialize: (options: { client_id: string; callback: (response: { credential: string }) => void }) => void;
  renderButton: (element: HTMLElement, options: { theme: string; size: string; text: string; width: number; locale: string }) => void;
} } };

export function AuthForm({ onSuccess }: { onSuccess: () => void }) {
  const { ready } = useProgress();
  const id = useId();
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  const [googleReady, setGoogleReady] = useState(false);
  const [googleError, setGoogleError] = useState(false);
  const googleButton = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!googleReady || !ready || !googleButton.current) return;
    const google = (window as Window & { google?: GoogleApi }).google;
    if (!google) return;
    let active = true;
    google.accounts.id.initialize({ client_id: googleClientId, callback: async ({ credential }) => {
      if (!active) return;
      setSending(true); setMessage('');
      try { await auth.google(credential); if (active) onSuccess(); }
      catch (error) { if (active) setMessage(error instanceof TypeError ? 'Chưa kết nối được máy chủ. Hãy thử lại.' : error instanceof Error ? error.message : 'Chưa đăng nhập được bằng Google.'); }
      finally { if (active) setSending(false); }
    } });
    const element = googleButton.current;
    const render = () => {
      element.replaceChildren();
      google.accounts.id.renderButton(element, { theme: 'outline', size: 'large', text: 'signin_with', width: Math.min(400, element.clientWidth), locale: 'vi' });
    };
    render();
    const observer = new ResizeObserver(render);
    observer.observe(element);
    return () => { active = false; observer.disconnect(); };
  }, [googleReady, ready, onSuccess]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || sending) return;
    setSending(true); setMessage('');
    try {
      if (register) await auth.register(email.trim(), password, name.trim());
      else await auth.login(email.trim(), password);
      onSuccess();
    } catch (error) {
      setMessage(error instanceof TypeError ? 'Chưa kết nối được máy chủ. Hãy thử lại.' : error instanceof Error ? error.message : 'Chưa đăng nhập được. Hãy thử lại.');
    } finally { setSending(false); }
  }

  return <div className="auth-content">
    <div className="auth-illustration" aria-hidden="true"><Lightbulb size={94} strokeWidth={1.5} /></div>
    <header className="auth-heading">
      <h2 id="auth-modal-title">{register ? 'Tạo tài khoản' : 'Đăng nhập'}</h2>
      <p id="auth-modal-description">{register ? 'Bắt đầu hành trình học tiếng Anh cùng TomTOEIC.' : 'Chào mừng bạn quay lại với sổ tay tiếng Anh.'}</p>
    </header>
    <div className="auth-social">
      {googleClientId && !googleError ? <>
        <Script src="https://accounts.google.com/gsi/client" onReady={() => setGoogleReady(true)} onError={() => setGoogleError(true)} />
        <div className="auth-google-live" ref={googleButton} aria-label="Đăng nhập bằng Google" inert={sending || !ready} />
        {!googleReady && <p className="auth-hint" role="status">Đang tải đăng nhập Google…</p>}
      </> : <>
        <button className="auth-google" type="button" disabled aria-describedby={`${id}-google-note`}>
          <span className="auth-google-mark" aria-hidden="true">G</span>Đăng nhập bằng Google
        </button>
        <p className="auth-hint" id={`${id}-google-note`}>{googleError ? 'Chưa tải được Google. Bạn có thể đăng nhập bằng email.' : 'Đăng nhập Google hiện chưa khả dụng.'}</p>
      </>}
    </div>
    <div className="auth-divider"><span>HOẶC</span></div>
    <form className="auth-modal-form" onSubmit={submit} aria-busy={sending}>
      <fieldset disabled={sending || !ready}>
        {register && <label className="auth-field" htmlFor={`${id}-name`}>
          <UserRound size={20} aria-hidden="true" /><span className="sr-only">Tên hiển thị</span>
          <input id={`${id}-name`} required maxLength={100} autoComplete="name" placeholder="Tên hiển thị" value={name} onChange={e => setName(e.target.value)} />
        </label>}
        <label className="auth-field" htmlFor={`${id}-email`}>
          <Mail size={20} aria-hidden="true" /><span className="sr-only">Email</span>
          <input id={`${id}-email`} required type="email" maxLength={254} autoComplete="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
        </label>
        <label className="auth-field" htmlFor={`${id}-password`}>
          <LockKeyhole size={20} aria-hidden="true" /><span className="sr-only">Mật khẩu</span>
          <input id={`${id}-password`} required type="password" minLength={register ? 8 : 1} maxLength={72} autoComplete={register ? 'new-password' : 'current-password'} placeholder="Mật khẩu" value={password} onChange={e => setPassword(e.target.value)} aria-describedby={register ? `${id}-password-note` : undefined} />
        </label>
        {register && <p className="auth-hint" id={`${id}-password-note`}>Mật khẩu từ 8 ký tự, tối đa 72 byte UTF-8.</p>}
        <button className="auth-submit" type="submit">{sending ? 'Đang xử lý…' : !ready ? 'Đang tải tài khoản…' : register ? 'Tạo tài khoản' : 'Đăng nhập'}</button>
      </fieldset>
      {message && <p className="auth-error" role="alert">{message}</p>}
    </form>
    <p className="auth-switch">{register ? 'Bạn đã có tài khoản?' : 'Lần đầu đến với TomTOEIC?'}{' '}
      <button type="button" disabled={sending} onClick={() => { setRegister(!register); setPassword(''); setMessage(''); }}>{register ? 'Đăng nhập' : 'Tạo tài khoản'}</button>
    </p>
    <p className="auth-footnote">Một tài khoản, thêm động lực học mỗi ngày.</p>
  </div>;
}
