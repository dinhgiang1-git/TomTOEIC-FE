'use client';

import { Check, Copy, Gift, Share2, Sparkles, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  applyReferralCode,
  formatBillingDate,
  loadGrowthSummary,
  notifyBillingChanged,
  qualifyReferral,
  type GrowthSummary,
} from '../lib/billing-api';
import { Badge } from './ui/badge';
import { Button } from './ui/button';

export function GrowthHub({
  userId,
  en,
  revision = 0,
  onRewarded,
}: {
  userId: string;
  en: boolean;
  revision?: number;
  onRewarded?: () => void;
}) {
  const t = (vi: string, english: string) => (en ? english : vi);
  const [summary, setSummary] = useState<GrowthSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    loadGrowthSummary(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setSummary(data);
      })
      .catch(() => {
        /* non-blocking */
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [userId, revision]);

  async function copyText(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(k => (k === key ? null : k)), 2000);
    } catch {
      setCopiedKey(null);
    }
  }

  async function handleApplyCode(e: React.FormEvent) {
    e.preventDefault();
    if (!codeInput.trim() || busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await applyReferralCode(codeInput.trim());
      setFeedback({ ok: true, text: res.message });
      setCodeInput('');
      if (res.qualified) {
        notifyBillingChanged();
        onRewarded?.();
      }
      const next = await loadGrowthSummary();
      setSummary(next);
    } catch (cause) {
      setFeedback({
        ok: false,
        text:
          cause instanceof Error
            ? cause.message
            : t('Chưa thể áp dụng mã giới thiệu.', 'Could not apply referral code.'),
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleQualify() {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await qualifyReferral();
      setFeedback({ ok: res.qualified, text: res.message });
      if (res.qualified) {
        notifyBillingChanged();
        onRewarded?.();
      }
      const next = await loadGrowthSummary();
      setSummary(next);
    } catch (cause) {
      setFeedback({
        ok: false,
        text:
          cause instanceof Error
            ? cause.message
            : t('Chưa thể kiểm tra điều kiện nhận thưởng.', 'Could not check eligibility.'),
      });
    } finally {
      setBusy(false);
    }
  }

  if (loading && !summary) return null;
  if (!summary) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const referralUrl = `${origin}/nang-cap/?ref=${encodeURIComponent(summary.referralCode)}`;

  return (
    <section aria-labelledby="viral-growth-heading" className="grid gap-4">
      <div className="rounded-card border-2 border-edge bg-surface p-5 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2
              id="viral-growth-heading"
              className="m-0 flex items-center gap-2 text-section font-bold"
            >
              <Share2 size={18} aria-hidden="true" />
              {t(
                'Mời bạn học · Nhận ngay +7 ngày Premium',
                'Invite Friends · Earn +7 Days Premium'
              )}
            </h2>
            <p className="mb-0 mt-1 text-ui text-ink-muted">
              {t(
                `Bạn mới đăng ký qua link và hoàn thành 1 bài học đầu tiên nhận ngay +${summary.refereeRewardDays} ngày Premium, còn bạn nhận ngay +${summary.referrerRewardDays} ngày Premium (tối đa ${summary.rewardDaysCap} ngày/năm).`,
                `Friends who join via your link and finish 1 lesson get +${summary.refereeRewardDays} days Premium, and you earn +${summary.referrerRewardDays} days Premium (up to ${summary.rewardDaysCap} days/year).`
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-caption">
            <Badge tone="neutral">
              {t('Đã mời: ', 'Invited: ')}
              {summary.invitedTotal}
            </Badge>
            <Badge tone="success">
              {t('Đã nhận: ', 'Earned: ')}
              {summary.rewardDaysEarned}/{summary.rewardDaysCap}
              {t(' ngày', 'd')}
            </Badge>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-control border border-line bg-surface-muted/70 px-3 py-2">
          <code className="min-w-0 flex-1 truncate font-mono text-ui font-bold">{referralUrl}</code>
          <Button
            size="xs"
            variant="secondary"
            onClick={() => void copyText('ref-link', referralUrl)}
          >
            {copiedKey === 'ref-link' ? (
              <Check size={14} aria-hidden="true" />
            ) : (
              <Copy size={14} aria-hidden="true" />
            )}
            {copiedKey === 'ref-link'
              ? t('Đã chép link', 'Copied link')
              : t('Chép link mời', 'Copy invite link')}
          </Button>
          <Button
            size="xs"
            variant="ghost"
            onClick={() => void copyText('ref-code', summary.referralCode)}
          >
            {copiedKey === 'ref-code' ? t('Đã chép mã', 'Copied code') : summary.referralCode}
          </Button>
        </div>

        {summary.myReferral ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-control border border-line bg-surface-muted/40 px-3 py-2.5 text-caption">
            <span>
              {summary.myReferral.status === 'QUALIFIED'
                ? t(
                    `Bạn đã nhận +${summary.myReferral.refereeRewardDays} ngày Premium từ lời mời của ${summary.myReferral.referrerName}.`,
                    `You received +${summary.myReferral.refereeRewardDays} days Premium from ${summary.myReferral.referrerName}'s invite.`
                  )
                : t(
                    `Đã gắn mã mời của ${summary.myReferral.referrerName}. Hoàn thành 1 bài học đầu tiên rồi bấm nhận +${summary.myReferral.refereeRewardDays} ngày Premium.`,
                    `Linked to ${summary.myReferral.referrerName}'s invite. Complete 1 lesson then claim +${summary.myReferral.refereeRewardDays} days Premium.`
                  )}
            </span>
            {summary.myReferral.status === 'PENDING' && (
              <Button
                size="xs"
                variant="primary"
                disabled={busy}
                onClick={() => void handleQualify()}
              >
                <Sparkles size={14} aria-hidden="true" />
                {t('Nhận 3 ngày Premium', 'Claim 3 days Premium')}
              </Button>
            )}
          </div>
        ) : (
          <form
            onSubmit={e => void handleApplyCode(e)}
            className="mt-3 flex flex-wrap items-center gap-2"
          >
            <input
              type="text"
              value={codeInput}
              onChange={e => setCodeInput(e.target.value)}
              placeholder={t(
                'Có mã mời từ bạn? Nhập mã (VD: TOM-XXXXXX)',
                'Have a friend’s code? Enter code (e.g. TOM-XXXXXX)'
              )}
              className="min-w-56 flex-1 rounded-control border border-edge/40 bg-surface px-3 py-1.5 text-ui"
              aria-label={t('Mã giới thiệu', 'Referral code')}
            />
            <Button
              type="submit"
              size="sm"
              variant="secondary"
              disabled={busy || !codeInput.trim()}
            >
              {t('Áp dụng mã', 'Apply code')}
            </Button>
          </form>
        )}

        {feedback && (
          <p
            role="status"
            className={`mb-0 mt-2 text-caption ${feedback.ok ? 'text-success' : 'text-danger'}`}
          >
            {feedback.text}
          </p>
        )}
      </div>

      {summary.giftPasses.length > 0 && (
        <div className="rounded-card border-2 border-edge bg-surface p-5 shadow-card">
          <h3 className="m-0 flex items-center gap-2 text-learning font-bold">
            <Gift size={18} aria-hidden="true" />
            {t('Vé tặng bạn & Suất Nhóm Học Chung của bạn', 'Your Gift Passes & Study Squad Seats')}
          </h3>
          <p className="mb-3 mt-1 text-caption text-ink-muted">
            {t(
              'Gửi link bên dưới cho bạn học để kích hoạt quyền Premium độc lập trên tài khoản của họ.',
              'Share any available link below so your friends activate Premium on their own accounts.'
            )}
          </p>
          <div className="grid gap-2.5">
            {summary.giftPasses.map(pass => {
              const giftUrl = `${origin}/qua-tang/?code=${encodeURIComponent(pass.code)}`;
              const isSquad = pass.passType === 'SQUAD_SEAT';
              return (
                <div
                  key={pass.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-line px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {isSquad ? (
                        <Users size={15} aria-hidden="true" />
                      ) : (
                        <Gift size={15} aria-hidden="true" />
                      )}
                      <strong>
                        {isSquad
                          ? t(
                              `Suất Nhóm Học Chung · ${pass.durationDays} ngày`,
                              `Study Squad Seat · ${pass.durationDays} days`
                            )
                          : t(
                              `Vé tặng bạn · ${pass.durationDays} ngày Premium`,
                              `Friend Gift Pass · ${pass.durationDays} days Premium`
                            )}
                      </strong>
                      <code className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-xs">
                        {pass.code}
                      </code>
                    </div>
                    <p className="mb-0 mt-0.5 text-caption text-ink-muted">
                      {t('Hạn nhận: ', 'Claim before: ')}
                      {formatBillingDate(pass.expiresAt, en)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      tone={
                        pass.status === 'AVAILABLE'
                          ? 'success'
                          : pass.status === 'REDEEMED'
                            ? 'neutral'
                            : 'danger'
                      }
                    >
                      {pass.status === 'AVAILABLE'
                        ? t('Sẵn sàng gửi', 'Available')
                        : pass.status === 'REDEEMED'
                          ? t('Đã có bạn nhận', 'Redeemed')
                          : t('Hết hạn', 'Expired')}
                    </Badge>
                    {pass.status === 'AVAILABLE' && (
                      <Button
                        size="xs"
                        variant="secondary"
                        onClick={() => void copyText(pass.id, giftUrl)}
                      >
                        {copiedKey === pass.id ? (
                          <Check size={14} aria-hidden="true" />
                        ) : (
                          <Copy size={14} aria-hidden="true" />
                        )}
                        {copiedKey === pass.id
                          ? t('Đã chép', 'Copied')
                          : t('Chép link gửi bạn', 'Copy share link')}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
