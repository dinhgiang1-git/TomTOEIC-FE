import { ArrowRight, CalendarDays, ShieldCheck } from 'lucide-react';
import { formatVnd, type PlanView } from '../lib/billing-api';
import { Button } from './ui/button';
import styles from './premium-pricing.module.css';

const terms = [
  { code: 'PREMIUM_MONTHLY', months: 1, vi: 'Tháng', en: 'Monthly' },
  { code: 'PREMIUM_QUARTERLY', months: 3, vi: 'Quý', en: 'Quarterly' },
  { code: 'PREMIUM_YEARLY', months: 12, vi: 'Năm', en: 'Yearly' },
];

function Emblem({ months }: {months: number}) {
  return <svg className={styles.emblem} viewBox="0 0 64 60" aria-hidden="true" stroke="#281e39" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
    <circle cx="32" cy="31" r="26" fill="var(--accent)" stroke="none"/>
    {months === 12 ? <g transform="rotate(-8 32 30)">
      <path fill="#ffb636" d="M7 18l14 9 11-18 11 18 14-9-6 26H13Z"/>
      <path d="M14 26l6 5 9-13" stroke="#fff7bc" fill="none"/>
      <path d="M32 23l6 8-6 8-6-8Z" fill="#fa687c"/>
      <rect x="12" y="41" width="40" height="9" rx="4" fill="#ffe58d"/>
      <g fill="#ffe58d"><circle cx="7" cy="17" r="4"/><circle cx="32" cy="8" r="4"/><circle cx="57" cy="17" r="4"/></g>
    </g> : <g transform="rotate(-7 32 30)">
      {months === 3 && <rect x="15" y="16" width="40" height="38" rx="5" fill="#46bcab" transform="rotate(14 35 35)"/>}
      <rect x="10" y="12" width="41" height="39" rx="5" fill="#fff8e6"/>
      <path d="M10 24v-7q0-5 5-5h31q5 0 5 5v7Z" fill={months === 3 ? '#69d7b6' : '#83abff'}/>
      <path d="M21 8v9m19-9v9M20 31h4m-4 8h4m6-8h4"/>
      <path d="M31 40l6 6 13-15" stroke="#247b67" strokeWidth="4" fill="none"/>
    </g>}
    <path d="M54 34l3 6 6 2-6 3-3 6-2-6-6-3 6-2Z" strokeWidth="2" fill="#fff6bf"/>
  </svg>;
}

type Props = {
  plans: PlanView[];
  en: boolean;
  signedIn: boolean;
  busyCode: string | null;
  choose: (plan: PlanView) => void;
  retry: () => void;
};

export function PremiumPricing({plans, en, signedIn, busyCode, choose, retry}: Props) {
  const t = (vi: string, english: string) => en ? english : vi;
  const money = (value: number) => formatVnd(value, en);
  const offers = terms.flatMap(term => {
    const plan = plans.find(item => item.code === term.code);
    return plan ? [{ ...term, plan }] : [];
  });
  if (!offers.length) return <div className="grid justify-items-center gap-3" role="status">
    {t('Bảng giá Premium đang được cập nhật.', 'Premium pricing is being updated.')}
    <Button onClick={retry}>{t('Tải lại', 'Reload')}</Button>
  </div>;
  const monthly = offers.find(item => item.months === 1)?.plan.priceVnd;
  const best = offers.reduce((a,b) => a.plan.priceVnd / a.months <= b.plan.priceVnd / b.months ? a : b);
  return <>
    <div className={styles.grid}>
      {offers.map(offer => {
        const { plan, months } = offer;
        const name = en ? plan.nameEn : plan.nameVi;
        const average = Math.round(plan.priceVnd / months);
        const baseline = (monthly ?? 0) * months;
        const saved = baseline - plan.priceVnd;
        const featured = offer === best && saved > 0;
        const busy = busyCode === plan.code;
        return <article key={plan.code} className={styles.plan} data-months={months} data-featured={featured}>
          <div className={styles.top}>
            <Emblem months={months}/>
            {saved > 0 && <span className={styles.deal}>
              {featured ? t('Tiết kiệm nhất', 'Best value') : t('Tiết kiệm', 'Save')} · {Math.round(saved * 100 / baseline)}%
            </span>}
          </div>
          <h2>{name}</h2>
          <div className={styles.price}>{money(average)} <span>{t('/tháng','/month')}</span></div>
          <div className={styles.bill}>
            <CalendarDays size={16} aria-hidden/>
            {t('Trả ', 'Pay ')}<strong>{money(plan.priceVnd)}</strong>{t(' cho ', ' for ')}{plan.durationDays}{t(' ngày',' days')}
          </div>
          <div className={styles.saving}>
            {saved > 0 ? <>
              <strong>{t('Tiết kiệm ', 'Save ')}{money(saved)}</strong>
              <span>{t('so với ', 'vs. ')}{months}{t(' lần mua gói Tháng', ' monthly purchases')}</span>
            </> : <>
              <strong>{t('Linh hoạt từng tháng', 'One month at a time')}</strong>
              <span>{t('Phù hợp để ôn trước kỳ thi', 'For a final month of exam prep')}</span>
            </>}
          </div>
          <Button className={styles.action} variant="secondary" disabled={!!busyCode} busy={busy}
            aria-haspopup="dialog" onClick={() => choose(plan)}>
            {busy ? t('Đang tạo đơn…','Creating order…') : signedIn
              ? t('Chọn gói ' + offer.vi, 'Choose ' + offer.en)
              : t('Đăng nhập để chọn', 'Sign in to choose')}
            {!busy && <ArrowRight size={17} aria-hidden/>}
          </Button>
        </article>;
      })}
    </div>
    <p className={styles.note}><ShieldCheck size={18} aria-hidden/>{t('Thanh toán một lần qua VietQR. Không tự động gia hạn.', 'One payment via VietQR. No automatic renewal.')}</p>
  </>;
}
