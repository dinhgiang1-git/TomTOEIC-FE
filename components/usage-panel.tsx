'use client';

import { Sparkles, Zap } from 'lucide-react';
import { formatBillingDate, type Usage } from '../lib/billing-api';

export function UsagePanel({ usage, en }: { usage: Usage; en: boolean }) {
  const t = (vi: string, eng: string) => (en ? eng : vi);
  const credits = usage.credits;
  const useCreditsView = Boolean(
    credits && (usage.policyVersion >= 3 || credits.topupRemaining > 0)
  );

  if (useCreditsView && credits) {
    const low = Boolean(credits.periodLimit && credits.periodUsed >= 0.8 * credits.periodLimit);
    const barMax = Math.max(1, credits.dailyLimit);
    const barValue = Math.min(barMax, credits.allowanceRemaining);
    const pct = Math.max(0, Math.min(100, (barValue / barMax) * 100));

    return (
      <section
        className="grid grid-cols-1"
        aria-label={t('Điểm AI còn lại', 'Available AI credits')}
      >
        <div className="min-w-0 rounded-xl border border-line bg-surface p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <strong className="inline-flex items-center gap-1.5">
              <Sparkles size={16} aria-hidden="true" />
              {t('Quỹ Điểm AI', 'AI Credits')}
            </strong>
            <span className="font-semibold tabular-nums">
              {t('Còn ', 'Available ')}
              {credits.remaining.toLocaleString(en ? 'en-US' : 'vi-VN')}
              {t(' điểm', ' credits')}
            </span>
          </div>

          <div
            className="my-2 h-2 overflow-hidden rounded-full bg-[var(--app-line)]"
            role="meter"
            aria-valuemin={0}
            aria-valuemax={credits.dailyLimit}
            aria-valuenow={barValue}
            aria-label={t('Điểm AI có thể dùng hôm nay', 'AI credits available today')}
          >
            <div
              className="h-full rounded-full"
              style={{ width: `${pct}%`, background: '#6c8ef5' }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-caption text-ink-muted">
            <span>
              {t('Hôm nay đã dùng ', 'Used today ')}
              {credits.dailyUsed}/{credits.dailyLimit}
              {t(' điểm', ' credits')}
            </span>
            {credits.periodLimit != null && usage.periodResetAt && (
              <span>
                {t('Trong kỳ ', 'Period ')}
                {credits.periodUsed.toLocaleString(en ? 'en-US' : 'vi-VN')}/
                {credits.periodLimit.toLocaleString(en ? 'en-US' : 'vi-VN')} · {t('Đến ', 'Until ')}
                {formatBillingDate(usage.periodResetAt, en)}
              </span>
            )}
          </div>

          {credits.topupRemaining > 0 && (
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-control bg-success/10 px-2.5 py-1 text-caption font-semibold text-success">
              <Zap size={14} aria-hidden="true" />
              {t(
                `Ví nạp dự phòng: +${credits.topupRemaining.toLocaleString('vi-VN')} điểm AI (chỉ trừ khi hết quỹ ngày/kỳ)`,
                `Top-up reserve: +${credits.topupRemaining.toLocaleString('en-US')} AI credits (used after daily/period allowance)`
              )}
            </div>
          )}

          <p className="mb-0 mt-2 text-caption text-ink-muted">
            {t(
              'Trọng số: Ngữ pháp 1đ · Dịch 2đ · Giải thích/Nói/TomWork 3đ · Viết 4đ · Khớp đáp án & tra sẵn 0đ.',
              'Weights: Grammar 1 · Translate 2 · Tutor/Speaking/TomWork 3 · Writing 4 · Exact match & cache 0.'
            )}
          </p>

          {low && credits.remaining > 0 && (
            <div className="mt-1 text-caption">
              {t(
                'Quỹ kỳ này còn tối đa 20%. Bạn có thể nạp thêm Điểm AI nếu đang ôn cấp tốc.',
                '20% or less of your period allowance remains. You can top up AI credits anytime.'
              )}
            </div>
          )}

          {credits.remaining <= 0 && (
            <div className="mt-1 text-caption">
              {t('Cấp lại lúc ', 'Resets at ')}
              {formatBillingDate(credits.nextResetAt, en)}.{' '}
              {t(
                'Bạn vẫn có thể luyện tập, xem đáp án hoặc nạp thêm Điểm AI.',
                'Practice and answer keys remain available, or top up AI credits.'
              )}
            </div>
          )}
        </div>
      </section>
    );
  }

  const active = (['study', 'translation'] as const).filter(
    key => (key === 'study' ? usage.studyAvailable : usage.dictionaryAvailable) !== false
  );
  if (!active.length) return null;

  return (
    <section
      className={active.length === 2 ? 'grid gap-3 sm:grid-cols-2' : 'grid grid-cols-1'}
      aria-label={t('Lượt AI còn lại', 'Available AI turns')}
    >
      {active.map(key => {
        const value = usage[key];
        const low = value.periodLimit && value.periodUsed >= 0.8 * value.periodLimit;
        return (
          <div key={key} className="min-w-0 rounded-xl border border-line bg-surface p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-1">
              <strong>
                {key === 'study'
                  ? t('Học với AI', 'AI coaching')
                  : t('Dịch bằng AI', 'AI translations')}
              </strong>
              <span className="font-semibold tabular-nums">
                {t('Còn ', 'Available ')}
                {value.remaining}
                {t(' lượt', '')}
              </span>
            </div>
            <div
              className="my-2 h-2 overflow-hidden rounded-full bg-[var(--app-line)]"
              role="meter"
              aria-valuemin={0}
              aria-valuemax={value.dailyLimit}
              aria-valuenow={value.remaining}
              aria-label={t('Lượt có thể dùng hôm nay', 'Available today')}
            >
              <div
                className="h-full rounded-full"
                style={{
                  width: (value.remaining / value.dailyLimit) * 100 + '%',
                  background: key === 'study' ? '#91aaf8' : '#54bfa3',
                }}
              />
            </div>
            <div className="text-caption text-ink-muted">
              {t('Hôm nay đã dùng ', 'Used today ')}
              {value.dailyUsed}/{value.dailyLimit}
            </div>
            {value.periodLimit != null && usage.periodResetAt && (
              <div className="text-caption">
                {t('Trong kỳ đã dùng ', 'Period usage ')}
                {value.periodUsed}/{value.periodLimit} · {t('Đến ', 'Until ')}
                {formatBillingDate(usage.periodResetAt, en)}
              </div>
            )}
            {low && value.remaining > 0 ? (
              <div className="text-caption">
                {t('Quỹ kỳ này còn tối đa 20%.', '20% or less of your period allowance remains.')}
              </div>
            ) : null}
            {!value.remaining && (
              <div className="text-caption">
                {t('Kiểm tra lại lúc ', 'Check again at ')}
                {formatBillingDate(value.nextResetAt, en)}.{' '}
                {t(
                  'Bạn vẫn có thể luyện tập và xem đáp án.',
                  'Practice and answer keys remain available.'
                )}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
