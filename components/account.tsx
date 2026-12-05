'use client';

import Image from 'next/image';
import { LockKeyhole, UserRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { auth } from '../lib/auth';
import { authErrorKey, type InterfaceKey } from '../lib/interface-copy';
import { useProgress } from './progress-provider';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';

export function Account() {
  const { t, ui } = usePreferences();
  const { user, ready } = useProgress();
  const showLogin = useAuthModal();
  const [sending, setSending] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<InterfaceKey | null>(null);
  const [passwordError, setPasswordError] = useState(false);
  const [failedAvatar, setFailedAvatar] = useState<string | null>(null);

  async function setPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const password = String(data.get('password') || '');
    setPasswordError(true);
    if (password !== data.get('confirmPassword')) { setPasswordMessage('passwordMismatch'); return; }
    if (new TextEncoder().encode(password).length > 72) { setPasswordMessage('passwordLimit'); return; }
    setSending(true); setPasswordMessage(null);
    try {
      await auth.setPassword(password, String(data.get('currentPassword') || ''));
      form.reset(); setPasswordError(false); setPasswordMessage('passwordSaved');
    } catch (error) { setPasswordMessage(authErrorKey(error, 'passwordSaveError')); }
    finally { setSending(false); }
  }

  if (!ready) return <p role="status">{t.loading}</p>;
  if (!user) return <section className="empty-state account-panel">
    <h2>{ui('accountGreeting')}</h2>
    <p>{ui('accountIntro')}</p>
    <button className="button nav-account" type="button" onClick={showLogin}>{ui('signInOrRegister')}</button>
  </section>;

  const avatar = user.avatarUrl && user.avatarUrl !== failedAvatar ? user.avatarUrl : '/brand/tom-toeic-avatar-stylized.webp';
  return <div className="account-sections">
    <section className="account-card" aria-labelledby="account-identity-title">
      <h2 id="account-identity-title"><UserRound size={19} aria-hidden="true" />{t.account}</h2>
      <div className="account-profile">
        <Image className="account-avatar" src={avatar} alt="" width={72} height={72} unoptimized referrerPolicy="no-referrer" onError={() => setFailedAvatar(avatar)} />
        <div><h3>{user.displayName}</h3><p>{user.email}</p></div>
      </div>
    </section>
    <section className="account-card" aria-labelledby="account-password-title">
      <h2 id="account-password-title"><LockKeyhole size={19} aria-hidden="true" />{ui('setPassword')}</h2>
      <p>{ui('passwordIntro')}</p>
      <form className="account-password-form" onSubmit={setPassword}>
        <fieldset disabled={sending}>
          <label className="sr-only" htmlFor="current-password">{ui('currentPassword')}</label>
          <input id="current-password" name="currentPassword" type="password" autoComplete="current-password" maxLength={72} placeholder={ui('currentPassword')} />
          <label className="sr-only" htmlFor="new-password">{ui('newPassword')}</label>
          <input id="new-password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} placeholder={ui('newPassword')} />
          <label className="sr-only" htmlFor="confirm-password">{ui('confirmPassword')}</label>
          <input id="confirm-password" name="confirmPassword" type="password" autoComplete="new-password" required minLength={8} maxLength={72} placeholder={ui('confirmPassword')} />
          <button type="submit" className="button account-action">{sending ? ui('saving') : ui('setPassword')}</button>
        </fieldset>
        {passwordMessage && <p className={passwordError ? 'account-error' : 'account-success'} role={passwordError ? 'alert' : 'status'}>{ui(passwordMessage)}</p>}
      </form>
    </section>
  </div>;
}
