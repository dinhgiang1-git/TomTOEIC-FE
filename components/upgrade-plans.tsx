'use client';

import {
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  Crown,
  ExternalLink,
  Flame,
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
  tierLabel,
  type BillingMeResponse,
  type OrderView,
  type PlanView,
} from '../lib/billing-api';
import { cx } from '../lib/ui-variants';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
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

  function planIcon(plan: PlanView) {
    if (plan.tier === 'INTENSIVE') return Flame;
    if (plan.code === 'PRO_YEARLY') return Crown;
    return CalendarDays;
  }

  function planPeriodLabel(days: number) {
    if (days >= 360) return t('/năm', '/year');
    if (days >= 85) return t('/3 tháng', '/quarter');
    return t('/tháng', '/month');
  }

  function planBadge(plan: PlanView) {
    if (plan.code === 'PRO_YEARLY') return t('Tiết kiệm nhất', 'Best value');
    if (plan.tier === 'INTENSIVE') return t('AI Nói & Viết tối đa', 'Max AI Coach');
    if (plan.code === 'PRO_QUARTERLY') return t('Phổ biến', 'Popular');
    return null;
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
    <PageContainer className="grid grid-cols-1 gap-8 sm:gap-10">
      <header className="mx-auto max-w-[46rem] text-center">
        <Crown size={32} strokeWidth={1.6} className="mx-auto mb-3 text-link" aria-hidden="true" />
        <h1 className="m-0 text-page font-bold">{t('Nâng cấp TomTOEIC', 'Upgrade TomTOEIC')}</h1>
        <p className="mb-0 mt-3 text-learning text-ink-muted">
          {t(
            'Mở khóa toàn bộ đề thi thử Part 1–7, lộ trình cá nhân hóa và AI Coach chấm Speaking / Writing mỗi ngày.',
            'Unlock all Part 1–7 mock exams, personalized roadmaps, and daily AI Speaking & Writing coaching.',
          )}
        </p>
      </header>

      {/* Active Subscription Banner */}
      {ready && user && (
        <Card
          as="section"
          aria-labelledby="current-tier-heading"
          tone={isPaidTier ? 'tint' : 'surface'}
          padding="md"
          className="flex flex-wrap items-center justify-between gap-4"
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span id="current-tier-heading" className="text-caption font-semibold text-ink-muted">
                {t('Gói hiện tại của bạn', 'Your current plan')}
              </span>
              {entitlement ? (
                <Badge tone={entitlement.tier === 'INTENSIVE' ? 'success' : entitlement.tier === 'PRO' ? 'accent' : 'neutral'} size="md">
                  {entitlement.tier !== 'FREE' && <Crown size={14} aria-hidden="true" />}
                  {tierLabel(entitlement.tier, en)}
                </Badge>
              ) : (
                <Badge tone="neutral" size="md">{meLoading ? t('Đang kiểm tra…', 'Checking…') : 'FREE'}</Badge>
              )}
            </div>
            <p className="mb-0 mt-1.5 text-ui">
              {entitlement ? (
                entitlement.activeUntil ? (
                  <>
                    {t('Hiệu lực đến:', 'Active until:')}{' '}
                    <strong>{formatBillingDate(entitlement.activeUntil, en)}</strong>
                    {' · '}
                    {t('Hạn mức AI:', 'AI quota:')} <strong>{entitlement.aiDailyLimit}</strong>{' '}
                    {t('lượt/ngày', 'turns/day')}
                  </>
                ) : (
                  <>
                    {t('Bạn đang dùng gói Miễn phí · Hạn mức AI:', 'You are on the Free tier · AI quota:')}{' '}
                    <strong>{entitlement.aiDailyLimit}</strong> {t('lượt/ngày', 'turns/day')}
                  </>
                )
              ) : (
                t('Đăng nhập để đồng bộ quyền lợi gói học của bạn.', 'Syncing your plan benefits…')
              )}
            </p>
            {isPaidTier && (
              <p className="mb-0 mt-1 text-caption text-ink-muted">
                {t(
                  'Khi gia hạn thêm, thời hạn mới sẽ được cộng nối tiếp vào ngày hết hạn hiện tại — không mất ngày cũ.',
                  'Renewals stack directly onto your current expiry date so you never lose remaining days.',
                )}
              </p>
            )}
          </div>
          <Button size="sm" variant="secondary" onClick={() => setVersion(v => v + 1)} disabled={meLoading || plansLoading}>
            <RefreshCw size={15} className={meLoading ? 'animate-spin motion-reduce:animate-none' : undefined} aria-hidden="true" />
            {t('Cập nhật', 'Refresh')}
          </Button>
        </Card>
      )}

      {plansStubMode && (
        <aside className="rounded-control border-l-4 border-warning bg-warning/15 px-5 py-4 text-ui">
          <p className="m-0 font-semibold">
            {t('Chế độ thanh toán thử nghiệm (Local Dev / Stub)', 'Sandbox test payment mode enabled')}
          </p>
          <p className="mb-0 mt-1 text-ink-muted">
            {t(
              'Bạn có thể tạo mã VietQR và bấm "Xác nhận thanh toán thử" trong hộp thoại để kiểm thử nâng cấp gói ngay lập tức.',
              'You can create a VietQR order and click "Simulate test payment" in the checkout dialog to test instant activation.',
            )}
          </p>
        </aside>
      )}

      {orderError && (
        <p role="alert" className="m-0 rounded-control border border-danger bg-danger/10 px-4 py-3 text-ui text-danger">
          {orderError}
        </p>
      )}

      {/* Plans Grid */}
      <section aria-label={t('Chọn gói học', 'Choose a plan')}>
        {plansLoading && plans.length === 0 ? (
          <ListSkeleton kind="plans" count={3} />
        ) : plansError ? (
          <Card padding="lg" className="grid min-h-48 content-center justify-items-center gap-3 text-center">
            <p role="alert" className="m-0 text-danger">{plansError}</p>
            <Button onClick={() => setVersion(v => v + 1)}>{t('Thử lại', 'Try again')}</Button>
          </Card>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            {plans.map(plan => {
              const Icon = planIcon(plan);
              const badge = planBadge(plan);
              const highlighted = plan.code === 'PRO_YEARLY' || plan.tier === 'INTENSIVE';
              const busy = creatingPlanCode === plan.code;
              const perMonth = Math.round((plan.priceVnd / plan.durationDays) * 30);

              return (
                <div key={plan.code} className="notebook-card-hit min-w-0">
                  <article
                    className={cx(
                      'notebook-card flex h-full flex-col rounded-card border-2 border-edge bg-surface p-5 shadow-card sm:p-6',
                      highlighted && 'border-link',
                    )}
                  >
                    <div className="mb-4 flex min-h-7 items-center justify-between gap-2">
                      <Icon size={23} strokeWidth={1.7} className="text-link" aria-hidden="true" />
                      {badge && (
                        <span className="text-caption font-semibold">
                          <span className="notebook-card-mark">{badge}</span>
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <h2 className="m-0 text-section font-bold">{en ? plan.nameEn : plan.nameVi}</h2>
                    </div>
                    <p className="mb-0 mt-2 min-h-12 text-ui text-ink-muted">
                      {en ? plan.descriptionEn : plan.descriptionVi}
                    </p>
                    <p className="mb-0 mt-5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <strong className="text-[clamp(1.65rem,2.6vw,2.1rem)] leading-tight tabular-nums">
                        {money(plan.priceVnd)}
                      </strong>
                      <span className="text-ui text-ink-muted">{planPeriodLabel(plan.durationDays)}</span>
                    </p>
                    <p className="mb-5 mt-1.5 min-h-6 text-caption text-ink-muted tabular-nums">
                      {plan.durationDays > 30
                        ? t(`≈ ${money(perMonth)}/tháng · ${plan.durationDays} ngày`, `≈ ${money(perMonth)}/mo · ${plan.durationDays} days`)
                        : t(`Hiệu lực ${plan.durationDays} ngày`, `Valid for ${plan.durationDays} days`)}
                    </p>
                    <ul className="m-0 mb-6 grid list-none gap-2.5 border-t border-line pt-5 text-ui">
                      {[
                        t(`Hạng ${plan.tier} · ${plan.durationDays} ngày`, `${plan.tier} tier · ${plan.durationDays} days`),
                        t(`${plan.aiDailyLimit} lượt AI Coach / ngày`, `${plan.aiDailyLimit} AI Coach turns / day`),
                        t('Mở khóa toàn bộ đề thi thử Part 1–7', 'Unlock all Part 1–7 mock exams'),
                        plan.tier === 'INTENSIVE'
                          ? t('Ưu tiên AI Speaking & Writing nâng cao', 'Priority AI Speaking & Writing coaching')
                          : t('Toàn bộ từ vựng, ngữ pháp & Shadowing', 'All vocabulary, grammar & Shadowing'),
                      ].map(item => (
                        <li key={item} className="flex items-start gap-2">
                          <Check size={17} className="mt-1 shrink-0 text-link" aria-hidden="true" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                    <Button
                      variant={plan.code === 'PRO_YEARLY' ? 'primary' : 'secondary'}
                      className="mt-auto w-full"
                      disabled={Boolean(creatingPlanCode)}
                      busy={busy}
                      onClick={() => void handleChoosePlan(plan)}
                      aria-haspopup="dialog"
                    >
                      {busy
                        ? t('Đang tạo mã VietQR…', 'Creating VietQR…')
                        : user
                          ? t('Chọn gói này', 'Choose plan')
                          : t('Đăng nhập để nâng cấp', 'Sign in to upgrade')}
                      {!busy && <ChevronRight size={17} aria-hidden="true" />}
                    </Button>
                  </article>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Plan Comparison Table */}
      {plans.length > 0 && (
        <section aria-labelledby="plan-comparison" className="min-w-0">
          <h2 id="plan-comparison" className="mb-4 mt-0 text-section font-bold">
            {t('So sánh quyền lợi các gói', 'Compare plan benefits')}
          </h2>
          <div
            className="max-w-full overflow-x-auto rounded-card border-2 border-edge bg-surface shadow-card focus-visible:outline-2 focus-visible:outline-link"
            tabIndex={0}
            role="region"
            aria-label={t('Bảng so sánh, có thể cuộn ngang', 'Plan comparison, scroll horizontally')}
          >
            <table className="w-full min-w-[40rem] border-collapse text-left text-ui">
              <caption className="sr-only">
                {t('Quyền lợi giữa gói Miễn phí, Pro và Intensive', 'Benefits across Free, Pro and Intensive plans')}
              </caption>
              <thead>
                <tr className="border-b-2 border-edge bg-accent/35">
                  <th scope="col" className="px-5 py-4 font-semibold">{t('Quyền lợi', 'Benefits')}</th>
                  <th scope="col" className="px-4 py-4 text-center font-semibold">FREE</th>
                  <th scope="col" className="px-4 py-4 text-center font-semibold">PRO</th>
                  <th scope="col" className="px-4 py-4 text-center font-semibold">INTENSIVE</th>
                </tr>
              </thead>
              <tbody>
                {[
                  {
                    label: t('Lượt AI chấm Speaking / Ngữ pháp mỗi ngày', 'Daily AI coaching turns'),
                    values: ['5 / ngày', '60 / ngày', '200 / ngày'],
                    valuesEn: ['5 / day', '60 / day', '200 / day'],
                  },
                  {
                    label: t('Full Mock Tests Part 1–7 (Premium)', 'Premium Part 1–7 Full Mock Tests'),
                    values: [false, true, true],
                  },
                  {
                    label: t('Từ vựng FSRS, Ngữ pháp & Shadowing', 'FSRS Vocabulary, Grammar & Shadowing'),
                    values: [true, true, true],
                  },
                  {
                    label: t('Cộng nối tiếp thời hạn khi gia hạn', 'Stackable renewal duration'),
                    values: [false, true, true],
                  },
                ].map(row => (
                  <tr key={row.label} className="border-b border-line last:border-0">
                    <th scope="row" className="px-5 py-3.5 font-normal">{row.label}</th>
                    {(en && row.valuesEn ? row.valuesEn : row.values).map((val, idx) => (
                      <td key={idx} className="px-4 py-3.5 text-center">
                        {val === true ? (
                          <>
                            <Check size={19} className="mx-auto text-link" aria-hidden="true" />
                            <span className="sr-only">{t('Có', 'Included')}</span>
                          </>
                        ) : val === false ? (
                          <span className="text-ink-muted">—</span>
                        ) : (
                          <strong className="tabular-nums">{val}</strong>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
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
                    `Gói ${activeOrder.tier} (${activeOrder.durationDays} ngày) đã được kích hoạt trên tài khoản của bạn.`,
                    `Your ${activeOrder.tier} plan (${activeOrder.durationDays} days) is now active.`,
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
