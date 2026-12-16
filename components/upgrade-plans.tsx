'use client';

import { UpgradeIcon } from './ui/page-icons';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import {
  createBillingOrder,
  formatBillingDate,
  formatVnd,
  loadBillingMe,
  loadBillingOrder,
  loadBillingPlans,
  notifyBillingChanged,
  simulatePayOrder,
  type BillingMeResponse,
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

export function UpgradePlans() {
  const { preferences } = usePreferences();
  const { user, ready } = useProgress();
  const showLogin = useAuthModal();
  const en = preferences.language === 'en';
  const t = (vi: string, english: string) => (en ? english : vi);
  const money = (amount: number) => formatVnd(amount, en);
  const dialogId = useId();
  usePageTitle(t('Nâng cấp TomTOEIC', 'Upgrade TomTOEIC'));

  const [plans, setPlans] = useState<PlanView[]>([]);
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
  const [pollingError, setPollingError] = useState('');
  const [copiedQr, setCopiedQr] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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
    loadBillingPlans(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          setPlans(data.plans);
          setPlansStubMode(data.stubMode);
        }
      })
      .catch(cause => {
        if (!controller.signal.aborted) {
          setPlansError(
            cause instanceof Error
              ? cause.message
              : t('Chưa tải được danh sách gói nâng cấp.', 'Could not load upgrade plans.'),
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setPlansLoading(false);
      });
    return () => controller.abort();
  }, [version]);

  // Load caller entitlement & history when signed in
  useEffect(() => {
    if (!ready || !user) {
      setBillingMe(null);
      setMeLoading(false);
      return;
    }
    const controller = new AbortController();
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
          setPollingError(t('Đang kiểm tra lại trạng thái thanh toán…', 'Rechecking payment status…'));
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
          : t('Không thể tạo đơn thanh toán lúc này. Hãy thử lại.', 'Could not create payment order. Please try again.'),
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
        cause instanceof Error ? cause.message : t('Chưa thể xác nhận thanh toán thử.', 'Could not simulate payment.'),
      );
    } finally {
      setSimulating(false);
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
    activeOrder?.qrCode && (/^https?:\/\//i.test(activeOrder.qrCode) || activeOrder.qrCode.startsWith('data:image/')),
  );

  return (
    <PageContainer className={styles.page}>
      <header className={styles.intro}>
        <h1><UpgradeIcon />TomTOEIC Premium</h1>
        <p>{t('Chọn thời hạn học phù hợp với ngày thi của bạn.', 'Choose a study period that fits your exam date.')}</p>
      </header>

      {ready && user && (
        <section className={styles.account} aria-label={t('Gói hiện tại','Current plan')}>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <strong>{t('Gói hiện tại', 'Current plan')}</strong>
              {entitlement ? <MembershipBadge tier={entitlement.tier} en={en}/> :
                <span>{meLoading ? t('Đang kiểm tra…','Checking…') : t('Chưa tải được gói học','Plan unavailable')}</span>}
              {entitlement?.activeUntil && <span>{t('Đến ', 'Until ')}{formatBillingDate(entitlement.activeUntil, en)}</span>}
            </div>
            {isPaidTier && <p>{t('Khi gia hạn, thời gian mới được cộng vào cuối kỳ hiện tại.', 'Renewals start after your current plan ends.')}</p>}
          </div>
          <Button size="sm" variant="ghost" disabled={meLoading || plansLoading} onClick={() => setVersion(v => v + 1)}>
            <RefreshCw size={15} aria-hidden/>{t('Cập nhật','Refresh')}
          </Button>
        </section>
      )}

      {orderError && <p role="alert" className="m-0 text-danger">{orderError}</p>}
      <section aria-label={t('Chọn gói học', 'Choose a plan')}>
        {plansLoading && !plans.length ? <ListSkeleton kind="plans" count={3}/> : plansError ? (
          <Card className="grid justify-items-center gap-3">
            <p role="alert" className="m-0 text-danger">{plansError}</p>
            <Button onClick={() => setVersion(v => v + 1)}>{t('Thử lại','Try again')}</Button>
          </Card>
        ) : (
          <PremiumPricing plans={plans} en={en} signedIn={Boolean(user)} busyCode={creatingPlanCode}
            choose={handleChoosePlan} retry={() => setVersion(v => v + 1)}/>
        )}
        {plansStubMode && <p className="mb-0 mt-2 rounded-control bg-warning/15 px-3 py-2 text-center text-caption">
          {t('Chế độ thử nghiệm · Không chuyển tiền thật.', 'Test checkout · Do not send real money.')}
        </p>}
      </section>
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
                    <Button size="xs" variant="secondary" onClick={() => setActiveOrder(order)}>
                      <QrCode size={15} aria-hidden="true" />
                      {t('Mở mã QR', 'Open QR')}
                    </Button>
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
          <div className="grid gap-4 p-6">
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
                  {t(
                    `Đã cộng ${activeOrder.durationDays} ngày học vào tài khoản của bạn.`,
                    `We added ${activeOrder.durationDays} days to your account.`,
                  )}
                </p>
                <Button variant="primary" className="mt-2 w-full" onClick={() => setActiveOrder(null)}>
                  <Sparkles size={17} aria-hidden="true" />
                  {t('Bắt đầu học ngay', 'Start learning')}
                </Button>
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
                    <p className="m-0 text-caption text-ink-muted">{t('Số tiền thanh toán', 'Amount due')}</p>
                    <p className="m-0 text-page font-bold tabular-nums">{money(activeOrder.amountVnd)}</p>
                  </div>
                  <div className="text-right">
                    <p className="m-0 text-caption text-ink-muted">{t('Mã đơn hàng', 'Order code')}</p>
                    <p className="m-0 font-mono text-ui font-bold">#{activeOrder.providerOrderCode}</p>
                  </div>
                </div>

                <div className="grid justify-items-center gap-3 rounded-card border-2 border-edge bg-surface-muted/60 p-4 text-ink">
                  {qrIsImage && activeOrder.qrCode ? (
                    <div className="rounded-control bg-white p-3 shadow-sm">
                      <img
                        src={activeOrder.qrCode}
                        alt={t('Mã VietQR thanh toán', 'VietQR payment code')}
                        className="block h-52 w-52 object-contain"
                      />
                    </div>
                  ) : (
                    <div className="grid justify-items-center gap-2 py-2 text-center">
                      <div className="rounded-control bg-white p-3 text-[#182942] shadow-sm">
                        <QrCode size={112} strokeWidth={1.35} aria-hidden="true" />
                      </div>
                      <p className="m-0 text-sm font-bold text-ink">VietQR · {money(activeOrder.amountVnd)}</p>
                      <p className="m-0 text-xs text-ink-muted">
                        {t('Nội dung CK:', 'Transfer ref:')} <strong className="text-ink">TOMTOEIC {activeOrder.providerOrderCode}</strong>
                      </p>
                    </div>
                  )}
                  {activeOrder.qrCode && !qrIsImage && (
                    <div className="flex w-full items-center gap-2 rounded border border-line bg-surface px-2.5 py-1.5">
                      <code className="min-w-0 flex-1 truncate text-xs text-ink-muted">{activeOrder.qrCode}</code>
                      <button
                        type="button"
                        onClick={() => void handleCopyQr(activeOrder.qrCode!)}
                        className="inline-flex shrink-0 items-center gap-1 rounded border border-edge bg-surface-muted px-2 py-1 text-xs font-semibold text-ink hover:bg-accent/40"
                      >
                        {copiedQr ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                        {copiedQr ? t('Đã chép', 'Copied') : t('Chép mã QR', 'Copy QR')}
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 text-caption text-ink-muted">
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
                  {activeOrder.checkoutUrl && !activeOrder.stubMode && (
                    <a
                      href={activeOrder.checkoutUrl}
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

                  <Button variant="secondary" className="w-full" onClick={() => setActiveOrder(null)}>
                    {t('Để sau', 'Close')}
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </Dialog>
    </PageContainer>
  );
}
