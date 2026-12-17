import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LessonView } from '../../../components/lesson-view';
import { topics } from '../../../lib/content';

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return topics.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const topic = topics.find(item => item.slug === slug);
  if (!topic) return { title: 'Bài học từ vựng — TomTOEIC' };
  return {
    title: `${topic.title} — Từ vựng TOEIC — TomTOEIC`,
    description: topic.description,
  };
}

export default async function LessonPage({ params }: Props) {
  const { slug } = await params;
  const topic = topics.find(item => item.slug === slug);
  if (!topic) notFound();
  return <LessonView key={slug} topic={topic} />;
}
