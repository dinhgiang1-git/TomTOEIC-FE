import { GrammarExercise } from './grammar-exercise';
import { UiText } from './ui-text';

export const presentSimpleLesson = { level: 'a1' } as const;

export function PresentSimpleLesson() {
  return <>
    <section className="study-panel study-stack">
      <h2><UiText id="presentSimple" /></h2>
      <p><UiText id="presentSimpleUses" /></p>
      <p><UiText id="presentSimpleAffirmative" /></p>
      <ul className="grammar-examples">
        <li><strong lang="en">I print the agenda every Monday.</strong><br /><span lang="vi">Tôi in chương trình nghị sự vào mỗi thứ Hai.</span></li>
        <li><strong lang="en">She works on the second floor.</strong><br /><span lang="vi">Cô ấy làm việc ở tầng hai.</span></li>
      </ul>
      <p><UiText id="presentSimpleQuestions" /></p>
    </section>
    <GrammarExercise />
  </>;
}
