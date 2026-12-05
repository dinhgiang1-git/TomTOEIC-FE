import { notFound } from 'next/navigation';
import { TopicStudy } from '../../../../components/topic-study';
import { bookTopics } from '../../../../lib/book-topics';
import { vocabularyBooks } from '../../../../lib/vocabulary-levels';

type Props = { params: Promise<{ level: string; topic: string }> };

export function generateStaticParams() {
  return vocabularyBooks.flatMap(book => bookTopics(book.slug).map(({ route }) => ({
    level: book.slug,
    topic: route,
  })));
}

export default async function BookTopicPage({ params }: Props) {
  const { level, topic } = await params;
  if (!vocabularyBooks.some(book => book.slug === level)) notFound();
  const items = bookTopics(level);
  const index = items.findIndex(item => item.route === topic);
  const entry = items[index];
  if (!entry) notFound();
  const href = `/tu-vung/${level}/`;
  const book = vocabularyBooks.find(item => item.slug === level)!;
  return <TopicStudy key={entry.topic.slug} topic={entry.topic} cover={entry.cover} bookHref={href} level={book.level.label} />;
}
