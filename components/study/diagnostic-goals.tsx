import type { FormEvent } from 'react';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { Field } from '../ui/field';

export type DiagnosticGoal = { targetScore: number; targetDays: number; dailyMinutes: number };
export function DiagnosticGoals({
  en,
  busy,
  onStart,
}: {
  en: boolean;
  busy: boolean;
  onStart: (goal: DiagnosticGoal) => void;
}) {
  const t = (vi: string, english: string) => (en ? english : vi);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !event.currentTarget.checkValidity()) return;
    const form = new FormData(event.currentTarget);
    onStart({
      targetScore: Number(form.get('targetScore')),
      targetDays: Number(form.get('targetDays')),
      dailyMinutes: Number(form.get('dailyMinutes')),
    });
  }
  const input =
    'min-h-12 w-full rounded-control border border-line bg-surface px-3 py-2 text-learning outline-link';
  return (
    <Card padding="lg" className="grid gap-5">
      <div>
        <h2 className="m-0 text-section font-bold">
          {t('Bạn muốn đi đến đâu?', 'What is your goal?')}
        </h2>
        <p className="mb-0 mt-2 text-ui text-ink-muted">
          {t(
            'Chọn mục tiêu và nhịp học bạn có thể duy trì. Bài kiểm tra giúp gợi ý nơi nên bắt đầu.',
            'Choose a goal and a daily pace you can maintain. The assessment suggests where to begin.'
          )}
        </p>
      </div>
      <form onSubmit={submit}>
        <fieldset
          disabled={busy}
          className="m-0 grid min-w-0 gap-5 border-0 p-0 disabled:opacity-65"
        >
          <legend className="sr-only">{t('Mục tiêu học tập', 'Learning goals')}</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={t('Mục tiêu điểm', 'Target score')} inputId="diagnostic-target">
              <input
                id="diagnostic-target"
                type="number"
                inputMode="numeric"
                min={300}
                max={990}
                step={1}
                required
                name="targetScore"
                defaultValue={750}
                className={input}
              />
            </Field>
            <Field label={t('Số ngày dự kiến', 'Target days')} inputId="diagnostic-days">
              <input
                id="diagnostic-days"
                type="number"
                inputMode="numeric"
                min={14}
                max={365}
                step={1}
                required
                name="targetDays"
                defaultValue={90}
                className={input}
              />
            </Field>
            <Field label={t('Phút học mỗi ngày', 'Minutes each day')} inputId="diagnostic-minutes">
              <input
                id="diagnostic-minutes"
                type="number"
                inputMode="numeric"
                min={10}
                max={180}
                step={1}
                required
                name="dailyMinutes"
                defaultValue={30}
                className={input}
              />
            </Field>
          </div>
          <p className="m-0 text-caption text-ink-muted">
            {t(
              'Mục tiêu là kế hoạch cá nhân, không phải cam kết tăng điểm. Kết quả đầu vào là ước lượng nội bộ của TomTOEIC.',
              'Your goal is a personal plan, not a score guarantee. Assessment results are an internal TomTOEIC estimate.'
            )}
          </p>
          <Button type="submit" variant="primary" className="justify-self-start">
            {busy
              ? t('Đang chuẩn bị bài…', 'Preparing assessment…')
              : t('Bắt đầu kiểm tra', 'Start assessment')}
          </Button>
        </fieldset>
      </form>
    </Card>
  );
}
