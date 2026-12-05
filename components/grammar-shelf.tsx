import { learningLevels } from '../lib/learning-levels';
import { presentSimpleLesson } from './present-simple-lesson';
import { StudyBookGrid } from './study-book-grid';

export function GrammarShelf({ heading: Heading = 'h3' }: { heading?: 'h2' | 'h3' }) {
  return <section className="study-book-shelf" id="cap-do-ngu-phap" aria-labelledby="cap-do-ngu-phap-title">
    <Heading className="study-book-shelf-heading" id="cap-do-ngu-phap-title"><span>Bộ ngữ pháp</span></Heading>
    <StudyBookGrid variant="grammar" books={learningLevels.map(level => ({
      href: `/ngu-phap/${level.slug}/`,
      level,
      title: 'Ngữ pháp',
      summary: level.slug === presentSimpleLesson.level ? '1 bài' : 'Chưa có bài',
    }))} />
  </section>;
}
