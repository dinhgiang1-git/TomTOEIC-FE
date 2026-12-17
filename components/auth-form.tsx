'use client';

import Script from 'next/script';
import Image from 'next/image';
import { LockKeyhole, Mail, UserRound } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { auth } from '../lib/auth';
import { authErrorKey, type InterfaceKey } from '../lib/interface-copy';
import { GoogleMark } from './google-mark';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';

type GoogleApi = {
  accounts: {
    id: {
      initialize: (options: {
        client_id: string;
        callback: (response: { credential: string }) => void;
      }) => void;
      renderButton: (
        element: HTMLElement,
        options: {
          theme: string;
          size: string;
          text: string;
          shape: string;
          logo_alignment: string;
          width: number;
          locale: string;
          click_listener: () => void;
        }
      ) => void;
    };
  };
};

export function AuthForm({ onSuccess }: { onSuccess: () => void }) {
  const { ready } = useProgress();
  const { t, ui, preferences } = usePreferences();
  const id = useId();
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<InterfaceKey | null>(null);
  const [googleReady, setGoogleReady] = useState(false);
  const [googleClientId, setGoogleClientId] = useState('');
  const [providersLoading, setProvidersLoading] = useState(true);
  const [providersError, setProvidersError] = useState(false);
  const [googleError, setGoogleError] = useState(false);
  const [googlePressed, setGooglePressed] = useState(false);
  const googleButton = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    auth
      .providers()
      .then(providers => {
        if (active) setGoogleClientId(providers.googleEnabled ? providers.googleClientId : '');
      })
      .catch(() => {
        if (active) setProvidersError(true);
      })
      .finally(() => {
        if (active) setProvidersLoading(false);
      });
    return () => {
      active = false;
    };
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
      pressTimer = setTimeout(() => {
        if (active) setGooglePressed(false);
      }, 160);
    };
    google.accounts.id.initialize({
      client_id: googleClientId,
      callback: async ({ credential }) => {
        if (!active) return;
        setSending(true);
        setMessage(null);
        try {
          await auth.google(credential);
          if (active) onSuccess();
        } catch (error) {
          if (active) setMessage(authErrorKey(error, 'googleFailure'));
        } finally {
          if (active) setSending(false);
        }
      },
    });
    const element = googleButton.current;
    let renderedWidth = 0;
    const render = () => {
      const width = Math.min(400, Math.floor(element.clientWidth));
      if (!width || width === renderedWidth) return;
      renderedWidth = width;
      element.replaceChildren();
      google.accounts.id.renderButton(element, {
        theme: 'outline',
        size: 'large',
        text: 'signin_with',
        shape: 'rectangular',
        logo_alignment: 'center',
        width,
        locale: preferences.language,
        click_listener: pressGoogle,
      });
    };
    render();
    const observer = new ResizeObserver(render);
    observer.observe(element);
    return () => {
      active = false;
      clearTimeout(pressTimer);
      observer.disconnect();
    };
  }, [googleReady, ready, googleClientId, onSuccess, preferences.language]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || sending) return;
    setSending(true);
    setMessage(null);
    try {
      if (register) await auth.register(email.trim(), password, name.trim());
      else await auth.login(email.trim(), password);
      onSuccess();
    } catch (error) {
      setMessage(authErrorKey(error, register ? 'registrationFailure' : 'loginFailure'));
    } finally {
      setSending(false);
    }
  }

  const authFieldClass =
    'flex min-h-[2.8rem] items-center gap-3 rounded-control border-2 border-[#19354a] px-3 text-[#536e82] focus-within:outline-2 focus-within:outline-[#376c93] focus-within:outline-offset-[3px]';
  const authInputClass =
    'min-h-[2.6rem] w-full min-w-0 border-0 bg-transparent py-[0.45rem] font-inherit text-[#19354a] placeholder:text-[#748594] placeholder:opacity-100 !outline-none';

  return (
    <div>
      <div className="mt-0.5 mb-2.5 flex justify-center max-[480px]:mb-[0.65rem]">
        <Image
          src="/brand/tom-toeic-avatar-stylized.webp"
          alt="Logo TomTOEIC"
          width={64}
          height={64}
          unoptimized
          className="block h-16 w-16 object-contain max-[480px]:h-14 max-[480px]:w-14"
        />
      </div>
      <header>
        <h2 id="auth-modal-title" className="m-0 text-[1.4rem] font-bold leading-[1.2]">
          {register ? t.register : t.login}
        </h2>
        <p id="auth-modal-description" className="mt-1.5 mb-3.5 text-[#536e82]">
          {register ? t.registerWelcome : t.loginWelcome}
        </p>
      </header>

      <div>
        {googleClientId && !googleError ? (
          <>
            <Script
              src="https://accounts.google.com/gsi/client"
              onReady={() => setGoogleReady(true)}
              onError={() => setGoogleError(true)}
            />
            <div
              className="press-effect sketch-surface relative isolate flex min-h-[2.8rem] w-full justify-center rounded-control border-2 border-[#19354a] bg-[#fcf8e9] shadow-[2px_2px_0_var(--nh-shadow-color)] hover:bg-[#f1eddf] focus-within:outline-2 focus-within:outline-[#376c93] focus-within:outline-offset-[3px] [[inert]]:opacity-65"
              aria-label={t.googleLogin}
              data-pressed={googlePressed}
              inert={sending || !ready || !googleReady}
            >
              <div className="w-full" ref={googleButton} />
              {/* Decorative face only; Google SDK owns the underlying interactive target. */}
              <div
                className="pointer-events-none absolute inset-0 z-[1] flex items-center justify-center gap-[0.7rem] rounded-[inherit] bg-[inherit] px-[0.7rem] py-[0.45rem] text-center font-ui text-base font-semibold leading-[1.3] text-[#19354a]"
                aria-hidden="true"
              >
                <GoogleMark />
                <span>{t.googleLogin}</span>
              </div>
            </div>
            {!googleReady && (
              <p className="mt-[0.65rem] mb-0 text-center text-ui text-[#536e82]" role="status">
                {ui('googleLoading')}
              </p>
            )}
          </>
        ) : (
          <>
            <button
              className="press-effect flex min-h-[2.8rem] w-full items-center justify-center gap-[0.7rem] rounded-control border-2 border-[#19354a] bg-transparent font-inherit text-[#19354a] shadow-[2px_2px_0_var(--nh-shadow-color)]"
              type="button"
              disabled
              aria-describedby={`${id}-google-note`}
            >
              <GoogleMark />
              {t.googleLogin}
            </button>
            <p
              className="mt-[0.65rem] mb-0 text-center text-ui text-[#536e82]"
              id={`${id}-google-note`}
              role="status"
            >
              {providersLoading
                ? ui('googleChecking')
                : providersError
                  ? ui('googleServer')
                  : googleError
                    ? ui('googleScript')
                    : ui('googleUnavailable')}
            </p>
          </>
        )}
      </div>

      <div className="mt-4 mb-[0.85rem] flex items-center gap-3 font-bold text-[#536e82] before:h-[2px] before:flex-1 before:bg-[#19354a] after:h-[2px] after:flex-1 after:bg-[#19354a]">
        <span>{t.or}</span>
      </div>

      <form onSubmit={submit} aria-busy={sending}>
        <fieldset
          disabled={sending || !ready}
          className="m-0 grid min-w-0 gap-[0.7rem] border-0 p-0 disabled:opacity-65"
        >
          {register && (
            <label className={authFieldClass} htmlFor={`${id}-name`}>
              <UserRound size={20} aria-hidden="true" className="flex-none" />
              <span className="sr-only">{t.name}</span>
              <input
                id={`${id}-name`}
                required
                maxLength={100}
                autoComplete="name"
                placeholder={t.name}
                value={name}
                onChange={e => setName(e.target.value)}
                className={authInputClass}
              />
            </label>
          )}
          <label className={authFieldClass} htmlFor={`${id}-email`}>
            <Mail size={20} aria-hidden="true" className="flex-none" />
            <span className="sr-only">{t.email}</span>
            <input
              id={`${id}-email`}
              required
              type="email"
              maxLength={254}
              autoComplete="email"
              placeholder={t.email}
              value={email}
              onChange={e => setEmail(e.target.value)}
              className={authInputClass}
            />
          </label>
          <label className={authFieldClass} htmlFor={`${id}-password`}>
            <LockKeyhole size={20} aria-hidden="true" className="flex-none" />
            <span className="sr-only">{t.password}</span>
            <input
              id={`${id}-password`}
              required
              type="password"
              minLength={register ? 4 : 1}
              maxLength={72}
              autoComplete={register ? 'new-password' : 'current-password'}
              placeholder={t.password}
              value={password}
              onChange={e => setPassword(e.target.value)}
              aria-describedby={register ? `${id}-password-note` : undefined}
              className={authInputClass}
            />
          </label>
          {register && (
            <p className="-mt-0.5 mb-0 text-left text-ui text-[#536e82]" id={`${id}-password-note`}>
              {ui('registerPasswordHint')}
            </p>
          )}
          <button
            className="press-effect sketch-surface min-h-[2.85rem] w-full rounded-control border-2 border-[#19354a] bg-[#19354a] px-4 py-[0.55rem] font-inherit !font-bold text-[#fcf8e9] shadow-[2px_2px_0_var(--nh-shadow-color)] hover:not-disabled:bg-[#294d66] focus-visible:outline-[#376c93]"
            type="submit"
          >
            {sending ? t.processing : !ready ? t.loading : register ? t.register : t.login}
          </button>
        </fieldset>
        {message && (
          <p
            className="mt-[0.9rem] mb-0 rounded border border-[#a03c33] bg-[#fff0e9] p-[0.7rem] text-ui text-[#8b3029]"
            role="alert"
          >
            {ui(message)}
          </p>
        )}
      </form>

      <p className="mt-[0.95rem] mb-0 text-center text-[#536e82]">
        {register ? t.alreadyAccount : t.firstVisit}{' '}
        <button
          className="press-effect inline-block border-0 bg-transparent p-0 font-inherit font-bold text-[#19354a] underline underline-offset-[0.2em] enabled:hover:text-[#376c93]"
          type="button"
          disabled={sending}
          onClick={() => {
            setRegister(!register);
            setPassword('');
            setMessage(null);
          }}
        >
          {register ? t.login : t.register}
        </button>
      </p>
    </div>
  );
}
