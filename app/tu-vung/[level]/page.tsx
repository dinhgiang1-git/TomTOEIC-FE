import { RouteSkeleton } from '../../../components/ui/loading-skeleton';
import { Suspense } from 'react';
import { VocabularyBook } from '../../../components/vocabulary-book';
import { vocabularyBooks } from '../../../lib/vocabulary-levels';

export function generateStaticParams() { return vocabularyBooks.map(({ slug }) => ({ level: slug })); }
export default async function VocabularyLevelPage({ params }: { params: Promise<{ level: string }> }) {
  const { level } = await params;
  return <Suspense fallback={<RouteSkeleton kind="catalog" />}><VocabularyBook route={level} /></Suspense>;
}
