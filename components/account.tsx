'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Crown, LockKeyhole, UserRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { auth } from '../lib/auth';
import { formatBillingDate, tierLabel } from '../lib/billing-api';
import { authErrorKey, type InterfaceKey } from '../lib/interface-copy';
import { cx } from '../lib/ui-variants';
import { useAuthModal } from './auth-modal';
import { useEntitlement } from './use-entitlement';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { LearningSummaryPanel } from './learning-summary';
import { Badge } from './ui/badge';
import { PanelSkeleton, StatsSkeleton } from './ui/loading-skeleton';
import { Button } from './ui/button';
import { EmptyState } from './ui/empty-state';

export function Account() {
  const { t, ui, preferences } = usePreferences();
  const { user, ready } = useProgress();
  const entitlement = useEntitlement(user?.id);
  const en = preferences.language === 'en';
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
    if (password !== data.get('confirmPassword')) {
      setPasswordMessage('passwordMismatch');
      return;
    }
    if (new TextEncoder().encode(password).length > 72) {
      setPasswordMessage('passwordLimit');
      return;
    }
    setSending(true);
    setPasswordMessage(null);
    try {
      await auth.setPassword(password, String(data.get('currentPassword') || ''));
      form.reset();
      setPasswordError(false);
      setPasswordMessage('passwordSaved');
    } catch (error) {
      setPasswordMessage(authErrorKey(error, 'passwordSaveError'));
    } finally {
      setSending(false);
    }
  }

  if (!ready) return <div className="grid gap-5"><PanelSkeleton label={t.loading} /><StatsSkeleton label={t.loading} /></div>;
  if (!user) {
    return (
      <EmptyState
        title={ui('accountGreeting')}
        description={ui('accountIntro')}
        action={
          <Button variant="dark" onClick={showLogin}>
            {ui('signInOrRegister')}
          </Button>
        }
      />
    );
  }

  const avatar =
    user.avatarUrl && user.avatarUrl !== failedAvatar
      ? user.avatarUrl
      : '/brand/tom-toeic-avatar-stylized.webp';

  const cardClass =
    'account-sketch min-w-0 rounded-control border-2 border-[var(--account-edge)] bg-[var(--account-paper)] p-[clamp(1.25rem,2.5vw,2rem)] shadow-[2px_2px_0_var(--account-edge)] max-[600px]:p-[1.1rem]';
  const inputClass =
    'account-sketch account-sketch-focus min-h-12 w-full min-w-0 rounded-[5px] border-[1.5px] border-[var(--account-edge)] bg-transparent px-[0.9rem] py-[0.65rem] font-inherit text-[var(--account-ink)] placeholder:text-[var(--account-muted)] placeholder:opacity-100';

  return (
    <div className="grid gap-[1.15rem]">
      <section className={cardClass} aria-labelledby="account-identity-title">
        <h2
          id="account-identity-title"
          className="m-0 mb-2 flex items-center gap-[0.65rem] font-ui text-base font-bold leading-[1.5] text-[var(--account-muted)]"
        >
          <UserRound size={19} aria-hidden="true" className="flex-none" />
          {t.account}
        </h2>
        <div className="mt-4 flex min-w-0 items-center gap-4">
          <Image
            className="h-16 w-16 flex-none rounded-full border-[1.5px] border-[var(--account-edge)] bg-[#dce9f2] object-cover max-[600px]:h-[54px] max-[600px]:w-[54px]"
            src={avatar}
            alt=""
            width={72}
            height={72}
            unoptimized
            referrerPolicy="no-referrer"
            onError={() => setFailedAvatar(avatar)}
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="m-0 text-[1.3rem] [overflow-wrap:anywhere]">{user.displayName}</h3>
              {entitlement && (
                <Badge tone={entitlement.tier === 'INTENSIVE' ? 'success' : entitlement.tier === 'PRO' ? 'accent' : 'neutral'} size="md">
                  {entitlement.tier !== 'FREE' && <Crown size={14} aria-hidden="true" />}
                  {tierLabel(entitlement.tier, en)}
                </Badge>
              )}
            </div>
            <p className="mt-[0.2rem] mb-0 text-[var(--account-muted)] [overflow-wrap:anywhere]">{user.email}</p>
            {entitlement && (
              <p className="mt-1.5 mb-0 text-caption text-[var(--account-muted)]">
                {entitlement.activeUntil
                  ? (en ? 'Active until ' : 'Hiệu lực đến ') + formatBillingDate(entitlement.activeUntil, en)
                  : (en ? `${entitlement.aiDailyLimit} AI turns/day` : `${entitlement.aiDailyLimit} lượt AI/ngày`)}
                {' · '}
                <Link href="/nang-cap/" className="font-semibold text-link underline underline-offset-4">
                  {entitlement.tier === 'FREE' ? (en ? 'Upgrade' : 'Nâng cấp gói') : (en ? 'Manage plan' : 'Quản lý gói')}
                </Link>
              </p>
            )}
          </div>
        </div>
      </section>

      <LearningSummaryPanel key={user.id} userId={user.id} className={cardClass} />

      <section className={cardClass} aria-labelledby="account-password-title">
        <h2
          id="account-password-title"
          className="m-0 mb-2 flex items-center gap-[0.65rem] font-ui text-base font-bold leading-[1.5] text-[var(--account-muted)]"
        >
          <LockKeyhole size={19} aria-hidden="true" className="flex-none" />
          {ui('setPassword')}
        </h2>
        <p className="mt-0 mb-4 text-[var(--account-muted)]">{ui('passwordIntro')}</p>
        <form onSubmit={setPassword}>
          <fieldset
            disabled={sending}
            className="m-0 grid min-w-0 gap-[0.8rem] border-0 p-0 disabled:opacity-65"
          >
            <label className="sr-only" htmlFor="current-password">
              {ui('currentPassword')}
            </label>
            <input
              id="current-password"
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              maxLength={72}
              placeholder={ui('currentPassword')}
              className={inputClass}
            />
            <label className="sr-only" htmlFor="new-password">
              {ui('newPassword')}
            </label>
            <input
              id="new-password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={72}
              placeholder={ui('newPassword')}
              className={inputClass}
            />
            <label className="sr-only" htmlFor="confirm-password">
              {ui('confirmPassword')}
            </label>
            <input
              id="confirm-password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={72}
              placeholder={ui('confirmPassword')}
              className={inputClass}
            />
            <Button
              type="submit"
              className="account-sketch account-sketch-focus justify-self-start border-[var(--account-edge)] bg-[light-dark(#06354b,#c2dcea)] font-inherit text-[light-dark(#fff9e8,#18303d)] disabled:opacity-65"
            >
              {sending ? ui('saving') : ui('setPassword')}
            </Button>
          </fieldset>
          {passwordMessage && (
            <p
              className={cx(
                'mt-3 mb-0',
                passwordError ? 'text-[light-dark(#b42318,#ffaaa2)]' : 'text-[light-dark(#15643c,#88dcad)]',
              )}
              role={passwordError ? 'alert' : 'status'}
            >
              {ui(passwordMessage)}
            </p>
          )}
        </form>
      </section>
    </div>
  );
}
