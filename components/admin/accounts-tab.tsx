'use client';

import {
  Activity,
  Crown,
  Eye,
  Filter,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  UserPlus,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  loadAdminAccounts,
  loadAdminUserBilling,
  type AdminAccountItem,
  type AdminAccountsResponse,
} from '../../lib/admin-api';
import { auth, type AuthUser } from '../../lib/auth';
import {
  formatBillingDate,
  formatVnd,
  tierLabel,
  type BillingMeResponse,
} from '../../lib/billing-api';
import { cx } from '../../lib/ui-variants';
import { RoleBadge, roleLabel } from '../role-badge';
import { Button } from '../ui/button';
import { ListSkeleton, StatsSkeleton } from '../ui/loading-skeleton';

const PAGE_SIZE = 12;

function formatShortDate(iso: string, en: boolean): string {
  return new Intl.DateTimeFormat(en ? 'en-GB' : 'vi-VN', {
    dateStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date(iso));
}

function formatLastActive(iso: string | null, en: boolean): string {
  if (!iso) return en ? 'Never' : 'Chưa học';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return en ? `${Math.max(1, mins)}m ago` : `${Math.max(1, mins)} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return en ? `${hours}h ago` : `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  if (days < 14) return en ? `${days}d ago` : `${days} ngày trước`;
  return formatShortDate(iso, en);
}

export function AccountsTab({
  viewerRole,
  en,
  externalRevision,
}: {
  viewerRole: AuthUser['role'];
  en: boolean;
  externalRevision: number;
}) {
  const t = (vi: string, english: string) => (en ? english : vi);
  const num = useMemo(() => new Intl.NumberFormat(en ? 'en-US' : 'vi-VN'), [en]);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [tierFilter, setTierFilter] = useState('ALL');
  const [page, setPage] = useState(0);
  const [localRevision, setLocalRevision] = useState(0);

  const [data, setData] = useState<AdminAccountsResponse | 'loading' | 'denied' | 'error'>(
    'loading'
  );
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  // Read-only user inspector modal state
  const [inspected, setInspected] = useState<AdminAccountItem | null>(null);
  const [inspectData, setInspectData] = useState<BillingMeResponse | 'loading' | 'error' | null>(
    null
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(0);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    setData('loading');
    loadAdminAccounts(
      {
        page,
        size: PAGE_SIZE,
        q: debouncedSearch,
        role: roleFilter,
        status: statusFilter,
        tier: tierFilter,
      },
      controller.signal
    )
      .then(result => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setData('error');
      });
    return () => controller.abort();
  }, [
    page,
    debouncedSearch,
    roleFilter,
    statusFilter,
    tierFilter,
    localRevision,
    externalRevision,
  ]);

  useEffect(() => {
    if (!inspected) {
      setInspectData(null);
      return;
    }
    const controller = new AbortController();
    setInspectData('loading');
    loadAdminUserBilling(inspected.id, controller.signal)
      .then(res => {
        if (!controller.signal.aborted) setInspectData(res);
      })
      .catch(() => {
        if (!controller.signal.aborted) setInspectData('error');
      });
    return () => controller.abort();
  }, [inspected]);

  async function changeRole(account: AdminAccountItem, next: AuthUser['role']) {
    if (saving || next === account.role) return;
    const label = roleLabel(next, en);
    if (
      !window.confirm(
        en
          ? `Change ${account.email} to ${label}?`
          : `Đổi vai trò của ${account.email} thành ${label}?`
      )
    ) {
      return;
    }
    setSaving(true);
    setNotice('');
    try {
      const response = await auth.fetch(
        `/api/admin/accounts/${encodeURIComponent(account.id)}/role`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ previous: account.role, role: next }),
        }
      );
      if (!response.ok) throw new Error();
      setNotice(t('Đã cập nhật vai trò.', 'Role updated.'));
      setLocalRevision(r => r + 1);
    } catch {
      setNotice(
        t(
          'Chưa đổi được vai trò. Hãy làm mới và thử lại.',
          'Could not update role. Refresh and retry.'
        )
      );
    } finally {
      setSaving(false);
    }
  }

  const hasFilters = Boolean(
    debouncedSearch || roleFilter !== 'ALL' || statusFilter !== 'ALL' || tierFilter !== 'ALL'
  );

  function clearFilters() {
    setSearchInput('');
    setDebouncedSearch('');
    setRoleFilter('ALL');
    setStatusFilter('ALL');
    setTierFilter('ALL');
    setPage(0);
  }

  if (data === 'denied') {
    return (
      <p className="rounded-[0.9rem] border border-edge bg-surface p-5" role="alert">
        {t(
          'Bạn không có quyền xem danh sách tài khoản.',
          'You do not have permission to view accounts.'
        )}
      </p>
    );
  }

  const totalPages =
    data !== 'loading' && data !== 'error'
      ? Math.max(1, Math.ceil((data.totalFiltered ?? data.accounts.total) / PAGE_SIZE))
      : 1;

  return (
    <div className="grid gap-4">
      {/* Compact Accounts KPI strip */}
      {data !== 'loading' && data !== 'error' ? (
        <section
          className="grid grid-cols-2 gap-3 lg:grid-cols-4"
          aria-label={t('Thống kê tài khoản', 'Account stats')}
        >
          {[
            {
              label: t('Tổng tài khoản', 'Total accounts'),
              value: num.format(data.accounts.total),
              sub: t(
                `${num.format(data.accounts.google)} liên kết Google`,
                `${num.format(data.accounts.google)} linked Google`
              ),
              icon: Users,
              tone: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
            },
            {
              label: t('Đăng ký 7 ngày qua', 'Signups (7d)'),
              value: num.format(data.accounts.newThisWeek),
              sub: t('Tăng trưởng tuần này', 'New this week'),
              icon: UserPlus,
              tone: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
            },
            {
              label: t('Phiên đang mở', 'Active sessions'),
              value: num.format(data.signedIn),
              sub: t('Tài khoản đang đăng nhập', 'Signed-in accounts'),
              icon: Activity,
              tone: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
            },
            {
              label: t('Đã vô hiệu hóa', 'Deactivated'),
              value: num.format(data.accounts.deactivated),
              sub: t('Tài khoản ngưng hoạt động', 'Inactive accounts'),
              icon: UserX,
              tone: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
            },
          ].map(card => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="rounded-[0.95rem] border border-line bg-surface p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-caption font-semibold text-ink-muted">{card.label}</span>
                  <span className={cx('grid h-7 w-7 place-items-center rounded-lg', card.tone)}>
                    <Icon size={15} aria-hidden="true" />
                  </span>
                </div>
                <strong className="mt-1.5 block text-2xl font-extrabold tabular-nums">
                  {card.value}
                </strong>
                <span className="text-[11px] text-ink-muted">{card.sub}</span>
              </div>
            );
          })}
        </section>
      ) : data === 'loading' ? (
        <StatsSkeleton label={t('Đang tải tài khoản…', 'Loading accounts…')} />
      ) : null}

      {/* Search + Filters + Accounts Table */}
      <section
        className="rounded-[0.95rem] border border-edge bg-surface"
        aria-labelledby="admin-accounts-heading"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
          <div>
            <h2 id="admin-accounts-heading" className="m-0 text-learning font-bold">
              {t('Danh sách người dùng', 'Accounts directory')}
            </h2>
            {data !== 'loading' && data !== 'error' && (
              <p className="mb-0 mt-0.5 text-caption text-ink-muted">
                {hasFilters
                  ? t(
                      `Tìm thấy ${num.format(data.totalFiltered)} / ${num.format(data.accounts.total)} tài khoản`,
                      `Showing ${num.format(data.totalFiltered)} of ${num.format(data.accounts.total)} accounts`
                    )
                  : t(
                      `${num.format(data.accounts.total)} tài khoản · sắp xếp mới nhất`,
                      `${num.format(data.accounts.total)} accounts · newest first`
                    )}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 rounded-lg border border-line bg-paper px-3 py-1.5">
              <Search size={15} className="shrink-0 text-ink-muted" aria-hidden="true" />
              <input
                type="search"
                value={searchInput}
                onChange={e => setSearchInput(e.target.value)}
                placeholder={t('Tìm tên hoặc email…', 'Search name or email…')}
                aria-label={t('Tìm kiếm tài khoản', 'Search accounts')}
                className="w-44 border-0 bg-transparent text-ui text-ink outline-none sm:w-56"
              />
            </label>

            <div className="flex flex-wrap items-center gap-1.5">
              <Filter size={14} className="hidden text-ink-muted sm:block" aria-hidden="true" />
              <select
                aria-label={t('Lọc theo gói', 'Filter by plan')}
                value={tierFilter}
                onChange={e => {
                  setTierFilter(e.target.value);
                  setPage(0);
                }}
                className="rounded-lg border border-line bg-paper px-2.5 py-1.5 text-caption text-ink"
              >
                <option value="ALL">{t('Mọi gói', 'All plans')}</option>
                <option value="PAID">{t('Có gói trả phí', 'Paid / Premium')}</option>
                <option value="FREE">{t('Miễn phí', 'Free')}</option>
              </select>

              <select
                aria-label={t('Lọc theo vai trò', 'Filter by role')}
                value={roleFilter}
                onChange={e => {
                  setRoleFilter(e.target.value);
                  setPage(0);
                }}
                className="rounded-lg border border-line bg-paper px-2.5 py-1.5 text-caption text-ink"
              >
                <option value="ALL">{t('Mọi vai trò', 'All roles')}</option>
                <option value="USER">{t('Học viên', 'Learner')}</option>
                <option value="SUPPORT">{t('Hỗ trợ', 'Support')}</option>
                <option value="ADMIN">{t('Quản trị', 'Admin')}</option>
                <option value="OWNER">{t('Chủ ứng dụng', 'Owner')}</option>
              </select>

              <select
                aria-label={t('Lọc theo trạng thái', 'Filter by status')}
                value={statusFilter}
                onChange={e => {
                  setStatusFilter(e.target.value);
                  setPage(0);
                }}
                className="rounded-lg border border-line bg-paper px-2.5 py-1.5 text-caption text-ink"
              >
                <option value="ALL">{t('Mọi trạng thái', 'All status')}</option>
                <option value="ACTIVE">{t('Hoạt động', 'Active')}</option>
                <option value="DEACTIVATED">{t('Vô hiệu hóa', 'Deactivated')}</option>
              </select>

              {hasFilters && (
                <Button size="xs" variant="ghost" onClick={clearFilters}>
                  {t('Xóa lọc', 'Reset')}
                </Button>
              )}

              <Button
                size="xs"
                variant="ghost"
                disabled={data === 'loading'}
                onClick={() => setLocalRevision(r => r + 1)}
                aria-label={t('Làm mới danh sách', 'Refresh list')}
              >
                <RefreshCw size={14} aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>

        {notice && (
          <p
            role="status"
            className="m-0 border-b border-line bg-accent/25 px-4 py-2 text-caption font-semibold"
          >
            {notice}
          </p>
        )}

        {data === 'loading' ? (
          <div className="p-4">
            <ListSkeleton kind="rows" count={6} />
          </div>
        ) : data === 'error' ? (
          <p role="alert" className="m-0 p-5 text-danger">
            {t(
              'Không tải được danh sách tài khoản. Hãy thử làm mới.',
              'Could not load accounts. Please refresh.'
            )}
          </p>
        ) : data.recent.length === 0 ? (
          <div className="p-8 text-center text-ink-muted">
            <p className="m-0 font-semibold">
              {t('Không tìm thấy tài khoản phù hợp.', 'No matching accounts found.')}
            </p>
            {hasFilters && (
              <Button size="sm" variant="secondary" className="mt-3" onClick={clearFilters}>
                {t('Xem tất cả tài khoản', 'Show all accounts')}
              </Button>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[44rem] border-collapse text-left text-ui">
                <thead className="bg-surface-muted/70 text-caption text-ink-muted">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-semibold">
                      {t('Người dùng', 'User')}
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">
                      {t('Gói', 'Plan')}
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">
                      {t('Học 30 ngày', '30d Activity')}
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">
                      {t('Vai trò', 'Role')}
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">
                      {t('Trạng thái', 'Status')}
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">
                      {t('Ngày tạo', 'Created')}
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right font-semibold">
                      {t('Theo dõi', 'Inspect')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.recent.map(account => (
                    <tr
                      key={account.id}
                      className="border-t border-line/70 transition-colors hover:bg-surface-muted/35"
                    >
                      <th scope="row" className="px-4 py-2.5 font-normal">
                        <div className="flex items-center gap-2.5">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent/65 text-xs font-bold text-accent-ink">
                            {account.displayName.slice(0, 1).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <strong className="truncate font-semibold text-ink">
                                {account.displayName}
                              </strong>
                              {account.googleLinked && (
                                <span
                                  title={t('Liên kết Google', 'Google linked')}
                                  className="rounded border border-line bg-surface-muted px-1 py-0 text-[10px] font-bold text-ink-muted"
                                >
                                  G
                                </span>
                              )}
                            </div>
                            <span className="block truncate text-caption text-ink-muted">
                              {account.email}
                            </span>
                          </div>
                        </div>
                      </th>
                      <td className="px-3 py-2.5">
                        {account.tier !== 'FREE' ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                            <Crown size={11} aria-hidden="true" />
                            {tierLabel(account.tier, en)}
                          </span>
                        ) : (
                          <span className="text-caption text-ink-muted">
                            {t('Miễn phí', 'Free')}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums">
                        <strong className="block text-ui font-semibold">
                          {num.format(account.events30d)} {t('lượt', 'act.')}
                        </strong>
                        <span className="text-[11px] text-ink-muted">
                          {formatLastActive(account.lastActiveAt, en)}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        {viewerRole === 'OWNER' &&
                        account.status === 'ACTIVE' &&
                        !['ADMIN', 'OWNER'].includes(account.role) ? (
                          <select
                            className="rounded-lg border border-line bg-paper px-2 py-1 text-caption text-ink"
                            aria-label={`${t('Vai trò', 'Role')} · ${account.email}`}
                            value={account.role}
                            disabled={saving}
                            onChange={e =>
                              void changeRole(account, e.target.value as AuthUser['role'])
                            }
                          >
                            {(['USER', 'SUPPORT', 'EDITOR'] as const).map(value => (
                              <option key={value} value={value}>
                                {roleLabel(value, en)}
                              </option>
                            ))}
                          </select>
                        ) : account.role === 'USER' ? (
                          <span className="text-caption text-ink-muted">
                            {t('Học viên', 'Learner')}
                          </span>
                        ) : (
                          <RoleBadge role={account.role} en={en} />
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="inline-flex items-center gap-1.5 text-caption">
                          <span
                            className={cx(
                              'h-2 w-2 rounded-full',
                              account.status === 'ACTIVE' ? 'bg-emerald-500' : 'bg-rose-400'
                            )}
                            aria-hidden="true"
                          />
                          {account.status === 'ACTIVE'
                            ? t('Hoạt động', 'Active')
                            : t('Vô hiệu hóa', 'Deactivated')}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-caption text-ink-muted tabular-nums">
                        <time dateTime={account.createdAt}>
                          {formatShortDate(account.createdAt, en)}
                        </time>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Button
                          size="xs"
                          variant="ghost"
                          onClick={() => setInspected(account)}
                          aria-label={t(
                            `Xem chi tiết ${account.displayName}`,
                            `Inspect ${account.displayName}`
                          )}
                        >
                          <Eye size={14} aria-hidden="true" />
                          {t('Chi tiết', 'Inspect')}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-caption">
                <Button
                  size="xs"
                  variant="secondary"
                  disabled={page === 0 || saving}
                  onClick={() => {
                    setNotice('');
                    setPage(p => Math.max(0, p - 1));
                  }}
                >
                  {t('Trang trước', 'Previous')}
                </Button>
                <span className="font-semibold tabular-nums text-ink-muted">
                  {t('Trang', 'Page')} {page + 1} / {totalPages}
                </span>
                <Button
                  size="xs"
                  variant="secondary"
                  disabled={page + 1 >= totalPages || saving}
                  onClick={() => {
                    setNotice('');
                    setPage(p => p + 1);
                  }}
                >
                  {t('Trang sau', 'Next')}
                </Button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Read-only Learner Detail Modal */}
      {inspected && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspect-user-title"
          onClick={() => setInspected(null)}
        >
          <div
            className="max-h-[85dvh] w-full max-w-xl overflow-y-auto rounded-2xl border border-edge bg-surface p-5 shadow-xl"
            onClick={e => e.stopPropagation()}
          >
            <header className="flex items-start justify-between gap-3 border-b border-line pb-3">
              <div className="min-w-0">
                <h3 id="inspect-user-title" className="m-0 truncate text-section font-bold">
                  {inspected.displayName}
                </h3>
                <p className="mb-0 mt-0.5 truncate text-caption text-ink-muted">
                  {inspected.email} · {t('Tạo ngày', 'Joined')}{' '}
                  {formatShortDate(inspected.createdAt, en)}
                </p>
              </div>
              <Button
                size="xs"
                variant="ghost"
                onClick={() => setInspected(null)}
                aria-label={t('Đóng', 'Close')}
              >
                <X size={16} aria-hidden="true" />
              </Button>
            </header>

            <div className="mt-4 grid gap-4">
              <div className="grid grid-cols-3 gap-2.5 text-caption">
                <div className="rounded-xl border border-line bg-surface-muted/45 p-3">
                  <span className="text-ink-muted">{t('Gói hiện tại', 'Current tier')}</span>
                  <strong className="mt-1 block text-ui">{tierLabel(inspected.tier, en)}</strong>
                </div>
                <div className="rounded-xl border border-line bg-surface-muted/45 p-3">
                  <span className="text-ink-muted">{t('Học 30 ngày', '30d actions')}</span>
                  <strong className="mt-1 block text-ui tabular-nums">
                    {num.format(inspected.events30d)}
                  </strong>
                </div>
                <div className="rounded-xl border border-line bg-surface-muted/45 p-3">
                  <span className="text-ink-muted">{t('Gần nhất', 'Last active')}</span>
                  <strong className="mt-1 block text-ui">
                    {formatLastActive(inspected.lastActiveAt, en)}
                  </strong>
                </div>
              </div>

              {inspectData === 'loading' && (
                <p className="flex items-center gap-2 text-caption text-ink-muted">
                  <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                  {t('Đang tải chi tiết gói & AI…', 'Loading billing & AI details…')}
                </p>
              )}
              {inspectData === 'error' && (
                <p className="m-0 text-caption text-danger">
                  {t(
                    'Chưa tải được thông tin thanh toán của tài khoản này.',
                    'Could not load billing details for this user.'
                  )}
                </p>
              )}
              {inspectData && inspectData !== 'loading' && inspectData !== 'error' && (
                <>
                  <div className="rounded-xl border border-line bg-surface-muted/35 p-3.5">
                    <strong className="flex items-center gap-1.5 text-ui">
                      <Sparkles size={15} aria-hidden="true" className="text-link" />
                      {t('Hạn mức & Điểm AI', 'Entitlement & AI Credits')}
                    </strong>
                    <div className="mt-2 grid gap-1 text-caption text-ink-muted">
                      <span>
                        {t('Hiệu lực đến: ', 'Active until: ')}
                        <strong className="text-ink">
                          {inspectData.entitlement.activeUntil
                            ? formatBillingDate(inspectData.entitlement.activeUntil, en)
                            : t('Gói miễn phí', 'Free plan')}
                        </strong>
                      </span>
                      {inspectData.usage?.credits ? (
                        <span>
                          {t('Điểm AI hôm nay: ', 'AI credits today: ')}
                          <strong className="text-ink tabular-nums">
                            {inspectData.usage.credits.dailyUsed} /{' '}
                            {inspectData.usage.credits.dailyLimit}
                          </strong>
                          {' · '}
                          {t('Còn lại: ', 'Remaining: ')}
                          <strong className="text-ink tabular-nums">
                            {inspectData.usage.credits.remaining}
                          </strong>
                          {inspectData.usage.credits.topupRemaining > 0 && (
                            <>
                              {' '}
                              ({t('Ví nạp', 'Top-up')}: {inspectData.usage.credits.topupRemaining})
                            </>
                          )}
                        </span>
                      ) : (
                        <span>
                          {t('Giới hạn AI/ngày: ', 'Daily AI limit: ')}
                          <strong className="text-ink tabular-nums">
                            {inspectData.entitlement.aiDailyLimit}
                          </strong>
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <h4 className="mb-2 mt-0 text-ui font-bold">
                      {t(
                        `Lịch sử đơn hàng (${inspectData.orders.length})`,
                        `Order history (${inspectData.orders.length})`
                      )}
                    </h4>
                    {inspectData.orders.length === 0 ? (
                      <p className="m-0 text-caption text-ink-muted">
                        {t(
                          'Tài khoản này chưa tạo đơn hàng nào.',
                          'No orders placed by this account.'
                        )}
                      </p>
                    ) : (
                      <ul className="m-0 grid list-none gap-2 p-0 text-caption">
                        {inspectData.orders.slice(0, 6).map(order => (
                          <li
                            key={order.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-line/70 px-3 py-2"
                          >
                            <div className="min-w-0">
                              <strong className="block truncate text-ink">
                                {order.planNameVi}
                              </strong>
                              <span className="text-ink-muted">
                                {formatBillingDate(order.createdAt, en)}
                              </span>
                            </div>
                            <div className="text-right tabular-nums">
                              <strong className="block text-ink">
                                {formatVnd(order.amountVnd, en)}
                              </strong>
                              <span className="text-ink-muted">{order.status}</span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
