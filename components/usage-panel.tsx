'use client';

import { Sparkles, Zap } from 'lucide-react';
import { formatBillingDate, type Usage } from '../lib/billing-api';
import styles from './premium-pricing.module.css';

export function UsagePanel({ usage, en }: { usage: Usage; en: boolean }) {
  const t = (vi: string, eng: string) => (en ? eng : vi);
  const credits = usage.credits;
  const useCreditsView = Boolean(
    credits && (usage.policyVersion >= 3 || credits.topupRemaining > 0)
  );

  if (useCreditsView && credits) {
    const barMax = Math.max(1, credits.dailyLimit);
    const barValue = Math.min(barMax, credits.allowanceRemaining);
    const pct = Math.max(0, Math.min(100, (barValue / barMax) * 100));

    return (
      <div
        className={styles.usageCompact}
        aria-label={t('Điểm AI còn lại', 'Available AI credits')}
      >
        <div className={styles.usageHead}>
          <strong>
            <Sparkles size={14} aria-hidden="true" />
            {t('Điểm AI', 'AI Credits')}
          </strong>
          <span className={styles.usageValue}>
            {t('Còn ', '')}
            {credits.remaining.toLocaleString(en ? 'en-US' : 'vi-VN')}
            {t('đ', ' pts')}
          </span>
        </div>

        <div
          className={styles.usageTrack}
          role="meter"
          aria-valuemin={0}
          aria-valuemax={credits.dailyLimit}
          aria-valuenow={barValue}
          aria-label={t('Điểm AI hôm nay', 'AI credits today')}
        >
          <div className={styles.usageFill} style={{ width: `${pct}%` }} />
        </div>

        <div className={styles.usageFoot}>
          <span>
            {t('Hôm nay: ', 'Today: ')}
            {credits.dailyUsed}/{credits.dailyLimit}
          </span>
          {credits.periodLimit != null && (
            <span>
              {t('Kỳ: ', 'Period: ')}
              {credits.periodUsed.toLocaleString(en ? 'en-US' : 'vi-VN')}/
              {credits.periodLimit.toLocaleString(en ? 'en-US' : 'vi-VN')}
            </span>
          )}
          {credits.topupRemaining > 0 && (
            <span className={styles.usageReserve}>
              <Zap size={12} aria-hidden="true" />+
              {credits.topupRemaining.toLocaleString(en ? 'en-US' : 'vi-VN')}
            </span>
          )}
          {credits.remaining <= 0 && (
            <span>
              {t('Cấp lại ', 'Resets ')}
              {formatBillingDate(credits.nextResetAt, en)}
            </span>
          )}
        </div>
      </div>
    );
  }

  const study = usage.studyAvailable !== false ? usage.study : null;
  if (!study) return null;
  const pct = Math.max(0, Math.min(100, (study.remaining / Math.max(1, study.dailyLimit)) * 100));

  return (
    <div className={styles.usageCompact} aria-label={t('Lượt AI còn lại', 'Available AI turns')}>
      <div className={styles.usageHead}>
        <strong>
          <Sparkles size={14} aria-hidden="true" />
          {t('Học với AI', 'AI coaching')}
        </strong>
        <span className={styles.usageValue}>
          {study.remaining}/{study.dailyLimit}
        </span>
      </div>
      <div
        className={styles.usageTrack}
        role="meter"
        aria-valuemin={0}
        aria-valuemax={study.dailyLimit}
        aria-valuenow={study.remaining}
        aria-label={t('Lượt có thể dùng hôm nay', 'Available today')}
      >
        <div className={styles.usageFill} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
