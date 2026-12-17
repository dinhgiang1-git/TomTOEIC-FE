'use client';

import { UpgradeReason } from './premium-journey';
import { GrowthHub } from './growth-hub';
import { PlanComparison } from './plan-benefits';
import { UsagePanel } from './usage-panel';
import { UpgradeIcon } from './ui/page-icons';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  KeyRound,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useId, useRef, useState } from 'react';
import {
  applyReferralCode,
  cancelBillingOrder,
  createBillingOrder,
  formatBillingDate,
  formatVnd,
  loadBillingMe,
  loadBillingOrder,
  loadBillingPlans,
  notifyBillingChanged,
  previewReferralCode,
  simulatePayOrder,
  type BillingMeResponse,
  type BillingPlansResponse,
  type OrderView,
  type PlanView,
  type ReferralPreview,
} from '../lib/billing-api';
import { PremiumPricing } from './premium-pricing';
import styles from './premium-pricing.module.css';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { MembershipBadge } from './membership-badge';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { ListSkeleton } from './ui/loading-skeleton';
import { Card } from './ui/card';
import { Dialog } from './ui/dialog';
import { PageContainer } from './ui/page-container';
import { usePageTitle } from './ui-text';

export function isSafeCheckoutUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function readPendingRef(): string {
  try {
    return window.localStorage.getItem('tomtoeic_pending_ref')?.trim() ?? '';
  } catch {
    return '';
  }
}

export function writePendingRef(code: string): void {
  try {
    window.localStorage.setItem('tomtoeic_pending_ref', code);
  } catch {
    // Ignore storage failures in private browsing or restricted contexts.
  }
}

export function clearPendingRef(): void {
  try {
    window.localStorage.removeItem('tomtoeic_pending_ref');
  } catch {
    // Ignore storage failures in private browsing or restricted contexts.
  }
}

export function UpgradePlans() {
  const { preferences } = usePreferences();
  const { user, ready } = useProgress();
  const showLogin = useAuthModal();
  const en = preferences.language === 'en';
  const t = (vi: string, english: string) => (en ? english : vi);
  const money = (amount: number) => formatVnd(amount, en);
  const dialogId = useId();
  usePageTitle(t('Nâng cấp TomTOEIC', 'Upgrade TomTOEIC'));

  const [catalog, setCatalog] = useState<BillingPlansResponse>();
  const plans = catalog?.plans ?? [];
  const [plansStubMode, setPlansStubMode] = useState(false);
  const [plansLoading, setPlansLoading] = useState(true);
  const [plansError, setPlansError] = useState('');

  const [billingMe, setBillingMe] = useState<BillingMeResponse | null>(null);
  const [meLoading, setMeLoading] = useState(false);
  const [version, setVersion] = useState(0);

  // Checkout modal & polling state
  const [creatingPlanCode, setCreatingPlanCode] = useState<string | null>(null);
  const [orderError, setOrderError] = useState('');
  const [activeOrder, setActiveOrder] = useState<OrderView | null>(null);
  const [simulating, setSimulating] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [pollingError, setPollingError] = useState('');
  const [copiedQr, setCopiedQr] = useState(false);
  const [returnTo, setReturnTo] = useState<string | null>(null);
  const [refPreview, setRefPreview] = useState<ReferralPreview | null>(null);
  const [refApplying, setRefApplying] = useState(false);
  const [refMessage, setRefMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('returnTo');
    if (raw && raw.startsWith('/') && !raw.startsWith('//') && !raw.startsWith('/nang-cap')) {
      setReturnTo(raw);
    }
    const urlRef = params.get('ref')?.trim();
    const storedRef = readPendingRef();
    const activeRef = urlRef || storedRef;
    if (urlRef) {
      writePendingRef(urlRef);
    }
    if (activeRef) {
      const controller = new AbortController();
      previewReferralCode(activeRef, controller.signal)
        .then(data => {
          if (!controller.signal.aborted && data.valid) setRefPreview(data);
        })
        .catch(() => {
          /* non-blocking */
        });
      return () => controller.abort();
    }
  }, []);

  async function handleApplyBannerReferral() {
    if (!refPreview?.code) return;
    if (!user) {
      showLogin();
      return;
    }
    setRefApplying(true);
    setRefMessage(null);
    try {
      const res = await applyReferralCode(refPreview.code);
      clearPendingRef();
      setRefMessage({ ok: true, text: res.message });
      if (res.qualified) {
        notifyBillingChanged();
        setVersion(v => v + 1);
      }
    } catch (cause) {
      setRefMessage({
        ok: false,
        text:
          cause instanceof Error
            ? cause.message
            : t('Không thể áp dụng mã mời này.', 'Could not apply this referral code.'),
      });
    } finally {
      setRefApplying(false);
    }
  }

  useEffect(() => {
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    };
  }, []);

  // Load live plans (public)
  useEffect(() => {
    const controller = new AbortController();
    setPlansLoading(true);
    setPlansError('');
    loadBillingPlans(controller.signal, Boolean(user))
      .then(data => {
        if (!controller.signal.aborted) {
          setCatalog(data);
          setPlansStubMode(data.stubMode);
        }
      })
      .catch(cause => {
        if (!controller.signal.aborted) {
          setPlansError(
            cause instanceof Error
              ? cause.message
              : t('Chưa tải được danh sách gói nâng cấp.', 'Could not load upgrade plans.')
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setPlansLoading(false);
      });
    return () => controller.abort();
  }, [version, user?.id]);

  // Keep daily/period balances current across tabs and when midnight passes.
  useEffect(() => {
    const usage = billingMe?.usage;
    if (!user || !usage) return;
    const refresh = () => setVersion(v => v + 1);
    const reset = Math.min(
      ...[usage.dayResetAt, usage.periodResetAt, usage.activeUntil]
        .filter((x): x is string => Boolean(x))
        .map(x => Date.parse(x))
        .filter(x => x > Date.now())
    );
    const timer = Number.isFinite(reset)
      ? window.setTimeout(refresh, Math.min(2147000000, reset - Date.now() + 500))
      : undefined;
    window.addEventListener('focus', refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [billingMe, user]);

  // Load caller entitlement & history when signed in
  useEffect(() => {
    if (!ready || !user) {
      setBillingMe(null);
      setMeLoading(false);
      return;
    }
    const controller = new AbortController();
    setBillingMe(null);
    setMeLoading(true);
    loadBillingMe(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setBillingMe(data);
      })
      .catch(() => {
        // Non-blocking; plans still render
      })
      .finally(() => {
        if (!controller.signal.aborted) setMeLoading(false);
      });
    return () => controller.abort();
  }, [ready, user?.id, version]);

  // Poll pending order every 3s
  useEffect(() => {
    if (!activeOrder || activeOrder.status !== 'PENDING') return;
    let cancelled = false;
    const interval = window.setInterval(async () => {
      try {
        const latest = await loadBillingOrder(activeOrder.id);
        if (cancelled) return;
        setActiveOrder(latest);
        setPollingError('');
        if (latest.status === 'PAID') {
          notifyBillingChanged();
          setVersion(v => v + 1);
        }
      } catch {
        if (!cancelled) {
          setPollingError(
            t('Đang kiểm tra lại trạng thái thanh toán…', 'Rechecking payment status…')
          );
        }
      }
    }, 3000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [activeOrder?.id, activeOrder?.status]);

  async function handleChoosePlan(plan: PlanView) {
    if (!user) {
      showLogin();
      return;
    }
    if (creatingPlanCode) return;
    setCreatingPlanCode(plan.code);
    setOrderError('');
    setPollingError('');
    try {
      const order = await createBillingOrder(plan.code);
      setActiveOrder(order);
    } catch (cause) {
      setOrderError(
        cause instanceof Error
          ? cause.message
          : t(
              'Không thể tạo đơn thanh toán lúc này. Hãy thử lại.',
              'Could not create payment order. Please try again.'
            )
      );
    } finally {
      setCreatingPlanCode(null);
    }
  }

  async function handleSimulatePay() {
    if (!activeOrder || simulating) return;
    setSimulating(true);
    setPollingError('');
    try {
      const updated = await simulatePayOrder(activeOrder.id);
      setActiveOrder(updated);
      if (updated.status === 'PAID') {
        notifyBillingChanged();
        setVersion(v => v + 1);
      }
    } catch (cause) {
      setPollingError(
        cause instanceof Error
          ? cause.message
          : t('Chưa thể xác nhận thanh toán thử.', 'Could not simulate payment.')
      );
    } finally {
      setSimulating(false);
    }
  }

  async function handleCancelOrder(orderId: string) {
    if (cancellingId) return;
    setCancellingId(orderId);
    setPollingError('');
    setOrderError('');
    try {
      const updated = await cancelBillingOrder(orderId);
      if (activeOrder?.id === orderId) {
        setActiveOrder(updated);
      }
      setVersion(v => v + 1);
    } catch (cause) {
      const msg =
        cause instanceof Error
          ? cause.message
          : t('Chưa thể hủy đơn thanh toán này.', 'Could not cancel this order.');
      if (activeOrder?.id === orderId) setPollingError(msg);
      else setOrderError(msg);
    } finally {
      setCancellingId(null);
    }
  }

  async function handleCopyQr(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedQr(true);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopiedQr(false), 2000);
    } catch {
      setCopiedQr(false);
    }
  }

  function orderStatusBadge(status: OrderView['status']) {
    if (status === 'PAID') return <Badge tone="success">{t('Đã thanh toán', 'Paid')}</Badge>;
    if (status === 'PENDING') return <Badge tone="accent">{t('Chờ thanh toán', 'Pending')}</Badge>;
    if (status === 'EXPIRED') return <Badge tone="neutral">{t('Hết hạn', 'Expired')}</Badge>;
    return <Badge tone="danger">{t('Đã hủy', 'Cancelled')}</Badge>;
  }

  const entitlement = billingMe?.entitlement;
  const isPaidTier = entitlement && entitlement.tier !== 'FREE';
  const qrIsImage = Boolean(
    activeOrder?.qrCode &&
    (/^https?:\/\//i.test(activeOrder.qrCode) || activeOrder.qrCode.startsWith('data:image/'))
  );

  return (
    <PageContainer className={styles.page}>
      <header className={styles.intro}>
        <h1>
          <UpgradeIcon />
          TomTOEIC Premium
        </h1>
        <p>
          {t(
            'Chọn thời hạn học phù hợp với ngày thi của bạn.',
            'Choose a study period that fits your exam date.'
          )}
        </p>
      </header>

      {ready && user && (
        <section className={styles.account} aria-label={t('Gói hiện tại', 'Current plan')}>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <strong>{t('Gói hiện tại', 'Current plan')}</strong>
              {entitlement ? (
                <MembershipBadge tier={entitlement.tier} en={en} />
              ) : (
                <span>
                  {meLoading
                    ? t('Đang kiểm tra…', 'Checking…')
                    : t('Chưa tải được gói học', 'Plan unavailable')}
                </span>
              )}
              {entitlement?.activeUntil && (
                <span>
                  {t('Đến ', 'Until ')}
                  {formatBillingDate(entitlement.activeUntil, en)}
                </span>
              )}
            </div>
            {billingMe?.usage?.paidThrough &&
              billingMe.usage.paidThrough !== entitlement?.activeUntil && (
                <p>
                  {t('Đã thanh toán đến ', 'Paid through ')}
                  {formatBillingDate(billingMe.usage.paidThrough, en)}
                </p>
              )}
            {!isPaidTier && billingMe?.dailyPass && (
              <p className="inline-flex items-center gap-1.5">
                <KeyRound size={14} aria-hidden="true" />
                {t(
                  `Chìa khóa ngày: Còn ${billingMe.dailyPass.remainingToday}/${billingMe.dailyPass.dailyLimit} lượt mở bài Premium 24h hôm nay.`,
                  `Daily Pass: ${billingMe.dailyPass.remainingToday}/${billingMe.dailyPass.dailyLimit} 24h Premium unlock left today.`
                )}
              </p>
            )}
            {isPaidTier && (
              <p>
                {t(
                  'Khi gia hạn, thời gian mới được cộng vào cuối kỳ hiện tại.',
                  'Renewals start after your current plan ends.'
                )}
              </p>
            )}
          </div>
          <Button
            size="sm"
            variant="ghost"
            disabled={meLoading || plansLoading}
            onClick={() => setVersion(v => v + 1)}
          >
            <RefreshCw size={15} aria-hidden />
            {t('Cập nhật', 'Refresh')}
          </Button>
        </section>
      )}

      {refPreview && refPreview.valid && (
        <aside
          className="flex flex-wrap items-center justify-between gap-3 rounded-control border-2 border-accent bg-accent/15 px-4 py-3 text-ui"
          role="status"
        >
          <div className="min-w-0">
            <strong>
              {t(
                `Lời mời từ ${refPreview.referrerName ?? 'bạn học'} · Nhận ngay +${refPreview.refereeRewardDays} ngày Premium miễn phí!`,
                `Invited by ${refPreview.referrerName ?? 'a friend'} · Get +${refPreview.refereeRewardDays} free days of Premium!`
              )}
            </strong>
            <p className="mb-0 mt-0.5 text-caption text-ink-muted">
              {t(
                `Mã mời ${refPreview.code}. Áp dụng mã và hoàn thành 1 bài học đầu tiên để mở khóa ngay +${refPreview.refereeRewardDays} ngày Premium.`,
                `Code ${refPreview.code}. Apply it and complete 1 lesson to unlock +${refPreview.refereeRewardDays} days of Premium.`
              )}
            </p>
            {refMessage && (
              <p
                className={`mb-0 mt-1 text-caption font-semibold ${refMessage.ok ? 'text-success' : 'text-danger'}`}
              >
                {refMessage.text}
              </p>
            )}
          </div>
          {!refMessage?.ok && (
            <Button
              size="sm"
              variant="primary"
              disabled={refApplying}
              busy={refApplying}
              onClick={() => void handleApplyBannerReferral()}
            >
              <Sparkles size={15} aria-hidden="true" />
              {user
                ? t('Áp dụng mã ngay', 'Apply invite code')
                : t('Đăng nhập để nhận quà', 'Sign in to claim')}
            </Button>
          )}
        </aside>
      )}
      {catalog?.earlyRenewal?.eligible && (
        <aside
          className="rounded-control border-2 border-accent bg-accent/15 px-4 py-3 text-ui"
          role="status"
        >
          <strong>
            {t(
              `Ưu đãi gia hạn sớm! Nhận thưởng +${catalog.earlyRenewal.quarterlyBonusDays} ngày (gói Quý) hoặc +${catalog.earlyRenewal.yearlyBonusDays} ngày (gói Năm).`,
              `Early Renewal Bonus! Get +${catalog.earlyRenewal.quarterlyBonusDays} extra days (Quarterly) or +${catalog.earlyRenewal.yearlyBonusDays} extra days (Yearly).`
            )}
          </strong>{' '}
          {t('Gia hạn trước ', 'Renew before ')}
          {catalog.earlyRenewal.expiresAt
            ? formatBillingDate(catalog.earlyRenewal.expiresAt, en)
            : ''}
          {t(
            ' để tự động cộng thêm ngày thưởng vào cuối kỳ hiện tại.',
            ' to add bonus days automatically onto your current plan.'
          )}
        </aside>
      )}
      {catalog?.sprintCredit?.eligible && (
        <aside
          className="rounded-control border-2 border-success bg-success/10 px-4 py-3 text-ui"
          role="status"
        >
          <strong>
            {t(
              `Ưu đãi trừ thẳng ${money(catalog.sprintCredit.discountVnd)} đang sẵn sàng!`,
              `${money(catalog.sprintCredit.discountVnd)} Sprint upgrade credit active!`
            )}
          </strong>{' '}
          {t('Nâng lên gói Quý hoặc Năm trước ', 'Upgrade to Quarterly or Yearly before ')}
          {catalog.sprintCredit.expiresAt
            ? formatBillingDate(catalog.sprintCredit.expiresAt, en)
            : ''}
          {t(
            ' để được giảm trực tiếp vào đơn thanh toán.',
            ' to apply this discount automatically.'
          )}
        </aside>
      )}
      {ready && user && entitlement?.tier === 'FREE' && catalog && !plansError && (
        <UpgradeReason key={user.id} library={catalog.library} en={en} />
      )}
      {orderError && (
        <p role="alert" className="m-0 text-danger">
          {orderError}
        </p>
      )}
      {user && billingMe?.usage && <UsagePanel usage={billingMe.usage} en={en} />}
      <section aria-label={t('Chọn gói học', 'Choose a plan')}>
        {plansLoading && !plans.length ? (
          <ListSkeleton kind="plans" count={3} />
        ) : plansError ? (
          <Card className="grid justify-items-center gap-3">
            <p role="alert" className="m-0 text-danger">
              {plansError}
            </p>
            <Button onClick={() => setVersion(v => v + 1)}>{t('Thử lại', 'Try again')}</Button>
          </Card>
        ) : (
          <PremiumPricing
            library={catalog?.library ?? []}
            plans={plans}
            en={en}
            signedIn={Boolean(user)}
            isPaidTier={Boolean(isPaidTier)}
            sprintOfferEligible={catalog?.sprintOfferEligible}
            busyCode={creatingPlanCode}
            choose={handleChoosePlan}
            retry={() => setVersion(v => v + 1)}
          />
        )}
        {plansStubMode && (
          <p className="mb-0 mt-2 rounded-control bg-warning/15 px-3 py-2 text-center text-caption">
            {t(
              'Chế độ thử nghiệm · Không chuyển tiền thật.',
              'Test checkout · Do not send real money.'
            )}
          </p>
        )}
      </section>
      {catalog && !plansError && (
        <PlanComparison
          plans={plans}
          library={catalog.library ?? []}
          freeTerms={catalog.freeTerms}
          en={en}
        />
      )}
      {ready && user && (
        <GrowthHub
          userId={user.id}
          en={en}
          revision={version}
          onRewarded={() => setVersion(v => v + 1)}
        />
      )}
      {/* Order History for signed-in users */}
      {user && billingMe && billingMe.orders.length > 0 && (
        <section aria-labelledby="billing-history-heading" className="grid gap-3">
          <h2 id="billing-history-heading" className="m-0 text-section font-bold">
            {t('Lịch sử đơn hàng', 'Order history')}
          </h2>
          <div className="overflow-hidden rounded-card border-2 border-edge bg-surface shadow-card">
            {billingMe.orders.map(order => (
              <div
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3.5 last:border-0"
              >
                <div className="min-w-0">
                  <p className="m-0 font-bold">
                    {en ? order.planNameEn : order.planNameVi}{' '}
                    <span className="font-normal text-ink-muted">· {money(order.amountVnd)}</span>
                  </p>
                  <p className="mb-0 mt-0.5 text-caption text-ink-muted">
                    #{order.providerOrderCode} · {formatBillingDate(order.createdAt, en)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {orderStatusBadge(order.status)}
                  {order.status === 'PENDING' && (
                    <>
                      <Button size="xs" variant="secondary" onClick={() => setActiveOrder(order)}>
                        <QrCode size={15} aria-hidden="true" />
                        {t('Mở mã QR', 'Open QR')}
                      </Button>
                      <Button
                        size="xs"
                        variant="ghost"
                        disabled={cancellingId === order.id}
                        onClick={() => void handleCancelOrder(order.id)}
                      >
                        {cancellingId === order.id
                          ? t('Đang hủy…', 'Cancelling…')
                          : t('Hủy đơn', 'Cancel')}
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* VietQR Checkout Dialog */}
      <Dialog
        open={activeOrder !== null}
        onClose={() => setActiveOrder(null)}
        closeLabel={t('Đóng', 'Close')}
        ariaLabelledBy={dialogId}
        size="settings"
      >
        {activeOrder && (
          <div className="grid grid-cols-1 gap-4 p-3 sm:p-6">
            <div>
              <p className="mb-1 mt-0 flex items-center gap-1.5 text-caption font-semibold text-link">
                <ShieldCheck size={16} aria-hidden="true" />
                {t('Thanh toán VietQR · PayOS', 'VietQR · PayOS Checkout')}
              </p>
              <h2 id={dialogId} className="m-0 pr-8 text-section font-bold">
                {en ? activeOrder.planNameEn : activeOrder.planNameVi}
              </h2>
            </div>

            {activeOrder.status === 'PAID' ? (
              <div className="grid justify-items-center gap-3 rounded-control border-2 border-success bg-success/10 p-5 text-center">
                <CheckCircle2 size={44} className="text-success" aria-hidden="true" />
                <h3 className="m-0 text-learning font-bold text-success">
                  {t('Thanh toán thành công!', 'Payment confirmed!')}
                </h3>
                <p className="m-0 text-ui text-ink">
                  {activeOrder.planType === 'TOPUP'
                    ? t(
                        `Đã cộng +${(activeOrder.creditAmount ?? 0).toLocaleString('vi-VN')} điểm AI vào ví dự phòng của bạn (hạn dùng ${activeOrder.durationDays} ngày).`,
                        `We added +${(activeOrder.creditAmount ?? 0).toLocaleString('en-US')} AI credits to your reserve wallet (valid ${activeOrder.durationDays} days).`
                      )
                    : activeOrder.planType === 'SQUAD'
                      ? t(
                          `Đã cộng ${activeOrder.durationDays} ngày Premium cho bạn và tạo 2 link mời Suất Nhóm Học Chung ở mục Quà tặng bên dưới!`,
                          `We added ${activeOrder.durationDays} days of Premium for you and generated 2 Study Squad invite links below!`
                        )
                      : t(
                          `Đã cộng ${activeOrder.durationDays} ngày học vào tài khoản của bạn.`,
                          `We added ${activeOrder.durationDays} days to your account.`
                        )}
                </p>
                {returnTo ? (
                  <Link
                    href={returnTo}
                    onClick={() => setActiveOrder(null)}
                    className="press-effect sketch-surface mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-control border-2 border-edge bg-action px-4 py-2 font-semibold text-action-ink no-underline shadow-card"
                  >
                    <ArrowLeft size={17} aria-hidden="true" />
                    {t('Quay lại bài học vừa chọn', 'Return to your lesson')}
                  </Link>
                ) : (
                  <Button
                    variant="primary"
                    className="mt-2 w-full"
                    onClick={() => setActiveOrder(null)}
                  >
                    <Sparkles size={17} aria-hidden="true" />
                    {t('Bắt đầu học ngay', 'Start learning')}
                  </Button>
                )}
              </div>
            ) : activeOrder.status === 'EXPIRED' || activeOrder.status === 'CANCELLED' ? (
              <div className="grid gap-3 rounded-control border border-danger bg-danger/10 p-4">
                <p className="m-0 font-semibold text-danger">
                  {activeOrder.status === 'EXPIRED'
                    ? t('Đơn thanh toán đã hết hạn.', 'This payment order has expired.')
                    : t('Đơn thanh toán đã bị hủy.', 'This payment order was cancelled.')}
                </p>
                <Button variant="secondary" onClick={() => setActiveOrder(null)}>
                  {t('Đóng và tạo đơn mới', 'Close and create new order')}
                </Button>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-control border border-line bg-surface-muted/70 px-4 py-3">
                  <div>
                    <p className="m-0 text-caption text-ink-muted">
                      {t('Số tiền thanh toán', 'Amount due')}
                    </p>
                    <p className="m-0 text-page font-bold tabular-nums">
                      {money(activeOrder.amountVnd)}
                    </p>
                    {activeOrder.planType === 'TOPUP' ? (
                      <p className="text-caption">
                        {t(
                          `Cộng ngay +${(activeOrder.creditAmount ?? 0).toLocaleString('vi-VN')} điểm AI vào ví dự phòng sau khi thanh toán (hạn dùng ${activeOrder.durationDays} ngày).`,
                          `Adds +${(activeOrder.creditAmount ?? 0).toLocaleString('en-US')} AI credits to your reserve wallet immediately after payment (valid ${activeOrder.durationDays} days).`
                        )}
                      </p>
                    ) : billingMe?.usage?.paidThrough ? (
                      <p className="text-caption">
                        {t('Kỳ mới dự kiến bắt đầu ', 'New period expected to start ')}
                        {formatBillingDate(billingMe.usage.paidThrough, en)}.{' '}
                        {t(
                          'Gia hạn không cấp lại Điểm AI ngay.',
                          'Renewing does not reset AI credits immediately.'
                        )}
                      </p>
                    ) : null}
                  </div>
                  <div className="text-right">
                    <p className="m-0 text-caption text-ink-muted">
                      {t('Mã đơn hàng', 'Order code')}
                    </p>
                    <p className="m-0 font-mono text-ui font-bold">
                      #{activeOrder.providerOrderCode}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 justify-items-center gap-3 rounded-card border-2 border-edge bg-surface-muted/60 p-2 text-ink sm:p-4">
                  {qrIsImage && activeOrder.qrCode ? (
                    <div className="w-full max-w-60 rounded-control bg-white p-3 shadow-sm">
                      <img
                        src={activeOrder.qrCode}
                        alt={t('Mã VietQR thanh toán', 'VietQR payment code')}
                        className="block aspect-square w-full object-contain"
                      />
                    </div>
                  ) : activeOrder.qrCode ? (
                    <QRCodeSVG
                      value={activeOrder.qrCode}
                      size={240}
                      marginSize={4}
                      role="img"
                      aria-label={t('Mã VietQR thanh toán', 'VietQR payment code')}
                      className="block h-auto w-full max-w-60 rounded-control shadow-sm"
                    />
                  ) : (
                    <p className="m-0 text-center text-caption">
                      {t('Không có mã QR cho đơn này.', 'No QR code available for this order.')}
                    </p>
                  )}
                  {activeOrder.qrCode && !qrIsImage && (
                    <div className="flex min-w-0 w-full items-center gap-2 rounded border border-line bg-surface px-2.5 py-1.5">
                      <code className="min-w-0 flex-1 truncate text-xs text-ink-muted">
                        {activeOrder.qrCode}
                      </code>
                      <button
                        type="button"
                        onClick={() => void handleCopyQr(activeOrder.qrCode!)}
                        className="inline-flex shrink-0 items-center gap-1 rounded border border-edge bg-surface-muted px-2 py-1 text-xs font-semibold text-ink hover:bg-accent/40"
                      >
                        {copiedQr ? (
                          <Check size={13} aria-hidden="true" />
                        ) : (
                          <Copy size={13} aria-hidden="true" />
                        )}
                        {copiedQr ? t('Đã chép', 'Copied') : t('Chép mã QR', 'Copy QR')}
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-caption text-ink-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock size={14} aria-hidden="true" />
                    {t('Tự động kiểm tra mỗi 3 giây…', 'Checking payment status every 3s…')}
                  </span>
                  <span>
                    {t('Hết hạn:', 'Expires:')} {formatBillingDate(activeOrder.expiresAt, en)}
                  </span>
                </div>

                {pollingError && (
                  <p role="status" className="m-0 text-caption text-danger">
                    {pollingError}
                  </p>
                )}

                <div className="grid gap-2.5">
                  {isSafeCheckoutUrl(activeOrder.checkoutUrl) && !activeOrder.stubMode && (
                    <a
                      href={activeOrder.checkoutUrl!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="press-effect sketch-surface inline-flex min-h-11 items-center justify-center gap-2 rounded-control border-2 border-edge bg-action px-4 py-2 font-semibold text-action-ink no-underline shadow-card"
                    >
                      <ExternalLink size={17} aria-hidden="true" />
                      {t('Mở trang thanh toán PayOS', 'Open PayOS checkout')}
                    </a>
                  )}

                  {activeOrder.stubMode && (
                    <Button
                      variant="primary"
                      className="w-full"
                      disabled={simulating}
                      busy={simulating}
                      onClick={() => void handleSimulatePay()}
                    >
                      <Zap size={17} aria-hidden="true" />
                      {simulating
                        ? t('Đang xác nhận thanh toán thử…', 'Confirming test payment…')
                        : t('Xác nhận thanh toán thử', 'Simulate test payment')}
                    </Button>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="secondary"
                      className="w-full"
                      onClick={() => setActiveOrder(null)}
                    >
                      {t('Để sau', 'Close')}
                    </Button>
                    <Button
                      variant="ghost"
                      className="w-full"
                      disabled={cancellingId === activeOrder.id}
                      onClick={() => void handleCancelOrder(activeOrder.id)}
                    >
                      {cancellingId === activeOrder.id
                        ? t('Đang hủy…', 'Cancelling…')
                        : t('Hủy đơn này', 'Cancel order')}
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </Dialog>
    </PageContainer>
  );
}
