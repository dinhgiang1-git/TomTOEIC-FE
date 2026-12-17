import { ArrowRight, CalendarDays, Flame, ShieldCheck, Sparkles, Users, Zap } from 'lucide-react';
import { PlanPerks } from './plan-benefits';
import { formatVnd, type BillingPlansResponse, type PlanView } from '../lib/billing-api';
import { Button } from './ui/button';
import styles from './premium-pricing.module.css';

const terms = [
  { code: 'PREMIUM_MONTHLY', months: 1, vi: 'Tháng', en: 'Monthly' },
  { code: 'PREMIUM_QUARTERLY', months: 3, vi: 'Quý', en: 'Quarterly' },
  { code: 'PREMIUM_YEARLY', months: 12, vi: 'Năm', en: 'Yearly' },
];

function Emblem({ months }: { months: number }) {
  return (
    <svg
      className={styles.emblem}
      viewBox="0 0 64 60"
      aria-hidden="true"
      stroke="#281e39"
      strokeWidth="3"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <circle cx="32" cy="31" r="26" fill="var(--accent)" stroke="none" />
      {months === 12 ? (
        <g transform="rotate(-8 32 30)">
          <path fill="#ffb636" d="M7 18l14 9 11-18 11 18 14-9-6 26H13Z" />
          <path d="M14 26l6 5 9-13" stroke="#fff7bc" fill="none" />
          <path d="M32 23l6 8-6 8-6-8Z" fill="#fa687c" />
          <rect x="12" y="41" width="40" height="9" rx="4" fill="#ffe58d" />
          <g fill="#ffe58d">
            <circle cx="7" cy="17" r="4" />
            <circle cx="32" cy="8" r="4" />
            <circle cx="57" cy="17" r="4" />
          </g>
        </g>
      ) : months === 3 ? (
        <g transform="rotate(-7 32 30)">
          <path fill="#22b99c" d="M4 24 16 9H47L59 24 32 54Z" />
          <path fill="#a9ffe1" d="M4 24 16 9H47L59 24Z" />
          <path fill="#138b89" stroke="none" d="M32 51 44 25H56Z" />
          <path fill="#66f3c1" d="M19 24 32 9 44 24 32 54Z" strokeWidth="2.4" />
          <path fill="#dcfff2" d="M19 24 32 9 44 24Z" strokeWidth="2.4" />
          <path fill="none" d="M16 9 19 24M47 9 44 24M5 24H58" strokeWidth="2.3" />
          <path d="M24 28 29 40M11 21l5-7" stroke="#fffde1" strokeWidth="2.5" />
          <path
            d="M49 2l2.8 6.5L58 11l-6.2 2.3L49 20l-2.5-6.7L40 11l6.5-2.5Z"
            fill="#fff2a0"
            strokeWidth="2.3"
          />
        </g>
      ) : (
        <g>
          <path fill="#527be6" d="M33 5A25 25 0 1 0 55 35C35 44 18 22 33 5Z" />
          <path
            fill="#caeaff"
            stroke="none"
            d="M28 7C12 18 18 42 44 44 27 56 7 42 9 27 10 18 17 10 28 7Z"
          />
          <path d="M13 28q1-9 8-14" fill="none" stroke="#fff" strokeWidth="3.5" />
          <path fill="#ffcf53" d="M43 6l5 9 10 2-7 7 1 10-10-5-9 4 2-10-7-8 10-1Z" />
          <path d="M36 18l4-.5 3-5" fill="none" stroke="#fff7cb" strokeWidth="2.5" />
        </g>
      )}
      <path d="M54 34l3 6 6 2-6 3-3 6-2-6-6-3 6-2Z" strokeWidth="2" fill="#fff6bf" />
    </svg>
  );
}

type Props = {
  plans: PlanView[];
  library?: BillingPlansResponse['library'];
  en: boolean;
  signedIn: boolean;
  isPaidTier?: boolean;
  sprintOfferEligible?: boolean;
  busyCode: string | null;
  choose: (plan: PlanView) => void;
  retry: () => void;
};

export function PremiumPricing({
  plans,
  library = [],
  en,
  signedIn,
  isPaidTier = false,
  sprintOfferEligible = true,
  busyCode,
  choose,
  retry,
}: Props) {
  const t = (vi: string, english: string) => (en ? english : vi);
  const money = (value: number) => formatVnd(value, en);
  const sprint =
    !isPaidTier && sprintOfferEligible
      ? plans.find(item => item.code === 'PREMIUM_SPRINT_7D')
      : undefined;
  const topups = plans.filter(item => item.planType === 'TOPUP');
  const squads = plans.filter(item => item.planType === 'SQUAD');
  const offers = terms.flatMap(term => {
    const plan = plans.find(item => item.code === term.code);
    return plan ? [{ ...term, plan }] : [];
  });
  if (!offers.length)
    return (
      <div className="grid justify-items-center gap-3" role="status">
        {t('Bảng giá Premium đang được cập nhật.', 'Premium pricing is being updated.')}
        <Button onClick={retry}>{t('Tải lại', 'Reload')}</Button>
      </div>
    );
  const monthly = offers.find(item => item.months === 1)?.plan.priceVnd;
  const best = offers.reduce((a, b) =>
    a.plan.priceVnd / a.months <= b.plan.priceVnd / b.months ? a : b
  );
  return (
    <>
      {sprint && (
        <article className="mb-4 flex flex-wrap items-center justify-between gap-4 rounded-card border-2 border-edge bg-surface p-4 shadow-card">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-accent/25 px-2.5 py-0.5 text-caption font-bold text-ink">
                <Flame size={14} aria-hidden="true" />
                {t('Trải nghiệm nước rút 7 ngày', '7-Day Sprint Pass')}
              </span>
              <strong className="text-learning font-extrabold tabular-nums">
                {money(sprint.priceVnd)}
              </strong>
              <span className="text-caption text-ink-muted">/ 7 {t('ngày', 'days')}</span>
            </div>
            <p className="mb-0 mt-1 text-ui text-ink-muted">
              {t(
                'Mở trọn kho bài + 420 điểm AI trong 7 ngày. Trừ thẳng 19.000₫ nếu bạn nâng lên gói Quý hoặc Năm trong vòng 7 ngày.',
                'Unlock the full library + 420 AI credits for 7 days. Your 19,000₫ is fully credited toward Quarterly or Yearly within 7 days.'
              )}
            </p>
          </div>
          <Button
            variant="secondary"
            disabled={!!busyCode}
            busy={busyCode === sprint.code}
            aria-haspopup="dialog"
            onClick={() => choose(sprint)}
          >
            {busyCode === sprint.code
              ? t('Đang tạo đơn…', 'Creating order…')
              : signedIn
                ? t('Thử 7 ngày · 19.000₫', 'Try 7 days · 19,000₫')
                : t('Đăng nhập để thử', 'Sign in to try')}
            {busyCode !== sprint.code && <ArrowRight size={16} aria-hidden="true" />}
          </Button>
        </article>
      )}

      <div className={styles.grid}>
        {offers.map(offer => {
          const { plan, months } = offer;
          const name = en ? plan.nameEn : plan.nameVi;
          const effectivePrice = plan.effectivePriceVnd ?? plan.priceVnd;
          const upgradeDiscount = plan.upgradeDiscountVnd ?? 0;
          const average = Math.round(effectivePrice / months);
          const baseline = (monthly ?? 0) * months;
          const saved = baseline - effectivePrice;
          const featured = offer === best && saved > 0;
          const busy = busyCode === plan.code;
          return (
            <article
              key={plan.code}
              className={styles.plan}
              data-months={months}
              data-featured={featured}
            >
              {months === 12 && (
                <div className={styles.nightSky} aria-hidden="true">
                  <span />
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
              )}
              <div className={styles.top}>
                <Emblem months={months} />
                {saved > 0 && (
                  <span className={styles.deal}>
                    {featured ? t('Tiết kiệm nhất', 'Best value') : t('Tiết kiệm', 'Save')} ·{' '}
                    {Math.round((saved * 100) / baseline)}%
                  </span>
                )}
              </div>
              <h2>{name}</h2>
              <div className={styles.price}>
                {money(average)} <span>{t('/tháng', '/month')}</span>
              </div>
              <div className={styles.bill}>
                <CalendarDays size={16} aria-hidden />
                {t('Trả ', 'Pay ')}
                {upgradeDiscount > 0 && <s className="opacity-70">{money(plan.priceVnd)}</s>}
                <strong>{money(effectivePrice)}</strong>
                {t(' cho ', ' for ')}
                {plan.durationDays}
                {t(' ngày', ' days')}
              </div>
              <div className={styles.saving}>
                {upgradeDiscount > 0 ? (
                  <>
                    <strong>
                      {t('Đã trừ ', 'Sprint credit applied: -')}
                      {money(upgradeDiscount)}
                    </strong>
                    <span>
                      {t('Ưu đãi nâng cấp từ gói Nước rút 7 ngày', 'From your 7-Day Sprint Pass')}
                    </span>
                  </>
                ) : saved > 0 ? (
                  <>
                    <strong>
                      {t('Tiết kiệm ', 'Save ')}
                      {money(saved)}
                    </strong>
                    <span>
                      {t('so với ', 'vs. ')}
                      {months}
                      {t(' lần mua gói Tháng', ' monthly purchases')}
                    </span>
                  </>
                ) : (
                  <>
                    <strong>{t('Linh hoạt từng tháng', 'One month at a time')}</strong>
                    <span>{t('Phù hợp để ôn trước kỳ thi', 'For a final month of exam prep')}</span>
                  </>
                )}
              </div>
              <PlanPerks plan={plan} library={library} en={en} />
              <Button
                className={styles.action}
                variant="secondary"
                disabled={!!busyCode}
                busy={busy}
                aria-haspopup="dialog"
                onClick={() => choose(plan)}
              >
                {busy
                  ? t('Đang tạo đơn…', 'Creating order…')
                  : signedIn
                    ? t('Chọn gói ' + offer.vi, 'Choose ' + offer.en)
                    : t('Đăng nhập để chọn', 'Sign in to choose')}
                {!busy && <ArrowRight size={17} aria-hidden />}
              </Button>
            </article>
          );
        })}
      </div>

      {squads.length > 0 && (
        <section className="mt-6 grid gap-3" aria-labelledby="study-squad-heading">
          <div>
            <h2
              id="study-squad-heading"
              className="m-0 flex items-center gap-2 text-section font-bold"
            >
              <Users size={18} aria-hidden="true" />
              {t(
                'Gói Nhóm Học Chung 3 người (Tiết kiệm thêm ~33%)',
                'Study Squad · 3 Seats (Save ~33%)'
              )}
            </h2>
            <p className="mb-0 mt-1 text-caption text-ink-muted">
              {t(
                '1 người thanh toán, 3 tài khoản riêng hưởng trọn quyền lợi Premium. Sau khi thanh toán, bạn nhận ngay 2 link mời gửi cho 2 bạn học — không cần dùng chung mật khẩu.',
                'One payment unlocks 3 independent Premium accounts. Receive 2 instant invite links right after checkout — no password sharing.'
              )}
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {squads.map(pack => {
              const busy = busyCode === pack.code;
              const seats = pack.seatCount ?? 3;
              const perPerson = Math.round(pack.priceVnd / Math.max(1, seats));
              return (
                <article
                  key={pack.code}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-edge bg-surface p-4 shadow-card"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Users size={16} aria-hidden="true" />
                      <strong>{en ? pack.nameEn : pack.nameVi}</strong>
                    </div>
                    <p className="mb-0 mt-1 text-caption text-ink-muted">
                      {t(
                        `${seats} tài khoản · ${pack.durationDays} ngày · chỉ ~${money(perPerson)}/người`,
                        `${seats} accounts · ${pack.durationDays} days · only ~${money(perPerson)}/person`
                      )}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!!busyCode}
                    busy={busy}
                    aria-haspopup="dialog"
                    onClick={() => choose(pack)}
                  >
                    {busy
                      ? t('Đang tạo…', 'Creating…')
                      : signedIn
                        ? `${money(pack.priceVnd)}`
                        : t('Đăng nhập', 'Sign in')}
                  </Button>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {topups.length > 0 && (
        <section className="mt-6 grid gap-3" aria-labelledby="ai-topup-heading">
          <div>
            <h2
              id="ai-topup-heading"
              className="m-0 flex items-center gap-2 text-section font-bold"
            >
              <Zap size={18} aria-hidden="true" />
              {t('Nạp thêm Điểm AI (Ôn cấp tốc)', 'AI Credit Top-Up Packs')}
            </h2>
            <p className="mb-0 mt-1 text-caption text-ink-muted">
              {t(
                'Hạn dùng 90 ngày, chỉ tự động trừ khi bạn dùng hết Điểm AI trong ngày hoặc trong kỳ. Không làm thay đổi hạn gói Premium.',
                'Valid for 90 days and only consumed after your daily or period credits run out. Does not alter your Premium dates.'
              )}
              {!isPaidTier && (
                <>
                  {' '}
                  <strong>
                    {t(
                      'Lưu ý: Nạp Điểm AI không mở khóa kho bài Premium — để mở trọn kho bài, hãy chọn gói từ 19.000₫.',
                      'Note: AI Credit Top-ups do not unlock Premium lessons — choose a Premium plan from 19,000₫ to unlock the full library.'
                    )}
                  </strong>
                </>
              )}
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {topups.map(pack => {
              const busy = busyCode === pack.code;
              const pts = pack.creditAmount ?? 0;
              return (
                <article
                  key={pack.code}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-edge bg-surface p-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Sparkles size={16} aria-hidden="true" />
                      <strong>{en ? pack.nameEn : pack.nameVi}</strong>
                    </div>
                    <p className="mb-0 mt-1 text-caption text-ink-muted">
                      {t(
                        `+${pts.toLocaleString('vi-VN')} điểm AI · Hạn dùng ${pack.durationDays} ngày`,
                        `+${pts.toLocaleString('en-US')} AI credits · Valid ${pack.durationDays} days`
                      )}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!!busyCode}
                    busy={busy}
                    aria-haspopup="dialog"
                    onClick={() => choose(pack)}
                  >
                    {busy ? t('Đang tạo…', 'Creating…') : `${money(pack.priceVnd)}`}
                  </Button>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {offers.some(o => o.plan.terms?.periodDays) && (
        <p className={styles.note}>
          {t(
            'Điểm AI theo kỳ không cộng dồn sang chu kỳ sau; Điểm AI nạp lẻ có hạn 90 ngày.',
            'Period AI credits do not roll over; Top-up AI credits stay valid for 90 days.'
          )}
        </p>
      )}
      <p className={styles.note}>
        <ShieldCheck size={18} aria-hidden />
        {t(
          'Thanh toán một lần qua VietQR. Không tự động gia hạn.',
          'One payment via VietQR. No automatic renewal.'
        )}
      </p>
    </>
  );
}
