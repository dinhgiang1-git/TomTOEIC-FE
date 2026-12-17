import type { Metadata } from 'next';
import { RouteSkeleton } from '../../../components/ui/loading-skeleton';
import { Suspense } from 'react';
import { VocabularyBook } from '../../../components/vocabulary-book';
import { vocabularyBooks } from '../../../lib/vocabulary-levels';

export function generateStaticParams() {
  return vocabularyBooks.map(({ slug }) => ({ level: slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ level: string }>;
}): Promise<Metadata> {
  const { level } = await params;
  const book = vocabularyBooks.find(item => item.slug === level);
  const label = book ? `${book.name} ${book.level.label}` : level.toUpperCase();
  return {
    title: `Từ vựng ${label} — TomTOEIC`,
    description: `Bộ từ vựng ${label} chia theo chủ đề thực tế, có phát âm, phiên âm IPA và bài luyện tập trắc nghiệm.`,
  };
}
export default async function VocabularyLevelPage({
  params,
}: {
  params: Promise<{ level: string }>;
}) {
  const { level } = await params;
  return (
    <Suspense fallback={<RouteSkeleton kind="catalog" />}>
      <VocabularyBook route={level} />
    </Suspense>
  );
}
