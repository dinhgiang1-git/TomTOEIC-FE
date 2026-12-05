import { GrammarExercise } from './grammar-exercise';

export const presentSimpleLesson = { level: 'a1', title: 'Thì hiện tại đơn' } as const;

export function PresentSimpleLesson() {
  return <>
    <section className="study-panel study-stack">
      <h2>{presentSimpleLesson.title}</h2>
      <p>Dùng để nói về thói quen, lịch cố định và sự việc thường xuyên xảy ra.</p>
      <p><strong>I, you, we, they</strong> dùng động từ nguyên mẫu. Với <strong>he, she, it</strong>, thêm <strong>-s</strong> hoặc <strong>-es</strong> trong câu khẳng định.</p>
      <ul className="grammar-examples">
        <li><strong lang="en">I print the agenda every Monday.</strong><br />Tôi in chương trình nghị sự vào mỗi thứ Hai.</li>
        <li><strong lang="en">She works on the second floor.</strong><br />Cô ấy làm việc ở tầng hai.</li>
      </ul>
      <p>Trong câu hỏi và câu phủ định, dùng <strong lang="en">do/does</strong> hoặc <strong lang="en">don’t/doesn’t</strong>, rồi dùng động từ nguyên mẫu.</p>
    </section>
    <GrammarExercise />
  </>;
}
