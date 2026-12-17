import Link from 'next/link';
import { useId, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Crown,
  KeyRound,
  LoaderCircle,
  RefreshCw,
} from 'lucide-react';
import type { SessionAccess } from '../lib/roadmap-curriculum';
import { buttonBaseClass, buttonSizes, buttonVariants, cx } from '../lib/ui-variants';
import { Button } from './ui/button';
import { Dialog } from './ui/dialog';
import styles from './roadmap-premium.module.css';

function GoldCrown() {
  return (
    <svg
      viewBox="0 0 40 29"
      fill="#ffcf4b"
      stroke="#57391b"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m4 9 9 5 7-10 7 10 9-5-4 15H8Z" />
      <path d="m8 14 5 3 6-8" fill="none" stroke="#fff6bd" strokeWidth="1.7" />
      <path d="m20 13 3 4-3 4-3-4Z" fill="#ff8063" strokeWidth="1.4" />
      <rect x="7" y="22" width="26" height="5" rx="2" fill="#ffe78a" />
      <circle cx="4" cy="8" r="2.6" />
      <circle cx="20" cy="4" r="2.6" />
      <circle cx="36" cy="8" r="2.6" />
    </svg>
  );
}

type Props = {
  access: Exclude<SessionAccess, 'free'>;
  level: string;
  count: number;
  en: boolean;
  expanded: boolean;
  panelId: string;
  toggle: () => void;
  retry: () => void;
};

export function PremiumSessionButton({
  access,
  level,
  count,
  en,
  expanded,
  panelId,
  toggle,
  retry,
}: Props) {
  const t = (vi: string, english: string) => (en ? english : vi);
  const [prompt, setPrompt] = useState(false);

  const unlocked = access === 'premium';
  const failed = access === 'error';
  const checking = access === 'checking';
  const close = () => setPrompt(false);
  const sessions = count + t(' buổi học', ' study sessions');
  const unlockedLabel = t('Đã mở khóa', 'Unlocked');

  return (
    <>
      <button
        type="button"
        className={cx(styles.trigger, unlocked && styles.unlocked)}
        aria-label={
          sessions + ' · ' + level + ' · Premium' + (unlocked ? ' · ' + unlockedLabel : '')
        }
        aria-busy={checking || undefined}
        disabled={checking}
        aria-haspopup={unlocked ? undefined : 'dialog'}
        aria-expanded={unlocked ? expanded : undefined}
        aria-controls={expanded ? panelId : undefined}
        onClick={() => (unlocked ? toggle() : setPrompt(true))}
      >
        {unlocked ? (
          <>
            <span className={styles.medal}>
              <GoldCrown />
            </span>
            <span className={styles.caption}>
              <span className={styles.status}>
                <Check size={12} strokeWidth={3.5} aria-hidden />
                {unlockedLabel}
              </span>
              {sessions}
            </span>
          </>
        ) : (
          <>
            {checking ? (
              <LoaderCircle size={14} className="motion-safe:animate-spin" aria-hidden />
            ) : (
              <Crown size={16} strokeWidth={1.8} aria-hidden />
            )}
            {sessions}
          </>
        )}
        <ChevronDown size={15} className={expanded ? 'rotate-180' : ''} aria-hidden />
      </button>
      <PremiumDialog
        open={prompt}
        close={close}
        en={en}
        href="/nang-cap/"
        retry={failed ? retry : undefined}
        description={t(
          'Nâng cấp lên Premium để mở khóa ' + sessions + ' của chặng ' + level + '.',
          'Upgrade to Premium to unlock ' + sessions + ' at ' + level + '.'
        )}
      />
    </>
  );
}

export type PremiumDialogProps = {
  open: boolean;
  close: () => void;
  en: boolean;
  href: string;
  description: string;
  retry?: () => void;
  remainingPasses?: number;
  unlocking?: boolean;
  unlockError?: string;
  onUnlockWithPass?: () => void;
  onSignInForPass?: () => void;
  freeAlternativeHref?: string;
};

export function PremiumDialog({
  open,
  close,
  en,
  href,
  description,
  retry,
  remainingPasses,
  unlocking,
  unlockError,
  onUnlockWithPass,
  onSignInForPass,
  freeAlternativeHref,
}: PremiumDialogProps) {
  const id = useId();
  const t = (vi: string, english: string) => (en ? english : vi);
  return (
    <Dialog
      open={open}
      onClose={close}
      size="xs"
      closeLabel={t('Đóng', 'Close')}
      ariaLabelledBy={id + '-title'}
      ariaDescribedBy={id + '-description'}
      className="p-6 text-center"
    >
      <div className={styles.emblem}>
        <GoldCrown />
      </div>
      <h2 id={id + '-title'} className="mb-2 mt-4 text-section font-bold">
        {retry
          ? t('Chưa kiểm tra được gói học', 'Could not check your plan')
          : t('Mở khóa nội dung Premium', 'Unlock Premium content')}
      </h2>
      <p id={id + '-description'} className="m-0 text-ui text-ink-muted">
        {retry
          ? t(
              'Vui lòng thử lại để kiểm tra quyền truy cập của bạn.',
              'Please retry to check your access.'
            )
          : description}
      </p>
      {unlockError && (
        <p role="alert" className="mb-0 mt-2 text-caption text-danger">
          {unlockError}
        </p>
      )}
      <div className="mt-5 grid gap-2.5">
        {retry ? (
          <Button
            variant="primary"
            className="w-full"
            onClick={() => {
              close();
              retry();
            }}
          >
            <RefreshCw size={16} aria-hidden />
            {t('Thử lại', 'Retry')}
          </Button>
        ) : (
          <Link
            href={href}
            onClick={close}
            className={cx(
              buttonBaseClass,
              buttonSizes.md,
              buttonVariants.primary,
              'w-full justify-center'
            )}
          >
            {t('Nâng cấp ngay · từ 19.000₫', 'Upgrade now · from 19,000₫')}
            <ArrowRight size={16} aria-hidden />
          </Link>
        )}

        {!retry && onUnlockWithPass && (remainingPasses ?? 0) > 0 && (
          <Button
            variant="secondary"
            className="w-full"
            disabled={unlocking}
            busy={unlocking}
            onClick={onUnlockWithPass}
          >
            <KeyRound size={16} aria-hidden />
            {unlocking
              ? t('Đang mở khóa 24h…', 'Unlocking for 24h…')
              : t(
                  `Mở khóa 24h bằng Chìa khóa ngày (còn ${remainingPasses})`,
                  `Unlock 24h with Daily Pass (${remainingPasses} left)`
                )}
          </Button>
        )}

        {!retry && !onUnlockWithPass && onSignInForPass && (
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => {
              close();
              onSignInForPass();
            }}
          >
            <KeyRound size={16} aria-hidden />
            {t(
              'Đăng nhập để nhận 1 Chìa khóa mở bài/ngày',
              'Sign in for 1 free Daily Unlock Pass/day'
            )}
          </Button>
        )}

        {!retry && freeAlternativeHref && (
          <Link
            href={freeAlternativeHref}
            onClick={close}
            className={cx(
              buttonBaseClass,
              buttonSizes.sm,
              buttonVariants.ghost,
              'w-full justify-center'
            )}
          >
            <BookOpen size={15} aria-hidden />
            {t('Học bài miễn phí tương đương', 'Try a free equivalent lesson')}
          </Link>
        )}

        <Button variant="ghost" size="sm" className="w-full" onClick={close}>
          {t('Để sau', 'Not now')}
        </Button>
      </div>
    </Dialog>
  );
}
