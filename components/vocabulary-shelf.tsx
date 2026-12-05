import { topicsForBook, vocabularyCollections } from '../lib/vocabulary-levels';
import { StudyBookGrid } from './study-book-grid';

export function VocabularyShelf({ heading: Heading = 'h3' }: { heading?: 'h2' | 'h3' }) {
  return <>
    {vocabularyCollections.map(({ name, id, books }) => <section className="study-book-shelf" key={id} id={id} aria-labelledby={`${id}-title`}>
      <Heading className="study-book-shelf-heading" id={`${id}-title`}><span>Bộ {name}</span></Heading>
      <StudyBookGrid books={books.map(({ slug, level }) => {
        const topics = topicsForBook(slug);
        const count = topics.reduce((total, topic) => total + topic.words.length, 0);
        return {
          href: `/tu-vung/${slug}/`,
          level,
          title: `Từ vựng ${name}`,
          summary: count ? `${topics.length} chủ đề · ${count} từ` : 'Chưa có bài',
        };
      })} />
    </section>)}
  </>;
}
