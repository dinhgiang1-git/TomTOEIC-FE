'use client';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import {
  countPlayableTranslations,
  type PracticeProgress,
  type PracticeResult,
  type GrammarPracticeMode,
} from '../lib/grammar-progress';
import {
  loadGrammarMcq,
  checkGrammarMcq,
  type GrammarMcq,
  type GrammarMcqResult,
} from '../lib/grammar-mcq-api';
import { shuffledWithSeed } from '../lib/distractor-engine';
import { ApiError } from '../lib/vocabulary-api';
import {
  loadGrammarCloze,
  loadGrammarErrors,
  type GrammarCloze,
  type GrammarErrorSpot,
} from '../lib/grammar-studio-api';
import { GrammarMixedRound, type GrammarRoundItem } from './grammar-mixed-round';
import { buildPracticeRound } from '../lib/grammar-round-plan';
import type { GrammarLearningContent } from '../lib/grammar-learning';
import { usePreferences } from './preferences-provider';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { AnswerOption } from './study/answer-option';
import { useStudyCombo } from './study/use-study-combo';
import { ComboPill } from './study/combo-pill';
import { AnswerSuccessBurst } from './study/answer-success-burst';
import { RoundCelebration } from './study/round-celebration';
import { ProgressBar } from './ui/progress-bar';
import { GrammarSentenceFeedback } from './study/grammar-sentence-feedback';
import { PatternMasteryAction, type PatternMasteryProps } from './study/pattern-mastery-action';
import {
  emptyGrammarLedger,
  recordGrammarAttempt,
  grammarTrapSummary,
  grammarMasteryEligible,
} from '../lib/grammar-feedback';
import { grammarTrapLabel } from '../lib/study-feedback-copy';
import { studyFeedbackCopy } from '../lib/study-feedback-copy';
import { ignoreStudyShortcut, isStudyTextInput, isStudyControl } from '../lib/study-keyboard';
import { PencilLine, Lightbulb, Maximize2, Minimize2 } from 'lucide-react';
import { useAnswerFeedback } from './study/use-answer-feedback';

function PracticeFrame({
  children,
  en,
  active,
}: {
  children: ReactNode;
  en: boolean;
  active: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || !focused) return;
    if (!active) {
      setFocused(false);
      return;
    }
    const oldOverflow = document.body.style.overflow;
    node.close();
    node.showModal();
    node.scrollTop = 0;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = oldOverflow;
      node.close();
      if (node.isConnected && !node.closest('[inert]')) node.show();
    };
  }, [focused, active]);
  return (
    <dialog
      open={active}
      ref={ref}
      aria-label={en ? 'Grammar practice' : 'Luyện ngữ pháp'}
      onCancel={event => {
        event.preventDefault();
        setFocused(false);
      }}
      className={
        focused
          ? 'fixed inset-0 m-auto max-h-[96dvh] w-[min(96vw,54rem)] max-w-none overflow-y-auto overscroll-contain rounded-2xl border border-edge/20 bg-surface p-3 text-ink shadow-xl backdrop:bg-black/70 backdrop:backdrop-blur-sm sm:p-5'
          : 'static m-0 w-full max-w-none border-0 bg-transparent p-0 text-ink'
      }
    >
      <div className="mx-auto grid w-full min-w-0 max-w-[56rem] gap-2">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <span className="text-caption font-semibold text-ink-muted">
            {en ? 'Guided practice' : 'Luyện tập theo mẫu'}
          </span>
          <Button size="xs" variant="ghost" onClick={() => setFocused(!focused)}>
            {focused ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            {focused ? (en ? 'Exit focus' : 'Thoát tập trung') : en ? 'Focus mode' : 'Tập trung'}
          </Button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function GrammarPracticeModes({
  savedPractice,
  recoverLegacyRound,
  onContinue,
  patternId,
  active = true,
  contentReady = true,
  emptyState,
  onPracticeAvailability,
  onPracticeProgress,
  onModeCompleted,
  completedModes,
  ...props
}: {
  savedPractice?: 'mastered' | PracticeResult;
  recoverLegacyRound?: () => void;
  onContinue?: () => void;
  patternId?: string;
  active?: boolean;
  contentReady?: boolean;
  emptyState?: ReactNode;
  onPracticeAvailability?: (available: boolean | undefined) => void;
  onPracticeProgress?: (value: PracticeProgress) => void;
  onModeCompleted?: (mode: GrammarPracticeMode) => void;
  completedModes?: GrammarPracticeMode[];
  content: GrammarLearningContent;
} & PatternMasteryProps) {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const [questions, setQuestions] = useState<GrammarMcq[]>([]),
    [cloze, setCloze] = useState<GrammarCloze[]>([]),
    [errors, setErrors] = useState<GrammarErrorSpot[]>([]);
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading'),
    [retry, setRetry] = useState(0);
  const translationCount = countPlayableTranslations(props.content),
    reverse = props.content.exercisesByDirection
      ? (props.content.exercisesByDirection['vi-en'] ?? [])
      : props.content.exercises;
  const availability = useRef(onPracticeAvailability);
  availability.current = onPracticeAvailability;
  useEffect(() => {
    if (!contentReady) return;
    let last: boolean | undefined | symbol = Symbol();
    const emit = (value: boolean | undefined) => {
      if (last !== value) {
        last = value;
        availability.current?.(value);
      }
    };
    const positive = translationCount > 0 || reverse.length > 0;
    emit(positive ? true : undefined);
    if (!patternId) {
      setQuestions([]);
      setCloze([]);
      setErrors([]);
      setStatus('loaded');
      emit(positive);
      return;
    }
    const controller = new AbortController();
    setStatus('loading');
    void Promise.allSettled([
      loadGrammarMcq(patternId, controller.signal),
      loadGrammarCloze(patternId, controller.signal),
      loadGrammarErrors(patternId, controller.signal),
    ]).then(([mcq, c, e]) => {
      if (controller.signal.aborted) return;
      const qs = mcq.status === 'fulfilled' ? mcq.value : [],
        cs = c.status === 'fulfilled' ? c.value : [],
        es = e.status === 'fulfilled' ? e.value : [];
      setQuestions(qs);
      setCloze(cs);
      setErrors(es);
      const loaded = [mcq, c, e].every(r => r.status === 'fulfilled');
      setStatus(loaded ? 'loaded' : 'error');
      emit(
        positive || qs.length > 0 || cs.length > 0 || es.length > 0
          ? true
          : loaded
            ? false
            : undefined
      );
    });
    return () => controller.abort();
  }, [patternId, retry, translationCount, reverse.length, contentReady]);
  const allMcq: GrammarRoundItem[] = questions.map(q => ({
    id: 'mcq:' + q.id,
    kind: 'mcq',
    question: q,
  }));
  const allCloze: GrammarRoundItem[] = cloze.map(q => ({
    id: 'cloze:' + q.id,
    kind: 'cloze',
    question: q,
  }));
  const allErrors: GrammarRoundItem[] = errors.map(q => ({
    id: 'error:' + q.id,
    kind: 'error_spot',
    question: q,
  }));
  const tiles: GrammarRoundItem[] = reverse.map((q, i) => ({
    id: 'tiles:' + (q.exerciseId ?? i),
    kind: 'tiles',
    question: q,
  }));
  const production: GrammarRoundItem[] = reverse.map((q, i) => ({
    id: 'vi_en:' + (q.exerciseId ?? i),
    kind: 'vi_en',
    question: q,
  }));
  const comprehension: GrammarRoundItem[] = (
    props.content.exercisesByDirection?.['en-vi'] ?? props.content.exercises
  ).map((q, i) => ({ id: 'en_vi:' + (q.exerciseId ?? i), kind: 'en_vi', question: q }));
  const plan = (round: number) =>
    buildPracticeRound(
      {
        mcq: allMcq,
        cloze: allCloze,
        error_spot: allErrors,
        tiles,
        vi_en: production,
        en_vi: comprehension,
      },
      round
    );
  const mix = plan(0);
  useEffect(() => {
    // For 1–4 questions, a partial round cannot reach the old 80% effort cap.
    if (contentReady && status === 'loaded' && mix.length > 0 && mix.length <= 4)
      recoverLegacyRound?.();
  }, [contentReady, status, mix.length, recoverLegacyRound]);
  const retryButton = (
    <Button size="sm" onClick={() => setRetry(x => x + 1)}>
      {en ? 'Reload practice' : 'Tải lại bài luyện tập'}
    </Button>
  );
  const title = en ? 'Smart Mix' : 'Lộ trình tự động';
  const report = (value: PracticeProgress) => {
    onPracticeProgress?.(value);
    if (value.total > 0 && value.answered === value.total) onModeCompleted?.('mix');
  };
  if (!mix.length && !savedPractice) {
    if (status === 'loaded' && contentReady)
      return (
        <>
          {emptyState ?? (
            <Card padding="lg">
              <p className="m-0">
                {en ? 'Practice is being added.' : 'Bài luyện tập đang được bổ sung.'}
              </p>
            </Card>
          )}
        </>
      );
    return (
      <Card padding="lg">
        <p role={status === 'error' ? 'alert' : 'status'}>
          {status === 'error'
            ? en
              ? 'Could not load practice. Retry.'
              : 'Chưa tải được bài luyện tập. Thử lại nhé.'
            : en
              ? 'Loading practice…'
              : 'Đang tải bài luyện tập…'}
        </p>
        {status === 'error' && retryButton}
      </Card>
    );
  }
  return (
    <div className="grid gap-3">
      {status === 'error' && (
        <div className="flex flex-wrap items-center gap-2 text-caption text-ink-muted">
          <span>
            {en
              ? 'Some activities could not load. Your automatic path uses the available questions.'
              : 'Một số dạng bài chưa tải được. Lộ trình tự động sử dụng các câu hiện có.'}
          </span>
          {retryButton}
        </div>
      )}
      <PracticeFrame en={en} active={active}>
        <GrammarMixedRound
          key={`${patternId}:mix`}
          items={mix}
          plan={plan}
          savedPractice={savedPractice}
          lastPattern={!props.hasNextPattern}
          onNextPattern={onContinue}
          active={active}
          onPracticeProgress={report}
          title={title}
        />
      </PracticeFrame>
    </div>
  );
}
export function ReviewedGrammarRound({
  questions,
  active = true,
  onReload,
  onPracticeProgress,
  ...mastery
}: {
  active?: boolean;
  questions: GrammarMcq[];
  onReload: () => void;
  onPracticeProgress?: (value: PracticeProgress) => void;
} & PatternMasteryProps) {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const [order, setOrder] = useState(() => questions.map(q => q.id));
  const [round, setRound] = useState(0),
    [recovering, setRecovering] = useState(false);
  const [index, setIndex] = useState(0),
    [selected, setSelected] = useState<number>();
  const [result, setResult] = useState<GrammarMcqResult>(),
    [error, setError] = useState<string>(),
    [stale, setStale] = useState(false),
    [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null),
    moving = useRef(false);
  const feedback = useAnswerFeedback(),
    combo = useStudyCombo();
  const [seed, setSeed] = useState('grammar');
  const [ledger, setLedger] = useState(emptyGrammarLedger),
    ledgerRef = useRef(emptyGrammarLedger);
  const [redemption, setRedemption] = useState(false);
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const q = questions.find(item => item.id === order[index]);
  const shuffled = useMemo(
    () =>
      questions.map(q => ({
        id: q.id,
        options: shuffledWithSeed(q.options, `${seed}:${q.id}:${q.revision}`),
      })),
    [questions, seed]
  );
  const options = shuffled.find(item => item.id === q?.id)?.options ?? [];
  const answered = Object.keys(answers).length,
    correct = Object.values(answers).filter(Boolean).length;
  const trapSummary = grammarTrapSummary(questions, ledger.first);
  const remaining = questions.filter(q => ledger.latest[q.id] === false).map(q => q.id);
  const eligible = grammarMasteryEligible(questions.length, Object.values(ledger.latest));
  useEffect(() => {
    setSeed(`${Date.now()}:${Math.random()}`);
    return () => request.current?.abort();
  }, []);
  useEffect(() => {
    moving.current = false;
  }, [index, round]);
  function next() {
    if (request.current || !result || moving.current) return;
    moving.current = true;
    feedback.stop();
    setIndex(i => i + 1);
    setSelected(undefined);
    setResult(undefined);
    setRedemption(false);
    setError(undefined);
  }
  function start(ids: string[], recover: boolean) {
    if (request.current || !ids.length) return;
    feedback.stop();
    combo.reset();
    moving.current = false;
    if (!recover) {
      ledgerRef.current = emptyGrammarLedger;
      setLedger(emptyGrammarLedger);
    }
    setOrder(ids);
    setRecovering(recover);
    setRound(n => n + 1);
    setAnswers({});
    setSeed(`${Date.now()}:${Math.random()}`);
    setIndex(0);
    setSelected(undefined);
    setResult(undefined);
    setError(undefined);
    setStale(false);
    setRedemption(false);
  }
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if (
        !active ||
        !q ||
        ignoreStudyShortcut(event) ||
        isStudyTextInput(event.target) ||
        event.repeat
      )
        return;
      if (/^[1-4]$/.test(event.key) && !result) {
        const option = options[Number(event.key) - 1];
        if (option) {
          event.preventDefault();
          void select(option.index);
        }
      } else if (
        result &&
        !isStudyControl(event.target) &&
        (event.key === 'Enter' || event.code === 'Space')
      ) {
        event.preventDefault();
        next();
      }
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  });
  async function select(option: number) {
    if (!q || request.current || result || stale || !q.options.some(o => o.index === option))
      return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError(undefined);
    setSelected(option);
    try {
      const response = await checkGrammarMcq(q, option, controller.signal);
      if (controller.signal.aborted) return;
      const update = recordGrammarAttempt(ledgerRef.current, q.id, response.correct, recovering);
      ledgerRef.current = update.ledger;
      setLedger(update.ledger);
      setRedemption(update.redemption);
      const values = Object.values(update.ledger.latest);
      onPracticeProgress?.({
        answered: values.length,
        graded: values.length,
        correct: values.filter(Boolean).length,
        total: questions.length,
      });
      setResult(response);
      setAnswers(current => ({ ...current, [q.id]: response.correct }));
      const state = combo.record(response.correct, `${round}:${q.id}`);
      if (update.redemption) feedback.playRedemption();
      else feedback.play(response.correct, state.streak);
    } catch (failure) {
      if (!controller.signal.aborted) {
        setStale(failure instanceof ApiError && failure.status === 409);
        setError(
          en
            ? 'Could not check this answer. Retry or reload the updated question.'
            : 'Chưa kiểm tra được đáp án. Thử lại hoặc tải câu hỏi mới.'
        );
      }
    } finally {
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
      }
    }
  }
  if (!q)
    return (
      <RoundCelebration
        key={round}
        total={order.length}
        answered={answered}
        correct={correct}
        completed={answered === order.length}
        bestStreak={combo.bestStreak}
        title={
          recovering
            ? en
              ? 'A fresh pass through the tricky questions'
              : 'Đã ôn lại những câu vừa vấp'
            : undefined
        }
        actions={
          <>
            <PatternMasteryAction {...mastery} eligible={eligible} en={en} />
            {remaining.length > 0 && (
              <Button variant="primary" onClick={() => start(remaining, true)}>
                {en
                  ? `Recover ${remaining.length} tricky questions`
                  : `Gỡ lại ${remaining.length} câu vừa vấp`}
              </Button>
            )}
            <Button
              onClick={() =>
                start(
                  questions.map(q => q.id),
                  false
                )
              }
            >
              {en ? 'Practise all again' : 'Luyện lại tất cả'}
            </Button>
          </>
        }
      >
        <dl className="m-0 grid w-full gap-3 text-start sm:grid-cols-2">
          <div className="rounded-control border border-warning/50 bg-warning/10 p-3">
            <dt className="font-semibold">{en ? 'Traps to revisit' : 'Bẫy cần chú ý thêm'}</dt>
            <dd className="m-0 mt-1 text-caption">
              {trapSummary.needsPractice.length
                ? trapSummary.needsPractice
                    .slice(0, 3)
                    .map(g => `${grammarTrapLabel(g.trap, en)} · ${g.wrong}`)
                    .join(' / ')
                : en
                  ? 'No missed traps in the first pass.'
                  : 'Chưa vấp bẫy nào ở lượt đầu.'}
            </dd>
          </div>
          <div className="rounded-control border border-success/50 bg-success/10 p-3">
            <dt className="font-semibold">{en ? 'Your strongest trap' : 'Bẫy né chuẩn nhất'}</dt>
            <dd className="m-0 mt-1 text-caption">
              {trapSummary.strongest[0]
                ? grammarTrapLabel(trapSummary.strongest[0].trap, en)
                : en
                  ? 'Keep practising to find your rhythm.'
                  : 'Luyện thêm để tìm nhịp của bạn nhé.'}
            </dd>
          </div>
        </dl>
        {ledger.redeemed.length > 0 && (
          <p className="m-0 text-caption text-success">
            {en
              ? `Recovered ${ledger.redeemed.length} previously missed questions.`
              : `Đã gỡ ${ledger.redeemed.length} câu từng vấp.`}
          </p>
        )}
      </RoundCelebration>
    );
  return (
    <Card
      padding="lg"
      className={`relative isolate overflow-hidden grid gap-4 ${result ? (result.correct ? 'study-answer-win' : 'study-answer-miss') : ''}`}
    >
      {result?.correct && <AnswerSuccessBurst key={`${round}:${q.id}`} streak={combo.streak} />}
      <div className="flex items-center justify-between gap-2">
        <p className="m-0 text-caption text-ink-muted">
          {recovering ? (en ? 'Recovery round · ' : 'Lượt gỡ bẫy · ') : ''}
          {index + 1}/{order.length}
        </p>
        <ComboPill combo={combo} en={en} />
      </div>
      <ProgressBar
        value={answered}
        max={order.length}
        aria-label={en ? 'Answered' : 'Đã trả lời'}
      />
      <div key={`${round}:${q.id}:${q.revision}`} className="study-question-enter grid gap-4">
        <GrammarSentenceFeedback question={q} result={result} selected={selected} />
        <div className="grid gap-3 sm:grid-cols-2" aria-busy={busy}>
          {options.map((o, displayIndex) => (
            <AnswerOption
              key={o.index}
              index={displayIndex}
              label={o.text}
              lang="en"
              disabled={busy || Boolean(result) || stale}
              correctLabel={en ? 'Correct' : 'Đúng'}
              incorrectLabel={en ? 'Incorrect' : 'Chưa đúng'}
              state={
                result
                  ? o.index === result.correctIndex
                    ? selected === o.index
                      ? 'correct'
                      : 'missed'
                    : selected === o.index
                      ? 'incorrect'
                      : undefined
                  : undefined
              }
              onSelect={() => void select(o.index)}
            />
          ))}
        </div>
      </div>
      <div className="h-[14rem] overflow-y-auto" aria-live="polite">
        {result && (
          <div role="status" className="study-feedback-panel grid gap-2">
            <strong
              className={`grammar-trap-stamp ${result.correct ? 'text-success' : 'text-warning'}`}
            >
              {result.correct ? '✓' : '⚠'}{' '}
              {result.correct
                ? en
                  ? 'Trap avoided: '
                  : 'Né bẫy: '
                : en
                  ? 'Watch this trap: '
                  : 'Dính bẫy: '}
              {grammarTrapLabel(q.trap, en)}
              {redemption && (
                <span className="ms-2 inline-block rounded-control border border-success px-2 py-0.5 text-success">
                  {en ? 'Trap recovered! ✓' : 'Đã gỡ bẫy! ✓'}
                </span>
              )}
            </strong>
            <span className="text-caption">
              {studyFeedbackCopy(result.correct, combo, order.length - index - 1, en)}
            </span>
            {!result.correct && (
              <div className="rounded-control border border-warning/50 bg-warning/10 p-3">
                <strong className="flex items-center gap-2 text-caption">
                  <PencilLine size={16} />
                  {en ? 'Why this option falls into the trap' : 'Vì sao lựa chọn của bạn dính bẫy'}
                </strong>
                <p className="mb-0 mt-1">{result.explanations[selected ?? result.correctIndex]}</p>
              </div>
            )}
            <div className="rounded-control border border-success/50 bg-success/10 p-3">
              <strong className="flex items-center gap-2 text-caption">
                <Lightbulb size={16} />
                {en ? 'The right rule' : 'Quy tắc đúng'}
              </strong>
              <p className="mb-0 mt-1">{result.explanations[result.correctIndex]}</p>
            </div>
          </div>
        )}
      </div>
      <div className="min-h-11">
        {error && (
          <div role="alert">
            <p>{error}</p>
            {stale ? (
              <Button onClick={onReload}>{en ? 'Reload question' : 'Tải câu mới'}</Button>
            ) : (
              <Button onClick={() => selected !== undefined && void select(selected)}>
                {en ? 'Retry' : 'Thử lại'}
              </Button>
            )}
          </div>
        )}
        {result && (
          <Button variant="primary" onClick={next}>
            {en ? 'Next' : 'Tiếp'}
          </Button>
        )}
      </div>
    </Card>
  );
}
