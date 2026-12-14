import { useEffect, useState } from 'react';
import { Flag } from 'lucide-react';
import type { FlatExamAttempt } from '../../lib/exam-api';
import type { SessionAnswer } from '../../lib/answer-session';
import { examPartProgress } from '../../lib/exam-navigation';
import { Button } from '../ui/button';

export function ExamQuestionPalette({ questions, answers, index, en, onNavigate }: {
  questions: FlatExamAttempt['questions']; answers: SessionAnswer[]; index: number; en: boolean; onNavigate: (index: number) => void;
}) {
  const [part, setPart] = useState<number | null>(null);
  const [filter, setFilter] = useState<'all' | 'unanswered' | 'flagged'>('all');
  const current = questions[index]; const selectedPart = part ?? current?.part;
  useEffect(() => { setPart(current?.part ?? null); }, [current?.part]);
  const saved = new Map(answers.map(answer => [answer.questionId, answer]));
  return <details open className="rounded-control border border-line bg-surface p-4">
    <summary className="cursor-pointer text-ui font-semibold">{en ? 'Question navigator' : 'Điều hướng câu hỏi'} · {current?.questionNumber}/{questions.length}</summary>
    <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={en ? 'Parts' : 'Các Part'}>{examPartProgress(questions, answers).map(row => <Button key={row.part} size="xs" aria-label={`Part ${row.part}, ${row.answered}/${row.total} ${en ? 'answered' : 'đã trả lời'}, ${row.flagged} ${en ? 'flagged' : 'đã đánh dấu'}`} pressed={row.part === selectedPart} onClick={() => setPart(row.part)}>Part {row.part} · {row.answered}/{row.total}{row.flagged > 0 && <><Flag size={12} aria-hidden="true" />{row.flagged}</>}</Button>)}</div>
    <div className="my-3 flex flex-wrap gap-2" role="group" aria-label={en ? 'Question filter' : 'Lọc câu hỏi'}>{(['all', 'unanswered', 'flagged'] as const).map(value => <Button key={value} size="xs" variant="ghost" pressed={filter === value} onClick={() => setFilter(value)}>{value === 'all' ? en ? 'All' : 'Tất cả' : value === 'unanswered' ? en ? 'Unanswered' : 'Chưa trả lời' : en ? 'Flagged' : 'Đã đánh dấu'}</Button>)}</div>
    <div className="grid max-h-52 grid-cols-[repeat(auto-fill,minmax(3rem,1fr))] gap-2 overflow-y-auto" role="group" aria-label={en ? 'Question list' : 'Danh sách câu'}>{questions.map((question, position) => {
      const answer = saved.get(question.id);
      if (question.part !== selectedPart || (filter === 'unanswered' && answer?.selectedKey != null) || (filter === 'flagged' && !answer?.flagged)) return null;
      return <Button key={question.id} size="xs" pressed={index === position} onClick={() => onNavigate(position)} className={answer?.selectedKey ? 'border-link bg-accent/30' : undefined} aria-label={`${en ? 'Question' : 'Câu'} ${question.questionNumber}, ${answer?.selectedKey ? en ? 'answered' : 'đã trả lời' : en ? 'unanswered' : 'chưa trả lời'}${answer?.flagged ? en ? ', flagged' : ', đã đánh dấu' : ''}`}>{question.questionNumber}{answer?.flagged && <Flag size={11} aria-hidden="true" />}</Button>;
    })}</div>
  </details>;
}
