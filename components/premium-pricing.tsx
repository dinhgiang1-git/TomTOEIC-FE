'use client';

import {
  ArrowRight,
  Check,
  Crown,
  Flame,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatVnd, type BillingPlansResponse, type PlanView } from '../lib/billing-api';
import { PlanComparison } from './plan-benefits';
import { Button } from './ui/button';
import styles from './premium-pricing.module.css';

type TermSpec = {
  code: string;
  months: number;
  isSprint?: boolean;
  vi: string;
  en: string;
};

const baseTerms: TermSpec[] = [
  { code: 'PREMIUM_SPRINT_7D', months: 0, isSprint: true, vi: '7 ngày', en: '7 days' },
  { code: 'PREMIUM_MONTHLY', months: 1, vi: '1 tháng', en: '1 month' },
  { code: 'PREMIUM_QUARTERLY', months: 3, vi: '3 tháng', en: '3 months' },
  { code: 'PREMIUM_YEARLY', months: 12, vi: '12 tháng', en: '12 months' },
];

function CrownMark() {
  return (
    <svg
      className={styles.crownSvg}
      viewBox="0 0 40 32"
      aria-hidden="true"
      fill="none"
      stroke="#2d1e12"
      strokeWidth="2.4"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path fill="#ffcf4d" d="m4 10 9 6 7-12 7 12 9-6-4 17H8Z" />
      <path d="m10 17 4 3 6-9" stroke="#fff9d6" strokeWidth="1.8" />
      <path fill="#ff7d6b" d="m20 14 3.4 4.5L20 23l-3.4-4.5Z" strokeWidth="1.6" />
      <rect x="7" y="25" width="26" height="5" rx="2.5" fill="#ffe794" />
      <circle cx="4" cy="8.5" r="2.6" fill="#ffe794" />
      <circle cx="20" cy="3.5" r="2.6" fill="#ffe794" />
      <circle cx="36" cy="8.5" r="2.6" fill="#ffe794" />
    </svg>
  );
}

type Props = {
  plans: PlanView[];
  library?: BillingPlansResponse['library'];
  freeTerms?: BillingPlansResponse['freeTerms'];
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
  freeTerms,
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

  const topups = useMemo(() => plans.filter(item => item.planType === 'TOPUP'), [plans]);
  const squads = useMemo(() => plans.filter(item => item.planType === 'SQUAD'), [plans]);

  const offers = useMemo(
    () =>
      baseTerms.flatMap(term => {
        if (term.isSprint && (isPaidTier || !sprintOfferEligible)) return [];
        const plan = plans.find(item => item.code === term.code);
        return plan ? [{ ...term, plan }] : [];
      }),
    [plans, isPaidTier, sprintOfferEligible]
  );

  const defaultCode = useMemo(() => {
    const yearly = offers.find(o => o.code === 'PREMIUM_YEARLY');
    if (yearly) return yearly.code;
    const quarterly = offers.find(o => o.code === 'PREMIUM_QUARTERLY');
    if (quarterly) return quarterly.code;
    return offers[0]?.code ?? '';
  }, [offers]);

  const [selectedCode, setSelectedCode] = useState<string>(defaultCode);

  if (!offers.length) {
    return (
      <div className="grid justify-items-center gap-3 py-6" role="status">
        {t('Thông tin gói Hội viên đang được cập nhật.', 'Membership plans are being updated.')}
        <Button onClick={retry}>{t('Tải lại', 'Reload')}</Button>
      </div>
    );
  }

  const selected =
    offers.find(o => o.code === selectedCode) ??
    offers.find(o => o.code === defaultCode) ??
    offers[0];
  const { plan, months, isSprint } = selected;
  const monthlyPrice = offers.find(o => o.months === 1)?.plan.priceVnd ?? 0;

  const effectivePrice = plan.effectivePriceVnd ?? plan.priceVnd;
  const upgradeDiscount = plan.upgradeDiscountVnd ?? 0;
  const perMonth = !isSprint && months > 0 ? Math.round(effectivePrice / months) : effectivePrice;
  const baseline = !isSprint && monthlyPrice > 0 ? monthlyPrice * months : 0;
  const saved = baseline > effectivePrice ? baseline - effectivePrice : 0;
  const savedPct = baseline > 0 && saved > 0 ? Math.round((saved * 100) / baseline) : 0;
  const busy = busyCode === plan.code;

  const fullExams = library.find(row => row.kind === 'exam')?.premium;
  const terms = plan.terms;
  const period = terms?.periodDays;
  const v3 = Boolean(terms && terms.policyVersion >= 3 && terms.creditDaily);

  const aiPerk = isSprint
    ? t('420 điểm AI dùng trong 7 ngày', '420 AI credits over 7 days')
    : v3 && terms?.creditDaily
      ? terms.creditPeriod && period
        ? t(
            `${terms.creditPeriod.toLocaleString('vi-VN')} điểm AI / ${period} ngày (tối đa ${terms.creditDaily}đ/ngày)`,
            `${terms.creditPeriod.toLocaleString('en-US')} AI credits / ${period} days (up to ${terms.creditDaily}/day)`
          )
        : t(`${terms.creditDaily} điểm AI mỗi ngày`, `${terms.creditDaily} AI credits per day`)
      : t('Trợ lý AI chấm bài & giải thích mỗi ngày', 'Daily AI coaching and explanations');

  const addonCount = Number(squads.length > 0) + Number(topups.length > 0);

  const tierKey = isSprint
    ? 'sprint'
    : months === 12
      ? 'yearly'
      : months === 3
        ? 'quarterly'
        : 'monthly';

  return (
    <div className={styles.pricingWrap}>
      {/* Hero 2-Column Layout: Membership Card + Comparison Table */}
      <div className={styles.heroGrid}>
        <article
          className={`${styles.memberCard} winter-snow-cap`}
          data-featured={months === 12 ? 'true' : 'false'}
          data-sprint={isSprint ? 'true' : 'false'}
          data-tier={tierKey}
        >
          <div className={styles.memberSky} aria-hidden="true">
            <span className={styles.shootingStar} />
            <span className={styles.shootingStar} />
            <span className={styles.shootingStar} />
            <span className={styles.shootingStar} />
            <span className={styles.shootingStar} />
            <span className={styles.shootingStar} />
            <span className={styles.shootingStar} />
            <span className={styles.twinkleStar} />
            <span className={styles.twinkleStar} />
            <span className={styles.twinkleStar} />
            <span className={styles.twinkleStar} />
            <span className={styles.twinkleStar} />
            <span className={styles.twinkleStar} />
            <span key={selected.code} className={styles.tierFlash} />
          </div>

          <div className={styles.memberHead}>
            <div className={styles.crownTile} aria-hidden="true">
              <CrownMark />
            </div>
            <div className={styles.memberHeadText}>
              <h2>{t('Hội viên TomTOEIC', 'TomTOEIC Membership')}</h2>
              <p>{t('Thanh toán một lần · Không tự gia hạn', 'One-time payment · No auto-renewal')}</p>
            </div>
          </div>

          <div className={styles.priceBlock}>
            <div key={selected.code} className={`${styles.priceRow} ${styles.pricePop}`}>
              <strong className={styles.priceMain}>{money(perMonth)}</strong>
              <span className={styles.priceUnit}>
                {isSprint ? t('/ 7 ngày', '/ 7 days') : t('/tháng', '/month')}
              </span>
              {upgradeDiscount > 0 ? (
                <span className={styles.priceTagSuccess}>
                  {t(`Đã trừ ${money(upgradeDiscount)}`, `-${money(upgradeDiscount)}`)}
                </span>
              ) : savedPct > 0 ? (
                <span className={styles.priceTag}>
                  {t(`Tiết kiệm ${savedPct}%`, `Save ${savedPct}%`)}
                </span>
              ) : isSprint ? (
                <span className={styles.priceTagSprint}>
                  <Flame size={13} aria-hidden="true" />
                  {t('Ôn nước rút', 'Quick trial')}
                </span>
              ) : null}
            </div>
          </div>

          <ul className={styles.friendlyList}>
            <li>
              <Check size={16} aria-hidden="true" />
              <span>
                {fullExams
                  ? t(
                      `Mở trọn ${fullExams} đề Full Test 200 câu & toàn bộ kho bài học`,
                      `Unlock all ${fullExams} full 200-question tests & full library`
                    )
                  : t('Mở trọn kho đề thi thử 200 câu & bài học', 'Unlock all mock tests & full library')}
              </span>
            </li>
            <li>
              <Check size={16} aria-hidden="true" />
              <span>{aiPerk}</span>
            </li>
            <li>
              <Check size={16} aria-hidden="true" />
              <span>
                {t(
                  'Chấm Nói, Viết, TomWork & giải thích chi tiết bằng AI',
                  'AI feedback for Speaking, Writing, TomWork & grammar'
                )}
              </span>
            </li>
            {isSprint ? (
              <li className={styles.friendlyBonus}>
                <Sparkles size={16} aria-hidden="true" />
                <span>
                  {t(
                    'Trừ thẳng 19.000₫ nếu nâng lên 3 hoặc 12 tháng trong 7 ngày',
                    '19,000₫ credited if you upgrade to 3 or 12 months within 7 days'
                  )}
                </span>
              </li>
            ) : (
              <li>
                <Check size={16} aria-hidden="true" />
                <span>
                  {t(
                    'Hết kỳ tự về tài khoản Miễn phí, không trừ tiền ngầm',
                    'Returns to Free when expired, zero surprise charges'
                  )}
                </span>
              </li>
            )}
          </ul>

          <div className={styles.durationSection}>
            <div className={styles.durationLabel} id="membership-duration-label">
              {t('Chọn thời hạn', 'Choose duration')}
            </div>
            <div
              className={styles.durationGrid}
              data-count={offers.length}
              role="radiogroup"
              aria-labelledby="membership-duration-label"
            >
              {offers.map(item => {
                const active = item.code === selected.code;
                const itemPrice = item.plan.effectivePriceVnd ?? item.plan.priceVnd;
                const itemBase =
                  !item.isSprint && monthlyPrice > 0 ? monthlyPrice * item.months : 0;
                const itemPct =
                  itemBase > itemPrice ? Math.round(((itemBase - itemPrice) * 100) / itemBase) : 0;
                const badgeText = item.isSprint
                  ? t('Thử', 'Try')
                  : itemPct > 0
                    ? `-${itemPct}%`
                    : '';
                const itemTier = item.isSprint
                  ? 'sprint'
                  : item.months === 12
                    ? 'yearly'
                    : item.months === 3
                      ? 'quarterly'
                      : 'monthly';

                return (
                  <button
                    key={item.code}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={styles.durationOption}
                    data-active={active ? 'true' : 'false'}
                    data-tier={itemTier}
                    onClick={() => setSelectedCode(item.code)}
                  >
                    {badgeText && (
                      <span
                        className={styles.durationBadge}
                        data-best={item.months === 12 ? 'true' : 'false'}
                      >
                        {badgeText}
                      </span>
                    )}
                    <span className={styles.durationText}>{en ? item.en : item.vi}</span>
                  </button>
                );
              })}
            </div>

            <div className={styles.totalRow}>
              <div className={styles.totalAmount}>
                <span>{t('Tổng: ', 'Total: ')}</span>
                {upgradeDiscount > 0 && (
                  <s className={styles.strikePrice}>{money(plan.priceVnd)}</s>
                )}
                <strong>{money(effectivePrice)}</strong>
                <span className={styles.totalDays}>
                  {' '}
                  · {plan.durationDays} {t('ngày', 'days')}
                </span>
              </div>
              {upgradeDiscount > 0 ? (
                <div className={styles.totalHint}>
                  {t('Đã trừ ưu đãi 7 ngày', '7-day credit applied')}
                </div>
              ) : saved > 0 ? (
                <div className={styles.totalHint}>
                  {t(`Tiết kiệm ${money(saved)}`, `Save ${money(saved)}`)}
                </div>
              ) : null}
            </div>
          </div>

          <Button
            className={styles.primaryCta}
            variant="primary"
            disabled={!!busyCode}
            busy={busy}
            aria-haspopup="dialog"
            onClick={() => choose(plan)}
          >
            <Crown size={17} aria-hidden="true" />
            {busy
              ? t('Đang tạo đơn…', 'Creating order…')
              : !signedIn
                ? t('Đăng nhập để đăng ký', 'Sign in to join')
                : isPaidTier
                  ? t(`Gia hạn · ${selected.vi}`, `Renew · ${selected.en}`)
                  : isSprint
                    ? t(`Dùng thử 7 ngày · ${money(effectivePrice)}`, `Try 7 days · ${money(effectivePrice)}`)
                    : t(`Đăng ký · ${selected.vi}`, `Join · ${selected.en}`)}
            {!busy && <ArrowRight size={16} aria-hidden="true" />}
          </Button>

          <p className={styles.trustLine}>
            <ShieldCheck size={15} aria-hidden="true" />
            <span>
              {t(
                'VietQR (PayOS) · Kích hoạt trong 1 phút',
                'VietQR (PayOS) · Instant activation'
              )}
            </span>
          </p>
        </article>

        <PlanComparison plans={plans} library={library} freeTerms={freeTerms} en={en} />
      </div>

      {/* Compact Add-ons */}
      {addonCount > 0 && (
        <div className={styles.addonsGrid} data-count={addonCount}>
          {squads.length > 0 && (
            <section
              className={`${styles.addonSection} winter-snow-cap-sm`}
              data-kind="squad"
              aria-labelledby="study-squad-heading"
            >
              <div className={styles.addonHeader}>
                <h2 id="study-squad-heading">
                  <Users size={17} aria-hidden="true" />
                  {t('Nhóm Học Chung 3 người', 'Study Squad (3 seats)')}
                </h2>
                <p>
                  {t(
                    '1 thanh toán · 3 tài khoản độc lập · Tiết kiệm ~33%.',
                    '1 payment · 3 separate accounts · Save ~33%.'
                  )}
                </p>
              </div>
              <div className={styles.addonCards}>
                {squads.map(pack => {
                  const packBusy = busyCode === pack.code;
                  const seats = pack.seatCount ?? 3;
                  const perPerson = Math.round(pack.priceVnd / Math.max(1, seats));
                  return (
                    <article key={pack.code} className={styles.addonCard}>
                      <div className="min-w-0">
                        <div className={styles.addonTitle}>
                          <strong>{en ? pack.nameEn : pack.nameVi}</strong>
                        </div>
                        <p className={styles.addonMeta}>
                          {t(
                            `${pack.durationDays} ngày · ~${money(perPerson)}/người`,
                            `${pack.durationDays} days · ~${money(perPerson)}/person`
                          )}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        className={styles.addonBtn}
                        disabled={!!busyCode}
                        busy={packBusy}
                        aria-haspopup="dialog"
                        onClick={() => choose(pack)}
                      >
                        {packBusy
                          ? t('Đang tạo…', 'Creating…')
                          : signedIn
                            ? money(pack.priceVnd)
                            : t('Đăng nhập', 'Sign in')}
                      </Button>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {topups.length > 0 && (
            <section
              className={`${styles.addonSection} winter-snow-cap-sm`}
              data-kind="topup"
              aria-labelledby="ai-topup-heading"
            >
              <div className={styles.addonHeader}>
                <h2 id="ai-topup-heading">
                  <Zap size={17} aria-hidden="true" />
                  {t('Nạp thêm Điểm AI', 'AI Credit Top-Up')}
                </h2>
                <p>
                  {t(
                    'Hạn 90 ngày · Chỉ trừ khi hết điểm ngày/kỳ.',
                    'Valid 90 days · Used only after daily/period credits run out.'
                  )}
                  {!isPaidTier &&
                    t(' (Không mở khóa kho bài.)', ' (Does not unlock lessons.)')}
                </p>
              </div>
              <div className={styles.addonCards}>
                {topups.map(pack => {
                  const packBusy = busyCode === pack.code;
                  const pts = pack.creditAmount ?? 0;
                  return (
                    <article key={pack.code} className={styles.addonCard}>
                      <div className="min-w-0">
                        <div className={styles.addonTitle}>
                          <strong>{en ? pack.nameEn : pack.nameVi}</strong>
                        </div>
                        <p className={styles.addonMeta}>
                          {t(
                            `+${pts.toLocaleString('vi-VN')} điểm AI · ${pack.durationDays} ngày`,
                            `+${pts.toLocaleString('en-US')} AI credits · ${pack.durationDays} days`
                          )}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        className={styles.addonBtn}
                        disabled={!!busyCode}
                        busy={packBusy}
                        aria-haspopup="dialog"
                        onClick={() => choose(pack)}
                      >
                        {packBusy ? t('Đang tạo…', 'Creating…') : money(pack.priceVnd)}
                      </Button>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
