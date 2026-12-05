import { bookTopics } from '../lib/book-topics';
import { vocabularyCollections } from '../lib/vocabulary-levels';
import { StudyBookGrid } from './study-book-grid';
import { UiText } from './ui-text';

export function VocabularyShelf({ heading: Heading = 'h3' }: { heading?: 'h2' | 'h3' }) {
  return <>
    {vocabularyCollections.map(({ name, id, books }) => <section className="study-book-shelf" key={id} id={id} aria-labelledby={`${id}-title`}>
      <Heading className="study-book-shelf-heading" id={`${id}-title`}><span><UiText id="series" values={{ name }} /></span></Heading>
      <StudyBookGrid books={books.map(({ slug, level }) => {
        const topics = bookTopics(slug);
        const count = topics.reduce((total, { topic }) => total + topic.words.length, 0);
        return {
          href: `/tu-vung/${slug}/`,
          level,
          title: <UiText id="vocabularyBook" values={{ name: `${name} ${level.label}` }} />,
          summary: count ? <>
            <UiText id={topics.length === 1 ? 'topicCountOne' : 'topicCount'} values={{ count: topics.length }} />
            {' · '}
            <UiText id={count === 1 ? 'wordCountOne' : 'wordCount'} values={{ count }} />
          </> : <UiText id="noLessons" />,
        };
      })} />
    </section>)}
  </>;
}
