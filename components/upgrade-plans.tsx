'use client';

import { UpgradeReason } from './premium-journey';
import { GrowthHub } from './growth-hub';
import { UsagePanel } from './usage-panel';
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
  cancelBillingOrder,
  createBillingOrder,
  formatBillingDate,
  formatVnd,
  loadBillingMe,
  loadBillingOrder,
  loadBillingPlans,
  notifyBillingChanged,
  simulatePayOrder,
  type BillingMeResponse,
  type BillingPlansResponse,
  type OrderView,
  type PlanView,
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

export function UpgradePlans() {
  const { preferences } = usePreferences();
  const { user, ready } = useProgress();
  const showLogin = useAuthModal();
  const en = preferences.language === 'en';
  const t = (vi: string, english: string) => (en ? english : vi);
  const money = (amount: number) => formatVnd(amount, en);
  const dialogId = useId();
  usePageTitle(t('Gói Hội viên — TomTOEIC', 'TomTOEIC Membership'));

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
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('returnTo');
    if (raw && raw.startsWith('/') && !raw.startsWith('//') && !raw.startsWith('/nang-cap')) {
      setReturnTo(raw);
    }
  }, []);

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
              : t('Chưa tải được thông tin gói Hội viên.', 'Could not load membership plans.')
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
        <h1 className={styles.introTitle}>
          <span className={styles.mascotBadge} aria-hidden="true">
            <img src="/brand/tom-toeic-avatar-stylized.webp" alt="" width={42} height={42} />
          </span>
          <span>{t('Gói Hội viên', 'TomTOEIC Membership')}</span>
        </h1>
        <p>
          {t(
            'Mở trọn kho đề TOEIC & Trợ lý AI.',
            'Unlock the full TOEIC test library & AI Tutor.'
          )}
        </p>
      </header>

      {ready && user && (
        <section
          className={`${styles.statusBar} winter-snow-cap-sm`}
          data-paid={isPaidTier ? 'true' : 'false'}
          aria-label={t('Gói hiện tại', 'Current plan')}
        >
          <div className={styles.statusAccount}>
            {entitlement ? (
              <MembershipBadge tier={entitlement.tier} en={en} />
            ) : (
              <span className={styles.statusMeta}>
                {meLoading ? t('Đang kiểm tra…', 'Checking…') : t('Chưa rõ gói', 'Unavailable')}
              </span>
            )}
            {entitlement?.activeUntil && (
              <span className={styles.statusMetaPill}>
                <Clock size={13} aria-hidden="true" />
                {t('Đến ', 'Until ')}
                {formatBillingDate(entitlement.activeUntil, en)}
              </span>
            )}
            {!isPaidTier && billingMe?.dailyPass && (
              <span className={styles.statusMetaPill}>
                <KeyRound size={13} aria-hidden="true" />
                {t(
                  `Chìa khóa ngày: ${billingMe.dailyPass.remainingToday}/${billingMe.dailyPass.dailyLimit}`,
                  `Daily Pass: ${billingMe.dailyPass.remainingToday}/${billingMe.dailyPass.dailyLimit}`
                )}
              </span>
            )}
          </div>

          <div className={styles.statusRight}>
            {billingMe?.usage && <UsagePanel usage={billingMe.usage} en={en} />}
            <Button
              size="xs"
              variant="ghost"
              className={styles.statusRefresh}
              disabled={meLoading || plansLoading}
              aria-label={t('Cập nhật', 'Refresh')}
              title={t('Cập nhật', 'Refresh')}
              onClick={() => setVersion(v => v + 1)}
            >
              <RefreshCw
                size={14}
                className={meLoading || plansLoading ? 'animate-spin' : undefined}
                aria-hidden="true"
              />
            </Button>
          </div>
        </section>
      )}

      {catalog?.earlyRenewal?.eligible && (
        <aside
          className="rounded-control border-2 border-accent bg-accent/15 px-4 py-2.5 text-ui"
          role="status"
        >
          <strong>
            {t(
              `Gia hạn sớm nhận thêm +${catalog.earlyRenewal.quarterlyBonusDays} ngày (3 tháng) hoặc +${catalog.earlyRenewal.yearlyBonusDays} ngày (12 tháng).`,
              `Early renewal bonus: +${catalog.earlyRenewal.quarterlyBonusDays}d (3 mo) or +${catalog.earlyRenewal.yearlyBonusDays}d (12 mo).`
            )}
          </strong>
        </aside>
      )}
      {catalog?.sprintCredit?.eligible && (
        <aside
          className="rounded-control border-2 border-success bg-success/10 px-4 py-2.5 text-ui"
          role="status"
        >
          <strong>
            {t(
              `Giảm thẳng ${money(catalog.sprintCredit.discountVnd)} khi nâng lên gói 3 hoặc 12 tháng`,
              `${money(catalog.sprintCredit.discountVnd)} credit ready for 3 or 12 month plans`
            )}
          </strong>
          {catalog.sprintCredit.expiresAt
            ? ` (${t('trước ', 'before ')}${formatBillingDate(catalog.sprintCredit.expiresAt, en)})`
            : ''}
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
            freeTerms={catalog?.freeTerms}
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

      {ready && user && <GrowthHub userId={user.id} en={en} revision={version} />}

      {/* Order History for signed-in users */}
      {user && billingMe && billingMe.orders.length > 0 && (
        <section aria-labelledby="billing-history-heading" className="grid gap-2.5">
          <h2 id="billing-history-heading" className="m-0 text-base font-extrabold">
            {t('Lịch sử đơn hàng', 'Order history')}
          </h2>
          <div className="overflow-hidden rounded-card border border-line bg-surface shadow-sm">
            {billingMe.orders.map(order => (
              <div
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 last:border-0"
              >
                <div className="min-w-0">
                  <p className="m-0 text-ui font-bold">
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
                        `Đã cộng +${(activeOrder.creditAmount ?? 0).toLocaleString('vi-VN')} điểm AI (hạn ${activeOrder.durationDays} ngày).`,
                        `Added +${(activeOrder.creditAmount ?? 0).toLocaleString('en-US')} AI credits (valid ${activeOrder.durationDays} days).`
                      )
                    : activeOrder.planType === 'SQUAD'
                      ? t(
                          `Đã cộng ${activeOrder.durationDays} ngày Hội viên và tạo 2 link Suất Nhóm Học Chung bên dưới.`,
                          `Added ${activeOrder.durationDays} days of Membership and generated 2 Study Squad links below.`
                        )
                      : t(
                          `Đã cộng ${activeOrder.durationDays} ngày Hội viên vào tài khoản của bạn.`,
                          `Added ${activeOrder.durationDays} days of Membership to your account.`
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
                          `Cộng +${(activeOrder.creditAmount ?? 0).toLocaleString('vi-VN')} điểm AI (hạn ${activeOrder.durationDays} ngày).`,
                          `Adds +${(activeOrder.creditAmount ?? 0).toLocaleString('en-US')} AI credits (valid ${activeOrder.durationDays} days).`
                        )}
                      </p>
                    ) : billingMe?.usage?.paidThrough ? (
                      <p className="text-caption">
                        {t('Cộng nối tiếp từ ', 'Stacks from ')}
                        {formatBillingDate(billingMe.usage.paidThrough, en)}.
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
