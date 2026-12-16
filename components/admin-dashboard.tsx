'use client';

import { DashboardIcon } from './ui/page-icons';
import { Activity, ArrowLeft, RefreshCw, ShieldCheck, UserPlus, Users, UserX } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { RoleBadge, roleLabel } from './role-badge';
import { auth, type AuthUser, type AdminOverview } from '../lib/auth';
import { cx } from '../lib/ui-variants';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { AdminSupport, useSupportSummary } from './admin-support';
import { AdminExams } from './admin-exams';
import { AdminGrammarMcq } from './admin-grammar-mcq';
import { AdminWriting } from './admin-writing';
import { AdminQuestions } from './admin-questions';
import { SegmentedControl, segmentButtonClass } from './ui/segmented-control';
import { Button } from './ui/button';
import { PanelSkeleton, ListSkeleton, StatsSkeleton } from './ui/loading-skeleton';
import { PageContainer } from './ui/page-container';

const metricToneClasses = {
  blue: 'bg-[#d8e6ff] text-[#1d3148] dark:bg-sky-900/50 dark:text-sky-200',
  green: 'bg-[#d4eee4] text-[#144332] dark:bg-emerald-900/50 dark:text-emerald-200',
  gold: 'bg-[#f6e4b8] text-[#4d3808] dark:bg-amber-900/50 dark:text-amber-200',
  rose: 'bg-[#f4dce4] text-[#542235] dark:bg-rose-900/50 dark:text-rose-200',
} as const;

function Overview({ displayName, role }: { displayName: string; role: AuthUser['role'] }) {
  const [page, setPage] = useState(0);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  async function changeRole(account: AdminOverview['recent'][number], next: AuthUser['role']) {
    if (saving || next === account.role) return;
    const label = roleLabel(next, en);
    if (!window.confirm(en ? `Change ${account.email} to ${label}?` : `Đổi vai trò của ${account.email} thành ${label}?`)) return;
    setSaving(true);
    setNotice('');
    try {
      const response = await auth.fetch('/api/admin/accounts/' + encodeURIComponent(account.id) + '/role', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({previous: account.role, role: next}),
      });
      if (!response.ok) throw new Error();
      setNotice(en ? 'Role updated.' : 'Đã cập nhật vai trò.');
      reload();
    } catch {
      setNotice(en ? 'Could not update role. Refresh and retry.' : 'Chưa đổi được vai trò. Hãy làm mới và thử lại.');
    } finally { setSaving(false); }
  }
  const { ui, preferences } = usePreferences();
  const en = preferences.language === 'en';
  const locale = preferences.language === 'en' ? 'en' : 'vi-VN';
  const number = new Intl.NumberFormat(locale);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
  const [data, setData] = useState<AdminOverview | 'loading' | 'denied' | 'error'>('loading');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    auth
      .adminOverview(request.signal, page)
      .then(result => {
        if (!request.signal.aborted) setData(result ?? 'denied');
      })
      .catch(() => {
        if (!request.signal.aborted) setData('error');
      });
    return () => request.abort();
  }, [revision, page]);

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
            {roleLabel(role, en)}
          </p>
          <h1 className="flex items-center gap-2.5 my-[0.3rem] font-ui text-[clamp(1.8rem,4vw,2.85rem)] font-bold leading-[1.15]"><DashboardIcon /><span className="min-w-0 [overflow-wrap:anywhere]">Dashboard</span></h1>
          <p className="mt-1 mb-0 text-ink-muted">{ui('adminGreeting', { name: displayName })}</p>
        </div>
        <Button variant="secondary" onClick={reload} disabled={data === 'loading'}>
          <RefreshCw size={17} aria-hidden="true" />
          {ui('refresh')}
        </Button>
      </header>
      {data === 'loading' ? (
        <div className="grid gap-4"><StatsSkeleton label={ui('loadingData')} /><ListSkeleton kind="rows" count={5} /></div>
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
                  className={cx('box-content rounded-[0.55rem] p-[0.45rem]', metricToneClasses[tone])}
                />
                <strong className="text-[1.8rem] leading-[1.3]">{number.format(value)}</strong>
                <span className="text-ink-muted">{label}</span>
              </div>
            ))}
          </section>
          <section className="rounded-[0.9rem] border border-edge bg-surface" aria-labelledby="admin-accounts-title">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-[0.45rem] px-4 py-[0.9rem]">
              <h2 id="admin-accounts-title" className="m-0 text-[1.32rem] font-bold">
                {en ? 'Accounts' : 'Danh sách tài khoản'}
              </h2>
              <p className="m-0 text-ui text-ink-muted">
                {ui('googleAccounts', { count: number.format(data.accounts.google) })}
              </p>
            </div>
            {data.accounts.total > 8 && <div className="flex flex-wrap items-center justify-between gap-2 px-4 pb-3">
              <Button size="sm" disabled={page === 0 || saving} onClick={() => { setNotice(""); setPage(page - 1); }}>{en ? "Previous" : "Trang trước"}</Button>
              <span>{page + 1} / {Math.ceil(data.accounts.total / 8)}</span>
              <Button size="sm" disabled={(page + 1) * 8 >= data.accounts.total || saving} onClick={() => { setNotice(""); setPage(page + 1); }}>{en ? "Next" : "Trang sau"}</Button>
            </div>}
            {notice && <p role="status" className="px-4">{notice}</p>}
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
                          {role === 'OWNER' && account.status === 'ACTIVE' && !['ADMIN','OWNER'].includes(account.role) ? (
                            <select className="rounded-lg border border-line bg-surface p-2"
                              aria-label={ui('role') + ' · ' + account.email} value={account.role} disabled={saving}
                              onChange={e => void changeRole(account, e.target.value as AuthUser['role'])}>
                              {(['USER','EDITOR','SUPPORT'] as const).map(value =>
                                <option key={value} value={value}>{roleLabel(value, en)}</option>)}
                            </select>
                          ) : account.role === 'USER' ? ui('learner') : <RoleBadge role={account.role} en={en}/>}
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
        <PanelSkeleton label={ui('checkingAccess')} />
      ) : user && user.role !== 'USER' ? (
        <AdminWorkspace key={user.id + user.role} role={user.role} displayName={user.displayName} />
      ) : (
        <section className="rounded-[0.9rem] border border-edge bg-surface p-5">
          <h1 className="flex items-center gap-2.5 my-[0.3rem] font-ui text-[clamp(1.8rem,4vw,2.85rem)] font-bold leading-[1.15]"><DashboardIcon /><span className="min-w-0 [overflow-wrap:anywhere]">{ui('adminDashboard')}</span></h1>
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

function AdminWorkspace({ displayName, role }: { displayName: string; role: AuthUser['role'] }) {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const all = ['overview', 'questions', 'exams', 'writing', 'grammar', 'support'] as const;
  const tabs = all.filter(tab => {
    if (role === 'SUPPORT') return tab === 'support';
    if (role === 'EDITOR') return tab !== 'support' && tab !== 'overview';
    return role === 'ADMIN' || role === 'OWNER';
  });
  const [tab, setTab] = useState<typeof all[number]>(tabs[0]);
  const inbox = tabs.includes('support');
  const { summary, failed } = useSupportSummary(inbox);
  useEffect(() => {
    if (inbox && new URLSearchParams(window.location.search).get('tab') === 'support') setTab('support');
  }, [inbox]);
  if (role === 'SUPPORT') return <AdminSupport summary={summary}/>;
  return (
    <>
      {inbox && <button type="button" onClick={() => setTab('support')} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-4 py-3 text-left" aria-live="polite">
        <span className="font-semibold">{en ? 'Support inbox' : 'Hộp thư hỗ trợ'}</span>
        <span className="text-ui text-link">{failed ? (en ? 'Connection interrupted · retrying…' : 'Mất kết nối · đang thử lại…') : summary ? (summary.unreadCount ? (en ? `${summary.unreadCount} unread messages →` : `${summary.unreadCount} tin nhắn chưa đọc →`) : (en ? 'All caught up · Open inbox →' : 'Đã đọc hết · Mở hộp thư →')) : (en ? 'Checking messages…' : 'Đang kiểm tra tin nhắn…')}</span>
      </button>}
      <SegmentedControl size="sm" layout="auto"
        count={tabs.length}
        activeIndex={tabs.indexOf(tab)}
        role="group"
        aria-label={en ? 'Administration section' : 'Mục quản trị'}
        className="w-full sm:w-auto sm:justify-self-start"
      >
        {tabs.map(value => (
          <button
            key={value}
            type="button"
            aria-pressed={tab === value}
            onClick={() => setTab(value)}
            className={cx(segmentButtonClass, tab === value && 'text-action-ink')}
          >
            {value === 'support' ? (en ? 'Messages' : 'Tin nhắn') : value === 'overview'
              ? en ? 'Accounts' : 'Tài khoản'
              : value === 'questions'
                ? en ? 'Diagnostic' : 'Câu đầu vào'
                : value === 'exams'
                  ? en ? 'Tests' : 'Đề thi'
                  : value === 'writing' ? en ? 'Writing' : 'Bài viết' : en ? 'Grammar' : 'Ngữ pháp'}
          </button>
        ))}
      </SegmentedControl>
      {tab === 'support' ? (
        <AdminSupport summary={summary} />
      ) : tab === 'overview' ? (
        <Overview role={role} displayName={displayName} />
      ) : tab === 'questions' ? (
        <AdminQuestions />
      ) : tab === 'exams' ? (
        <AdminExams />
      ) : tab === 'grammar' ? (
        <AdminGrammarMcq />
      ) : (
        <AdminWriting />
      )}
    </>
  );
}
