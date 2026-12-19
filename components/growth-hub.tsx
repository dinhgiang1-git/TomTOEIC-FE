'use client';

import { Check, Copy, Gift, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatBillingDate, loadGrowthSummary, type GrowthSummary } from '../lib/billing-api';
import { Badge } from './ui/badge';
import { Button } from './ui/button';

export function GrowthHub({
  userId,
  en,
  revision = 0,
}: {
  userId: string;
  en: boolean;
  revision?: number;
}) {
  const t = (vi: string, english: string) => (en ? english : vi);
  const [summary, setSummary] = useState<GrowthSummary | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    loadGrowthSummary(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setSummary(data);
      })
      .catch(() => {
        /* non-blocking */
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

  const passes = summary?.giftPasses ?? [];
  if (!passes.length) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  return (
    <section aria-labelledby="squad-passes-heading" className="grid gap-3">
      <div className="rounded-card border border-line bg-surface p-4 shadow-sm">
        <h2
          id="squad-passes-heading"
          className="m-0 flex items-center gap-2 text-base font-extrabold"
        >
          <Users size={17} aria-hidden="true" />
          {t('Suất Nhóm Học Chung của bạn', 'Your Study Squad seats')}
        </h2>
        <p className="mb-3 mt-1 text-caption text-ink-muted">
          {t(
            'Gửi link bên dưới cho bạn học để kích hoạt Hội viên trên tài khoản riêng.',
            'Share a link below so your teammates activate Membership on their own accounts.'
          )}
        </p>
        <div className="grid gap-2">
          {passes.map(pass => {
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
                    <strong className="text-ui">
                      {isSquad
                        ? t(
                            `Suất Nhóm Học Chung · ${pass.durationDays} ngày`,
                            `Study Squad Seat · ${pass.durationDays} days`
                          )
                        : t(
                            `Mã quà tặng · ${pass.durationDays} ngày`,
                            `Gift Pass · ${pass.durationDays} days`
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
                        ? t('Đã nhận', 'Redeemed')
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
                        : t('Chép link', 'Copy link')}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
