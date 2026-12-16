import Link from 'next/link';
import { useId, useState } from 'react';
import { ArrowRight, Check, ChevronDown, Crown, LoaderCircle, RefreshCw } from 'lucide-react';
import type { SessionAccess } from '../lib/roadmap-curriculum';
import { buttonBaseClass, buttonSizes, buttonVariants, cx } from '../lib/ui-variants';
import { Button } from './ui/button';
import { Dialog } from './ui/dialog';
import styles from './roadmap-premium.module.css';

function GoldCrown() {
  return <svg viewBox="0 0 40 29" fill="#ffcf4b" stroke="#57391b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m4 9 9 5 7-10 7 10 9-5-4 15H8Z" />
    <path d="m8 14 5 3 6-8" fill="none" stroke="#fff6bd" strokeWidth="1.7" />
    <path d="m20 13 3 4-3 4-3-4Z" fill="#ff8063" strokeWidth="1.4" />
    <rect x="7" y="22" width="26" height="5" rx="2" fill="#ffe78a" />
    <circle cx="4" cy="8" r="2.6" /><circle cx="20" cy="4" r="2.6" /><circle cx="36" cy="8" r="2.6" />
  </svg>;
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

export function PremiumSessionButton({ access, level, count, en, expanded, panelId, toggle, retry }: Props) {
  const t = (vi: string, english: string) => en ? english : vi;
  const [prompt, setPrompt] = useState(false);
  const id = useId();
  const unlocked = access === 'premium';
  const failed = access === 'error';
  const checking = access === 'checking';
  const close = () => setPrompt(false);
  const sessions = count + t(' buổi học', ' study sessions');
  const unlockedLabel = t('Đã mở khóa', 'Unlocked');

  return <>
    <button type="button" className={cx(styles.trigger, unlocked && styles.unlocked)}
      aria-label={sessions + ' · ' + level + ' · Premium' + (unlocked ? ' · ' + unlockedLabel : '')}
      aria-busy={checking || undefined} disabled={checking}
      aria-haspopup={unlocked ? undefined : 'dialog'}
      aria-expanded={unlocked ? expanded : undefined}
      aria-controls={expanded ? panelId : undefined}
      onClick={() => unlocked ? toggle() : setPrompt(true)}>
      {unlocked ? <>
        <span className={styles.medal}><GoldCrown /></span>
        <span className={styles.caption}>
          <span className={styles.status}><Check size={12} strokeWidth={3.5} aria-hidden />{unlockedLabel}</span>
          {sessions}
        </span>
      </> : <>
        {checking ? <LoaderCircle size={14} className="motion-safe:animate-spin" aria-hidden />
          : <Crown size={16} strokeWidth={1.8} aria-hidden />}
        {sessions}
      </>}
      <ChevronDown size={15} className={expanded ? 'rotate-180' : ''} aria-hidden />
    </button>
    <Dialog open={prompt} onClose={close} size="xs" closeLabel={t('Đóng', 'Close')}
      ariaLabelledBy={id + '-title'} ariaDescribedBy={id + '-description'} className="p-6 text-center">
      <div className={styles.emblem}><GoldCrown /></div>
      <h2 id={id + '-title'} className="mb-2 mt-4 text-section font-bold">
        {failed ? t('Chưa kiểm tra được gói học', 'Could not check your plan') : t('Cần có Premium', 'Premium required')}
      </h2>
      <p id={id + '-description'} className="m-0 text-ui text-ink-muted">
        {failed ? t('Vui lòng thử lại để kiểm tra quyền truy cập của bạn.', 'Please retry to check your access.')
          : t('Nâng cấp lên Premium để mở khóa ' + sessions + ' của chặng ' + level + '.',
              'Upgrade to Premium to unlock ' + sessions + ' at ' + level + '.')}
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        <Button variant="ghost" onClick={close}>{t('Để sau', 'Not now')}</Button>
        {failed ? <Button variant="primary" onClick={() => { close(); retry(); }}>
          <RefreshCw size={16} aria-hidden />{t('Thử lại', 'Retry')}
        </Button> : <Link href="/nang-cap/" onClick={close}
          className={cx(buttonBaseClass, buttonSizes.md, buttonVariants.primary)}>
          {t('Nâng cấp', 'Upgrade')}<ArrowRight size={16} aria-hidden />
        </Link>}
      </div>
    </Dialog>
  </>;
}
