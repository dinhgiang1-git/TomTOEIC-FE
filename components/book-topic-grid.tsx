'use client';

import { BookOpen } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { BookTopicProgress } from './book-topic-progress';
import { usePreferences } from './preferences-provider';

type Card = { route: string; slug: string; cover: string; title: string; englishTitle: string; wordCount: number };

export function BookTopicGrid({ items, bookHref }: { items: Card[]; bookHref: string }) {
  const { ui, preferences } = usePreferences();
  return <ol className="book-topic-grid" role="list">
    {items.map(({ route, slug, cover, title, englishTitle, wordCount }, index) => (
      <li key={route}>
        <div className="book-topic-card">
          <div className="book-topic-cover">
            <Image src={`/topics/${cover}.webp`} alt="" width={416} height={234} unoptimized />
            <span className="book-topic-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
          </div>
          <div className="book-topic-copy">
            <h2><Link href={`${bookHref}${route}/`} className="book-topic-link">
              {preferences.language === 'en' ? englishTitle : title}
            </Link></h2>
            <p className="book-topic-count"><BookOpen size={15} aria-hidden="true" />
              {ui(wordCount === 1 ? 'wordCountOne' : 'wordCount', { count: wordCount })}
            </p>
            <BookTopicProgress slug={slug} wordCount={wordCount} />
          </div>
        </div>
      </li>
    ))}
  </ol>;
}
