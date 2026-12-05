import { learningLevels } from '../lib/learning-levels';
import { presentSimpleLesson } from './present-simple-lesson';
import { StudyBookGrid } from './study-book-grid';
import { UiText } from './ui-text';

export function GrammarShelf({ heading: Heading = 'h3' }: { heading?: 'h2' | 'h3' }) {
  return <section className="study-book-shelf" id="cap-do-ngu-phap" aria-labelledby="cap-do-ngu-phap-title">
    <Heading className="study-book-shelf-heading" id="cap-do-ngu-phap-title"><span><UiText id="grammarSeries" /></span></Heading>
    <StudyBookGrid variant="grammar" books={learningLevels.map(level => ({
      href: `/ngu-phap/${level.slug}/`,
      level,
      title: <UiText id="grammarBook" values={{ level: level.label }} />,
      summary: <UiText id={level.slug === presentSimpleLesson.level ? 'oneLesson' : 'noLessons'} />,
    }))} />
  </section>;
}
