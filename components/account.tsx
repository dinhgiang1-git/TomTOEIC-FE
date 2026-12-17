'use client';

import { AccountIcon } from './ui/page-icons';
import { Dialog } from './ui/dialog';
import s from './account.module.css';
import Image from 'next/image';
import Link from 'next/link';
import { LockKeyhole, ArrowUpRight, CalendarDays, Sparkles, RefreshCw } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { auth } from '../lib/auth';
import { formatBillingDate } from '../lib/billing-api';
import { authErrorKey, type InterfaceKey } from '../lib/interface-copy';
import { cx } from '../lib/ui-variants';
import { useAuthModal } from './auth-modal';
import { useEntitlementState } from './use-entitlement';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { LearningSummaryPanel } from './learning-summary';
import { RoleBadge } from './role-badge';
import { MembershipBadge } from './membership-badge';
import { PanelSkeleton, StatsSkeleton } from './ui/loading-skeleton';
import { Button } from './ui/button';
import { EmptyState } from './ui/empty-state';

export function Account() {
  const { t, ui, preferences } = usePreferences();
  const { user, ready } = useProgress();
  const [security, setSecurity] = useState(false);
  const { entitlement, usage, error, retry } = useEntitlementState(user?.id);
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

  if (!ready)
    return (
      <div className="grid gap-5">
        <PanelSkeleton label={t.loading} />
        <StatsSkeleton label={t.loading} />
      </div>
    );
  if (!user) {
    return (
      <>
        <h1 className="mb-5 flex items-center gap-2 text-page">
          <AccountIcon />
          {t.account}
        </h1>
        <EmptyState
          title={ui('accountGreeting')}
          description={ui('accountIntro')}
          action={
            <Button variant="dark" onClick={showLogin}>
              {ui('signInOrRegister')}
            </Button>
          }
        />
      </>
    );
  }

  const avatar =
    user.avatarUrl && user.avatarUrl !== failedAvatar
      ? user.avatarUrl
      : '/brand/tom-toeic-avatar-stylized.webp';

  const expiry = entitlement?.paidThrough ?? entitlement?.activeUntil;
  const credits = usage && usage.policyVersion >= 3 ? usage.credits : undefined;
  const inputClass =
    'min-h-12 w-full min-w-0 rounded-control border border-edge bg-surface-muted px-3 text-ink';

  return (
    <div className={s.account}>
      <header className={s.top}>
        <h1>
          <AccountIcon />
          {t.account}
        </h1>
        <Button
          size="sm"
          aria-haspopup="dialog"
          onClick={() => {
            setPasswordMessage(null);
            setSecurity(true);
          }}
        >
          <LockKeyhole size={16} aria-hidden />
          {ui('setPassword')}
        </Button>
      </header>
      <section className={s.hero} aria-labelledby="account-identity-title">
        <div className={s.identity}>
          <div className={s.avatar}>
            <Image
              src={avatar}
              alt=""
              width={112}
              height={112}
              unoptimized
              referrerPolicy="no-referrer"
              onError={() => setFailedAvatar(avatar)}
            />
          </div>
          <div className="min-w-0">
            <h2 id="account-identity-title">{user.displayName}</h2>
            <p>{user.email}</p>
            {user.role !== 'USER' && <RoleBadge role={user.role} en={en} />}
          </div>
        </div>
        <svg className={s.flight} viewBox="0 0 300 160" fill="none" aria-hidden="true">
          <path
            d="M2 133C85 157 158 73 110 69C63 65 110 171 210 68"
            stroke="#ffedbd"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray="6 8"
          />
          <g stroke="#21203d" strokeWidth="3" strokeLinejoin="round">
            <path d="m162 42 114-25-54 87-14-35Z" fill="#ffdc78" />
            <path d="m203 59 73-42-54 87-14-35Z" fill="#f29b59" />
            <path d="m203 59 73-42-29 76Z" fill="#fff4cc" />
            <path d="m162 42 114-25-83 45Z" fill="#ffe9a2" />
            <path d="m193 62 10-3 19 45Z" fill="#ffc953" />
          </g>
          <path
            fill="#ffdb76"
            d="M66 15q2 17 16 18-14 2-16 18-3-16-16-18 13-1 16-18M274 105q2 13 13 14-11 1-13 14-2-13-13-14 11-1 13-14"
          />
          <path
            stroke="#d9eaff"
            strokeWidth="3"
            strokeLinecap="round"
            d="M152 96v12m-6-6h12M20 66v9m-4-4h8"
          />
        </svg>
        <div className={s.plan}>
          {entitlement ? (
            <>
              <div className={s.planRow}>
                <MembershipBadge tier={entitlement.tier} en={en} />
                <Link href="/nang-cap/">
                  {entitlement.tier === 'FREE'
                    ? en
                      ? 'Upgrade'
                      : 'Nâng cấp gói'
                    : en
                      ? 'Manage plan'
                      : 'Quản lý gói'}
                  <ArrowUpRight size={16} aria-hidden />
                </Link>
              </div>
              {expiry && (
                <p>
                  <CalendarDays size={16} aria-hidden />
                  {en ? 'Active until ' : 'Hiệu lực đến '}
                  {formatBillingDate(expiry, en)}
                </p>
              )}
              {!expiry && (
                <p>
                  <CalendarDays size={16} aria-hidden />
                  {credits
                    ? credits.dailyLimit + (en ? ' AI credits/day' : ' điểm AI/ngày')
                    : entitlement.aiDailyLimit + (en ? ' AI turns/day' : ' lượt AI/ngày')}
                </p>
              )}
              {credits ? (
                <p>
                  <Sparkles size={16} aria-hidden />
                  {credits.remaining.toLocaleString(en ? 'en-US' : 'vi-VN')}
                  {en ? ' AI credits left' : ' điểm AI còn lại'}
                </p>
              ) : (
                usage &&
                usage.studyAvailable !== false && (
                  <p>
                    <Sparkles size={16} aria-hidden />
                    {usage.study.remaining}
                    {en ? ' coaching turns' : ' lượt học'}
                    {usage.dictionaryAvailable !== false && (
                      <>
                        {' '}
                        · {usage.translation.remaining}
                        {en ? ' translations left' : ' lượt dịch còn lại'}
                      </>
                    )}
                  </p>
                )
              )}
            </>
          ) : error ? (
            <button onClick={retry}>
              <RefreshCw size={16} aria-hidden />
              {en ? 'Reload plan' : 'Tải lại thông tin gói'}
            </button>
          ) : (
            <p role="status">{t.loading}</p>
          )}
        </div>
      </section>

      <LearningSummaryPanel key={user.id} userId={user.id} />

      <Dialog
        open={security}
        onClose={() => setSecurity(false)}
        closeLabel={en ? 'Close' : 'Đóng'}
        ariaLabelledBy="account-password-title"
      >
        <h2 id="account-password-title" className="m-0 mb-2 flex items-center gap-2 text-section">
          <LockKeyhole size={20} aria-hidden />
          {ui('setPassword')}
        </h2>
        <p className="mt-0 mb-4 text-ink-muted">{ui('passwordIntro')}</p>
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
              minLength={4}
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
              minLength={4}
              maxLength={72}
              placeholder={ui('confirmPassword')}
              className={inputClass}
            />
            <Button type="submit" variant="primary" className="justify-self-start">
              {sending ? ui('saving') : ui('setPassword')}
            </Button>
          </fieldset>
          {passwordMessage && (
            <p
              className={cx(
                'mt-3 mb-0',
                passwordError
                  ? 'text-[light-dark(#b42318,#ffaaa2)]'
                  : 'text-[light-dark(#15643c,#88dcad)]'
              )}
              role={passwordError ? 'alert' : 'status'}
            >
              {ui(passwordMessage)}
            </p>
          )}
        </form>
      </Dialog>
    </div>
  );
}
