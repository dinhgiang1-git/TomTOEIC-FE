import { tierLabel, type BillingTier } from '../lib/billing-api';
import styles from './membership.module.css';

const emblems = {
  FREE: (
    <>
      <path fill="#91e8b4" d="M4 10Q17 8 18 21Q6 23 4 10Z" />
      <path fill="#5fd69e" d="M17 17Q16 4 31 4Q31 18 17 17Z" />
      <path d="m24 10-7 7v10m0-6-6-5" />
      <path fill="#ffe191" d="M9 25h16l-2 6H11Z" />
    </>
  ),
  PRO: (
    <>
      <path fill="#88b9ff" d="M3 13 10 5h16l7 8-15 18Z" />
      <path fill="#b6a3ff" d="m3 13 15 18 15-18Z" />
      <path fill="#e9f6ff" d="m12 13 6-8 6 8-6 18Z" />
      <path d="M3 13h30" />
      <path stroke="#fff" d="M6 4v6M3 7h6" />
    </>
  ),
  INTENSIVE: (
    <>
      <path fill="#ffcf54" d="m4 9 8 6 6-11 6 11 8-6-4 17H8Z" />
      <rect x="7" y="24" width="22" height="5" rx="2" fill="#ff9b59" />
      <path fill="#ff838f" d="m18 13 4 5-4 5-4-5Z" />
      <path stroke="#fff8ce" d="m9 16 1 5m16-3 1-2" />
    </>
  ),
};

export function MembershipBadge({ tier, en }: { tier: BillingTier; en: boolean }) {
  return (
    <span className={styles.badge} data-tier={tier}>
      <svg
        viewBox="0 0 36 36"
        stroke="#30273f"
        strokeWidth="2.25"
        strokeLinejoin="round"
        strokeLinecap="round"
        fill="none"
        aria-hidden="true"
      >
        {emblems[tier]}
      </svg>
      {tierLabel(tier, en)}
    </span>
  );
}
