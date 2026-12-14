import { useState } from 'react';
import { Flag } from 'lucide-react';
import type { ExamQuestion } from '../../lib/exam-api';
import type { SessionAnswer } from '../../lib/answer-session';
import { DiagnosticQuestion } from './diagnostic-question';
import { useAttemptDuration } from './use-attempt-duration';
import { Button } from '../ui/button';

export function ExamQuestionPanel({ question, part, answer, blocked, en, active, onFocus, onAnswer }: {
  question: ExamQuestion; part: number; answer?: SessionAnswer; blocked: boolean; en: boolean; active: boolean;
  onFocus: () => void; onAnswer: (key: string | null, flagged: boolean, elapsed: number) => void;
}) {
  const [focused, setFocused] = useState(false);
  const takeDuration = useAttemptDuration(`${question.id}:${answer?.selectedKey ?? ''}:${answer?.flagged ?? false}`, focused && !blocked);
  function select(key: string | null, flagged = answer?.flagged ?? false) { onAnswer(key, flagged, takeDuration() ?? 0); }
  return <section id={`exam-question-${question.id}`} aria-label={`${en ? 'Question' : 'Câu'} ${question.questionNumber}`} className="grid scroll-mt-4 gap-3 border-b border-line pb-5 last:border-b-0" data-active={active || undefined}
    onFocusCapture={() => { setFocused(true); onFocus(); }} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="m-0 text-learning font-bold">{en ? 'Question' : 'Câu'} {question.questionNumber}</h3><div className="flex flex-wrap gap-2">
      <Button size="xs" pressed={answer?.flagged ?? false} disabled={blocked} onClick={() => select(answer?.selectedKey ?? null, !answer?.flagged)}><Flag size={14} aria-hidden="true" />{en ? 'Flag' : 'Đánh dấu'}</Button>
      <Button size="xs" variant="ghost" disabled={blocked || !answer?.selectedKey} onClick={() => select(null)}>{en ? 'Clear choice' : 'Bỏ lựa chọn'}</Button>
    </div></div>
    <DiagnosticQuestion question={{ ...question, part }} position={question.questionNumber} selected={answer?.selectedKey ?? null} disabled={blocked} en={en} onSelect={key => select(key)} />
  </section>;
}
