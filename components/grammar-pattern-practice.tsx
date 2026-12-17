'use client';

import { Check, ChevronRight, Lightbulb, RotateCcw } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { PracticeProgress } from '../lib/grammar-progress';
import { gradeGrammarTranslation, type GrammarGrade } from '../lib/grammar-api';
import { matchesGrammarAnswer, type GrammarLearningContent } from '../lib/grammar-learning';
import { PatternExampleHighlight } from './pattern-example-highlight';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { SpeakButton } from './speak-button';
import { useAttemptDuration } from './study/use-attempt-duration';
import { useStudyCombo } from './study/use-study-combo';
import { ComboPill } from './study/combo-pill';
import { AnswerSuccessBurst } from './study/answer-success-burst';
import { PatternMasteryAction, type PatternMasteryProps } from './study/pattern-mastery-action';
import { InkGrading } from './study/ink-grading';
import { grammarMasteryEligible, translationFeedbackKind } from '../lib/grammar-feedback';
import { RoundCelebration } from './study/round-celebration';
import { useAnswerFeedback } from './study/use-answer-feedback';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { ProgressBar } from './ui/progress-bar';

type Props = {
  direction?: 'en-vi' | 'vi-en';
  active?: boolean;
  content: GrammarLearningContent;
  onPracticeProgress?: (value: PracticeProgress) => void;
} & PatternMasteryProps;
type Result = 'match' | 'compare';

export function GrammarPatternPractice({
  direction = 'en-vi',
  active = true,
  content,
  learned,
  onLearned,
  onMastered,
  hasNextPattern,
  onPracticeProgress,
}: Props) {
  const { preferences } = usePreferences();
  const { user } = useProgress();
  const label = (vi: string, en: string) => (preferences.language === 'en' ? en : vi);
  const exercises = content.exercisesByDirection
    ? (content.exercisesByDirection[direction] ?? [])
    : content.exercises;
  const toEnglish = direction === 'vi-en';
  const [order, setOrder] = useState(() => exercises.map((_, i) => i));
  const [index, setIndex] = useState(0);
  const [review, setReview] = useState<number[]>([]);
  const [draft, setDraft] = useState('');
  const [hintOpen, setHintOpen] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [understood, setUnderstood] = useState<boolean | null>(null);
  const [useAi, setUseAi] = useState(true);
  const [grading, setGrading] = useState(false);
  const [grade, setGrade] = useState<GrammarGrade | null>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const input = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const feedback = useAnswerFeedback();
  const combo = useStudyCombo();
  const [assessed, setAssessed] = useState<Record<number, boolean | null>>({});
  const practiceEvidence = useRef<Record<number, boolean>>({});
  function note(verdict: 'correct' | 'partial' | 'incorrect', verified = true) {
    const correct = verdict === 'correct',
      state = combo.record(correct, String(index));
    if (verdict === 'partial') feedback.playPartial();
    else feedback.play(correct, state.streak);
    setAssessed(current => ({ ...current, [index]: correct }));
    if (verified) {
      const next = { ...practiceEvidence.current, [order[index]]: correct };
      practiceEvidence.current = next;
      const values = Object.values(next);
      onPracticeProgress?.({
        answered: values.length,
        graded: values.length,
        correct: values.filter(Boolean).length,
        total: exercises.length,
      });
    }
  }
  function revise() {
    feedback.stop();
    setResult(null);
    setGrade(null);
    setUnderstood(null);
    setHintOpen(false);
    requestAnimationFrame(() => input.current?.focus({ preventScroll: true }));
  }
  const example = exercises[order[index]];
  const takeDuration = useAttemptDuration(
    `${user?.id ?? 'guest'}:${example?.exerciseId ?? index}:${index}`,
    active && !result && !grading && Boolean(example)
  );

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
    combo.reset();
    setAssessed({});
    setOrder(items);
    setIndex(0);
    setReview([]);
    resetQuestion();
  }

  async function check() {
    // Local matching is always available without using a turn.
    if (!draft.trim() || result || request.current) return;
    if (!example.exerciseId || !useAi) {
      const matches = matchesGrammarAnswer(
        draft,
        toEnglish ? example.english : example.vietnamese,
        toEnglish ? example.acceptedEnglish : example.acceptedVietnamese
      );
      setResult(matches ? 'match' : 'compare');
      setUnderstood(matches ? true : null);
      note(matches ? 'correct' : 'incorrect', false);
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setGrading(true);
    try {
      const response = await gradeGrammarTranslation(
        example.exerciseId,
        draft.trim(),
        toEnglish ? 'en' : 'vi',
        controller.signal,
        Boolean(user),
        takeDuration()
      );
      if (controller.signal.aborted) return;
      setGrade(response);
      const correct = response.verdict === 'correct';
      setResult(correct ? 'match' : 'compare');
      setUnderstood(response.verdict === 'unavailable' ? null : correct);
      const feeling = translationFeedbackKind(response.verdict);
      if (feeling !== 'none' && response.source !== 'unavailable') note(feeling);
    } catch {
      if (controller.signal.aborted) return;
      setGrade({
        verdict: 'unavailable',
        source: 'unavailable',
        feedback: label(
          'Chưa chấm được lúc này. Bạn có thể thử lại hoặc tự đối chiếu.',
          'Grading is unavailable. Try again or compare your translation.'
        ),
        referenceTranslation: toEnglish ? example.english : example.vietnamese,
      });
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
    setAssessed(current => (index in current ? current : { ...current, [index]: null }));
    setIndex(index + 1);
    resetQuestion();
  }

  if (!exercises.length)
    return (
      <Card padding="lg">
        <h2 className="m-0 text-xl font-bold">
          {label('Mẫu này chưa có bài dịch Anh → Việt', 'No English to Vietnamese exercises yet')}
        </h2>
        <p className="mb-0 text-sm text-ink-muted">
          {label(
            'Bạn có thể xem quy tắc và nghe các ví dụ của mẫu này.',
            'You can study the rule and listen to its examples.'
          )}
        </p>
      </Card>
    );

  if (!example)
    return (
      <RoundCelebration
        total={order.length}
        answered={index}
        correct={
          Object.values(assessed).every(value => value !== null)
            ? Object.values(assessed).filter(Boolean).length
            : undefined
        }
        completed={index === order.length}
        bestStreak={combo.bestStreak}
        description={label(
          'Mỗi câu giúp bạn hiểu cách dùng chắc hơn. Ôn lại những câu còn khó nhé.',
          'Each sentence helps make the rule stick. Revisit the tricky ones.'
        )}
        actions={
          <>
            {review.length > 0 && (
              <Button variant="primary" onClick={() => restart(review)}>
                {label(
                  `Ôn ${review.length} câu còn khó`,
                  `Review ${review.length} tricky sentences`
                )}
              </Button>
            )}
            <Button onClick={() => restart(exercises.map((_, i) => i))}>
              {label('Luyện lại tất cả', 'Try all again')}
            </Button>
            <PatternMasteryAction
              learned={learned}
              onLearned={onLearned}
              onMastered={onMastered}
              hasNextPattern={hasNextPattern}
              en={preferences.language === 'en'}
              eligible={grammarMasteryEligible(order.length, Object.values(assessed))}
            />
          </>
        }
      />
    );

  return (
    <Card padding="lg" className="relative isolate overflow-hidden">
      <div className="flex justify-end">
        <ComboPill combo={combo} en={preferences.language === 'en'} />
      </div>
      {result === 'match' && <AnswerSuccessBurst key={index} streak={combo.streak} />}

      <div className="mx-auto grid w-full max-w-[48rem] gap-5">
        <header className="grid gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="m-0 text-xl font-bold">
              {toEnglish
                ? label('Dịch sang tiếng Anh', 'Translate into English')
                : label('Dịch sang tiếng Việt', 'Translate into Vietnamese')}
            </h2>
            <span className="text-sm text-ink-muted">
              {label('Câu', 'Sentence')} {index + 1}/{order.length}
            </span>
          </div>
          <ProgressBar
            value={index + (result && understood !== null ? 1 : 0)}
            max={order.length}
            aria-label={label('Tiến độ luyện dịch', 'Translation progress')}
          />
        </header>
        <div className="flex items-start justify-between gap-3 bg-accent/25 px-4 py-4">
          <p
            lang={toEnglish ? 'vi' : 'en'}
            className="m-0 self-center text-prompt font-semibold break-words"
          >
            {toEnglish ? (
              example.vietnamese
            ) : (
              <PatternExampleHighlight
                text={example.english}
                formula={content.takeaway || content.title}
              />
            )}
          </p>
          {!toEnglish && (
            <SpeakButton
              text={example.english}
              audio={example.audio}
              kind="EXAMPLE"
              iconOnly
              size="sm"
              label={label('Nghe câu tiếng Anh', 'Play English sentence')}
            />
          )}
        </div>
        {toEnglish && (
          <p className="m-0 rounded-control border border-line bg-surface-muted p-3 text-caption text-ink-muted">
            {label('Khung công thức: ', 'Formula: ')}
            {content.takeaway || content.title}
          </p>
        )}
        <form
          key={index}
          className="study-question-enter grid gap-3"
          aria-busy={grading}
          onSubmit={event => {
            event.preventDefault();
            if (result) next();
            else void check();
          }}
        >
          <label htmlFor={id} className="text-sm font-semibold">
            {label('Bản dịch của bạn', 'Your translation')}
          </label>
          <div
            data-feedback={grade?.verdict}
            className="grammar-answer-frame relative overflow-hidden rounded-control border border-edge bg-surface focus-within:outline-2 focus-within:outline-link"
          >
            <textarea
              data-learning-input
              ref={input}
              id={id}
              aria-hidden={result === 'compare'}
              tabIndex={result === 'compare' ? -1 : 0}
              aria-describedby={hintOpen && !result ? id + '-hint' : undefined}
              lang={toEnglish ? 'en' : 'vi'}
              rows={2}
              maxLength={2000}
              value={draft}
              readOnly={!!result || grading}
              placeholder={
                toEnglish
                  ? label('Viết câu tiếng Anh của bạn…', 'Write your English sentence…')
                  : label('Viết theo cách bạn hiểu…', 'Write the meaning in Vietnamese…')
              }
              className="block w-full resize-y border-0 bg-transparent px-4 py-3 text-learning outline-none"
              onChange={event => setDraft(event.target.value)}
              onKeyDown={event => {
                if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing)
                  return;
                event.preventDefault();
                if (result) next();
                else check();
              }}
            />
            <p
              id={id + '-hint'}
              aria-hidden={!hintOpen || !!result}
              lang="vi"
              className={`m-0 mx-4 mb-3 border-t border-line/40 pt-2 text-ui leading-relaxed text-ink-muted transition-opacity duration-200 motion-reduce:transition-none ${hintOpen && !result ? 'opacity-80' : 'invisible opacity-0'}`}
            >
              {toEnglish
                ? example.hint ||
                  label('Chưa có gợi ý từ khóa cho câu này.', 'No keyword hint for this sentence.')
                : example.vietnamese}
            </p>
            {grading && (
              <div
                className="grammar-answer-compare absolute inset-0 grid place-items-center bg-surface/95 px-4 text-ui text-ink-muted"
                role="status"
                aria-live="polite"
              >
                <InkGrading en={preferences.language === 'en'} />
              </div>
            )}
            {result === 'compare' && (
              <div
                className="grammar-answer-compare absolute inset-0 overflow-y-auto bg-surface px-4 py-3"
                role="region"
                aria-label={label('Đối chiếu bản dịch', 'Compare translations')}
                aria-live="polite"
              >
                <p className="m-0 flex items-center gap-2 text-caption text-ink-muted">
                  {(grade?.verdict === 'incorrect' || grade?.verdict === 'partial') && (
                    <RotateCcw size={16} className="shrink-0 text-warning" aria-hidden="true" />
                  )}
                  {grade?.source === 'ai'
                    ? label('Góp ý cho bản dịch', 'Translation feedback')
                    : label('Đối chiếu bản dịch', 'Compare your translation')}
                </p>
                {grade?.verdict === 'partial' && (
                  <strong className="mb-2 block text-ui text-ink">
                    {label(
                      'Gần chuẩn rồi — chỉ lệch một chút!',
                      'Nearly there — just a small adjustment!'
                    )}
                  </strong>
                )}
                {grade?.feedback && <p className="mb-2 mt-1 text-ui">{grade.feedback}</p>}
                <p lang={toEnglish ? 'en' : 'vi'} className="mb-3 mt-1 text-learning">
                  {grade?.referenceTranslation ||
                    (toEnglish ? example.english : example.vietnamese)}
                </p>
                {(!grade || grade.verdict === 'unavailable') && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="xs"
                      pressed={understood === true}
                      onClick={() => setUnderstood(true)}
                    >
                      {label('Tôi dịch đúng ý', 'Mine has the same meaning')}
                    </Button>
                    <Button
                      size="xs"
                      variant="ghost"
                      pressed={understood === false}
                      onClick={() => setUnderstood(false)}
                    >
                      {label('Tôi cần ôn thêm', 'I need more practice')}
                    </Button>
                  </div>
                )}
              </div>
            )}
            {result === 'match' && (
              <div
                className="grammar-answer-celebration absolute inset-0 grid place-items-center pointer-events-none"
                role="status"
                aria-live="polite"
              >
                <div aria-hidden="true" className="absolute inset-0 grid place-items-center">
                  {Array.from({ length: 12 }, (_, ray) => (
                    <span
                      key={ray}
                      className="absolute"
                      style={{ transform: 'rotate(' + ray * 30 + 'deg)' }}
                    >
                      <i
                        className="grammar-answer-spark block size-1.5 rounded-full"
                        style={{
                          background: [
                            'var(--app-action)',
                            'var(--app-warning)',
                            'var(--app-success)',
                          ][ray % 3],
                        }}
                      />
                    </span>
                  ))}
                </div>
                <strong className="relative rounded-control border-2 border-edge bg-surface px-4 py-2 text-section text-success shadow-card dark:border-edge/85">
                  {label('Đúng rồi!', 'Correct!')}
                </strong>
              </div>
            )}
          </div>

          {!result && example.exerciseId && (
            <label className="flex items-center gap-2 text-caption text-ink-muted">
              <input
                type="checkbox"
                checked={useAi}
                disabled={grading}
                onChange={e => setUseAi(e.target.checked)}
              />
              {label(
                'Nhờ AI khi khác đáp án · tối đa 1 lượt. Bỏ chọn để tự đối chiếu.',
                'Ask AI when answers differ · up to 1 turn. Uncheck to compare locally.'
              )}
            </label>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {result ? (
              <Button
                variant={grade?.verdict === 'partial' ? 'primary' : 'ghost'}
                size="sm"
                onClick={revise}
              >
                {grade?.verdict === 'partial'
                  ? label('Chỉnh lại cho chuẩn 100%', 'Refine it to 100%')
                  : label('Viết lại', 'Try again')}
              </Button>
            ) : (
              <button
                type="button"
                disabled={grading}
                aria-expanded={hintOpen}
                aria-controls={id + '-hint'}
                className="inline-flex cursor-pointer items-center gap-2 py-2 text-sm text-ink-muted hover:text-link"
                onClick={() => setHintOpen(!hintOpen)}
              >
                <Lightbulb size={15} aria-hidden="true" />
                {hintOpen ? label('Ẩn gợi ý', 'Hide hint') : label('Gợi ý', 'Hint')}
              </button>
            )}
            <Button
              type="submit"
              variant={grade?.verdict === 'partial' ? 'secondary' : 'primary'}
              size="sm"
              className="min-w-32"
              busy={grading}
              disabled={grading || (result ? understood === null : !draft.trim())}
            >
              {result
                ? index + 1 === order.length
                  ? label('Hoàn thành', 'Finish')
                  : label('Câu tiếp', 'Next sentence')
                : grading
                  ? label('Đang chấm…', 'Checking…')
                  : label('Kiểm tra', 'Check translation')}
              {result && <ChevronRight size={16} />}
            </Button>
          </div>
        </form>
      </div>
    </Card>
  );
}
