import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PresentSimpleLesson, presentSimpleLesson } from '../../../components/present-simple-lesson';
import { learningLevels } from '../../../lib/learning-levels';

import { UiPageTitle, UiText } from '../../../components/ui-text';

type Props = { params: Promise<{ level: string }> };

export function generateStaticParams() {
  return learningLevels.map(({ slug }) => ({ level: slug }));
}

export default async function GrammarLevelPage({ params }: Props) {
  const { level: slug } = await params;
  const level = learningLevels.find(item => item.slug === slug);
  if (!level) notFound();

  return <section className="study-stack">
    <UiPageTitle id="grammarBook" values={{ level: level.label }} />
    <Link className="text-link" href="/ngu-phap/sach/#cap-do-ngu-phap"><UiText id="backToGrammar" /></Link>
    <header className="page-intro">
      <h1><UiText id="grammarBook" values={{ level: level.label }} /></h1>
    </header>
    {slug === presentSimpleLesson.level ? <PresentSimpleLesson /> : <div className="empty-state study-stack">
      <h2><UiText id="noLevelLessons" /></h2>
    </div>}
  </section>;
}
