'use client';

import { Check, ChevronRight, Lightbulb, RotateCcw } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { gradeGrammarTranslation, type GrammarGrade } from '../lib/grammar-api';
import { matchesGrammarAnswer, type GrammarLearningContent } from '../lib/grammar-learning';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { SpeakButton } from './speak-button';
import { useAttemptDuration } from './study/use-attempt-duration';
import { useAnswerFeedback } from './study/use-answer-feedback';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { ProgressBar } from './ui/progress-bar';

type Props = { content: GrammarLearningContent; learned: boolean; onLearned: () => void };
type Result = 'match' | 'compare';

export function GrammarPatternPractice({ content, learned, onLearned }: Props) {
  const { preferences } = usePreferences();
  const { user } = useProgress();
  const label = (vi: string, en: string) => preferences.language === 'en' ? en : vi;
  const exercises = content.exercisesByDirection ? content.exercisesByDirection['en-vi'] ?? [] : content.exercises;
  const [order, setOrder] = useState(() => exercises.map((_, i) => i));
  const [index, setIndex] = useState(0);
  const [review, setReview] = useState<number[]>([]);
  const [draft, setDraft] = useState('');
  const [hintOpen, setHintOpen] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [understood, setUnderstood] = useState<boolean | null>(null);
  const [grading, setGrading] = useState(false);
  const [grade, setGrade] = useState<GrammarGrade | null>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const input = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const feedback = useAnswerFeedback();
  const example = exercises[order[index]];
  const takeDuration = useAttemptDuration(`${user?.id ?? 'guest'}:${example?.exerciseId ?? index}:${index}`, !result && !grading && Boolean(example));

  function resetQuestion() {
    request.current?.abort();
    request.current = null;
    setGrading(false);
    setGrade(null);
    feedback.stop();
    setDraft('');
    setResult(null);
    setUnderstood(null);
    setHintOpen(false);
    requestAnimationFrame(() => input.current?.focus({ preventScroll: true }));
  }

  function restart(items: number[]) {
    setOrder(items);
    setIndex(0);
    setReview([]);
    resetQuestion();
  }

  async function check() {
    if (!draft.trim() || result || request.current) return;
    if (!example.exerciseId) {
      const matches = matchesGrammarAnswer(draft, example.vietnamese, example.acceptedVietnamese);
      setResult(matches ? 'match' : 'compare');
      setUnderstood(matches ? true : null);
      if (matches) feedback.play(true);
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setGrading(true);
    try {
      const response = await gradeGrammarTranslation(example.exerciseId, draft.trim(), 'vi', controller.signal, Boolean(user), takeDuration());
      if (controller.signal.aborted) return;
      setGrade(response);
      const correct = response.verdict === 'correct';
      setResult(correct ? 'match' : 'compare');
      setUnderstood(response.verdict === 'unavailable' ? null : correct);
      if (response.verdict === 'correct' || response.verdict === 'incorrect') feedback.play(correct);
    } catch {
      if (controller.signal.aborted) return;
      setGrade({ verdict: 'unavailable', source: 'unavailable', feedback: label('Chưa chấm được lúc này. Bạn có thể thử lại hoặc tự đối chiếu.', 'Grading is unavailable. Try again or compare your translation.'), referenceTranslation: example.vietnamese });
      setResult('compare');
      setUnderstood(null);
    } finally {
      if (request.current === controller) {
        request.current = null;
        setGrading(false);
      }
    }
  }

  function next() {
    if (understood === null) return;
    if (!understood) setReview(items => [...items, order[index]]);
    setIndex(index + 1);
    resetQuestion();
  }

  if (!exercises.length) return <Card padding="lg">
    <h2 className="m-0 text-xl font-bold">{label('Mẫu này chưa có bài dịch Anh → Việt', 'No English to Vietnamese exercises yet')}</h2>
    <p className="mb-0 text-sm text-ink-muted">{label('Bạn có thể xem quy tắc và nghe các ví dụ của mẫu này.', 'You can study the rule and listen to its examples.')}</p>
  </Card>;

  if (!example) return <Card padding="lg" className="grid gap-4">
    <h2 className="m-0 text-xl font-bold">{label('Đã hoàn thành lượt dịch', 'Translation round complete')}</h2>
    <p className="m-0">{label(`Đã nắm ${order.length - review.length}/${order.length} câu.`, `${order.length - review.length}/${order.length} sentences understood.`)}</p>
    <div className="flex flex-wrap gap-2">
      {review.length > 0 && <Button size="sm" variant="primary" onClick={() => restart(review)}>{label('Ôn câu còn khó', 'Review tricky sentences')}</Button>}
      <Button size="sm" onClick={() => restart(exercises.map((_, i) => i))}><RotateCcw size={15} />{label('Luyện lại tất cả', 'Try all again')}</Button>
      <Button size="sm" disabled={learned} onClick={onLearned}><Check size={15} />{learned ? label('Đã nắm mẫu', 'Marked as learned') : label('Đánh dấu đã nắm mẫu', 'Mark pattern as learned')}</Button>
    </div>
  </Card>;

  return <Card padding="lg">
    <div className="mx-auto grid w-full max-w-[48rem] gap-5">
      <header className="grid gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="m-0 text-xl font-bold">{label('Dịch sang tiếng Việt', 'Translate into Vietnamese')}</h2>
          <span className="text-sm text-ink-muted">{label('Câu', 'Sentence')} {index + 1}/{order.length}</span>
        </div>
        <ProgressBar value={index} max={order.length} aria-label={label('Tiến độ luyện dịch', 'Translation progress')} />
      </header>
      <div className="flex items-start justify-between gap-3 bg-accent/25 px-4 py-4">
        <p lang="en" className="m-0 self-center text-prompt font-semibold break-words">{example.english}</p>
        <SpeakButton text={example.english} audio={example.audio} kind="EXAMPLE" iconOnly size="sm" label={label('Nghe câu tiếng Anh', 'Play English sentence')} />
      </div>
      <form className="grid gap-3" aria-busy={grading} onSubmit={event => { event.preventDefault(); if (result) next(); else void check(); }}>
        <label htmlFor={id} className="text-sm font-semibold">{label('Bản dịch của bạn', 'Your translation')}</label>
        <div data-feedback={grade?.verdict} className="grammar-answer-frame relative overflow-hidden rounded-control border border-edge bg-surface focus-within:outline-2 focus-within:outline-link">
          <textarea ref={input} id={id} aria-hidden={result === 'compare'} tabIndex={result === 'compare' ? -1 : 0} aria-describedby={hintOpen && !result ? id + '-hint' : undefined} lang="vi" rows={2} maxLength={2000} value={draft} readOnly={!!result || grading}
          placeholder={label('Viết theo cách bạn hiểu…', 'Write the meaning in Vietnamese…')}
          className="block w-full resize-y border-0 bg-transparent px-4 py-3 text-learning outline-none"
          onChange={event => setDraft(event.target.value)}
          onKeyDown={event => {
            if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            if (result) next(); else check();
          }} />
          <p id={id + '-hint'} aria-hidden={!hintOpen || !!result} lang="vi" className={`m-0 mx-4 mb-3 border-t border-line/40 pt-2 text-ui leading-relaxed text-ink-muted transition-opacity duration-200 motion-reduce:transition-none ${hintOpen && !result ? 'opacity-80' : 'invisible opacity-0'}`}>
            {example.vietnamese}
          </p>
          {grading && <div className="grammar-answer-compare absolute inset-0 grid place-items-center bg-surface/95 px-4 text-ui text-ink-muted" role="status" aria-live="polite">
            <span className="motion-safe:animate-pulse">{label('Đang đọc bản dịch của bạn…', 'Reading your translation…')}</span>
          </div>}
          {result === 'compare' && <div className="grammar-answer-compare absolute inset-0 overflow-y-auto bg-surface px-4 py-3" role="region" aria-label={label('Đối chiếu bản dịch', 'Compare translations')} aria-live="polite">
            <p className="m-0 flex items-center gap-2 text-caption text-ink-muted">
              {(grade?.verdict === 'incorrect' || grade?.verdict === 'partial') && <RotateCcw size={16} className="shrink-0 text-warning" aria-hidden="true" />}
              {grade?.source === 'ai' ? label('Góp ý cho bản dịch', 'Translation feedback') : label('Đối chiếu bản dịch', 'Compare your translation')}
            </p>
            {grade?.feedback && <p className="mb-2 mt-1 text-ui">{grade.feedback}</p>}
            <p lang="vi" className="mb-3 mt-1 text-learning">{grade?.referenceTranslation || example.vietnamese}</p>
            {(!grade || grade.verdict === 'unavailable') && <div className="flex flex-wrap items-center gap-2">
              <Button size="xs" pressed={understood === true} onClick={() => setUnderstood(true)}>{label('Tôi dịch đúng ý', 'Mine has the same meaning')}</Button>
              <Button size="xs" variant="ghost" pressed={understood === false} onClick={() => setUnderstood(false)}>{label('Tôi cần ôn thêm', 'I need more practice')}</Button>
            </div>}
          </div>}
          {result === 'match' && <div className="grammar-answer-celebration absolute inset-0 grid place-items-center pointer-events-none" role="status" aria-live="polite">
            <div aria-hidden="true" className="absolute inset-0 grid place-items-center">
              {Array.from({ length: 12 }, (_, ray) => <span key={ray} className="absolute" style={{ transform: 'rotate(' + ray * 30 + 'deg)' }}><i className="grammar-answer-spark block size-1.5 rounded-full" style={{ background: ['var(--app-action)', 'var(--app-warning)', 'var(--app-success)'][ray % 3] }} /></span>)}
            </div>
            <strong className="relative rounded-control bg-surface px-4 py-2 text-section text-success shadow-card">{label('Đúng rồi!', 'Correct!')}</strong>
          </div>}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          {result ? <Button variant="ghost" size="sm" onClick={() => { feedback.stop(); setResult(null); setGrade(null); setUnderstood(null); setHintOpen(false); input.current?.focus({ preventScroll: true }); }}>{label('Viết lại', 'Try again')}</Button>
            : <button type="button" disabled={grading} aria-expanded={hintOpen} aria-controls={id + '-hint'} className="inline-flex cursor-pointer items-center gap-2 py-2 text-sm text-ink-muted hover:text-link" onClick={() => setHintOpen(!hintOpen)}><Lightbulb size={15} aria-hidden="true" />{hintOpen ? label('Ẩn gợi ý', 'Hide hint') : label('Gợi ý', 'Hint')}</button>}
          <Button type="submit" variant="primary" size="sm" className="min-w-32" busy={grading} disabled={grading || (result ? understood === null : !draft.trim())}>
            {result ? index + 1 === order.length ? label('Hoàn thành', 'Finish') : label('Câu tiếp', 'Next sentence') : grading ? label('Đang chấm…', 'Checking…') : label('Kiểm tra', 'Check translation')}
            {result && <ChevronRight size={16} />}
          </Button>
        </div>
      </form>
    </div>
  </Card>;
}
