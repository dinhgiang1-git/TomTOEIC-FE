'use client';

import {
  Bell,
  Inbox,
  LayoutDashboard,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { loadAdminMonitoring, type AdminMonitoringSnapshot } from '../lib/admin-api';
import type { AuthUser } from '../lib/auth';
import { loadAdminBillingAnalytics, type AdminGrowthAnalytics } from '../lib/billing-api';
import { cx } from '../lib/ui-variants';
import { AccountsTab } from './admin/accounts-tab';
import { DevToolsGuardCard } from './admin/devtools-guard-card';
import { OverviewTab } from './admin/overview-tab';
import { WinterEffectsCard } from './admin/winter-effects-card';
import { AdminBillingAnalytics } from './admin-billing-analytics';
import { AdminSupport, useSupportSummary } from './admin-support';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { roleLabel } from './role-badge';
import { Button } from './ui/button';
import { ListSkeleton, PanelSkeleton, StatsSkeleton } from './ui/loading-skeleton';
import { PageContainer } from './ui/page-container';
import { DashboardIcon } from './ui/page-icons';
import { SegmentedControl, segmentButtonClass } from './ui/segmented-control';

type MonitorTab = 'overview' | 'accounts' | 'revenue' | 'support' | 'effects';

export function AdminDashboard() {
  const { t, ui } = usePreferences();
  const { ready, user } = useProgress();
  const showLogin = useAuthModal();

  return (
    <PageContainer className="grid gap-4 py-[clamp(0.4rem,2vw,1.25rem)]">
      {!ready ? (
        <PanelSkeleton label={ui('checkingAccess')} />
      ) : user && user.role !== 'USER' ? (
        <AdminWorkspace key={user.id + user.role} role={user.role} displayName={user.displayName} />
      ) : (
        <section className="rounded-[0.95rem] border border-edge bg-surface p-5">
          <h1 className="my-[0.3rem] flex items-center gap-2.5 font-ui text-[clamp(1.8rem,4vw,2.6rem)] font-bold leading-[1.15]">
            <DashboardIcon />
            <span className="min-w-0 [overflow-wrap:anywhere]">{ui('adminDashboard')}</span>
          </h1>
          <p className="mb-0 mt-1 text-ink-muted">{user ? ui('adminDenied') : ui('adminLogin')}</p>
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
  const { preferences, ui } = usePreferences();
  const en = preferences.language === 'en';
  const copy = (vi: string, english: string) => (en ? english : vi);

  const isSupportOnly = role === 'SUPPORT';
  const isEditorOnly = role === 'EDITOR';
  const canMonitor = role === 'ADMIN' || role === 'OWNER';

  const tabs: MonitorTab[] = canMonitor
    ? ['overview', 'accounts', 'revenue', 'support', 'effects']
    : ['support'];
  const [tab, setTab] = useState<MonitorTab>(tabs[0]);
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [revision, setRevision] = useState(0);

  const [monitoring, setMonitoring] = useState<
    AdminMonitoringSnapshot | 'loading' | 'denied' | 'error'
  >('loading');
  const [billing, setBilling] = useState<AdminGrowthAnalytics | 'loading' | 'error'>('loading');

  const inboxEnabled = canMonitor || isSupportOnly;
  const { summary, failed: supportFailed } = useSupportSummary(inboxEnabled);

  useEffect(() => {
    if (inboxEnabled && new URLSearchParams(window.location.search).get('tab') === 'support') {
      setTab('support');
    }
  }, [inboxEnabled]);

  useEffect(() => {
    if (!canMonitor) return;
    const controller = new AbortController();
    setMonitoring('loading');
    setBilling('loading');

    loadAdminMonitoring(days, controller.signal)
      .then(result => {
        if (!controller.signal.aborted) setMonitoring(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setMonitoring('error');
      });

    loadAdminBillingAnalytics(days, controller.signal)
      .then(result => {
        if (!controller.signal.aborted) setBilling(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setBilling('error');
      });

    return () => controller.abort();
  }, [canMonitor, days, revision]);

  if (isSupportOnly) {
    return <AdminSupport summary={summary} />;
  }

  if (isEditorOnly) {
    return (
      <section className="rounded-[0.95rem] border border-edge bg-surface p-5">
        <h1 className="m-0 text-page font-bold">
          {copy('Quản lý nội dung qua AI / CLI', 'Content managed via AI & CLI')}
        </h1>
        <p className="mb-0 mt-2 text-ink-muted">
          {copy(
            'Dashboard hiện chỉ tập trung theo dõi vận hành. Bài tập và học liệu đa dạng được đồng bộ trực tiếp bằng công cụ AI & script nhập liệu.',
            'This dashboard is now focused on operational monitoring. Multi-format exercises are synced directly via AI & import scripts.'
          )}
        </p>
      </section>
    );
  }

  const unreadCount = summary?.unreadCount ?? 0;
  const refreshedLabel =
    monitoring !== 'loading' && monitoring !== 'error' && monitoring !== 'denied'
      ? new Intl.DateTimeFormat(en ? 'en-GB' : 'vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
          timeZone: 'Asia/Ho_Chi_Minh',
        }).format(new Date(monitoring.generatedAt))
      : null;

  const isBusy = monitoring === 'loading' || billing === 'loading';

  const tabMeta: Record<
    MonitorTab,
    { label: string; icon: typeof LayoutDashboard; badge?: number }
  > = {
    overview: { label: copy('Tổng quan', 'Overview'), icon: LayoutDashboard },
    accounts: { label: copy('Người dùng', 'Users'), icon: Users },
    revenue: { label: copy('Doanh thu & AI', 'Revenue & AI'), icon: TrendingUp },
    support: {
      label: copy('Hộp thư', 'Inbox'),
      icon: Inbox,
      badge: unreadCount > 0 ? unreadCount : undefined,
    },
    effects: { label: copy('Hiệu ứng & Hệ thống', 'Effects & System'), icon: Sparkles },
  };

  return (
    <div className="grid gap-4">
      {/* Compact Executive Command Header */}
      <header className="winter-snow-cap flex flex-wrap items-center justify-between gap-3 rounded-[0.95rem] border border-edge bg-[linear-gradient(125deg,hsl(var(--accent)/0.45),var(--app-surface)_72%)] px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-link/30 bg-surface/80 px-2.5 py-0.5 text-xs font-bold text-link">
              <ShieldCheck size={13} aria-hidden="true" />
              {roleLabel(role, en)}
            </span>
            {refreshedLabel && (
              <span className="text-caption text-ink-muted">
                {copy(`Cập nhật lúc ${refreshedLabel}`, `Updated ${refreshedLabel}`)}
              </span>
            )}
          </div>
          <h1 className="mb-0 mt-1 flex items-center gap-2 font-ui text-[clamp(1.4rem,3vw,2rem)] font-bold leading-tight">
            <DashboardIcon />
            <span>{copy('Bảng theo dõi TomTOEIC', 'TomTOEIC Monitor')}</span>
          </h1>
          <p className="mb-0 mt-0.5 text-caption text-ink-muted">
            {copy(
              `Xin chào, ${displayName}. Theo dõi người dùng, hoạt động học, doanh thu & kho nội dung.`,
              `Welcome, ${displayName}. Track learners, engagement, revenue & live content health.`
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Compact Support Inbox Status Pill */}
          <button
            type="button"
            onClick={() => setTab('support')}
            aria-live="polite"
            className={cx(
              'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-caption font-semibold transition-colors cursor-pointer',
              unreadCount > 0
                ? 'border-action bg-action/15 text-link hover:bg-action/25'
                : 'border-line bg-surface/90 text-ink-muted hover:border-edge hover:text-ink'
            )}
          >
            <Bell size={14} aria-hidden="true" />
            {supportFailed
              ? copy('Hộp thư: mất kết nối', 'Inbox: reconnecting')
              : unreadCount > 0
                ? copy(`${unreadCount} tin chưa đọc`, `${unreadCount} unread`)
                : copy('Hộp thư: đã đọc hết', 'Inbox: all read')}
          </button>

          {/* Time Window Switcher */}
          {(tab === 'overview' || tab === 'revenue') && (
            <div
              className="inline-flex items-center rounded-lg border border-line bg-surface p-0.5"
              role="group"
              aria-label={copy('Khoảng thời gian thống kê', 'Analytics window')}
            >
              {([7, 30, 90] as const).map(w => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setDays(w)}
                  aria-pressed={days === w}
                  className={cx(
                    'rounded-md border-0 px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer',
                    days === w
                      ? 'bg-action text-action-ink'
                      : 'bg-transparent text-ink-muted hover:text-ink'
                  )}
                >
                  {w}
                  {copy('N', 'd')}
                </button>
              ))}
            </div>
          )}

          <Button
            size="sm"
            variant="secondary"
            disabled={isBusy}
            onClick={() => setRevision(r => r + 1)}
          >
            <RefreshCw size={15} className={cx(isBusy && 'animate-spin')} aria-hidden="true" />
            {ui('refresh')}
          </Button>
        </div>
      </header>

      {/* Clean 4-Tab Monitoring Navigation */}
      <SegmentedControl
        size="sm"
        layout="auto"
        count={tabs.length}
        activeIndex={tabs.indexOf(tab)}
        role="group"
        aria-label={copy('Mục theo dõi', 'Monitoring sections')}
        className="w-full sm:w-auto sm:justify-self-start"
      >
        {tabs.map(value => {
          const meta = tabMeta[value];
          const Icon = meta.icon;
          const active = tab === value;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={active}
              onClick={() => setTab(value)}
              className={cx(
                segmentButtonClass,
                'inline-flex items-center gap-1.5',
                active && 'text-action-ink'
              )}
            >
              <Icon size={15} aria-hidden="true" />
              <span>{meta.label}</span>
              {meta.badge !== undefined && (
                <span
                  className={cx(
                    'rounded-full px-1.5 py-0 text-[11px] font-bold leading-5 tabular-nums',
                    active ? 'bg-action-ink/20 text-action-ink' : 'bg-action text-action-ink'
                  )}
                >
                  {meta.badge}
                </span>
              )}
            </button>
          );
        })}
      </SegmentedControl>

      {/* Active Tab Content */}
      {tab === 'overview' ? (
        monitoring === 'denied' ? (
          <p className="rounded-[0.95rem] border border-edge bg-surface p-5" role="alert">
            {ui('adminDenied')}
          </p>
        ) : monitoring === 'loading' ? (
          <div className="grid gap-4">
            <StatsSkeleton label={ui('loadingData')} />
            <ListSkeleton kind="rows" count={5} />
          </div>
        ) : monitoring === 'error' ? (
          <p
            className="rounded-[0.95rem] border border-edge bg-surface p-5 text-danger"
            role="alert"
          >
            {ui('adminLoadError')}
          </p>
        ) : (
          <OverviewTab
            monitoring={monitoring}
            billing={billing !== 'loading' && billing !== 'error' ? billing : null}
            en={en}
            onNavigate={next => setTab(next)}
          />
        )
      ) : tab === 'accounts' ? (
        <AccountsTab viewerRole={role} en={en} externalRevision={revision} />
      ) : tab === 'revenue' ? (
        <AdminBillingAnalytics
          days={days}
          externalData={billing}
          dailySeries={
            monitoring !== 'loading' && monitoring !== 'error' && monitoring !== 'denied'
              ? monitoring.dailySeries
              : []
          }
          recentOrders={
            monitoring !== 'loading' && monitoring !== 'error' && monitoring !== 'denied'
              ? monitoring.recentOrders
              : []
          }
          revision={revision}
        />
      ) : tab === 'effects' ? (
        <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <WinterEffectsCard en={en} />
          <DevToolsGuardCard en={en} />
        </div>
      ) : (
        <AdminSupport summary={summary} />
      )}
    </div>
  );
}
