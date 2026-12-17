'use client';

import { Crown, Gift, KeyRound, Receipt, Share2, Sparkles, TrendingUp, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { MonitoringDailyPoint, MonitoringRecentOrder } from '../lib/admin-api';
import {
  formatBillingDate,
  formatVnd,
  loadAdminBillingAnalytics,
  type AdminGrowthAnalytics,
} from '../lib/billing-api';
import { cx } from '../lib/ui-variants';
import { usePreferences } from './preferences-provider';
import { DailyTrendChart } from './admin/monitoring-charts';
import { ListSkeleton, StatsSkeleton } from './ui/loading-skeleton';

function orderStatusBadge(status: string, en: boolean) {
  switch (status) {
    case 'PAID':
      return {
        label: en ? 'Paid' : 'Đã thanh toán',
        cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
      };
    case 'PENDING':
      return {
        label: en ? 'Pending' : 'Đang chờ',
        cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
      };
    case 'CANCELLED':
      return {
        label: en ? 'Cancelled' : 'Đã huỷ',
        cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
      };
    default:
      return {
        label: en ? 'Expired' : 'Hết hạn',
        cls: 'bg-surface-muted text-ink-muted border-line',
      };
  }
}

export function AdminBillingAnalytics({
  days = 30,
  externalData,
  dailySeries = [],
  recentOrders = [],
  revision = 0,
}: {
  days?: 7 | 30 | 90;
  externalData?: AdminGrowthAnalytics | 'loading' | 'error' | null;
  dailySeries?: MonitoringDailyPoint[];
  recentOrders?: MonitoringRecentOrder[];
  revision?: number;
}) {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const t = (vi: string, english: string) => (en ? english : vi);
  const money = (v: number) => formatVnd(v, en);

  const [internalData, setInternalData] = useState<AdminGrowthAnalytics | 'loading' | 'error'>(
    'loading'
  );
  const managed = externalData !== undefined;

  useEffect(() => {
    if (managed) return;
    const controller = new AbortController();
    setInternalData('loading');
    loadAdminBillingAnalytics(days, controller.signal)
      .then(res => {
        if (!controller.signal.aborted) setInternalData(res);
      })
      .catch(() => {
        if (!controller.signal.aborted) setInternalData('error');
      });
    return () => controller.abort();
  }, [days, revision, managed]);

  const data = managed ? (externalData ?? 'loading') : internalData;

  if (data === 'loading') {
    return (
      <div className="grid gap-4">
        <StatsSkeleton label={t('Đang tải số liệu doanh thu…', 'Loading analytics…')} />
        <ListSkeleton kind="rows" count={4} />
      </div>
    );
  }

  if (data === 'error') {
    return (
      <p role="alert" className="rounded-[0.95rem] border border-edge bg-surface p-5 text-danger">
        {t(
          'Không tải được báo cáo doanh thu lúc này.',
          'Could not load billing analytics right now.'
        )}
      </p>
    );
  }

  const maxAiPoints = Math.max(1, ...data.aiUsageByFeature.map(r => r.pointsUsed));

  return (
    <section
      className="grid gap-4"
      aria-label={t('Thống kê Doanh thu và Tăng trưởng', 'Revenue & Growth Analytics')}
    >
      {/* Core Revenue & AI Margin KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-[0.95rem] border border-edge bg-surface p-4">
          <p className="m-0 flex items-center gap-1.5 text-caption font-semibold text-ink-muted">
            <TrendingUp size={15} aria-hidden="true" className="text-amber-500" />
            {t('Tổng doanh thu', 'Gross revenue')} ({data.windowDays}N)
          </p>
          <strong className="mt-1.5 block text-[1.65rem] font-extrabold leading-tight tabular-nums">
            {money(data.totalGrossVnd)}
          </strong>
          <span className="mt-1 block text-caption text-ink-muted">
            {data.totalPaidOrders} {t('đơn đã trả', 'paid orders')} · {t('Giảm trừ ', 'Discounts ')}
            {money(data.totalDiscountVnd)}
          </span>
        </article>

        <article className="rounded-[0.95rem] border border-edge bg-surface p-4">
          <p className="m-0 flex items-center gap-1.5 text-caption font-semibold text-ink-muted">
            <Crown size={15} aria-hidden="true" className="text-sky-500" />
            {t('Premium đang hoạt động', 'Active Premium users')}
          </p>
          <strong className="mt-1.5 block text-[1.65rem] font-extrabold leading-tight tabular-nums">
            {data.activePremiumUsers}
          </strong>
          <span className="mt-1 block text-caption text-ink-muted">
            Sprint → Quý/Năm: {data.sprintUpgraders}/{data.sprintBuyers}
            {data.sprintBuyers > 0
              ? ` (${Math.round((data.sprintUpgraders * 100) / data.sprintBuyers)}%)`
              : ''}
          </span>
        </article>

        <article className="rounded-[0.95rem] border border-edge bg-surface p-4">
          <p className="m-0 flex items-center gap-1.5 text-caption font-semibold text-ink-muted">
            <Sparkles size={15} aria-hidden="true" className="text-violet-500" />
            {t('Chi phí AI ước tính', 'Est. AI cost')} ({data.windowDays}N)
          </p>
          <strong className="mt-1.5 block text-[1.65rem] font-extrabold leading-tight tabular-nums">
            {money(data.estimatedAiCostVnd)}
          </strong>
          <span className="mt-1 block text-caption text-ink-muted">
            {t('Biên lợi nhuận gộp AI: ', 'Est. AI gross margin: ')}
            <strong className="text-ink">{data.estimatedGrossMarginPct}%</strong>
          </span>
        </article>

        <article className="rounded-[0.95rem] border border-edge bg-surface p-4">
          <p className="m-0 flex items-center gap-1.5 text-caption font-semibold text-ink-muted">
            <KeyRound size={15} aria-hidden="true" className="text-emerald-500" />
            {t('Chìa khóa ngày', 'Daily Unlock Passes')}
          </p>
          <strong className="mt-1.5 block text-[1.65rem] font-extrabold leading-tight tabular-nums">
            {data.dailyPassRedemptions}
          </strong>
          <span className="mt-1 block text-caption text-ink-muted">
            {data.dailyPassLearners} {t('người học Free đã trải nghiệm', 'unique Free learners')}
          </span>
        </article>
      </div>

      {/* Daily Revenue Chart */}
      {dailySeries.length > 0 && (
        <DailyTrendChart
          series={dailySeries}
          en={en}
          defaultMetric="revenueVnd"
          allowedMetrics={['revenueVnd', 'signups']}
          title={t('Biểu đồ doanh thu theo ngày', 'Daily revenue trend')}
        />
      )}

      {/* Growth Loops */}
      <div className="grid gap-3 md:grid-cols-3">
        <article className="rounded-[0.95rem] border border-line bg-surface p-4">
          <strong className="flex items-center gap-1.5 text-ui">
            <Share2 size={15} aria-hidden="true" className="text-link" />
            {t('Viral Referral', 'Viral Referrals')}
          </strong>
          <p className="mb-0 mt-1 text-caption text-ink-muted">
            {t('Hợp lệ / Tổng mời: ', 'Qualified / Total: ')}
            <strong className="text-ink tabular-nums">
              {data.referralsQualified}/{data.referralsTotal}
            </strong>{' '}
            · {data.referralRewardDays} {t('ngày thưởng', 'reward days')}
          </p>
        </article>
        <article className="rounded-[0.95rem] border border-line bg-surface p-4">
          <strong className="flex items-center gap-1.5 text-ui">
            <Gift size={15} aria-hidden="true" className="text-link" />
            {t('Vé tặng bạn 7 ngày', '7-Day Friend Gift Passes')}
          </strong>
          <p className="mb-0 mt-1 text-caption text-ink-muted">
            {t('Đã nhận / Đã phát hành: ', 'Redeemed / Minted: ')}
            <strong className="text-ink tabular-nums">
              {data.giftPassesRedeemed}/{data.giftPassesMinted}
            </strong>
          </p>
        </article>
        <article className="rounded-[0.95rem] border border-line bg-surface p-4">
          <strong className="flex items-center gap-1.5 text-ui">
            <Users size={15} aria-hidden="true" className="text-link" />
            {t('Suất Nhóm Học Chung', 'Study Squad Seats')}
          </strong>
          <p className="mb-0 mt-1 text-caption text-ink-muted">
            {t('Đã kích hoạt / Đã tạo: ', 'Claimed / Minted: ')}
            <strong className="text-ink tabular-nums">
              {data.squadSeatsRedeemed}/{data.squadSeatsMinted}
            </strong>
          </p>
        </article>
      </div>

      {/* Plan Revenue & AI Feature Usage */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="overflow-x-auto rounded-[0.95rem] border border-edge bg-surface p-4">
          <h3 className="mb-3 mt-0 text-learning font-bold">
            {t('Doanh thu theo gói', 'Revenue by plan')}
          </h3>
          {data.revenueByPlan.length === 0 ? (
            <p className="m-0 text-caption text-ink-muted">
              {t(
                'Chưa có đơn hàng đã thanh toán trong khoảng thời gian này.',
                'No paid orders in this window.'
              )}
            </p>
          ) : (
            <table className="w-full border-collapse text-left text-ui">
              <thead>
                <tr className="border-b border-line text-caption text-ink-muted">
                  <th className="py-2 font-semibold">{t('Gói', 'Plan')}</th>
                  <th className="py-2 text-right font-semibold">{t('Đơn', 'Orders')}</th>
                  <th className="py-2 text-right font-semibold">{t('Doanh thu', 'Gross')}</th>
                </tr>
              </thead>
              <tbody>
                {data.revenueByPlan.map(row => (
                  <tr key={row.planCode} className="border-b border-line/60 last:border-0">
                    <td className="py-2.5">
                      <strong>{row.planNameVi}</strong>
                      <span className="ml-1.5 text-caption text-ink-muted">({row.planType})</span>
                    </td>
                    <td className="py-2.5 text-right tabular-nums">{row.paidOrders}</td>
                    <td className="py-2.5 text-right font-semibold tabular-nums">
                      {money(row.grossVnd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="overflow-x-auto rounded-[0.95rem] border border-edge bg-surface p-4">
          <h3 className="mb-3 mt-0 text-learning font-bold">
            {t('Tiêu thụ Điểm AI theo tính năng', 'AI Credit Usage by Feature')}
          </h3>
          {data.aiUsageByFeature.length === 0 ? (
            <p className="m-0 text-caption text-ink-muted">
              {t('Chưa có lượt gọi AI trong khoảng thời gian này.', 'No AI calls in this window.')}
            </p>
          ) : (
            <div className="grid gap-3">
              {data.aiUsageByFeature.map(row => {
                const widthPct = Math.max(4, Math.round((row.pointsUsed / maxAiPoints) * 100));
                return (
                  <div key={row.feature} className="grid gap-1">
                    <div className="flex items-center justify-between gap-2 text-caption">
                      <span className="font-mono font-semibold text-ink">{row.feature}</span>
                      <span className="tabular-nums text-ink-muted">
                        <strong className="text-ink">{row.pointsUsed}</strong> {t('điểm', 'pts')} ·{' '}
                        {row.usedCalls} {t('lượt', 'calls')} ·{' '}
                        <strong className="text-ink">{money(row.estimatedVnd)}</strong>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                      <div
                        className="h-full rounded-full bg-violet-400"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders Ledger */}
      <div className="overflow-x-auto rounded-[0.95rem] border border-edge bg-surface p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="m-0 flex items-center gap-2 text-learning font-bold">
            <Receipt size={17} aria-hidden="true" className="text-link" />
            {t('Giao dịch gần đây', 'Recent transactions')}
          </h3>
          <span className="text-caption text-ink-muted">
            {t('10 đơn hàng mới nhất', 'Latest 10 orders')}
          </span>
        </div>
        {recentOrders.length === 0 ? (
          <p className="m-0 text-caption text-ink-muted">
            {t('Chưa có giao dịch nào trong hệ thống.', 'No transactions recorded yet.')}
          </p>
        ) : (
          <table className="w-full min-w-[38rem] border-collapse text-left text-ui">
            <thead>
              <tr className="border-b border-line text-caption text-ink-muted">
                <th className="py-2 font-semibold">{t('Học viên', 'Learner')}</th>
                <th className="py-2 font-semibold">{t('Gói', 'Plan')}</th>
                <th className="py-2 font-semibold">{t('Kênh', 'Provider')}</th>
                <th className="py-2 text-right font-semibold">{t('Số tiền', 'Amount')}</th>
                <th className="py-2 text-right font-semibold">{t('Trạng thái', 'Status')}</th>
                <th className="py-2 text-right font-semibold">{t('Thời gian', 'Time')}</th>
              </tr>
            </thead>
            <tbody>
              {recentOrders.map(order => {
                const badge = orderStatusBadge(order.status, en);
                return (
                  <tr key={order.id} className="border-b border-line/60 last:border-0">
                    <td className="py-2.5">
                      <strong className="block text-ui">{order.displayName}</strong>
                      <span className="text-caption text-ink-muted">{order.email}</span>
                    </td>
                    <td className="py-2.5 text-caption font-semibold">{order.planNameVi}</td>
                    <td className="py-2.5 font-mono text-caption text-ink-muted">
                      {order.provider}
                    </td>
                    <td className="py-2.5 text-right font-semibold tabular-nums">
                      {money(order.amountVnd)}
                    </td>
                    <td className="py-2.5 text-right">
                      <span
                        className={cx(
                          'inline-block rounded-full border px-2 py-0.5 text-xs font-semibold',
                          badge.cls
                        )}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="py-2.5 text-right text-caption text-ink-muted tabular-nums">
                      {formatBillingDate(order.paidAt ?? order.createdAt, en)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
