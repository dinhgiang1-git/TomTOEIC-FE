'use client';
import { usePremiumPrompt } from './premium-prompt';
import { PremiumMark } from './premium-mark';

import { BookOpen } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { readLastTopic, rememberLastTopic } from '../lib/last-viewed-card';
import { BookTopicProgress } from './book-topic-progress';
import { usePreferences } from './preferences-provider';

type Card = {
  route: string;
  slug: string;
  cover: string;
  title: string;
  englishTitle: string;
  wordCount: number;
  href?: string;
  percent?: number;
  locked?: boolean;
  remote?: boolean;
};

export { rememberLastTopic, readLastTopic } from '../lib/last-viewed-card';

export function BookTopicGrid({ items, bookHref }: { items: Card[]; bookHref: string }) {
  const { ui, preferences } = usePreferences();
  const promptPremium = usePremiumPrompt();
  const en = preferences.language === 'en';
  const [lastTopic, setLastTopic] = useState<string | null>(null);
  const highlightedCardRef = useRef<HTMLLIElement | null>(null);

  useEffect(() => {
    const sync = () => setLastTopic(readLastTopic(bookHref));
    sync();
    window.addEventListener('pageshow', sync);
    return () => window.removeEventListener('pageshow', sync);
  }, [bookHref]);

  useEffect(() => {
    if (!lastTopic) return;
    const frame = window.requestAnimationFrame(() => {
      const target = highlightedCardRef.current;
      if (!target) return;
      const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      target.scrollIntoView({
        block: 'nearest',
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [lastTopic]);

  return (
    <ol
      className="mx-auto my-0 grid w-full max-w-[64rem] list-none grid-cols-1 gap-[clamp(0.9rem,2vw,1.35rem)] p-0 @[29rem]:grid-cols-2 @[51rem]:grid-cols-3"
      role="list"
    >
      {items.map(
        (
          { route, slug, cover, title, englishTitle, wordCount, href, percent, remote, locked },
          index
        ) => {
          const isLastViewed = lastTopic === route;
          return (
            <li
              key={route}
              ref={isLastViewed ? highlightedCardRef : undefined}
              className="notebook-card-hit scroll-mt-24 scroll-mb-8"
            >
              <div
                data-last-viewed={isLastViewed ? 'true' : undefined}
                className={`notebook-card group relative flex h-full flex-col rounded-[0.85rem] border-2 ${
                  isLastViewed
                    ? 'border-action bg-[color-mix(in_srgb,var(--app-accent)_26%,var(--app-surface))] shadow-[3px_3px_0_var(--app-action)] ring-2 ring-action/25 dark:border-action dark:ring-action/35'
                    : 'border-edge bg-surface shadow-card dark:border-edge/85'
                }`}
              >
                <div
                  className={`relative overflow-hidden rounded-t-[calc(0.85rem-2px)] border-b-2 bg-surface-muted ${
                    isLastViewed
                      ? 'border-action/80 dark:border-action/80'
                      : 'border-edge dark:border-edge/85'
                  }`}
                >
                  <Image
                    src={
                      cover.startsWith('/') || cover.startsWith('http')
                        ? cover
                        : `/topics/${cover}.webp`
                    }
                    alt=""
                    width={416}
                    height={234}
                    unoptimized
                    className="block aspect-[2/1] h-auto max-h-36 w-full object-cover"
                  />
                  <span
                    aria-hidden="true"
                    className={`absolute top-[0.7rem] left-[0.7rem] min-w-8 rounded-[0.38rem] border-2 px-[0.4rem] py-[0.22rem] text-center text-ui font-bold tabular-nums ${
                      isLastViewed
                        ? 'border-edge bg-action text-action-ink shadow-[1px_1px_0_var(--nh-shadow-color)] dark:border-action-ink/85'
                        : 'border-edge bg-[light-dark(#e6edfb,#293851)] text-ink dark:border-edge/85'
                    }`}
                  >
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  {isLastViewed && (
                    <span className="pointer-events-none absolute top-[0.7rem] right-[0.7rem] inline-flex items-center rounded-[0.38rem] border-2 border-edge bg-warning px-2 py-[0.2rem] text-[0.78rem] font-bold leading-tight text-warning-ink shadow-[1px_1px_0_var(--nh-shadow-color)] dark:border-warning-ink/85">
                      {en ? 'Last viewed' : 'Vừa xem'}
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col px-[0.8rem] pt-[0.65rem] pb-3">
                  <h2 className="m-0 text-[1.05rem] font-bold leading-[1.24]">
                    <Link
                      href={href ?? `${bookHref}${route}/`}
                      aria-haspopup={locked ? 'dialog' : undefined}
                      onClick={
                        locked
                          ? event =>
                              promptPremium('vocabulary', en ? englishTitle : title, event, {
                                contentId: `${bookHref.replace(/^\/tu-vung\//, '').replace(/\/$/, '')}/${route}`,
                              })
                          : () => rememberLastTopic(bookHref, route)
                      }
                      className={`no-underline after:absolute after:inset-0 after:rounded-[0.85rem] after:content-[''] notebook-card-heading focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-focus focus-visible:after:outline-offset-[3px] ${
                        isLastViewed ? 'text-link' : ''
                      }`}
                    >
                      {en ? englishTitle : title}
                      {locked && <span className="sr-only"> · Premium</span>}
                    </Link>
                  </h2>
                  <p className="mt-[0.28rem] mb-[0.7rem] flex items-center gap-[0.35rem] text-ui text-ink-muted">
                    <BookOpen size={15} aria-hidden="true" />
                    {ui(wordCount === 1 ? 'wordCountOne' : 'wordCount', { count: wordCount })}
                    {locked && (
                      <span aria-hidden="true" className="ms-auto inline-flex">
                        <PremiumMark />
                      </span>
                    )}
                  </p>
                  <BookTopicProgress
                    slug={slug}
                    wordCount={wordCount}
                    percent={percent}
                    remote={remote}
                  />
                </div>
              </div>
            </li>
          );
        }
      )}
    </ol>
  );
}
