'use client';

import { CalendarDays, Check, ChevronRight, Crown, Diamond } from 'lucide-react';
import { useId, useState } from 'react';
import { cx } from '../lib/ui-variants';
import { usePreferences } from './preferences-provider';
import { Button } from './ui/button';
import { Dialog } from './ui/dialog';
import { PageContainer } from './ui/page-container';
import { usePageTitle } from './ui-text';

const plans = [
  { id: 'monthly', name: ['Gói tháng', 'Monthly'], description: ['Bắt đầu với một tháng học.', 'Start with one month of learning.'], price: 29000, period: ['/tháng', '/month'], duration: ['30 ngày', '30 days'], billing: ['Theo từng tháng', 'Monthly'], icon: CalendarDays },
  { id: 'yearly', name: ['Gói năm', 'Yearly'], description: ['Dành cho một chặng đường dài.', 'Make room for a year of progress.'], price: 229000, period: ['/năm', '/year'], duration: ['365 ngày', '365 days'], billing: ['Theo từng năm', 'Yearly'], icon: CalendarDays },
  { id: 'lifetime', name: ['Trọn đời', 'Lifetime'], description: ['Thanh toán một lần, học lâu dài.', 'One payment, lasting access.'], price: 329000, period: ['một lần', 'once'], duration: ['Trọn đời', 'Lifetime'], billing: ['Một lần duy nhất', 'One-time payment'], icon: Diamond },
] as const;

export function UpgradePlans() {
  const { preferences } = usePreferences();
  const language = preferences.language === 'en' ? 1 : 0;
  const t = (vi: string, en: string) => language === 1 ? en : vi;
  const money = (amount: number) => new Intl.NumberFormat(language === 1 ? 'en-GB' : 'vi-VN').format(amount) + '₫';
  const [selected, setSelected] = useState<(typeof plans)[number] | null>(null);
  const dialogId = useId();
  usePageTitle(t('Nâng cấp TomTOEIC', 'Upgrade TomTOEIC'));
  const rows = [
    { label: t('Thời hạn sử dụng', 'Access period'), values: plans.map(plan => plan.duration[language]) },
    { label: t('Thanh toán', 'Payment'), values: plans.map(plan => plan.billing[language]) },
    { label: t('Toàn bộ bài học từ vựng & ngữ pháp', 'All vocabulary & grammar lessons'), values: [true, true, true] },
    { label: t('Sổ tay từ vựng cá nhân', 'Personal vocabulary notebook'), values: [true, true, true] },
    { label: 'Shadowing & Dictation', values: [true, true, true] },
  ];

  return (
    <PageContainer className="grid grid-cols-1 gap-8 sm:gap-10">
      <header className="mx-auto max-w-[46rem] text-center">
        <Crown size={32} strokeWidth={1.6} className="mx-auto mb-3 text-link" aria-hidden="true" />
        <h1 className="m-0 text-page font-bold">{t('Nâng cấp TomTOEIC', 'Upgrade TomTOEIC')}</h1>
        <p className="mb-0 mt-3 text-learning text-ink-muted">{t('Chọn thời gian học phù hợp với bạn.', 'Choose the learning time that suits you.')}</p>
      </header>

      <aside className="border-l-2 border-warning bg-warning/10 px-5 py-4 text-ui">
        <p className="m-0 font-semibold">{t('Bảng giá dự kiến', 'Proposed pricing')}</p>
        <p className="mb-0 mt-1 text-ink-muted">{t('Bạn có thể xem và chọn thử gói. Các gói hiện chưa mở thanh toán.', 'Explore the plans and preview your selection. Payments are not open yet.')}</p>
      </aside>

      <section aria-label={t('Chọn gói học', 'Choose a plan')} className="grid gap-5 lg:grid-cols-3">
        {plans.map(plan => {
          const Icon = plan.icon;
          const yearly = plan.id === 'yearly';
          return (
            <div key={plan.id} className="notebook-card-hit min-w-0">
              <article className={cx('notebook-card flex h-full flex-col rounded-card border-2 border-edge bg-surface p-5 shadow-card sm:p-6', yearly && 'border-link')}>
                <div className="mb-5 flex min-h-7 items-center justify-between gap-2">
                  <Icon size={23} strokeWidth={1.7} className="text-link" aria-hidden="true" />
                  {yearly && <span className="text-caption font-semibold"><span className="notebook-card-mark">{t('Tiết kiệm 34%', 'Save 34%')}</span></span>}
                </div>
                <h2 className="m-0 text-section font-bold">{plan.name[language]}</h2>
                <p className="mb-0 mt-2 min-h-12 text-ui text-ink-muted">{plan.description[language]}</p>
                <p className="mb-0 mt-5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <strong className="text-[clamp(1.75rem,3vw,2.2rem)] leading-tight tabular-nums">{money(plan.price)}</strong>
                  <span className="text-ui text-ink-muted">{plan.period[language]}</span>
                </p>
                <p className="mb-5 mt-2 min-h-12 text-caption text-ink-muted">
                  {yearly ? t('So với 12 tháng mua riêng, tiết kiệm 119.000₫.', 'Save 119,000₫ compared with 12 monthly plans.') : plan.id === 'monthly' ? t('Một khoảng thời gian để thử và tìm nhịp học.', 'Time to explore and find your learning rhythm.') : t('Một lần lựa chọn cho việc học dài lâu.', 'A single choice for your long-term learning.')}
                </p>
                <ul className="m-0 mb-6 grid list-none gap-3 border-t border-line pt-5 text-ui">
                  {[plan.id === 'lifetime' ? t('Sử dụng Premium trọn đời', 'Lifetime Premium access') : plan.duration[language] + t(' sử dụng Premium', ' of Premium access'), t('Toàn bộ bài học từ vựng & ngữ pháp', 'All vocabulary & grammar lessons'), t('Sổ tay cá nhân, Shadowing & Dictation', 'Personal notebook, Shadowing & Dictation')].map(item => (
                    <li key={item} className="flex items-start gap-2"><Check size={17} className="mt-1 shrink-0 text-link" aria-hidden="true" /><span>{item}</span></li>
                  ))}
                </ul>
                <Button variant={yearly ? 'primary' : 'secondary'} className="mt-auto w-full" onClick={() => setSelected(plan)} aria-haspopup="dialog" aria-label={t('Chọn ', 'Choose ') + plan.name[language]}>
                  {t('Chọn gói', 'Choose plan')}<ChevronRight size={17} aria-hidden="true" />
                </Button>
              </article>
            </div>
          );
        })}
      </section>

      <section aria-labelledby="plan-comparison" className="min-w-0">
        <h2 id="plan-comparison" className="mb-5 mt-0 text-section font-bold">{t('So sánh các gói', 'Compare plans')}</h2>
        <div className="max-w-full overflow-x-auto rounded-card border border-edge bg-surface focus-visible:outline-2 focus-visible:outline-link" tabIndex={0} role="region" aria-label={t('Bảng so sánh, có thể cuộn ngang', 'Plan comparison, scroll horizontally')}>
          <table className="w-full min-w-[36rem] border-collapse text-left text-ui">
            <caption className="sr-only">{t('Quyền lợi và thời hạn ba gói Premium', 'Benefits and duration of the three Premium plans')}</caption>
            <thead>
              <tr className="border-b border-edge bg-accent/35">
                <th scope="col" className="px-5 py-4 font-semibold">{t('Quyền lợi', 'Benefits')}</th>
                {plans.map(plan => <th key={plan.id} scope="col" className="px-4 py-4 text-center font-semibold">{plan.name[language]}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map(row => (
                <tr key={row.label} className="border-b border-line last:border-0">
                  <th scope="row" className="px-5 py-4 font-normal">{row.label}</th>
                  {row.values.map((value, index) => <td key={plans[index].id} className="px-4 py-4 text-center">{value === true ? <><Check size={19} className="mx-auto text-link" aria-hidden="true" /><span className="sr-only">{t('Có', 'Included')}</span></> : value}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Dialog open={selected !== null} onClose={() => setSelected(null)} closeLabel={t('Đóng', 'Close')} ariaLabelledBy={dialogId} ariaDescribedBy={dialogId + '-description'}>
        {selected && <div className="p-6 sm:p-8">
          <p className="mb-2 mt-0 text-ui text-link">TomTOEIC Premium</p>
          <h2 id={dialogId} className="m-0 pr-6 text-section font-bold">{selected.name[language]}</h2>
          <p className="mb-1 mt-5 text-section font-bold">{money(selected.price)} <span className="text-ui font-normal text-ink-muted">{selected.period[language]}</span></p>
          <p className="m-0 text-ui text-ink-muted">{selected.duration[language]}</p>
          <p id={dialogId + '-description'} className="mb-6 mt-5 border-l-2 border-warning bg-warning/10 px-4 py-3 text-ui">{t('Gói này đang được chuẩn bị. TomTOEIC sẽ công bố cách đăng ký và quyền lợi chính thức khi mở bán.', 'This plan is being prepared. TomTOEIC will announce registration and confirmed benefits when plans launch.')}</p>
          <Button className="w-full" onClick={() => setSelected(null)}>{t('Tiếp tục xem các gói', 'Keep exploring plans')}</Button>
        </div>}
      </Dialog>
    </PageContainer>
  );
}
