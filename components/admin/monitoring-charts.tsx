'use client';

import { useMemo, useState } from 'react';
import type { MonitoringDailyPoint, MonitoringDomainActivity } from '../../lib/admin-api';
import { formatVnd } from '../../lib/billing-api';
import { cx } from '../../lib/ui-variants';

export type TrendMetric = 'learningEvents' | 'activeLearners' | 'signups' | 'revenueVnd';

const METRIC_META: Record<
  TrendMetric,
  {
    vi: string;
    en: string;
    barClass: string;
    barActiveClass: string;
    dotColor: string;
  }
> = {
  learningEvents: {
    vi: 'Lượt học',
    en: 'Learning actions',
    barClass: 'fill-[hsl(var(--primary)/0.65)]',
    barActiveClass: 'fill-[hsl(var(--primary))]',
    dotColor: 'hsl(var(--primary))',
  },
  activeLearners: {
    vi: 'Người học/ngày',
    en: 'Active learners',
    barClass: 'fill-[hsl(var(--success)/0.65)]',
    barActiveClass: 'fill-[hsl(var(--success))]',
    dotColor: 'hsl(var(--success))',
  },
  signups: {
    vi: 'Đăng ký mới',
    en: 'New signups',
    barClass: 'fill-sky-400/70',
    barActiveClass: 'fill-sky-400',
    dotColor: '#38bdf8',
  },
  revenueVnd: {
    vi: 'Doanh thu',
    en: 'Revenue',
    barClass: 'fill-[hsl(var(--warning)/0.75)]',
    barActiveClass: 'fill-[hsl(var(--warning))]',
    dotColor: 'hsl(var(--warning))',
  },
};

function shortDayLabel(isoDate: string): string {
  const [, month, day] = isoDate.split('-');
  return month && day ? `${day}/${month}` : isoDate;
}

export function DailyTrendChart({
  series,
  en,
  defaultMetric = 'learningEvents',
  allowedMetrics = ['learningEvents', 'activeLearners', 'signups', 'revenueVnd'],
  title,
  subtitle,
}: {
  series: MonitoringDailyPoint[];
  en: boolean;
  defaultMetric?: TrendMetric;
  allowedMetrics?: TrendMetric[];
  title?: string;
  subtitle?: string;
}) {
  const [metric, setMetric] = useState<TrendMetric>(defaultMetric);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const number = useMemo(() => new Intl.NumberFormat(en ? 'en-US' : 'vi-VN'), [en]);

  const values = useMemo(() => series.map(point => point[metric]), [series, metric]);
  const maxVal = useMemo(() => Math.max(1, ...values), [values]);
  const totalVal = useMemo(() => values.reduce((acc, v) => acc + v, 0), [values]);
  const peakVal = useMemo(() => (values.length ? Math.max(...values) : 0), [values]);
  const activePoint = hoveredIdx !== null ? series[hoveredIdx] : null;
  const meta = METRIC_META[metric];

  const formatMetricValue = (v: number) =>
    metric === 'revenueVnd' ? formatVnd(v, en) : number.format(v);

  // SVG dimensions
  const width = 640;
  const height = 196;
  const padTop = 14;
  const padBottom = 26;
  const padX = 6;
  const chartW = width - padX * 2;
  const chartH = height - padTop - padBottom;
  const count = Math.max(1, series.length);
  const slotW = chartW / count;
  const barW = Math.max(3, Math.min(24, slotW * 0.64));

  // X-axis tick indices (max ~6 clean labels)
  const tickStep = Math.max(1, Math.ceil(count / 6));

  return (
    <article className="flex flex-col justify-between gap-3 rounded-[0.95rem] border border-edge bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="m-0 text-learning font-bold">
            {title ?? (en ? 'Daily activity & growth pulse' : 'Nhịp độ hoạt động & tăng trưởng')}
          </h2>
          <p className="mb-0 mt-0.5 text-caption text-ink-muted">
            {subtitle ??
              (activePoint
                ? `${shortDayLabel(activePoint.date)}: ${formatMetricValue(activePoint[metric])}${
                    metric === 'revenueVnd'
                      ? ` · ${activePoint.paidOrders} ${en ? 'orders' : 'đơn'}`
                      : metric === 'learningEvents'
                        ? ` · ${activePoint.activeLearners} ${en ? 'learners' : 'người học'}`
                        : ''
                  }`
                : `${en ? 'Total' : 'Tổng'}: ${formatMetricValue(totalVal)} · ${en ? 'Peak/day' : 'Đỉnh/ngày'}: ${formatMetricValue(peakVal)}`)}
          </p>
        </div>

        {allowedMetrics.length > 1 && (
          <div
            className="flex flex-wrap items-center gap-1 rounded-lg border border-line bg-surface-muted p-0.5"
            role="group"
          >
            {allowedMetrics.map(key => {
              const active = key === metric;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setMetric(key);
                    setHoveredIdx(null);
                  }}
                  aria-pressed={active}
                  className={cx(
                    'rounded-md border-0 px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer',
                    active
                      ? 'bg-surface text-ink shadow-xs'
                      : 'bg-transparent text-ink-muted hover:text-ink'
                  )}
                >
                  {en ? METRIC_META[key].en : METRIC_META[key].vi}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {series.length === 0 ? (
        <div className="grid h-44 place-items-center rounded-xl border border-dashed border-line text-caption text-ink-muted">
          {en ? 'No time-series data yet.' : 'Chưa có dữ liệu theo ngày.'}
        </div>
      ) : (
        <div className="relative w-full">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="block h-48 w-full overflow-visible select-none"
            role="img"
            aria-label={en ? `${meta.en} trend chart` : `Biểu đồ ${meta.vi}`}
            onMouseLeave={() => setHoveredIdx(null)}
          >
            {/* Horizontal grid lines */}
            {[0, 0.5, 1].map(ratio => {
              const y = padTop + chartH * (1 - ratio);
              return (
                <g key={ratio}>
                  <line
                    x1={padX}
                    x2={width - padX}
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity={ratio === 0 ? 0.22 : 0.1}
                    strokeDasharray={ratio === 0 ? undefined : '3 4'}
                  />
                </g>
              );
            })}

            {/* Bars + hover hit areas */}
            {series.map((point, idx) => {
              const val = point[metric];
              const h = val > 0 ? Math.max(4, (val / maxVal) * chartH) : 2;
              const xCenter = padX + idx * slotW + slotW / 2;
              const xBar = xCenter - barW / 2;
              const yBar = padTop + chartH - h;
              const isHovered = hoveredIdx === idx;
              const showTick = idx === 0 || idx === series.length - 1 || idx % tickStep === 0;

              return (
                <g
                  key={point.date}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onFocus={() => setHoveredIdx(idx)}
                  className="cursor-pointer"
                >
                  {/* Full-height invisible hover column */}
                  <rect
                    x={padX + idx * slotW}
                    y={padTop}
                    width={slotW}
                    height={chartH}
                    fill={isHovered ? 'currentColor' : 'transparent'}
                    fillOpacity={isHovered ? 0.06 : 0}
                    rx={3}
                  />
                  {/* Actual bar */}
                  <rect
                    x={xBar}
                    y={yBar}
                    width={barW}
                    height={h}
                    rx={Math.min(4, barW / 2)}
                    className={cx(
                      'transition-opacity duration-150',
                      val === 0
                        ? 'fill-current opacity-15'
                        : isHovered
                          ? meta.barActiveClass
                          : meta.barClass
                    )}
                  />
                  {/* Date tick */}
                  {showTick && (
                    <text
                      x={xCenter}
                      y={height - 6}
                      textAnchor={
                        idx === 0 ? 'start' : idx === series.length - 1 ? 'end' : 'middle'
                      }
                      className="fill-[var(--app-ink-muted)] text-[10px]"
                    >
                      {shortDayLabel(point.date)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </article>
  );
}

const DOMAIN_META: Record<string, { vi: string; en: string; bar: string }> = {
  VOCABULARY: { vi: 'Từ vựng', en: 'Vocabulary', bar: 'bg-sky-400' },
  GRAMMAR: { vi: 'Ngữ pháp', en: 'Grammar', bar: 'bg-violet-400' },
  LISTENING: { vi: 'Nghe & Dictation', en: 'Listening', bar: 'bg-emerald-400' },
  EXAM: { vi: 'Thi thử TOEIC', en: 'Mock Exams', bar: 'bg-amber-400' },
  WRITING: { vi: 'Luyện viết', en: 'Writing', bar: 'bg-rose-400' },
  SPEAKING: { vi: 'Luyện nói', en: 'Speaking', bar: 'bg-cyan-400' },
  DIAGNOSTIC: { vi: 'Đầu vào', en: 'Diagnostic', bar: 'bg-indigo-400' },
};

const ORDERED_DOMAINS = [
  'VOCABULARY',
  'GRAMMAR',
  'LISTENING',
  'EXAM',
  'WRITING',
  'SPEAKING',
  'DIAGNOSTIC',
] as const;

export function SkillBreakdownBars({
  items,
  en,
}: {
  items: MonitoringDomainActivity[];
  en: boolean;
}) {
  const number = useMemo(() => new Intl.NumberFormat(en ? 'en-US' : 'vi-VN'), [en]);
  const byDomain = useMemo(() => {
    const map = new Map<string, MonitoringDomainActivity>();
    items.forEach(item => map.set(item.domain, item));
    return map;
  }, [items]);

  const rows = useMemo(() => {
    const base = ORDERED_DOMAINS.map(
      domain => byDomain.get(domain) ?? { domain, events: 0, learners: 0, accuracyPct: null }
    );
    return base.sort((a, b) => b.events - a.events);
  }, [byDomain]);

  const totalEvents = rows.reduce((sum, r) => sum + r.events, 0);
  const maxEvents = Math.max(1, ...rows.map(r => r.events));

  return (
    <article className="flex flex-col gap-3 rounded-[0.95rem] border border-edge bg-surface p-4">
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <h2 className="m-0 text-learning font-bold">
            {en ? 'Activity by skill' : 'Phân bổ học theo kỹ năng'}
          </h2>
          <p className="mb-0 mt-0.5 text-caption text-ink-muted">
            {totalEvents > 0
              ? en
                ? `${number.format(totalEvents)} tracked learning actions`
                : `${number.format(totalEvents)} lượt tương tác học tập`
              : en
                ? 'No learning events recorded in this period'
                : 'Chưa có lượt học nào trong khoảng thời gian này'}
          </p>
        </div>
      </div>

      <div className="grid gap-2.5">
        {rows.map(row => {
          const meta = DOMAIN_META[row.domain] ?? {
            vi: row.domain,
            en: row.domain,
            bar: 'bg-action',
          };
          const pct =
            totalEvents > 0
              ? Math.max(row.events > 0 ? 4 : 0, Math.round((row.events / maxEvents) * 100))
              : 0;
          return (
            <div key={row.domain} className="grid gap-1">
              <div className="flex items-center justify-between gap-2 text-caption">
                <span className="font-semibold text-ink">{en ? meta.en : meta.vi}</span>
                <span className="flex items-center gap-2 text-ink-muted tabular-nums">
                  {row.accuracyPct !== null && (
                    <span className="rounded bg-surface-muted px-1.5 py-0.5 text-[11px] font-semibold text-ink">
                      {row.accuracyPct}% {en ? 'acc' : 'đúng'}
                    </span>
                  )}
                  <span>
                    <strong className="text-ink">{number.format(row.events)}</strong> ·{' '}
                    {number.format(row.learners)} {en ? 'users' : 'HV'}
                  </span>
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                <div
                  className={cx('h-full rounded-full transition-all duration-300', meta.bar)}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </article>
  );
}
