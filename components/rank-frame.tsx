import { useId } from 'react';
import styles from './membership.module.css';

// Each rank pairs a distinct silhouette with a rim, highlight, edge and text shadow.
const designs = [
  ['crown', '#ffca38', '#fff9bd', '#f39222', '#754112'],
  ['star', '#cadcff', '#ffffff', '#8da3db', '#394e80'],
  ['gem', '#ffac70', '#fff0cf', '#de713b', '#783a24'],
  ['crystal', '#c88aff', '#faeaff', '#924aff', '#582590'],
  ['shield', '#43edb8', '#d5fff1', '#16ba99', '#06554c'],
  ['bolt', '#55adff', '#e2f9ff', '#386bff', '#193e97'],
  ['heart', '#ff759f', '#ffeaf6', '#ee3f84', '#8f204c'],
  ['flame', '#ff9643', '#fff5ad', '#fc5032', '#8c301b'],
  ['leaf', '#b5eb54', '#f7ffcb', '#68b433', '#36581d'],
  ['drop', '#57e5f8', '#e4ffff', '#18adcf', '#105676'],
  ['moon', '#a398ff', '#f2eeff', '#7960ed', '#423589'],
  ['flower', '#ff9d9b', '#fff2de', '#f16c76', '#853544'],
  ['clover', '#80e6a0', '#ebffe5', '#35bf84', '#245a43'],
  ['kite', '#8ac3eb', '#eefaff', '#6091ce', '#335576'],
  ['spark', '#dbacef', '#fff0ff', '#ac7ad7', '#634279'],
] as const;

const crests = {
  crown: (
    <>
      <path d="M16 3l5 3 3-5 3 5 5-3-2 9H18Z" />
      <path d="M19 10h10" stroke="currentColor" />
      <circle cx="24" cy="7" r="1.6" fill="#fa4262" stroke="none" />
    </>
  ),
  star: <path d="M24 1l2.2 4.2 4.8.6-3.5 3.3.9 4.4L24 11.3l-4.4 2.2.9-4.4L17 5.8l4.8-.6Z" />,
  gem: (
    <>
      <path d="M16 6l4-4h8l4 4-8 8Z" />
      <path d="M17 6h14M21 6l3 7 3-7-3-4Z" fill="currentColor" strokeWidth="1" />
    </>
  ),
  crystal: (
    <>
      <path d="M18 6l6-5 6 5-2 6-4 2-4-2Z" />
      <path d="M24 2l2 5-2 6-2-6Z" fill="currentColor" stroke="none" />
    </>
  ),
  shield: (
    <>
      <path d="M18 4l6-2 6 2q0 8-6 10-6-2-6-10Z" />
      <path d="M21 7l2 2 4-4" fill="none" />
    </>
  ),
  bolt: <path d="M24 1h6l-5 5h5l-9 9 2-6h-5Z" />,
  heart: <path d="M24 14C9 5 20-1 24 5c4-6 15 0 0 9Z" />,
  flame: (
    <>
      <path d="M23 1q1 4-3 5l-1-2c-5 11 10 14 11 5q0-5-7-8Z" />
      <path d="M24 7q-5 6 0 6t0-6" fill="currentColor" stroke="none" />
    </>
  ),
  leaf: <path d="M19 13Q15 2 31 2q-1 13-12 11l8-7Z" />,
  drop: <path d="M24 1Q13 14 24 14T24 1Z" />,
  moon: <path d="M26 1a6.6 6.6 0 1 0 4 10Q21 11 26 1Z" />,
  flower: (
    <>
      <path d="M21 5q3-8 6 0 8 0 2 5 1 7-5 3-6 4-5-3-6-5 2-5Z" />
      <circle cx="24" cy="8" r="2" fill="currentColor" strokeWidth="1" />
    </>
  ),
  clover: <path d="M24 12C15 16 15 5 21 7c-4-7 10-7 6 0 6-2 6 9-3 5v3Z" />,
  kite: (
    <>
      <path d="M17 6l7-5 7 5-7 8Z" />
      <path d="M24 2v11M18 6h12" strokeWidth="1" />
    </>
  ),
  spark: <path d="M24 1q1 6 7 7-6 1-7 7-1-6-7-7 6-1 7-7Z" />,
};

function PawFrame() {
  return (
    <svg className={styles.rankFrame} viewBox="0 0 48 48" aria-hidden="true" data-frame="paw">
      <g fill="none" strokeLinecap="round">
        <circle cx="24" cy="24" r="16.5" stroke="#292139" strokeWidth="3.8" />
        <circle cx="24" cy="24" r="16.5" stroke="var(--tint, #94c6e9)" strokeWidth="2" />
        <path d="M10 16a16.5 16.5 0 0 1 16-8.4M29 8.3l1.4.5" stroke="#fff9df" strokeWidth="1.6" />
      </g>
      <g transform="translate(36 36) rotate(14) scale(.9)">
        <circle r="7.8" fill="#fff1cb" stroke="#292139" strokeWidth="1.4" />
        <g fill="#61354a">
          <ellipse cx="-4.1" cy="-1.1" rx="1.1" ry="1.5" />
          <ellipse cx="-1.6" cy="-3.6" rx="1.2" ry="1.6" />
          <ellipse cx="1.6" cy="-3.6" rx="1.2" ry="1.6" />
          <ellipse cx="4.1" cy="-1.1" rx="1.1" ry="1.5" />
          <path d="M-3.5 2.3Q0-3.8 3.5 2.3Q4.4 5.4 0 4.2Q-4.4 5.4-3.5 2.3Z" />
        </g>
      </g>
    </svg>
  );
}

export function RankFrame({ rank }: { rank?: number }) {
  const id = useId();
  if (!rank) return <PawFrame />;
  const design = designs[rank - 1];
  if (!design) return <PawFrame />;
  const [crest, rim, shine, shade, shadow] = design;
  const metal = 'url(#' + id + ')';
  return (
    <svg className={styles.rankFrame} viewBox="0 0 48 48" aria-hidden="true" data-rank={rank}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2=".35" y2="1">
          <stop stopColor={shine} />
          <stop offset=".46" stopColor={rim} />
          <stop offset=".7" stopColor={shade} />
          <stop offset="1" stopColor={rim} />
        </linearGradient>
      </defs>
      <g fill="none">
        <circle cx="24" cy="24" r="16.5" stroke="#231b35" strokeWidth="3.8" />
        <circle cx="24" cy="24" r="16.5" stroke={metal} strokeWidth="2.2" />
      </g>
      <g
        fill={metal}
        color={shine}
        stroke="#231b35"
        strokeWidth="1.35"
        strokeLinejoin="round"
        strokeLinecap="round"
        transform="translate(24 7) scale(.9) translate(-24 -7)"
      >
        {crests[crest]}
      </g>
      <text
        x="24"
        y="45"
        textAnchor="middle"
        fontFamily="var(--app-font-ui)"
        fontWeight="700"
        fontSize="10"
        fill={shine}
        stroke={shadow}
        strokeWidth="2.5"
        strokeLinejoin="round"
        paintOrder="stroke"
      >
        #{rank}
      </text>
    </svg>
  );
}
