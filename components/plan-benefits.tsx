import {
  BookOpen,
  Check,
  Crown,
  Headphones,
  MessagesSquare,
  NotebookPen,
  ScrollText,
  Sparkles,
  Languages,
  Mic,
  LibraryBig,
} from 'lucide-react';
import type { BillingPlansResponse, PlanView } from '../lib/billing-api';
import styles from './premium-pricing.module.css';

type Library = NonNullable<BillingPlansResponse['library']>;
const categories = [
  ['exam', 'Đề thi đủ 200 câu', 'Full-length tests', ScrollText],
  ['grammar', 'Bài ngữ pháp', 'Grammar lessons', BookOpen],
  ['vocabulary', 'Chủ đề từ vựng', 'Vocabulary topics', LibraryBig],
  ['video', 'Video luyện nghe', 'Listening videos', Headphones],
  ['writing', 'Đề luyện viết', 'Writing prompts', NotebookPen],
  ['speaking', 'Đề luyện nói', 'Speaking prompts', Mic],
  ['workplace', 'Tình huống TomWork', 'TomWork scenarios', MessagesSquare],
] as const;

export function PlanPerks({
  plan,
  library,
  en,
}: {
  plan: PlanView;
  library: Library;
  en: boolean;
}) {
  const t = (vi: string, english: string) => (en ? english : vi);
  const count = (kind: string) => library.find(row => row.kind === kind)?.premium;
  const full = count('exam'),
    grammar = count('grammar'),
    words = count('vocabulary');
  const writing = count('writing'),
    speaking = count('speaking'),
    video = count('video');
  const terms = plan.terms;
  const study = plan.studyAvailable !== false;
  const translations = plan.dictionaryAvailable === true && terms;
  const period = terms?.periodDays;
  const v3 = Boolean(terms && terms.policyVersion >= 3 && terms.creditDaily);
  const limit = (daily: number, cap?: number | null) =>
    daily +
    t(' lượt/ngày', '/day') +
    (cap && period ? ' · ' + cap + t(' lượt/', '/') + period + t(' ngày', ' days') : '');
  return (
    <ul className={styles.perks}>
      {v3 && terms?.creditDaily ? (
        <li>
          <Sparkles aria-hidden />
          <strong>
            {t('Quỹ Điểm AI', 'AI Credits')} ·{' '}
            {terms.creditPeriod && period
              ? `${terms.creditPeriod.toLocaleString(en ? 'en-US' : 'vi-VN')}${t(' điểm/', ' pts/')}${period}${t(' ngày', ' days')} (${t('tối đa ', 'up to ')}${terms.creditDaily}${t('đ/ngày', '/day')})`
              : `${terms.creditDaily}${t(' điểm/ngày', ' pts/day')}`}
          </strong>
        </li>
      ) : (
        <>
          {study && (
            <li>
              <Sparkles aria-hidden />
              <strong>
                {t('Học với AI', 'AI coaching')} ·{' '}
                {limit(terms?.studyDaily ?? plan.aiDailyLimit, terms?.studyPeriod)}
              </strong>
            </li>
          )}
          {translations && (
            <li>
              <Languages aria-hidden />
              <strong>
                {t('Dịch AI', 'AI translation')} ·{' '}
                {limit(terms.translationDaily, terms.translationPeriod)}
              </strong>
            </li>
          )}
        </>
      )}
      <li>
        <Check aria-hidden />
        <span>
          {full
            ? t(
                'Trọn bộ ' + full + ' đề thi thử Full Test',
                'All ' + full + ' full-length mock tests'
              )
            : t('Mở toàn bộ đề thi thử', 'All mock tests')}
        </span>
      </li>
      <li>
        <Check aria-hidden />
        <span>
          {grammar && words
            ? t(
                grammar + ' bài ngữ pháp và ' + words + ' chủ đề từ vựng',
                grammar + ' grammar lessons and ' + words + ' vocabulary topics'
              )
            : t('Toàn bộ bài ngữ pháp và từ vựng', 'Complete grammar and vocabulary library')}
        </span>
      </li>
      <li>
        <Check aria-hidden />
        <span>
          {video
            ? t(
                video + ' video nghe chép chính tả và nói nhại',
                video + ' videos for dictation and shadowing'
              )
            : t('Luyện nghe, chép chính tả và nói nhại', 'Listening, dictation and shadowing')}
        </span>
      </li>
      <li>
        <Check aria-hidden />
        <span>
          {writing && speaking
            ? t(
                writing + ' đề viết, ' + speaking + ' đề nói và hội thoại TomWork',
                writing + ' writing prompts, ' + speaking + ' speaking prompts and TomWork'
              )
            : t(
                'Luyện viết, luyện nói và hội thoại TomWork',
                'Writing, speaking and TomWork conversations'
              )}
        </span>
      </li>
      {(plan.giftPassCount ?? 0) > 0 && (
        <li>
          <Check aria-hidden />
          <strong>
            {t(
              `Tặng thêm ${plan.giftPassCount} Vé mời bạn 7 ngày Premium`,
              `Includes ${plan.giftPassCount} × 7-day Friend Gift Pass${(plan.giftPassCount ?? 0) > 1 ? 'es' : ''}`
            )}
          </strong>
        </li>
      )}
      {!v3 && period && (study || translations) && plan.durationDays % period > 0 ? (
        <li className={styles.tail}>
          {t('Trong ', 'In the final ')}
          {plan.durationDays % period}
          {t(' ngày cuối có ', ' days, ')}
          {[
            study &&
              terms.studyPeriod &&
              Math.floor((terms.studyPeriod * (plan.durationDays % period)) / period) +
                t(' lượt học', ' coaching turns'),
            translations &&
              terms.translationPeriod &&
              Math.floor((terms.translationPeriod * (plan.durationDays % period)) / period) +
                t(' lượt dịch', ' translations'),
          ]
            .filter(Boolean)
            .join(t(' và ', ' and '))}
          .
        </li>
      ) : null}
      {v3 && period && plan.durationDays % period > 0 && terms?.creditPeriod ? (
        <li className={styles.tail}>
          {t('Trong ', 'In the final ')}
          {plan.durationDays % period}
          {t(' ngày cuối có thêm ', ' days, receive ')}
          {Math.floor((terms.creditPeriod * (plan.durationDays % period)) / period)}
          {t(' điểm AI.', ' extra AI credits.')}
        </li>
      ) : null}
    </ul>
  );
}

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
  const available = plans.filter(p => p.code.startsWith('PREMIUM_') && p.planType !== 'TOPUP');
  if (!available.length || (!library.length && !freeTerms)) return null;
  const v3 = Boolean(freeTerms && freeTerms.policyVersion >= 3 && freeTerms.creditDaily);
  const quotas =
    v3 && freeTerms?.creditDaily
      ? [
          {
            key: 'credits',
            label: t(
              'Quỹ Điểm AI (Ngữ pháp 1đ · Dịch 2đ · Nói/Tutor 3đ · Viết 4đ)',
              'AI Credits (Grammar 1 · Translate 2 · Speaking/Tutor 3 · Writing 4)'
            ),
            Icon: Sparkles,
            free: `${freeTerms.creditDaily}${t(' điểm/ngày', ' pts/day')}`,
            premium: t(
              '1.800 điểm/30 ngày (tối đa 180đ/ngày)',
              '1,800 pts/30 days (up to 180/day)'
            ),
          },
        ]
      : (['studyDaily', 'translationDaily'] as const).flatMap(key => {
          const study = key === 'studyDaily';
          const entries = available.filter(
            p => p.terms && (study ? p.studyAvailable : p.dictionaryAvailable)
          );
          if (!freeTerms || !entries.length) return [];
          const values = entries.map(p => p.terms![key]);
          const unit = t(' lượt/ngày', '/day');
          return [
            {
              key,
              label: study ? t('Học với AI', 'AI coaching') : t('Dịch bằng AI', 'AI translation'),
              Icon: study ? Sparkles : Languages,
              free: freeTerms[key] + unit,
              premium:
                new Set(values).size === 1
                  ? values[0] + unit
                  : entries.map(p => (
                      <div key={p.code}>
                        {(en ? p.nameEn : p.nameVi).replace('Premium ', '')} · {p.terms![key]}
                        {unit}
                      </div>
                    )),
            },
          ];
        });
  const rows = categories.flatMap(([key, vi, english, Icon]) => {
    const row = library.find(r => r.kind === key);
    return row ? [{ key, label: t(vi, english), Icon, free: row.free, premium: row.premium }] : [];
  });
  const exam = library.find(row => row.kind === 'exam');
  const extraTests = exam ? exam.premium - exam.free : 0;
  return (
    <section className={styles.compare} aria-labelledby="compare-plans">
      <h2 id="compare-plans">{t('So sánh quyền lợi', 'Compare benefits')}</h2>
      <p>
        {extraTests > 0 &&
          t(
            'Nâng cấp để mở thêm ' + extraTests + ' đề thi thử 200 câu. ',
            'Unlock ' +
              extraTests +
              ' more full-length ' +
              (extraTests === 1 ? 'test' : 'tests') +
              ' with 200 questions each. '
          )}
        {t(
          'Tất cả gói Premium (kể cả gói Nước rút 7 ngày) đều mở trọn kho bài ngay từ ngày đầu.',
          'Every Premium plan (including the 7-Day Sprint Pass) unlocks the full library from day one.'
        )}
      </p>
      <table aria-labelledby="compare-plans">
        <thead>
          <tr>
            <th scope="col">{t('Quyền lợi', 'Benefit')}</th>
            <th scope="col">{t('Miễn phí', 'Free')}</th>
            <th scope="col">
              <Crown aria-hidden />
              Premium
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
      <p>
        {t(
          'Tài khoản Miễn phí vẫn được tặng 1 Chìa khóa mở bài Premium 24h mỗi ngày, ôn từ đã lưu, xem lại bài đã nộp và làm đề Sample miễn phí.',
          'Free accounts also receive 1 Daily Pass per day to unlock any Premium lesson for 24h, plus saved reviews, past results, and Sample tests.'
        )}
      </p>
    </section>
  );
}
