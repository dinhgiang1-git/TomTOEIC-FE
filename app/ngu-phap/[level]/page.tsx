import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PresentSimpleLesson, presentSimpleLesson } from '../../../components/present-simple-lesson';
import { learningLevels } from '../../../lib/learning-levels';

type Props = { params: Promise<{ level: string }> };

export function generateStaticParams() {
  return learningLevels.map(({ slug }) => ({ level: slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { level: slug } = await params;
  const level = learningLevels.find(item => item.slug === slug);
  return { title: level && `Ngữ pháp ${level.label}` };
}

export default async function GrammarLevelPage({ params }: Props) {
  const { level: slug } = await params;
  const level = learningLevels.find(item => item.slug === slug);
  if (!level) notFound();

  return <section className="study-stack">
    <Link className="text-link" href="/ngu-phap/sach/#cap-do-ngu-phap">Về sổ tay ngữ pháp</Link>
    <header className="page-intro">
      <h1>Ngữ pháp {level.label}</h1>
    </header>
    {slug === presentSimpleLesson.level ? <PresentSimpleLesson /> : <div className="empty-state study-stack">
      <h2>Chưa có bài ở cấp độ này</h2>
    </div>}
  </section>;
}
