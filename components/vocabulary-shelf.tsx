'use client';

import { bookRoute, type ApiCollection } from '../lib/vocabulary-api';
import { StudyBookGrid } from './study-book-grid';
import { UiText } from './ui-text';
import { useApiResource } from './use-api-resource';
import { ApiFeedback } from './api-feedback';

const shelfHeadingClass = "m-0 mb-[0.85rem] flex items-center gap-[clamp(0.5rem,1.5vw,0.85rem)] text-[1.05rem] font-bold leading-[1.25] text-link after:flex-1 after:border-t-2 after:border-dashed after:border-[color-mix(in_srgb,var(--app-link)_43%,transparent)] after:content-['']";
const shelfPillClass = 'rounded-[0.45rem] border border-[color-mix(in_srgb,var(--app-link)_27%,transparent)] bg-[color-mix(in_srgb,var(--app-action)_13%,var(--app-surface))] px-[0.6rem] py-1';

export function VocabularyShelf({ heading: Heading = 'h3' }: { heading?: 'h2' | 'h3' }) {
  const { data, error, retry } = useApiResource<ApiCollection[]>('/collections');
  if (!data) return <ApiFeedback error={error} retry={retry} />;
  return <>{data.map(collection => {
    const name = collection.code.toUpperCase();
    const id = `bo-${collection.code.toLowerCase()}`;
    return <section className="@container scroll-mt-[calc(var(--topbar-height)+0.75rem)] [&+&]:mt-[clamp(1.4rem,2.5vw,2rem)]" key={collection.id} id={id} aria-labelledby={`${id}-title`}>
      <Heading className={shelfHeadingClass} id={`${id}-title`}><span className={shelfPillClass}><UiText id="series" values={{ name }} /></span></Heading>
      <StudyBookGrid books={collection.books.map(book => ({
        href: `/tu-vung/${bookRoute(book.slug)}/`,
        level: { slug: book.level.toLowerCase() === 'c1' ? 'c1-c2' : book.level.toLowerCase().replace('–', '-'), label: book.level },
        title: <UiText id="vocabularyBook" values={{ name: `${name} ${book.level}` }} />,
        summary: <><UiText id={book.topicCount === 1 ? 'topicCountOne' : 'topicCount'} values={{ count: book.topicCount }} />{' · '}<UiText id={book.wordCount === 1 ? 'wordCountOne' : 'wordCount'} values={{ count: book.wordCount }} /></>,
      }))} />
    </section>;
  })}</>;
}
