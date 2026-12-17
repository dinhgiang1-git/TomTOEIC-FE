'use client';

import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Briefcase,
  Compass,
  Crown,
  Database,
  FileCheck2,
  Headphones,
  Mic,
  PenTool,
  Receipt,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useMemo } from 'react';
import type { AdminMonitoringSnapshot } from '../../lib/admin-api';
import { formatVnd, tierLabel, type AdminGrowthAnalytics } from '../../lib/billing-api';
import { cx } from '../../lib/ui-variants';
import { DailyTrendChart, SkillBreakdownBars } from './monitoring-charts';

function formatShortDateTime(iso: string | null, en: boolean): string {
  if (!iso) return en ? 'No activity' : 'Chưa có';
  return new Intl.DateTimeFormat(en ? 'en-GB' : 'vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date(iso));
}

function orderStatusMeta(status: string, en: boolean): { label: string; tone: string } {
  switch (status) {
    case 'PAID':
      return {
        label: en ? 'Paid' : 'Đã trả',
        tone: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
      };
    case 'PENDING':
      return {
        label: en ? 'Pending' : 'Chờ TT',
        tone: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
      };
    case 'CANCELLED':
      return {
        label: en ? 'Cancelled' : 'Đã huỷ',
        tone: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
      };
    default:
      return {
        label: en ? 'Expired' : 'Hết hạn',
        tone: 'bg-surface-muted text-ink-muted border-line',
      };
  }
}

export function OverviewTab({
  monitoring,
  billing,
  en,
  onNavigate,
}: {
  monitoring: AdminMonitoringSnapshot;
  billing: AdminGrowthAnalytics | null;
  en: boolean;
  onNavigate: (tab: 'accounts' | 'revenue' | 'support') => void;
}) {
  const t = (vi: string, english: string) => (en ? english : vi);
  const num = useMemo(() => new Intl.NumberFormat(en ? 'en-US' : 'vi-VN'), [en]);
  const money = (v: number) => formatVnd(v, en);

  const { accounts, engagement, contentInventory } = monitoring;

  const kpis = [
    {
      key: 'users',
      label: t('Tổng tài khoản', 'Total accounts'),
      value: num.format(accounts.total),
      detail: t(
        `+${num.format(accounts.newInWindow)} mới (${monitoring.windowDays}N) · ${num.format(accounts.googleLinked)} Google`,
        `+${num.format(accounts.newInWindow)} new (${monitoring.windowDays}d) · ${num.format(accounts.googleLinked)} Google`
      ),
      icon: Users,
      iconTone: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
      onClick: () => onNavigate('accounts'),
    },
    {
      key: 'activity',
      label: t('Người học hoạt động', 'Active learners'),
      value: `${num.format(engagement.wau)}`,
      badge: `DAU ${num.format(engagement.dau)}`,
      detail: t(
        `${num.format(accounts.activeSessions)} phiên đăng nhập · ${num.format(engagement.totalEvents)} lượt học (${monitoring.windowDays}N)`,
        `${num.format(accounts.activeSessions)} active sessions · ${num.format(engagement.totalEvents)} actions (${monitoring.windowDays}d)`
      ),
      icon: Activity,
      iconTone: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    },
    {
      key: 'revenue',
      label: t(`Doanh thu (${monitoring.windowDays}N)`, `Revenue (${monitoring.windowDays}d)`),
      value: billing ? money(billing.totalGrossVnd) : '—',
      badge: t(
        `${num.format(accounts.activePremium)} Premium`,
        `${num.format(accounts.activePremium)} Premium`
      ),
      detail: billing
        ? t(
            `${num.format(billing.totalPaidOrders)} đơn đã trả · Giảm trừ ${money(billing.totalDiscountVnd)}`,
            `${num.format(billing.totalPaidOrders)} paid orders · Discounts ${money(billing.totalDiscountVnd)}`
          )
        : t('Đang tải số liệu doanh thu…', 'Loading revenue metrics…'),
      icon: TrendingUp,
      iconTone: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
      onClick: () => onNavigate('revenue'),
    },
    {
      key: 'ai',
      label: t(
        `Chi phí AI (${monitoring.windowDays}N)`,
        `Est. AI Cost (${monitoring.windowDays}d)`
      ),
      value: billing ? money(billing.estimatedAiCostVnd) : '—',
      badge:
        billing && billing.totalGrossVnd > 0
          ? `${billing.estimatedGrossMarginPct}% ${t('biên', 'margin')}`
          : undefined,
      detail: billing
        ? t(
            `${num.format(billing.aiUsageByFeature.reduce((s, r) => s + r.usedCalls, 0))} lượt gọi AI · ${num.format(billing.dailyPassRedemptions)} chìa khóa ngày`,
            `${num.format(billing.aiUsageByFeature.reduce((s, r) => s + r.usedCalls, 0))} AI calls · ${num.format(billing.dailyPassRedemptions)} daily passes`
          )
        : t('Đang ước tính chi phí AI…', 'Estimating AI usage…'),
      icon: Sparkles,
      iconTone: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
      onClick: () => onNavigate('revenue'),
    },
  ];

  const inventoryItems = [
    {
      label: t('Từ vựng', 'Vocabulary'),
      primary: `${num.format(contentInventory.vocabWords)} ${t('từ', 'words')}`,
      secondary: `${num.format(contentInventory.vocabBooks)} ${t('bộ từ', 'books')}`,
      icon: BookOpen,
    },
    {
      label: t('Ngữ pháp', 'Grammar'),
      primary: `${num.format(contentInventory.grammarPatterns)} ${t('mẫu câu', 'patterns')}`,
      secondary: `${num.format(contentInventory.grammarBooks)} ${t('sách', 'books')} · ${num.format(contentInventory.grammarExercises + contentInventory.grammarMcq)} ${t('bài', 'items')}`,
      icon: Compass,
    },
    {
      label: t('Nghe & Dictation', 'Listening'),
      primary: `${num.format(contentInventory.listeningVideos)} ${t('video', 'videos')}`,
      secondary: `${num.format(contentInventory.listeningCues)} ${t('câu thoại', 'cues')}`,
      warning:
        contentInventory.listeningCueFlags > 0
          ? t(
              `${contentInventory.listeningCueFlags} báo lỗi`,
              `${contentInventory.listeningCueFlags} flagged`
            )
          : undefined,
      icon: Headphones,
    },
    {
      label: t('Đề thi thử', 'Mock Exams'),
      primary: `${num.format(contentInventory.examTestsPublished)} / ${num.format(contentInventory.examTestsTotal)} ${t('đề', 'tests')}`,
      secondary: `${num.format(contentInventory.examQuestions)} ${t('câu hỏi', 'questions')}`,
      icon: FileCheck2,
    },
    {
      label: t('Luyện viết', 'Writing'),
      primary: `${num.format(contentInventory.writingPromptsPublished)} ${t('đề', 'prompts')}`,
      secondary: t(
        `${num.format(engagement.writingAttempts)} bài nộp (${monitoring.windowDays}N)`,
        `${num.format(engagement.writingAttempts)} attempts (${monitoring.windowDays}d)`
      ),
      icon: PenTool,
    },
    {
      label: t('Luyện nói', 'Speaking'),
      primary: `${num.format(contentInventory.speakingPromptsPublished)} ${t('đề', 'prompts')}`,
      secondary: t(
        `${num.format(engagement.speakingAttempts)} lượt nói (${monitoring.windowDays}N)`,
        `${num.format(engagement.speakingAttempts)} attempts (${monitoring.windowDays}d)`
      ),
      icon: Mic,
    },
    {
      label: 'TomWork',
      primary: `${num.format(contentInventory.workplaceScenariosActive)} ${t('kịch bản', 'scenarios')}`,
      secondary: t(
        `${num.format(engagement.workplaceSessions)} phiên (${monitoring.windowDays}N)`,
        `${num.format(engagement.workplaceSessions)} sessions (${monitoring.windowDays}d)`
      ),
      icon: Briefcase,
    },
    {
      label: t('Kiểm tra đầu vào', 'Diagnostic'),
      primary: `${num.format(contentInventory.diagnosticQuestionsActive)} ${t('câu', 'questions')}`,
      secondary: t(
        `${num.format(engagement.examAttempts)} lượt thi (${monitoring.windowDays}N)`,
        `${num.format(engagement.examAttempts)} exam runs (${monitoring.windowDays}d)`
      ),
      icon: Database,
    },
  ];

  return (
    <div className="grid gap-4">
      {/* Row 1: Executive KPIs */}
      <section
        aria-label={t('Chỉ số cốt lõi', 'Key metrics')}
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        {kpis.map(item => {
          const Icon = item.icon;
          const clickable = Boolean(item.onClick);
          return (
            <article
              key={item.key}
              onClick={item.onClick}
              role={clickable ? 'button' : undefined}
              tabIndex={clickable ? 0 : undefined}
              onKeyDown={
                clickable
                  ? e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        item.onClick?.();
                      }
                    }
                  : undefined
              }
              className={cx(
                'group flex flex-col justify-between gap-2.5 rounded-[0.95rem] border border-edge bg-surface p-4 transition-colors',
                clickable && 'cursor-pointer hover:border-link'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-caption font-semibold text-ink-muted">
                  <span className={cx('grid h-7 w-7 place-items-center rounded-lg', item.iconTone)}>
                    <Icon size={15} aria-hidden="true" />
                  </span>
                  {item.label}
                </span>
                {item.badge ? (
                  <span className="rounded-full border border-line bg-surface-muted px-2 py-0.5 text-[11px] font-semibold text-ink tabular-nums">
                    {item.badge}
                  </span>
                ) : clickable ? (
                  <ArrowUpRight
                    size={15}
                    aria-hidden="true"
                    className="text-ink-muted opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-link"
                  />
                ) : null}
              </div>
              <div>
                <strong className="block text-[1.7rem] font-extrabold leading-tight tracking-tight tabular-nums">
                  {item.value}
                </strong>
                <p className="mb-0 mt-1 text-caption text-ink-muted">{item.detail}</p>
              </div>
            </article>
          );
        })}
      </section>

      {/* Row 2: Daily Pulse Chart + Skill Breakdown */}
      <section className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <DailyTrendChart series={monitoring.dailySeries} en={en} />
        <SkillBreakdownBars items={monitoring.domainActivity} en={en} />
      </section>

      {/* Row 3: Read-only Content Inventory + Top Learners & Recent Orders */}
      <section className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        {/* Read-only Content Inventory */}
        <article className="flex flex-col gap-3 rounded-[0.95rem] border border-edge bg-surface p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="m-0 flex items-center gap-2 text-learning font-bold">
                <Database size={17} aria-hidden="true" className="text-link" />
                {t('Kho nội dung đang chạy', 'Live content inventory')}
              </h2>
              <p className="mb-0 mt-0.5 text-caption text-ink-muted">
                {t(
                  'Chỉ theo dõi số liệu đồng bộ từ AI / script — không cần nhập tay trên dashboard.',
                  'Read-only live counts synced via AI & scripts — no manual editing needed here.'
                )}
              </p>
            </div>
            {contentInventory.listeningCueFlags > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <AlertTriangle size={13} aria-hidden="true" />
                {t(
                  `${contentInventory.listeningCueFlags} cờ lỗi nghe`,
                  `${contentInventory.listeningCueFlags} audio flags`
                )}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {inventoryItems.map(item => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="flex flex-col justify-between gap-1.5 rounded-xl border border-line bg-surface-muted/45 p-3"
                >
                  <div className="flex items-center justify-between gap-1 text-caption font-semibold text-ink-muted">
                    <span className="truncate">{item.label}</span>
                    <Icon size={14} aria-hidden="true" className="shrink-0 opacity-75" />
                  </div>
                  <div>
                    <strong className="block text-ui font-bold leading-snug tabular-nums">
                      {item.primary}
                    </strong>
                    <span className="block text-[11px] leading-snug text-ink-muted">
                      {item.secondary}
                    </span>
                    {item.warning && (
                      <span className="mt-1 inline-block rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                        {item.warning}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </article>

        {/* Right column: Top Active Learners + Recent Orders */}
        <div className="grid gap-4">
          {/* Top Active Learners */}
          <article className="flex flex-col gap-3 rounded-[0.95rem] border border-edge bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="m-0 flex items-center gap-2 text-learning font-bold">
                <Crown size={17} aria-hidden="true" className="text-amber-500" />
                {t(
                  `Học viên tích cực (${monitoring.windowDays}N)`,
                  `Most active learners (${monitoring.windowDays}d)`
                )}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('accounts')}
                className="border-0 bg-transparent p-0 text-caption font-semibold text-link hover:underline cursor-pointer"
              >
                {t('Tất cả →', 'All →')}
              </button>
            </div>
            {monitoring.topLearners.length === 0 ? (
              <p className="m-0 py-3 text-caption text-ink-muted">
                {t(
                  'Chưa có dữ liệu học viên hoạt động trong khoảng thời gian này.',
                  'No learner activity recorded in this window yet.'
                )}
              </p>
            ) : (
              <ul className="m-0 grid list-none gap-2 p-0">
                {monitoring.topLearners.map(learner => (
                  <li
                    key={learner.userId}
                    className="flex items-center justify-between gap-3 rounded-lg border border-line/70 bg-surface-muted/35 px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent/70 text-xs font-bold text-accent-ink">
                        {learner.displayName.slice(0, 1).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <strong className="truncate text-ui">{learner.displayName}</strong>
                          {learner.tier !== 'FREE' && (
                            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                              {tierLabel(learner.tier, en)}
                            </span>
                          )}
                        </div>
                        <span className="block truncate text-[11px] text-ink-muted">
                          {learner.email}
                        </span>
                      </div>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <strong className="block text-ui">
                        {num.format(learner.eventsCount)} {t('lượt', 'act.')}
                      </strong>
                      <span className="text-[11px] text-ink-muted">
                        {formatShortDateTime(learner.lastActiveAt, en)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </article>

          {/* Recent Orders */}
          <article className="flex flex-col gap-3 rounded-[0.95rem] border border-edge bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="m-0 flex items-center gap-2 text-learning font-bold">
                <Receipt size={17} aria-hidden="true" className="text-link" />
                {t('Đơn hàng gần đây', 'Recent orders')}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('revenue')}
                className="border-0 bg-transparent p-0 text-caption font-semibold text-link hover:underline cursor-pointer"
              >
                {t('Doanh thu →', 'Revenue →')}
              </button>
            </div>
            {monitoring.recentOrders.length === 0 ? (
              <p className="m-0 py-3 text-caption text-ink-muted">
                {t('Chưa phát sinh đơn hàng nào.', 'No billing orders yet.')}
              </p>
            ) : (
              <ul className="m-0 grid list-none gap-2 p-0">
                {monitoring.recentOrders.slice(0, 5).map(order => {
                  const st = orderStatusMeta(order.status, en);
                  return (
                    <li
                      key={order.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-line/70 bg-surface-muted/35 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <strong className="block truncate text-ui">{order.displayName}</strong>
                        <span className="block truncate text-[11px] text-ink-muted">
                          {order.planNameVi} ·{' '}
                          {formatShortDateTime(order.paidAt ?? order.createdAt, en)}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 tabular-nums">
                        <strong className="text-ui">{money(order.amountVnd)}</strong>
                        <span
                          className={cx(
                            'rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                            st.tone
                          )}
                        >
                          {st.label}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </article>
        </div>
      </section>
    </div>
  );
}
