'use client';

import type { GrammarBookDto } from '../lib/grammar-api';
import { useGrammarResource } from './use-grammar-resource';
import { ApiFeedback } from './api-feedback';
import { StudyBookGrid } from './study-book-grid';
import { UiText } from './ui-text';

export function GrammarShelf({ heading: Heading = 'h3' }: { heading?: 'h2' | 'h3' }) {
  const resource = useGrammarResource<GrammarBookDto[]>('/books');
  return (
    <section
      className="@container scroll-mt-[calc(var(--topbar-height)+0.75rem)] [&+&]:mt-[clamp(1.4rem,2.5vw,2rem)]"
      id="cap-do-ngu-phap"
      aria-labelledby="cap-do-ngu-phap-title"
    >
      <Heading
        className="m-0 mb-[0.85rem] flex items-center gap-[clamp(0.5rem,1.5vw,0.85rem)] text-[1.05rem] font-bold leading-[1.25] text-link after:flex-1 after:border-t-2 after:border-dashed after:border-[color-mix(in_srgb,var(--app-link)_43%,transparent)] after:content-['']"
        id="cap-do-ngu-phap-title"
      >
        <span className="rounded-[0.45rem] border border-[color-mix(in_srgb,var(--app-link)_27%,transparent)] bg-[color-mix(in_srgb,var(--app-action)_13%,var(--app-surface))] px-[0.6rem] py-1">
          <UiText id="grammarSeries" />
        </span>
      </Heading>
      {!resource.data ? <ApiFeedback error={resource.error} retry={resource.retry} /> : resource.data.length ? <StudyBookGrid
        books={resource.data.map(book => ({
          href: `/ngu-phap/${book.level.toLowerCase().replace(/c1[–-]c2|^c1$/, 'c1-c2')}/?book=${encodeURIComponent(book.slug)}`,
          level: { slug: book.level.toLowerCase().replace(/c1[–-]c2|^c1$/, 'c1-c2'), label: book.level },
          title: book.title,
          summary: <UiText id="lessonCount" values={{ count: book.lessonCount }} />,
        }))}
      /> : <p className="text-sm text-ink-muted"><UiText id="noLessons" /></p>}
    </section>
  );
}
