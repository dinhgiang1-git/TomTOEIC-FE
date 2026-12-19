import {
  BookOpen,
  Crown,
  Headphones,
  KeyRound,
  Languages,
  LibraryBig,
  MessagesSquare,
  Mic,
  NotebookPen,
  ScrollText,
  Sparkles,
} from 'lucide-react';
import type { BillingPlansResponse, PlanView } from '../lib/billing-api';
import styles from './premium-pricing.module.css';

type Library = NonNullable<BillingPlansResponse['library']>;

const categories = [
  ['exam', 'Đề thi 200 câu', 'Full 200-q tests', ScrollText],
  ['grammar', 'Bài ngữ pháp', 'Grammar lessons', BookOpen],
  ['vocabulary', 'Chủ đề từ vựng', 'Vocab topics', LibraryBig],
  ['video', 'Video luyện nghe', 'Listening videos', Headphones],
  ['writing', 'Đề luyện viết', 'Writing prompts', NotebookPen],
  ['speaking', 'Đề luyện nói', 'Speaking prompts', Mic],
  ['workplace', 'Tình huống TomWork', 'TomWork scenarios', MessagesSquare],
] as const;

export function PlanComparison({
  plans,
  library,
  freeTerms,
  en,
}: {
  plans: PlanView[];
  library: Library;
  freeTerms: BillingPlansResponse['freeTerms'];
  en: boolean;
}) {
  const t = (vi: string, english: string) => (en ? english : vi);
  const available = plans.filter(
    p => p.code.startsWith('PREMIUM_') && p.planType !== 'TOPUP' && p.code !== 'PREMIUM_SPRINT_7D'
  );
  if (!available.length || (!library.length && !freeTerms)) return null;

  const refPlan =
    available.find(p => p.code === 'PREMIUM_MONTHLY') ??
    available.find(p => p.code === 'PREMIUM_YEARLY') ??
    available[0];
  const refTerms = refPlan?.terms;
  const v3 = Boolean(freeTerms && freeTerms.policyVersion >= 3 && freeTerms.creditDaily);

  const premiumCreditLabel =
    refTerms?.creditPeriod && refTerms.periodDays
      ? t(
          `${refTerms.creditPeriod.toLocaleString('vi-VN')}đ / ${refTerms.periodDays} ngày`,
          `${refTerms.creditPeriod.toLocaleString('en-US')} / ${refTerms.periodDays}d`
        )
      : refTerms?.creditDaily
        ? t(`${refTerms.creditDaily}đ / ngày`, `${refTerms.creditDaily} / day`)
        : t('1.800đ / 30 ngày', '1,800 / 30d');

  const quotas =
    v3 && freeTerms?.creditDaily
      ? [
          {
            key: 'credits',
            label: t('Điểm AI', 'AI Credits'),
            Icon: Sparkles,
            free: t(`${freeTerms.creditDaily}đ / ngày`, `${freeTerms.creditDaily} / day`),
            premium: premiumCreditLabel,
          },
        ]
      : (['studyDaily', 'translationDaily'] as const).flatMap(key => {
          const study = key === 'studyDaily';
          const entries = available.filter(
            p => p.terms && (study ? p.studyAvailable : p.dictionaryAvailable)
          );
          if (!freeTerms || !entries.length) return [];
          const values = entries.map(p => p.terms![key]);
          const unit = t('/ngày', '/day');
          return [
            {
              key,
              label: study ? t('Học với AI', 'AI coaching') : t('Dịch AI', 'AI translation'),
              Icon: study ? Sparkles : Languages,
              free: freeTerms[key] + unit,
              premium: values[0] + unit,
            },
          ];
        });

  const rows = categories.flatMap(([key, vi, english, Icon]) => {
    const row = library.find(r => r.kind === key);
    return row ? [{ key, label: t(vi, english), Icon, free: row.free, premium: row.premium }] : [];
  });

  return (
    <section className={`${styles.compare} winter-snow-cap`} aria-labelledby="compare-plans">
      <h2 id="compare-plans">{t('So sánh quyền lợi', 'Compare plans')}</h2>
      <table aria-labelledby="compare-plans">
        <thead>
          <tr>
            <th scope="col">{t('Quyền lợi', 'Feature')}</th>
            <th scope="col">{t('Miễn phí', 'Free')}</th>
            <th scope="col">
              <Crown aria-hidden />
              {t('Hội viên', 'Member')}
            </th>
          </tr>
        </thead>
        <tbody>
          {[...quotas, ...rows].map(({ key, label, Icon, free, premium }) => (
            <tr key={key}>
              <th scope="row">
                <span>
                  <Icon aria-hidden />
                  {label}
                </span>
              </th>
              <td>{free}</td>
              <td>{premium}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={styles.compareNote}>
        <KeyRound size={15} aria-hidden="true" />
        <span>
          {t(
            'Tài khoản Miễn phí vẫn có 1 Chìa khóa mở thử bài Hội viên 24h mỗi ngày.',
            'Free accounts still get 1 Daily Pass per day to try a Member lesson for 24h.'
          )}
        </span>
      </p>
    </section>
  );
}
