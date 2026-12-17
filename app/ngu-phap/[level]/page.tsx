import type { Metadata } from 'next';
import { RouteSkeleton } from '../../../components/ui/loading-skeleton';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { GrammarBook } from '../../../components/grammar-book';
import { learningLevels } from '../../../lib/learning-levels';

export function generateStaticParams() {
  return learningLevels.map(({ slug }) => ({ level: slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ level: string }>;
}): Promise<Metadata> {
  const { level: slug } = await params;
  const level = learningLevels.find(item => item.slug === slug);
  const label = level ? level.label : slug.toUpperCase();
  return {
    title: `Ngữ pháp ${label} — TomTOEIC`,
    description: `Học và luyện tập ngữ pháp tiếng Anh trình độ ${label} với ví dụ chi tiết và bài tập tương tác trên TomTOEIC.`,
  };
}
export default async function GrammarLevelPage({ params }: { params: Promise<{ level: string }> }) {
  const { level: slug } = await params;
  const level = learningLevels.find(item => item.slug === slug);
  if (!level) notFound();
  return (
    <Suspense fallback={<RouteSkeleton kind="grammar" />}>
      <GrammarBook level={level} />
    </Suspense>
  );
}
