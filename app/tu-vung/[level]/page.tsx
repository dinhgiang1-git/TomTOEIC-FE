import { BookOpen, ChevronLeft, Star } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BookTopicGrid } from '../../../components/book-topic-grid';
import { UiPageTitle, UiText } from '../../../components/ui-text';
import { bookTopics } from '../../../lib/book-topics';
import { vocabularyBooks } from '../../../lib/vocabulary-levels';

type Props = { params: Promise<{ level: string }> };

export function generateStaticParams() {
  return vocabularyBooks.map(({ slug }) => ({ level: slug }));
}

export default async function VocabularyLevelPage({ params }: Props) {
  const { level: slug } = await params;
  const book = vocabularyBooks.find(item => item.slug === slug);
  if (!book) notFound();
  const { name, level } = book;
  const topics = bookTopics(slug);
  const bookName = { name: `${name} ${level.label}` };
  const wordCount = topics.reduce((total, { topic }) => total + topic.words.length, 0);

  return <section className="study-catalog book-topics" aria-labelledby="book-heading">
    <UiPageTitle id="vocabularyBook" values={bookName} />
    <header className="study-catalog-intro book-topics-intro">
      <Link className="book-topics-back text-link" href={`/tu-vung/#bo-${name.toLowerCase()}`}>
        <ChevronLeft size={17} aria-hidden="true" /><UiText id="vocabularyCatalog" />
      </Link>
      <div className="book-topics-meta">
        <span className="book-topics-tag"><BookOpen size={16} aria-hidden="true" /><UiText id="vocabularyNotebook" /></span>
        <span>
          <UiText id={topics.length === 1 ? 'topicCountOne' : 'topicCount'} values={{ count: topics.length }} />
          {' · '}
          <UiText id={wordCount === 1 ? 'wordCountOne' : 'wordCount'} values={{ count: wordCount }} />
        </span>
        <span className="book-topics-demo"><UiText id="sampleVocabulary" /></span>
      </div>
      <h1 id="book-heading"><Star aria-hidden="true" /><span><UiText id="vocabularyBook" values={bookName} /></span></h1>
      <p><UiText id="chooseTopic" /></p>
    </header>
    <BookTopicGrid bookHref={`/tu-vung/${slug}/`} items={topics.map(({ route, topic, cover }) => ({
      route, cover, slug: topic.slug, title: topic.title,
      englishTitle: topic.en?.title ?? topic.title, wordCount: topic.words.length,
    }))} />
  </section>;
}
