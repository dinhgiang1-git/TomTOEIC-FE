import { GrammarExercise } from './grammar-exercise';
import { Card } from './ui/card';
import { UiText } from './ui-text';

export const presentSimpleLesson = { level: 'a1' } as const;

export function PresentSimpleLesson() {
  return (
    <>
      <Card as="section" padding="lg" className="grid gap-[0.85rem]">
        <h2 className="m-0 font-ui text-[clamp(1.45rem,2.4vw,1.75rem)] leading-[1.2]">
          <UiText id="presentSimple" />
        </h2>
        <p className="m-0">
          <UiText id="presentSimpleUses" />
        </p>
        <p className="m-0">
          <UiText id="presentSimpleAffirmative" />
        </p>
        <ul className="m-0 grid list-disc gap-[0.45rem] pl-[1.15rem]">
          <li>
            <strong lang="en">I print the agenda every Monday.</strong>
            <br />
            <span lang="vi">Tôi in chương trình nghị sự vào mỗi thứ Hai.</span>
          </li>
          <li>
            <strong lang="en">She works on the second floor.</strong>
            <br />
            <span lang="vi">Cô ấy làm việc ở tầng hai.</span>
          </li>
        </ul>
        <p className="m-0">
          <UiText id="presentSimpleQuestions" />
        </p>
      </Card>
      <GrammarExercise />
    </>
  );
}
