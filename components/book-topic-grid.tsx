'use client';

import { BookOpen } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { BookTopicProgress } from './book-topic-progress';
import { usePreferences } from './preferences-provider';

type Card = { route: string; slug: string; cover: string; title: string; englishTitle: string; wordCount: number; href?: string; percent?: number; remote?: boolean };

export function BookTopicGrid({ items, bookHref }: { items: Card[]; bookHref: string }) {
  const { ui, preferences } = usePreferences();
  return (
    <ol
      className="mx-auto my-0 grid w-full max-w-[64rem] list-none grid-cols-1 gap-[clamp(0.9rem,2vw,1.35rem)] p-0 @[29rem]:grid-cols-2 @[51rem]:grid-cols-3"
      role="list"
    >
      {items.map(({ route, slug, cover, title, englishTitle, wordCount, href, percent, remote }, index) => (
        <li key={route} className="notebook-card-hit">
          <div className="notebook-card group relative flex h-full flex-col rounded-[0.85rem] border border-edge bg-surface shadow-card">
            <div className="relative overflow-hidden rounded-t-[calc(0.85rem-1px)] border-b border-edge bg-surface-muted">
              <Image
                src={cover.startsWith('/') || cover.startsWith('http') ? cover : `/topics/${cover}.webp`}
                alt=""
                width={416}
                height={234}
                unoptimized
                className="block aspect-[2/1] h-auto max-h-36 w-full object-cover"
              />
              <span
                aria-hidden="true"
                className="absolute top-[0.7rem] left-[0.7rem] min-w-8 rounded-[0.38rem] border border-edge bg-[light-dark(#e6edfb,#293851)] px-[0.4rem] py-[0.22rem] text-center text-ui font-bold tabular-nums text-ink"
              >
                {String(index + 1).padStart(2, '0')}
              </span>
            </div>
            <div className="flex flex-1 flex-col px-[0.8rem] pt-[0.65rem] pb-3">
              <h2 className="m-0 text-[1.05rem] font-bold leading-[1.24]">
                <Link
                  href={href ?? `${bookHref}${route}/`}
                  className="no-underline after:absolute after:inset-0 after:rounded-[0.85rem] after:content-[''] group-hover:text-link focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-focus focus-visible:after:outline-offset-[3px]"
                >
                  <span className="notebook-card-mark">{preferences.language === 'en' ? englishTitle : title}</span>
                </Link>
              </h2>
              <p className="mt-[0.28rem] mb-[0.7rem] flex items-center gap-[0.35rem] text-ui text-ink-muted">
                <BookOpen size={15} aria-hidden="true" />
                {ui(wordCount === 1 ? 'wordCountOne' : 'wordCount', { count: wordCount })}
              </p>
              <BookTopicProgress slug={slug} wordCount={wordCount} percent={percent} remote={remote} />
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
