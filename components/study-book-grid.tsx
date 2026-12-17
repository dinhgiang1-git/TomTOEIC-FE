import Link from 'next/link';
import type { ReactNode } from 'react';
import type { BookProgressDisplay } from '../lib/book-progress';
import { cx, levelBookVars, type LevelCode } from '../lib/ui-variants';
import { ReturnHighlight } from './return-highlight';
import { BookProgressBar } from './ui/book-progress-bar';

export type { BookProgressDisplay } from '../lib/book-progress';

type Book = {
  href: string;
  level: { slug: string; label: string };
  title: ReactNode;
  summary: ReactNode;
  progress?: BookProgressDisplay;
};

type Series = 'toeic' | 'ielts' | 'grammar';

function BookCover({ code, label, series }: { code: LevelCode; label: string; series: Series }) {
  const portrait = `${series}-${code}`;
  const backdrop = series === 'ielts' ? portrait : series;

  return (
    <span className="book-card-cover" aria-hidden="true">
      <svg
        className="book-cover-print"
        viewBox="0 0 220 124"
        preserveAspectRatio="none"
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <use href={`/brand/book-covers.svg#${backdrop}-print`} />
      </svg>
      <strong className="book-cover-level">{label}</strong>
      <svg
        className="book-cover-mascot"
        viewBox="0 0 144 136"
        fill="none"
        stroke="#19283e"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <use href={`/brand/book-covers.svg#${portrait}`} />
      </svg>
    </span>
  );
}

export function StudyBookGrid({ books, variant = 'toeic' }: { books: Book[]; variant?: Series }) {
  return (
    <ReturnHighlight
      as="ul"
      scope={`books:${books[0]?.href ?? variant}`}
      className="m-0 grid list-none grid-cols-2 gap-x-[clamp(0.65rem,2vw,1.2rem)] gap-y-4 p-0 @[32rem]:grid-cols-3 @[51rem]:grid-cols-5"
      data-variant={variant}
    >
      {books.map(({ href, level, title, summary, progress }) => {
        const code = Object.hasOwn(levelBookVars, level.slug) ? (level.slug as LevelCode) : 'a1';
        return (
          <li key={href} className="book-shelf-item">
            <Link
              href={href}
              data-return-card={href}
              data-level={level.slug}
              className={cx(
                'return-highlight-card book-card sketch-surface grid h-full grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr] overflow-hidden rounded-[0.75rem] border-2 border-edge bg-surface no-underline dark:border-edge/85',
                levelBookVars[code]
              )}
            >
              <BookCover series={variant} code={code} label={level.label} />
              <span className="book-card-footer">
                <span className="book-card-copy">
                  <strong className="book-card-title">{title}</strong>
                  <small className="text-ink-muted">{summary}</small>
                </span>
                <BookProgressBar progress={progress} />
              </span>
            </Link>
          </li>
        );
      })}
    </ReturnHighlight>
  );
}
