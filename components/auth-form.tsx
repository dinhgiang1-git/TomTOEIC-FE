'use client';

import Script from 'next/script';
import Image from 'next/image';
import { LockKeyhole, Mail, UserRound } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { auth } from '../lib/auth';
import { useProgress } from './progress-provider';
import { usePreferences } from './preferences-provider';
import { GoogleMark } from './google-mark';

type GoogleApi = { accounts: { id: {
  initialize: (options: { client_id: string; callback: (response: { credential: string }) => void }) => void;
  renderButton: (element: HTMLElement, options: { theme: string; size: string; text: string; shape: string; logo_alignment: string; width: number; locale: string; click_listener: () => void }) => void;
} } };

export function AuthForm({ onSuccess }: { onSuccess: () => void }) {
  const { ready } = useProgress();
  const { t, preferences } = usePreferences();
  const id = useId();
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  const [googleReady, setGoogleReady] = useState(false);
  const [googleClientId, setGoogleClientId] = useState('');
  const [providersLoading, setProvidersLoading] = useState(true);
  const [providersError, setProvidersError] = useState(false);
  const [googleError, setGoogleError] = useState(false);
  const [googlePressed, setGooglePressed] = useState(false);
  const googleButton = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    auth.providers().then(providers => {
      if (active) setGoogleClientId(providers.googleEnabled ? providers.googleClientId : '');
    }).catch(() => { if (active) setProvidersError(true); })
      .finally(() => { if (active) setProvidersLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!googleReady || !ready || !googleButton.current) return;
    const google = (window as Window & { google?: GoogleApi }).google;
    if (!google) return;
    let active = true;
    let pressTimer: ReturnType<typeof setTimeout> | undefined;
    const pressGoogle = () => {
      if (!active) return;
      setGooglePressed(true);
      clearTimeout(pressTimer);
      pressTimer = setTimeout(() => { if (active) setGooglePressed(false); }, 160);
    };
    google.accounts.id.initialize({ client_id: googleClientId, callback: async ({ credential }) => {
      if (!active) return;
      setSending(true); setMessage('');
      try { await auth.google(credential); if (active) onSuccess(); }
      catch (error) { if (active) setMessage(error instanceof TypeError ? 'Chưa kết nối được máy chủ. Hãy thử lại.' : error instanceof Error ? error.message : 'Chưa đăng nhập được bằng Google.'); }
      finally { if (active) setSending(false); }
    } });
    const element = googleButton.current;
    let renderedWidth = 0;
    const render = () => {
      const width = Math.min(400, Math.floor(element.clientWidth));
      if (!width || width === renderedWidth) return;
      renderedWidth = width;
      element.replaceChildren();
      google.accounts.id.renderButton(element, { theme: 'outline', size: 'large', text: 'signin_with', shape: 'rectangular', logo_alignment: 'center', width, locale: preferences.language === 'zh' ? 'zh-CN' : preferences.language, click_listener: pressGoogle });
    };
    render();
    const observer = new ResizeObserver(render);
    observer.observe(element);
    return () => { active = false; clearTimeout(pressTimer); observer.disconnect(); };
  }, [googleReady, ready, googleClientId, onSuccess, preferences.language]);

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
    <div className="auth-illustration">
      <Image src="/brand/tom-toeic-avatar-stylized.webp" alt="Logo TomTOEIC" width={64} height={64} unoptimized />
    </div>
    <header className="auth-heading">
      <h2 id="auth-modal-title">{register ? t.register : t.login}</h2>
      <p id="auth-modal-description">{register ? t.registerWelcome : t.loginWelcome}</p>
    </header>
    <div className="auth-social">
      {googleClientId && !googleError ? <>
        <Script src="https://accounts.google.com/gsi/client" onReady={() => setGoogleReady(true)} onError={() => setGoogleError(true)} />
        <div className="auth-google-live auth-press" aria-label={t.googleLogin} data-pressed={googlePressed} inert={sending || !ready || !googleReady}>
          <div className="auth-google-sdk" ref={googleButton} />
          <div className="auth-google-face" aria-hidden="true"><GoogleMark /><span>{t.googleLogin}</span></div>
        </div>
        {!googleReady && <p className="auth-hint" role="status">Đang tải đăng nhập Google…</p>}
      </> : <>
        <button className="auth-google auth-press" type="button" disabled aria-describedby={`${id}-google-note`}>
          <GoogleMark />{t.googleLogin}
        </button>
        <p className="auth-hint" id={`${id}-google-note`} role="status">{providersLoading ? 'Đang kiểm tra đăng nhập Google…' : providersError ? 'Chưa kết nối được máy chủ. Hãy thử lại sau.' : googleError ? 'Chưa tải được Google. Bạn có thể đăng nhập bằng email.' : 'Đăng nhập Google hiện chưa khả dụng.'}</p>
      </>}
    </div>
    <div className="auth-divider"><span>{t.or}</span></div>
    <form className="auth-modal-form" onSubmit={submit} aria-busy={sending}>
      <fieldset disabled={sending || !ready}>
        {register && <label className="auth-field" htmlFor={`${id}-name`}>
          <UserRound size={20} aria-hidden="true" /><span className="sr-only">{t.name}</span>
          <input id={`${id}-name`} required maxLength={100} autoComplete="name" placeholder={t.name} value={name} onChange={e => setName(e.target.value)} />
        </label>}
        <label className="auth-field" htmlFor={`${id}-email`}>
          <Mail size={20} aria-hidden="true" /><span className="sr-only">{t.email}</span>
          <input id={`${id}-email`} required type="email" maxLength={254} autoComplete="email" placeholder={t.email} value={email} onChange={e => setEmail(e.target.value)} />
        </label>
        <label className="auth-field" htmlFor={`${id}-password`}>
          <LockKeyhole size={20} aria-hidden="true" /><span className="sr-only">{t.password}</span>
          <input id={`${id}-password`} required type="password" minLength={register ? 8 : 1} maxLength={72} autoComplete={register ? 'new-password' : 'current-password'} placeholder={t.password} value={password} onChange={e => setPassword(e.target.value)} aria-describedby={register ? `${id}-password-note` : undefined} />
        </label>
        {register && <p className="auth-hint" id={`${id}-password-note`}>Mật khẩu từ 8 ký tự, tối đa 72 byte UTF-8.</p>}
        <button className="auth-submit auth-press" type="submit">{sending ? t.processing : !ready ? t.loading : register ? t.register : t.login}</button>
      </fieldset>
      {message && <p className="auth-error" role="alert">{message}</p>}
    </form>
    <p className="auth-switch">{register ? t.alreadyAccount : t.firstVisit}{' '}
      <button className="auth-press" type="button" disabled={sending} onClick={() => { setRegister(!register); setPassword(''); setMessage(''); }}>{register ? t.login : t.register}</button>
    </p>
  </div>;
}
