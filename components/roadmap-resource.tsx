import { BookProgressBar } from './ui/book-progress-bar';
import Link from 'next/link';
import { ChevronRight, Crown } from 'lucide-react';
import styles from './roadmap-resource.module.css';

type Kind = 'vocabulary' | 'grammar' | 'listening';
type Progress = { percent: number; value: number; total: number; label: string };

function ResourceIcon({ kind }: { kind: Kind }) {
  return (
    <svg
      className={styles.icon}
      viewBox="0 0 64 64"
      fill="none"
      stroke="#1c2940"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="32" cy="33" r="28" fill="var(--cover-paper)" stroke="none" />
      <g transform="translate(32 33) scale(0.84) translate(-32 -33)">
        {kind === 'vocabulary' && (
          <>
            <rect
              x="20"
              y="14"
              width="32"
              height="39"
              rx="5"
              fill="#f37760"
              transform="rotate(13 36 34)"
            />
            <g transform="rotate(-10 28 34)">
              <rect x="11" y="13" width="34" height="40" rx="5" fill="#fff9e9" />
              <path d="M11 44h34v4q0 5-5 5H16q-5 0-5-5z" fill="#659ef3" />
              <path d="m20.5 37 6-15q1.5-3 3 0l6 15M23 32h10" strokeWidth="4" />
            </g>
            <path
              d="m47 7 3.1 6.1 6.9 1-5 4.9 1.2 6.9-6.2-3.3-6.2 3.3L42 19l-5-4.9 6.9-1Z"
              fill="#ffda59"
              strokeWidth="2"
            />
          </>
        )}
        {kind === 'grammar' && (
          <>
            <path d="M8 22q13-5 23 1 12-6 24-1v29q-12-3-24 2-11-5-23-2Z" fill="#5ebda7" />
            <path d="M11 16q11-4 20 2 10-6 21-2v30q-11-3-21 3-10-6-20-3Z" fill="#fffae9" />
            <path d="M31 19v29M17 24h8m-8 6h8m-8 6h5m14 4h9" strokeWidth="2" />
            <path d="M18 15v9l3-2 3 2v-9" fill="#f48063" strokeWidth="2" />
            <g transform="rotate(35 46 23)">
              <rect x="41" y="4" width="10" height="28" rx="3" fill="#ffcf49" />
              <path d="M41 11V7a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v4Z" fill="#f8887a" />
              <path d="M41 31h10l-5 9Z" fill="#fff0cb" />
              <path d="M46 15v12" stroke="#fff5bc" strokeWidth="2" />
            </g>
          </>
        )}
        {kind === 'listening' && (
          <>
            <path d="M10 38v-6a22 22 0 0 1 44 0v6h-7v-6a15 15 0 0 0-30 0v6Z" fill="#ffcc49" />
            <path d="M14 27q3-11 14-13" stroke="#fff9e9" strokeWidth="2" />
            <rect x="7" y="31" width="13" height="20" rx="6" fill="#679de9" />
            <rect x="44" y="31" width="13" height="20" rx="6" fill="#679de9" />
            <rect x="14" y="29" width="8" height="24" rx="4" fill="#fff8e6" />
            <rect x="42" y="29" width="8" height="24" rx="4" fill="#fff8e6" />
            <path d="M27 37v5m5-11v17m5-13v9" strokeWidth="3" />
          </>
        )}
      </g>
      <path d="M11 8q0 5-5 6 5 1 5 6 1-5 6-6-5-1-6-6Z" fill="#fffbed" strokeWidth="1.8" />
    </svg>
  );
}

function ActivityBar({ progress }: { progress: Progress }) {
  const { value, total, label, percent } = progress;
  return (
    <span className={styles.progress}>
      <span>
        {value}/{total} {label}
      </span>
      <BookProgressBar progress={{ percent, completed: percent === 100 }} />
    </span>
  );
}

type ResourceProps = {
  kind: Kind;
  title: string;
  detail: string;
  premium?: boolean;
  progress?: Progress;
  href?: string;
  onClick?: () => void;
  expanded?: boolean;
  loading: boolean;
  showActivity: boolean;
  t: (vi: string, en: string) => string;
};

export function Resource({
  kind,
  title,
  detail,
  premium,
  progress,
  href,
  onClick,
  expanded,
  loading,
  showActivity,
  t,
}: ResourceProps) {
  const content = (
    <>
      <span className={styles.heading}>
        <ResourceIcon kind={kind} />
        <span>
          <span className={styles.title}>
            {title}
            {premium && (
              <span title="Premium" className={styles.crown}>
                <Crown size={15} aria-label="Premium" role="img" />
              </span>
            )}
          </span>
          <span className={styles.detail}>
            {detail || (loading ? t('Đang tải…', 'Loading…') : t('Chưa có dữ liệu', 'Unavailable'))}
          </span>
        </span>
        {(href || onClick) && <ChevronRight className={styles.arrow} size={18} aria-hidden />}
      </span>
      {showActivity && (href || onClick) && (
        <span className={styles.activity}>
          {progress ? (
            <ActivityBar progress={progress} />
          ) : kind === 'listening' ? (
            <>
              <span>
                {expanded
                  ? t('Thu gọn danh sách', 'Hide lessons')
                  : t('Chọn bài nghe', 'Choose a lesson')}
              </span>
              <svg
                className={styles.wave}
                aria-hidden="true"
                viewBox="0 0 150 18"
                preserveAspectRatio="none"
              >
                <path d="M2 9h146" stroke="currentColor" strokeDasharray="1 4" opacity=".55" />
                <path
                  d="M80 7v4m5-7v10m5-8v6m5-11v16m5-12v8m5-6v4m5-8v12m5-10v8m5-5v2m5-4v6m5-10v14m5-12v10m5-8v6m5-5v4"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>
            </>
          ) : kind === 'vocabulary' ? (
            t('Xem chủ đề', 'Explore topics')
          ) : (
            t('Xem bài học', 'Explore lessons')
          )}
        </span>
      )}
    </>
  );
  if (href)
    return (
      <Link href={href} prefetch={false} className={styles.card}>
        {content}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" className={styles.card} onClick={onClick} aria-expanded={expanded}>
        {content}
      </button>
    );
  return <div className={styles.card}>{content}</div>;
}
