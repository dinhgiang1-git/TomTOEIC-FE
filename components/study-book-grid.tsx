import { BookProgressRing } from './ui/book-progress-ring';
import { bookProgressPresentation, type BookProgressDisplay } from '../lib/book-progress';
export type { BookProgressDisplay } from '../lib/book-progress';
import { ReturnHighlight } from './return-highlight';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { cx, levelBookVars, type LevelCode } from '../lib/ui-variants';

type Book = {
  href: string;
  level: { slug: string; label: string };
  title: ReactNode;
  summary: ReactNode;
  progress?: BookProgressDisplay;
};

export function StudyBookGrid({ books, variant }: { books: Book[]; variant?: 'grammar' }) {
  const isGrammar = variant === 'grammar';
  return (
    <ReturnHighlight as="ul" scope={`books:${variant ?? books[0]?.href ?? 'vocabulary'}`}
      className="m-0 grid list-none grid-cols-2 gap-x-[clamp(0.65rem,2vw,1.2rem)] gap-y-4 p-0 @[32rem]:grid-cols-3 @[51rem]:grid-cols-5"
      data-variant={variant}
    >
      {books.map(({ href, level, title, summary, progress }) => {
        const presentation=bookProgressPresentation(progress);
        const levelClass = levelBookVars[level.slug as LevelCode] ?? levelBookVars.a1;
        return (
          <li key={href} className="book-shelf-item notebook-card-hit group">
            <Link
              href={href}
              data-return-card={href}
              data-level={level.slug}
              className={cx(
                'return-highlight-card notebook-card sketch-surface grid h-full grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr] overflow-hidden rounded-[0.75rem] border-2 border-edge bg-surface shadow-card no-underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-link dark:border-edge/85',
                levelClass,
              )}
            >
              <span
                aria-hidden="true"
                className={cx(
                  'book-grid-paper grid min-h-[7.2rem] grid-cols-[minmax(0,1fr)_minmax(2.55rem,0.8fr)] items-center gap-[0.18rem] rounded-t-[calc(0.75rem-2px)] border-b-2 border-edge py-[0.72rem] pr-[0.58rem] pl-[0.85rem] transition-[background-color] duration-[var(--app-card-hover-duration)] ease-[var(--nh-motion-ease)] motion-reduce:transition-none dark:border-edge/85 max-[365px]:gap-0 max-[365px]:py-[0.56rem] max-[365px]:pr-[0.4rem] max-[365px]:pl-[0.55rem]',
                  isGrammar
                    ? '[--cover-background:#213349] [--cover-lightening:12%] [--book-grid-line:rgb(235_240_255/0.12)] bg-[var(--cover-background)] text-[#e7edf7]'
                    : '[--cover-background:var(--cover-paper)] [--cover-lightening:22%] [--book-grid-line:color-mix(in_srgb,var(--cover-ink)_11%,transparent)] bg-[var(--cover-background)] text-[var(--cover-ink)]',
                  'group-hover:bg-[color-mix(in_srgb,var(--cover-background),white_var(--cover-lightening))] group-focus-visible:bg-[color-mix(in_srgb,var(--cover-background),white_var(--cover-lightening))]',
                )}
              >
                <span className="grid gap-[0.4rem]">
                  <strong
                    className={cx(
                      'whitespace-nowrap leading-none tracking-[-0.035em]',
                      level.slug === 'c1-c2'
                        ? 'text-[clamp(1.15rem,1.7vw,1.55rem)]'
                        : 'text-[clamp(1.4rem,2.45vw,2.15rem)]',
                      isGrammar && 'justify-self-start rounded-[0.24em] bg-[var(--cover-paper)] px-[0.2em] py-[0.16em] text-[var(--cover-ink)]',
                    )}
                  >
                    {level.label}
                  </strong>
                  <span className="text-caption leading-none max-[365px]:text-caption">TomTOEIC</span>
                </span>
                <Image
                  src="/brand/tom-toeic-avatar-stylized.webp"
                  alt=""
                  width={240}
                  height={240}
                  unoptimized
                  className="h-auto w-[min(100%,5.5rem)] justify-self-end"
                />
              </span>
              <span className="book-card-footer book-grid-paper [--book-grid-line:color-mix(in_srgb,var(--app-ink)_5%,transparent)] rounded-b-[calc(0.75rem-2px)] px-3 pt-[0.55rem] pb-[0.65rem] leading-[1.35]">
                <span className="book-seam-progress" data-tier={presentation?.tier??'hidden'} aria-hidden="true"><span style={{width:`${presentation?.stripPercent??0}%`}}/></span>
                <span className="book-card-copy">
                  <strong className="truncate text-[1.05rem] transition-colors duration-[var(--app-card-hover-duration)] ease-[var(--nh-motion-ease)] motion-reduce:transition-none group-hover:text-link group-focus-visible:text-link">
                    <span className="notebook-card-mark">{title}</span>
                  </strong>
                  <small className="truncate text-caption text-ink-muted">{summary}</small>
                </span>
                <BookProgressRing progress={progress}/>
              </span>
            </Link>
          </li>
        );
      })}
    </ReturnHighlight>
  );
}
