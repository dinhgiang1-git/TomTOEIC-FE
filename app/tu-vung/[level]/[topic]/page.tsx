import { RouteSkeleton } from '../../../../components/ui/loading-skeleton';
import { Suspense } from 'react';
import { VocabularyBook } from '../../../../components/vocabulary-book';
import { bookTopics } from '../../../../lib/book-topics';
import { vocabularyBooks } from '../../../../lib/vocabulary-levels';

// Keep existing exported URLs accessible. Catalog links use ?unit= with API slugs.
export function generateStaticParams() {
  return vocabularyBooks.flatMap(book => bookTopics(book.slug).map(({ route }) => ({ level: book.slug, topic: route })));
}
export default async function BookTopicPage({ params }: { params: Promise<{ level: string; topic: string }> }) {
  const { level, topic } = await params;
  return <Suspense fallback={<RouteSkeleton kind="study" />}><VocabularyBook route={level} unitSlug={topic} /></Suspense>;
}
