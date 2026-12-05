'use client';

import { Activity, ArrowLeft, RefreshCw, ShieldCheck, UserPlus, Users, UserX } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { auth, type AdminOverview } from '../lib/auth';
import { useAuthModal } from './auth-modal';
import { useProgress } from './progress-provider';
import { usePreferences } from './preferences-provider';

function Overview({ displayName }: { displayName: string }) {
  const { ui, preferences } = usePreferences();
  const locale = preferences.language === 'en' ? 'en' : 'vi-VN';
  const number = new Intl.NumberFormat(locale);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
  const [data, setData] = useState<AdminOverview | 'loading' | 'denied' | 'error'>('loading');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    auth.adminOverview(request.signal).then(result => {
      if (!request.signal.aborted) setData(result ?? 'denied');
    }).catch(() => {
      if (!request.signal.aborted) setData('error');
    });
    return () => request.abort();
  }, [revision]);

  function reload() {
    setData('loading');
    setRevision(value => value + 1);
  }

  if (data === 'denied') return <p className="admin-status" role="alert">{ui('adminDenied')}</p>;

  return <>
    <header className="admin-header">
      <div>
        <p className="admin-badge"><ShieldCheck size={16} aria-hidden="true" />{ui('adminBadge')}</p>
        <h1>Dashboard</h1>
        <p>{ui('adminGreeting', { name: displayName })}</p>
      </div>
      <button className="button secondary" type="button" onClick={reload} disabled={data === 'loading'}><RefreshCw size={17} aria-hidden="true" />{ui('refresh')}</button>
    </header>
    {data === 'loading' ? <p className="admin-status" role="status">{ui('loadingData')}</p> :
      data === 'error' ? <p className="admin-status" role="alert">{ui('adminLoadError')}</p> : <>
        <section aria-label={ui('accountStats')} className="admin-metrics">
          {[
            { label: ui('totalAccounts'), value: data.accounts.total, icon: Users, tone: 'blue' },
            { label: ui('recentSignups'), value: data.accounts.newThisWeek, icon: UserPlus, tone: 'green' },
            { label: ui('activeSessions'), value: data.signedIn, icon: Activity, tone: 'gold' },
            { label: ui('deactivated'), value: data.accounts.deactivated, icon: UserX, tone: 'rose' },
          ].map(({ label, value, icon: Icon, tone }) => <div className="admin-metric" data-tone={tone} key={label}>
            <Icon size={21} aria-hidden="true" />
            <strong>{number.format(value)}</strong>
            <span>{label}</span>
          </div>)}
        </section>
        <section className="admin-accounts" aria-labelledby="admin-accounts-title">
          <div className="admin-accounts-heading">
            <h2 id="admin-accounts-title">{ui('latestAccounts')}</h2>
            <p>{ui('googleAccounts', { count: number.format(data.accounts.google) })}</p>
          </div>
          {data.recent.length === 0 ? <p className="admin-accounts-empty">{ui('noAccounts')}</p> : <div className="admin-table-scroll" tabIndex={0} aria-labelledby="admin-accounts-title">
            <table>
              <thead><tr><th scope="col">{ui('user')}</th><th scope="col">{ui('role')}</th><th scope="col">{ui('status')}</th><th scope="col">{ui('createdDate')}</th></tr></thead>
              <tbody>{data.recent.map(account => <tr key={account.id}>
                <th scope="row"><strong>{account.displayName}</strong><span>{account.email}</span></th>
                <td><span className="admin-role" data-role={account.role}>{account.role === 'ADMIN' ? 'Admin' : ui('learner')}</span></td>
                <td>{account.status === 'ACTIVE' ? ui('active') : ui('deactivated')}</td>
                <td><time dateTime={account.createdAt}>{date.format(new Date(account.createdAt))}</time></td>
              </tr>)}</tbody>
            </table>
          </div>}
        </section>
      </>}
  </>;
}

export function AdminDashboard() {
  const { t, ui } = usePreferences();
  const { ready, user } = useProgress();
  const showLogin = useAuthModal();

  return <div className="admin-dashboard">
    <Link className="text-link admin-back" href="/"><ArrowLeft size={17} aria-hidden="true" />{ui('backToStudy')}</Link>
    {!ready ? <p className="admin-status" role="status">{ui('checkingAccess')}</p> : user?.role === 'ADMIN' ?
      <Overview key={user.id} displayName={user.displayName} /> : <section className="admin-status">
        <h1>{ui('adminDashboard')}</h1>
        <p>{user ? ui('adminDenied') : ui('adminLogin')}</p>
        {!user && <button type="button" className="button primary" onClick={showLogin}>{t.login}</button>}
      </section>}
  </div>;
}
