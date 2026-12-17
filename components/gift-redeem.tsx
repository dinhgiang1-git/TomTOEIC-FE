'use client';

import { ArrowRight, CheckCircle2, Gift, Sparkles, Users } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  formatBillingDate,
  notifyBillingChanged,
  previewGiftPass,
  redeemGiftPass,
  type GiftPreview,
  type RedeemGiftResponse,
} from '../lib/billing-api';
import { useAuthModal } from './auth-modal';
import { GrowthHub } from './growth-hub';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { Button } from './ui/button';
import { PageContainer } from './ui/page-container';
import { usePageTitle } from './ui-text';

export function GiftRedeemPage() {
  const { preferences } = usePreferences();
  const { user, ready } = useProgress();
  const showLogin = useAuthModal();
  const en = preferences.language === 'en';
  const t = (vi: string, english: string) => (en ? english : vi);
  usePageTitle(t('Nhận quà tặng Premium · TomTOEIC', 'Redeem Premium Gift · TomTOEIC'));

  const [codeInput, setCodeInput] = useState('');
  const [preview, setPreview] = useState<GiftPreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [redeeming, setRedeeming] = useState(false);
  const [redeemed, setRedeemed] = useState<RedeemGiftResponse | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get('code')?.trim() ?? '';
    if (!raw) return;
    setCodeInput(raw);
    void inspectCode(raw);
  }, []);

  async function inspectCode(code: string) {
    if (!code.trim()) return;
    setLoadingPreview(true);
    setError('');
    setRedeemed(null);
    try {
      const data = await previewGiftPass(code.trim());
      setPreview(data);
    } catch {
      setError(
        t('Không kiểm tra được mã quà tặng lúc này.', 'Could not check this gift code right now.')
      );
    } finally {
      setLoadingPreview(false);
    }
  }

  async function handleRedeem() {
    const code = (preview?.code || codeInput).trim();
    if (!code) return;
    if (!user) {
      showLogin();
      return;
    }
    setRedeeming(true);
    setError('');
    try {
      const res = await redeemGiftPass(code);
      setRedeemed(res);
      notifyBillingChanged();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t('Không thể nhận mã quà tặng này.', 'Could not redeem this gift pass.')
      );
    } finally {
      setRedeeming(false);
    }
  }

  const isSquad = preview?.passType === 'SQUAD_SEAT';

  return (
    <PageContainer className="grid gap-6">
      <header className="text-center">
        <h1 className="m-0 flex items-center justify-center gap-2 text-page font-extrabold">
          <Gift size={26} aria-hidden="true" />
          {t('Nhận Quà tặng & Suất Nhóm Premium', 'Redeem Premium Gift & Squad Seat')}
        </h1>
        <p className="mb-0 mt-2 text-ui text-ink-muted">
          {t(
            'Nhập mã Vé tặng bạn 7 ngày hoặc mã Suất Nhóm Học Chung để kích hoạt Premium ngay trên tài khoản của bạn.',
            'Enter a 7-day Friend Gift Pass or Study Squad invite code to activate Premium on your own account.'
          )}
        </p>
      </header>

      <section className="mx-auto grid w-full max-w-xl gap-4 rounded-card border-2 border-edge bg-surface p-5 shadow-card">
        <form
          onSubmit={e => {
            e.preventDefault();
            void inspectCode(codeInput);
          }}
          className="flex flex-wrap gap-2"
        >
          <input
            type="text"
            value={codeInput}
            onChange={e => setCodeInput(e.target.value)}
            placeholder={t(
              'Nhập mã quà tặng (VD: GFT-XXXXXX hoặc SQD-XXXXXX)',
              'Enter code (e.g. GFT-XXXXXX or SQD-XXXXXX)'
            )}
            className="min-w-48 flex-1 rounded-control border border-edge/40 bg-surface px-3 py-2 font-mono text-ui"
            aria-label={t('Mã quà tặng', 'Gift code')}
          />
          <Button type="submit" variant="secondary" disabled={loadingPreview || !codeInput.trim()}>
            {loadingPreview ? t('Đang kiểm tra…', 'Checking…') : t('Kiểm tra mã', 'Check code')}
          </Button>
        </form>

        {error && (
          <p role="alert" className="m-0 text-ui text-danger">
            {error}
          </p>
        )}

        {redeemed ? (
          <div className="grid justify-items-center gap-3 rounded-control border-2 border-success bg-success/10 p-5 text-center">
            <CheckCircle2 size={42} className="text-success" aria-hidden="true" />
            <h2 className="m-0 text-learning font-bold text-success">
              {t('Kích hoạt thành công!', 'Activated successfully!')}
            </h2>
            <p className="m-0 text-ui">
              {t(
                `Đã cộng ngay +${redeemed.durationDays} ngày TomTOEIC Premium vào tài khoản của bạn.`,
                `Added +${redeemed.durationDays} days of TomTOEIC Premium to your account.`
              )}
            </p>
            <Link
              href="/lo-trinh/"
              className="press-effect sketch-surface mt-1 inline-flex min-h-11 items-center gap-2 rounded-control border-2 border-edge bg-action px-5 py-2 font-semibold text-action-ink no-underline shadow-card"
            >
              <Sparkles size={16} aria-hidden="true" />
              {t('Vào học ngay', 'Start learning')}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        ) : preview && preview.valid ? (
          <div className="grid gap-3 rounded-control border border-line bg-surface-muted/60 p-4">
            <div className="flex items-center gap-2 font-bold">
              {isSquad ? (
                <Users size={18} aria-hidden="true" />
              ) : (
                <Gift size={18} aria-hidden="true" />
              )}
              <span>
                {isSquad
                  ? t(
                      `Suất Nhóm Học Chung · ${preview.durationDays} ngày Premium`,
                      `Study Squad Seat · ${preview.durationDays} days Premium`
                    )
                  : t(
                      `Vé tặng bạn · ${preview.durationDays} ngày Premium`,
                      `Friend Gift Pass · ${preview.durationDays} days Premium`
                    )}
              </span>
            </div>
            {preview.ownerName && (
              <p className="m-0 text-ui text-ink-muted">
                {t('Được gửi tặng bởi ', 'Sent by ')}
                <strong>{preview.ownerName}</strong>
                {preview.expiresAt
                  ? ` · ${t('Hạn nhận ', 'Valid until ')}${formatBillingDate(preview.expiresAt, en)}`
                  : ''}
              </p>
            )}
            {preview.status === 'AVAILABLE' ? (
              <Button
                variant="primary"
                disabled={redeeming}
                busy={redeeming}
                onClick={() => void handleRedeem()}
              >
                <Sparkles size={16} aria-hidden="true" />
                {redeeming
                  ? t('Đang kích hoạt…', 'Activating…')
                  : user
                    ? t(
                        `Nhận ngay ${preview.durationDays} ngày Premium`,
                        `Claim ${preview.durationDays} days Premium`
                      )
                    : t('Đăng nhập để nhận quà ngay', 'Sign in to claim gift')}
              </Button>
            ) : (
              <p className="m-0 text-ui font-semibold text-danger">
                {preview.status === 'REDEEMED'
                  ? t(
                      'Mã quà tặng này đã được sử dụng.',
                      'This gift code has already been redeemed.'
                    )
                  : t(
                      'Mã quà tặng này đã hết hạn hoặc bị thu hồi.',
                      'This gift code has expired or been revoked.'
                    )}
              </p>
            )}
          </div>
        ) : preview && !preview.valid ? (
          <p className="m-0 text-ui text-danger">
            {t(
              'Không tìm thấy mã quà tặng này. Hãy kiểm tra lại ký tự.',
              'Gift code not found. Please double-check the code.'
            )}
          </p>
        ) : null}
      </section>

      {ready && user && <GrowthHub userId={user.id} en={en} />}
    </PageContainer>
  );
}
