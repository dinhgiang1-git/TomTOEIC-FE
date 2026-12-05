import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { learningLevels } from '../lib/learning-levels';

type Book = {
  href: string;
  level: (typeof learningLevels)[number];
  title: ReactNode;
  summary: ReactNode;
};

export function StudyBookGrid({ books, variant }: { books: Book[]; variant?: 'grammar' }) {
  return <ul className="study-book-grid" data-variant={variant}>
    {books.map(({ href, level, title, summary }) => <li key={href}>
      <Link className="study-book" data-level={level.slug} href={href}>
        <span className="study-book-cover" aria-hidden="true">
          <span className="study-book-cover-label">
            <strong>{level.label}</strong>
            <span>TomTOEIC</span>
          </span>
          <Image src="/brand/tom-toeic-avatar-stylized.webp" alt="" width={240} height={240} unoptimized />
        </span>
        <span className="study-book-copy">
          <strong>{title}</strong>
          <small>{summary}</small>
        </span>
      </Link>
    </li>)}
  </ul>;
}
