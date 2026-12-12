import { RouteSkeleton } from '../../../components/ui/loading-skeleton';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { GrammarBook } from '../../../components/grammar-book';
import { learningLevels } from '../../../lib/learning-levels';

export function generateStaticParams() { return learningLevels.map(({ slug }) => ({ level: slug })); }
export default async function GrammarLevelPage({ params }: { params: Promise<{ level: string }> }) {
  const { level: slug } = await params;
  const level = learningLevels.find(item => item.slug === slug);
  if (!level) notFound();
  return <Suspense fallback={<RouteSkeleton kind="grammar" />}><GrammarBook level={level} /></Suspense>;
}
