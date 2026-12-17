import { useEffect, useRef, useState } from 'react';
import { Flag } from 'lucide-react';
import type { FlatExamAttempt } from '../../lib/exam-api';
import type { SessionAnswer } from '../../lib/answer-session';
import { examPartProgress } from '../../lib/exam-navigation';
import { Button } from '../ui/button';

export function ExamQuestionPalette({
  questions,
  answers,
  index,
  en,
  onNavigate,
}: {
  questions: FlatExamAttempt['questions'];
  answers: SessionAnswer[];
  index: number;
  en: boolean;
  onNavigate: (index: number) => void;
}) {
  const [filter, setFilter] = useState<'all' | 'unanswered' | 'flagged'>('all');
  const list = useRef<HTMLDivElement>(null);
  const saved = new Map(answers.map(answer => [answer.questionId, answer]));
  const parts = examPartProgress(questions, answers);
  const visible = questions
    .map((question, position) => ({ question, position, answer: saved.get(question.id) }))
    .filter(
      ({ answer }) =>
        filter === 'all' || (filter === 'flagged' ? answer?.flagged : answer?.selectedKey == null)
    );

  // Follow group navigation without moving the page away from the question.
  useEffect(() => {
    const panel = list.current;
    if (!panel) return;
    const active = panel.querySelector('[aria-current="step"]');
    if (!active) {
      panel.scrollTop = 0;
      return;
    }
    const box = panel.getBoundingClientRect();
    const item = active.getBoundingClientRect();
    if (item.top < box.top || item.bottom > box.bottom) {
      panel.scrollTop += item.top - box.top - box.height / 2;
    }
  }, [index, filter]);

  return (
    <nav
      aria-label={en ? 'Question navigator' : 'Điều hướng câu hỏi'}
      className="overflow-hidden rounded-card border border-line bg-surface shadow-sm"
    >
      <div className="grid gap-3 border-b border-line p-3">
        <div className="flex items-center justify-between gap-2">
          <strong className="text-ui">{en ? 'Question map' : 'Bảng câu hỏi'}</strong>
          <span className="text-caption font-semibold tabular-nums text-link">
            {en ? 'Question' : 'Câu'} {questions[index]?.questionNumber}
          </span>
        </div>
        <div
          role="group"
          aria-label={en ? 'Question filter' : 'Lọc câu hỏi'}
          className="flex flex-wrap gap-1 rounded-control bg-surface-muted p-1"
        >
          {(['all', 'unanswered', 'flagged'] as const).map(value => (
            <Button
              key={value}
              size="xs"
              variant="ghost"
              pressed={filter === value}
              className="flex-1 whitespace-nowrap px-1 aria-pressed:bg-surface aria-pressed:text-link aria-pressed:shadow-sm"
              onClick={() => setFilter(value)}
            >
              {value === 'all'
                ? en
                  ? 'All'
                  : 'Tất cả'
                : value === 'unanswered'
                  ? en
                    ? 'Unanswered'
                    : 'Còn trống'
                  : en
                    ? 'Flagged'
                    : 'Đã đánh dấu'}
            </Button>
          ))}
        </div>
      </div>
      <div
        ref={list}
        className="notebook-scroll max-h-[36dvh] divide-y divide-line overflow-y-auto overscroll-contain px-3 xl:max-h-[calc(100dvh-10rem)]"
      >
        {parts.map(row => {
          const items = visible.filter(({ question }) => question.part === row.part);
          if (!items.length) return null;
          return (
            <section key={row.part} aria-label={'Part ' + row.part} className="grid gap-2 py-3">
              <div className="flex items-center gap-2 text-caption">
                <strong className={row.part === questions[index]?.part ? 'text-link' : 'text-ink'}>
                  Part {row.part}
                </strong>
                {row.flagged > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <Flag size={12} aria-hidden="true" />
                    {row.flagged}
                  </span>
                )}
                <span className="ml-auto tabular-nums text-ink-muted">
                  {row.answered}/{row.total} {en ? 'answered' : 'đã trả lời'}
                </span>
              </div>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(2.15rem,1fr))] gap-1.5">
                {items.map(({ question, position, answer }) => {
                  const answered = answer?.selectedKey != null;
                  const current = index === position;
                  const label =
                    (en ? 'Question ' : 'Câu ') +
                    question.questionNumber +
                    (answered
                      ? en
                        ? ', answered'
                        : ', đã trả lời'
                      : en
                        ? ', unanswered'
                        : ', chưa trả lời') +
                    (answer?.flagged ? (en ? ', flagged' : ', đã đánh dấu') : '');
                  return (
                    <Button
                      key={question.id}
                      size="xs"
                      variant="ghost"
                      aria-current={current ? 'step' : undefined}
                      aria-label={label}
                      onClick={() => onNavigate(position)}
                      className={
                        'relative h-8 min-w-0 rounded-md border px-0 tabular-nums shadow-none ' +
                        (current
                          ? 'border-action! bg-action! text-action-ink!'
                          : answered
                            ? 'border-success/50! bg-success/15! text-ink!'
                            : 'border-line! bg-surface-muted hover:not-disabled:border-link!')
                      }
                    >
                      {question.questionNumber}
                      {answer?.flagged && (
                        <Flag
                          size={11}
                          aria-hidden="true"
                          className="absolute -right-0.5 -top-1 fill-warning text-ink"
                        />
                      )}
                    </Button>
                  );
                })}
              </div>
            </section>
          );
        })}
        {!visible.length && (
          <p role="status" className="py-4 text-center text-caption text-ink-muted">
            {filter === 'flagged'
              ? en
                ? 'No flagged questions.'
                : 'Chưa có câu nào được đánh dấu.'
              : en
                ? 'All questions answered.'
                : 'Đã trả lời tất cả các câu.'}
          </p>
        )}
      </div>
    </nav>
  );
}
