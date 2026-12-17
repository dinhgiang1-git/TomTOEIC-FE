import type { Metadata } from 'next';
import { RouteSkeleton } from '../../../../components/ui/loading-skeleton';
import { Suspense } from 'react';
import { VocabularyBook } from '../../../../components/vocabulary-book';
import { bookTopics } from '../../../../lib/book-topics';
import { vocabularyBooks } from '../../../../lib/vocabulary-levels';

// Keep existing exported URLs accessible. Catalog links use ?unit= with API slugs.
export function generateStaticParams() {
  return vocabularyBooks.flatMap(book =>
    bookTopics(book.slug).map(({ route }) => ({ level: book.slug, topic: route }))
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ level: string; topic: string }>;
}): Promise<Metadata> {
  const { level, topic } = await params;
  const book = vocabularyBooks.find(item => item.slug === level);
  const matchedTopic = bookTopics(level).find(item => item.route === topic);
  const bookLabel = book ? `${book.name} ${book.level.label}` : level.toUpperCase();
  const topicLabel = matchedTopic?.topic.title ?? topic;
  return {
    title: `${topicLabel} (${bookLabel}) — Từ vựng TomTOEIC`,
    description: `Học chủ đề từ vựng ${topicLabel} trong bộ ${bookLabel} với ví dụ, phiên âm và trắc nghiệm ôn tập.`,
  };
}
export default async function BookTopicPage({
  params,
}: {
  params: Promise<{ level: string; topic: string }>;
}) {
  const { level, topic } = await params;
  return (
    <Suspense fallback={<RouteSkeleton kind="study" />}>
      <VocabularyBook route={level} unitSlug={topic} />
    </Suspense>
  );
}
