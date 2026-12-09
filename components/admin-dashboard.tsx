'use client';

import { Activity, ArrowLeft, RefreshCw, ShieldCheck, UserPlus, Users, UserX } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { auth, type AdminOverview } from '../lib/auth';
import { cx } from '../lib/ui-variants';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { AdminExams } from './admin-exams';
import { AdminWriting } from './admin-writing';
import { AdminQuestions } from './admin-questions';
import { SegmentedControl, segmentButtonClass } from './ui/segmented-control';
import { Button } from './ui/button';
import { PageContainer } from './ui/page-container';

const metricToneClasses = {
  blue: 'bg-[#d8e6ff]',
  green: 'bg-[#d4eee4]',
  gold: 'bg-[#f6e4b8]',
  rose: 'bg-[#f4dce4]',
} as const;

function Overview({ displayName }: { displayName: string }) {
  const { ui, preferences } = usePreferences();
  const locale = preferences.language === 'en' ? 'en' : 'vi-VN';
  const number = new Intl.NumberFormat(locale);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
  const [data, setData] = useState<AdminOverview | 'loading' | 'denied' | 'error'>('loading');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    auth
      .adminOverview(request.signal)
      .then(result => {
        if (!request.signal.aborted) setData(result ?? 'denied');
      })
      .catch(() => {
        if (!request.signal.aborted) setData('error');
      });
    return () => request.abort();
  }, [revision]);

  function reload() {
    setData('loading');
    setRevision(value => value + 1);
  }

  if (data === 'denied') {
    return (
      <p className="rounded-[0.9rem] border border-edge bg-surface p-5" role="alert">
        {ui('adminDenied')}
      </p>
    );
  }

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-[0.9rem] border border-edge bg-[linear-gradient(120deg,hsl(var(--accent)/0.66),var(--app-surface)_75%)] p-[clamp(1rem,3vw,1.8rem)]">
        <div>
          <p className="m-0 flex items-center gap-[0.35rem] font-bold text-link">
            <ShieldCheck size={16} aria-hidden="true" />
            {ui('adminBadge')}
          </p>
          <h1 className="my-[0.3rem] font-ui text-[clamp(1.8rem,4vw,2.85rem)] font-bold leading-[1.15]">Dashboard</h1>
          <p className="mt-1 mb-0 text-ink-muted">{ui('adminGreeting', { name: displayName })}</p>
        </div>
        <Button variant="secondary" onClick={reload} disabled={data === 'loading'}>
          <RefreshCw size={17} aria-hidden="true" />
          {ui('refresh')}
        </Button>
      </header>
      {data === 'loading' ? (
        <p className="rounded-[0.9rem] border border-edge bg-surface p-5" role="status">
          {ui('loadingData')}
        </p>
      ) : data === 'error' ? (
        <p className="rounded-[0.9rem] border border-edge bg-surface p-5" role="alert">
          {ui('adminLoadError')}
        </p>
      ) : (
        <>
          <section
            aria-label={ui('accountStats')}
            className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-[0.85rem]"
          >
            {(
              [
                { label: ui('totalAccounts'), value: data.accounts.total, icon: Users, tone: 'blue' },
                { label: ui('recentSignups'), value: data.accounts.newThisWeek, icon: UserPlus, tone: 'green' },
                { label: ui('activeSessions'), value: data.signedIn, icon: Activity, tone: 'gold' },
                { label: ui('deactivated'), value: data.accounts.deactivated, icon: UserX, tone: 'rose' },
              ] as const
            ).map(({ label, value, icon: Icon, tone }) => (
              <div
                className="grid justify-items-start gap-[0.2rem] rounded-[0.9rem] border border-line bg-surface p-[0.9rem]"
                key={label}
              >
                <Icon
                  size={21}
                  aria-hidden="true"
                  className={cx('box-content rounded-[0.55rem] p-[0.45rem] text-[#1d3148]', metricToneClasses[tone])}
                />
                <strong className="text-[1.8rem] leading-[1.3]">{number.format(value)}</strong>
                <span className="text-ink-muted">{label}</span>
              </div>
            ))}
          </section>
          <section className="rounded-[0.9rem] border border-edge bg-surface" aria-labelledby="admin-accounts-title">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-[0.45rem] px-4 py-[0.9rem]">
              <h2 id="admin-accounts-title" className="m-0 text-[1.32rem] font-bold">
                {ui('latestAccounts')}
              </h2>
              <p className="m-0 text-ui text-ink-muted">
                {ui('googleAccounts', { count: number.format(data.accounts.google) })}
              </p>
            </div>
            {data.recent.length === 0 ? (
              <p className="m-0 px-4 pb-4 text-ink-muted">{ui('noAccounts')}</p>
            ) : (
              <div className="overflow-x-auto rounded-b-[0.9rem]" tabIndex={0} aria-labelledby="admin-accounts-title">
                <table className="w-full min-w-[34rem] border-collapse text-left">
                  <thead className="bg-surface-muted">
                    <tr>
                      <th scope="col" className="border-t border-line px-4 py-[0.55rem]">
                        {ui('user')}
                      </th>
                      <th scope="col" className="border-t border-line px-4 py-[0.55rem]">
                        {ui('role')}
                      </th>
                      <th scope="col" className="border-t border-line px-4 py-[0.55rem]">
                        {ui('status')}
                      </th>
                      <th scope="col" className="border-t border-line px-4 py-[0.55rem]">
                        {ui('createdDate')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recent.map(account => (
                      <tr key={account.id}>
                        <th scope="row" className="w-[46%] border-t border-line px-4 py-[0.55rem] [overflow-wrap:anywhere]">
                          <strong>{account.displayName}</strong>
                          <span className="block text-ui font-normal text-ink-muted">{account.email}</span>
                        </th>
                        <td className="border-t border-line px-4 py-[0.55rem]">
                          <span
                            className={cx(
                              'inline-block whitespace-nowrap rounded-[0.35rem] px-[0.46rem] py-[0.12rem]',
                              account.role === 'ADMIN' ? 'bg-accent text-link' : 'bg-surface-muted',
                            )}
                          >
                            {account.role === 'ADMIN' ? 'Admin' : ui('learner')}
                          </span>
                        </td>
                        <td className="border-t border-line px-4 py-[0.55rem]">
                          {account.status === 'ACTIVE' ? ui('active') : ui('deactivated')}
                        </td>
                        <td className="border-t border-line px-4 py-[0.55rem]">
                          <time dateTime={account.createdAt}>{date.format(new Date(account.createdAt))}</time>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}

export function AdminDashboard() {
  const { t, ui } = usePreferences();
  const { ready, user } = useProgress();
  const showLogin = useAuthModal();

  return (
    <PageContainer className="grid gap-[1.2rem] py-[clamp(0.4rem,2vw,1.5rem)]">
      <Link
        className="inline-flex items-center gap-[0.4rem] justify-self-start text-ui text-link underline underline-offset-[0.2em]"
        href="/"
      >
        <ArrowLeft size={17} aria-hidden="true" />
        {ui('backToStudy')}
      </Link>
      {!ready ? (
        <p className="rounded-[0.9rem] border border-edge bg-surface p-5" role="status">
          {ui('checkingAccess')}
        </p>
      ) : user?.role === 'ADMIN' ? (
        <AdminWorkspace key={user.id} displayName={user.displayName} />
      ) : (
        <section className="rounded-[0.9rem] border border-edge bg-surface p-5">
          <h1 className="my-[0.3rem] font-ui text-[clamp(1.8rem,4vw,2.85rem)] font-bold leading-[1.15]">
            {ui('adminDashboard')}
          </h1>
          <p className="mt-1 mb-0 text-ink-muted">{user ? ui('adminDenied') : ui('adminLogin')}</p>
          {!user && (
            <Button variant="primary" className="mt-[0.8rem]" onClick={showLogin}>
              {t.login}
            </Button>
          )}
        </section>
      )}
    </PageContainer>
  );
}

function AdminWorkspace({ displayName }: { displayName: string }) {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const [tab, setTab] = useState<'overview' | 'questions' | 'exams' | 'writing'>('overview');
  const tabs = ['overview', 'questions', 'exams', 'writing'] as const;
  return <><SegmentedControl count={4} activeIndex={tabs.indexOf(tab)} role="group" aria-label={en ? 'Administration section' : 'Mục quản trị'} className="w-full sm:w-auto sm:justify-self-start">{tabs.map(value => <button key={value} type="button" aria-pressed={tab === value} onClick={() => setTab(value)} className={cx(segmentButtonClass, 'min-h-11 px-3 py-3 text-ui sm:px-4', tab === value && 'text-action-ink')}>{value === 'overview' ? en ? 'Accounts' : 'Tài khoản' : value === 'questions' ? en ? 'Diagnostic' : 'Câu đầu vào' : value === 'exams' ? en ? 'Tests' : 'Đề thi' : en ? 'Writing' : 'Bài viết'}</button>)}</SegmentedControl>{tab === 'overview' ? <Overview displayName={displayName} /> : tab === 'questions' ? <AdminQuestions /> : tab === 'exams' ? <AdminExams /> : <AdminWriting />}</>;
}
