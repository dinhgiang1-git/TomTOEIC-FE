'use client';
import { ArrowLeft, ArrowRight, Check, Clock3, Flag, Layers } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  loadBossQuiz,
  checkBossQuiz,
  reviewId,
  type Review,
  type BossQuiz,
  type BossAnswer,
  type BossResult,
  type Diagnosis,
} from '../lib/grammar-studio-api';
import { recordLessonBoss } from '../lib/grammar-progress';
import type { GrammarPattern } from '../lib/grammar-patterns';
import { useGrammarResource } from './use-grammar-resource';
import {
  GrammarQuestionInput,
  emptyQuestionDraft,
  type GrammarQuestionDraft,
} from './grammar-mixed-round';
import { usePreferences } from './preferences-provider';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { ProgressBar } from './ui/progress-bar';
import { ApiFeedback } from './api-feedback';
import { shuffledWithSeed } from '../lib/distractor-engine';
import { trapLabel } from '../lib/review-traps';

type Props = {
  lessonId: string;
  storageId: string;
  patterns: GrammarPattern[];
  signed?: boolean;
  initial?: Review;
  onClose: () => void;
  onReview: (index: number, item: Diagnosis) => void;
  onNext?: () => void;
  onChecked?: () => void;
  lessonNames?: Record<string, string>;
};
function clock(ms: number) {
  return Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0');
}
function Timer({ start }: { start: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return <span className="tabular-nums">{clock(Math.max(0, now - start))}</span>;
}
export function GrammarBossQuiz({
  lessonId,
  storageId,
  patterns,
  onClose,
  onReview,
  onNext,
  onChecked,
  signed = false,
  initial = { mode: 'full' },
  lessonNames,
}: Props) {
  const en = usePreferences().preferences.language === 'en';
  const t = (vi: string, english: string) => (en ? english : vi);
  const names = {
    mcq: t('Trắc nghiệm', 'Multiple choice'),
    cloze: t('Điền khuyết', 'Fill the gap'),
    tiles: t('Ghép câu', 'Sentence order'),
    error_spot: t('Săn lỗi sai', 'Find the error'),
  };
  const [session, setSession] = useState(() => ({ review: initial, attemptSeed: reviewId() }));
  const { review } = session,
    book = 'count' in review,
    drill = review.mode === 'drill';
  const resource = useGrammarResource<BossQuiz>(
    JSON.stringify({ id: lessonId, signed, ...session }),
    loadBossQuiz,
    false
  );
  const quiz = resource.data;
  const [index, setIndex] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, GrammarQuestionDraft>>({});
  const [result, setResult] = useState<BossResult>();
  const [wrong, setWrong] = useState(false),
    [timer, setTimer] = useState(true);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(false),
    [saveFailed, setSaveFailed] = useState(false);
  const request = useRef<AbortController | null>(null);
  const receipt = useRef<{ requestId: string; durationMs: number; reviewSessionId: string } | null>(
    null
  );
  const [start, setStart] = useState(Date.now);
  useEffect(() => {
    if (quiz) setStart(Date.now());
  }, [quiz]);
  useEffect(() => () => request.current?.abort(), []);
  const item = quiz?.items[index];
  const draft = item ? (drafts[item.id] ?? emptyQuestionDraft()) : emptyQuestionDraft();
  const touched = Object.values(drafts).some(
    d => d.answer || d.tileIds.length || d.bounds[1] || d.selectedIndex !== undefined
  );
  const expected = drill ? review.patternIds.length : patterns.length;
  const per = review.mode === 'quick' ? 1 : 2;
  const playable =
    quiz?.available &&
    quiz.items.length > 0 &&
    (book
      ? quiz.items.length <= review.count
      : quiz.coverage.patternCount === expected &&
        quiz.coverage.coveredPatternCount === expected &&
        quiz.coverage.itemsPerPattern === per &&
        !quiz.coverage.missingPatternIds.length &&
        quiz.items.length === expected * per);
  function answered(i: BossQuiz['items'][number]) {
    const d = drafts[i.id];
    return (
      !!d &&
      (i.kind === 'tiles'
        ? !!d.tileIds.length
        : i.kind === 'cloze'
          ? !!d.answer.trim()
          : d.selectedIndex !== undefined && (i.kind !== 'error_spot' || d.bounds[1] > d.bounds[0]))
    );
  }
  function change(d: GrammarQuestionDraft) {
    if (item && !request.current && !receipt.current) setDrafts(old => ({ ...old, [item.id]: d }));
  }
  function confirmExit() {
    return (
      result ||
      !touched ||
      window.confirm(t('Thoát và bỏ câu trả lời chưa nộp?', 'Discard your unsubmitted answers?'))
    );
  }
  function restart(next: Review) {
    if (request.current || !confirmExit()) return;
    setSession({ review: next, attemptSeed: reviewId() });
    setDrafts({});
    setIndex(0);
    setResult(undefined);
    setError(false);
    setSaveFailed(false);
    receipt.current = null;
  }
  useEffect(() => {
    if (!item || !playable || result || busy || error) return;
    function key(e: KeyboardEvent) {
      if (
        !item ||
        !quiz ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.isComposing ||
        e.defaultPrevented ||
        e.repeat
      )
        return;
      const el = e.target as HTMLElement;
      if (el?.closest?.('button') && !el.closest('[data-question]') && e.key === 'Enter') return;
      if (
        el?.closest?.('dialog,[role=dialog],[contenteditable=true],select,a') ||
        (el?.matches?.('input,textarea') &&
          !(item.kind === 'cloze' && e.key === 'Enter' && !e.shiftKey && el.closest('[data-boss]')))
      )
        return;
      if (item.kind === 'mcq' && /^[1-4a-d]$/i.test(e.key)) {
        const pos = '1234abcd'.indexOf(e.key.toLowerCase()) % 4;
        e.preventDefault();
        change({
          ...draft,
          selectedIndex: shuffledWithSeed(
            item.question.options,
            item.question.id + ':' + item.question.revision + ':studio'
          )[pos].index,
        });
      } else if (item.kind === 'tiles' && e.key === 'Backspace') {
        e.preventDefault();
        change({ ...draft, tileIds: draft.tileIds.slice(0, -1) });
      } else if (
        e.key === 'Enter' &&
        answered(item) &&
        index < quiz.items.length - 1 &&
        (!el?.closest?.('button') || el.closest('[data-question]'))
      ) {
        e.preventDefault();
        setIndex(index + 1);
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  async function submit() {
    if (!quiz || !playable || request.current || !quiz.items.every(answered)) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError(false);
    receipt.current ??= {
      requestId: reviewId(),
      reviewSessionId: quiz.reviewSessionId,
      durationMs: Math.min(7200000, Math.max(0, Date.now() - start)),
    };
    try {
      const answers: BossAnswer[] = quiz.items.map(i => {
        const d = drafts[i.id];
        const id = i.id;
        switch (i.kind) {
          case 'mcq':
            return { id, selectedIndex: d.selectedIndex };
          case 'error_spot':
            return {
              id,
              selectedIndex: d.selectedIndex,
              errorTokenStart: d.bounds[0],
              errorTokenEnd: d.bounds[1],
            };
          case 'cloze':
            return { id, answer: d.answer.trim() };
          case 'tiles':
            return {
              id,
              answer: d.tileIds.map(k => i.question.tokens.find(v => v.id === k)!.text).join(' '),
            };
        }
      });
      const r = await checkBossQuiz(
        lessonId,
        quiz.version,
        answers,
        controller.signal,
        receipt.current,
        book,
        signed
      );
      if (controller.signal.aborted) return;
      if (
        r.crownAwarded !== (review.mode === 'full' && r.passed) ||
        r.items.some((d, i) => d.kind !== quiz.items[i].kind) ||
        (!book &&
          (r.byPattern.length !== expected ||
            r.byPattern.some(
              p =>
                p.total !== per ||
                !(drill
                  ? review.patternIds.includes(p.patternId)
                  : patterns.some(x => x.apiId === p.patternId))
            )))
      )
        throw Error('Invalid coverage');
      setResult(r);
      setWrong(r.correct < r.total);
      if (!signed && r.crownAwarded) setSaveFailed(!recordLessonBoss(storageId, r));
      onChecked?.();
    } catch {
      if (!controller.signal.aborted) setError(true);
    } finally {
      if (!controller.signal.aborted) {
        request.current = null;
        setBusy(false);
      }
    }
  }
  useEffect(() => {
    if (!touched || result) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [touched, result]);
  const exit = (
    <Button
      size="sm"
      disabled={busy}
      onClick={() => {
        if (confirmExit()) onClose();
      }}
    >
      {t('Thoát', 'Exit')}
    </Button>
  );
  const modes = !book && !drill && patterns.length >= 10 && (
    <div className="flex flex-wrap gap-2">
      {(['full', 'quick'] as const).map(mode => (
        <Button
          key={mode}
          size="sm"
          pressed={mode === review.mode}
          disabled={busy}
          onClick={() => {
            if (mode !== review.mode) restart({ mode });
          }}
        >
          {mode === 'full'
            ? t('Đầy đủ · có con dấu', 'Full · crown eligible')
            : t('Ôn nhanh · không cấp dấu', 'Quick · no crown')}
        </Button>
      ))}
    </div>
  );
  if (!quiz)
    return (
      <div className="grid justify-items-start gap-3">
        {exit}
        <ApiFeedback error={resource.error} retry={resource.retry} />
      </div>
    );
  if (!playable || !item)
    return (
      <Card className="grid justify-items-start gap-3">
        {modes}
        <h2>{t('Tổng ôn đang được chuẩn bị', 'Review unavailable')}</h2>
        {t('Chưa đủ câu cho lựa chọn này.', 'Not enough questions for this selection.')}
        {exit}
      </Card>
    );
  if (result) {
    const weak = result.byPattern.filter(p => p.correct < p.total),
      strong = result.byPattern.filter(p => p.correct === p.total);
    function patternRow(p: BossResult['byPattern'][number]) {
      const row = result!.items.find(i => i.patternId === p.patternId)!;
      return (
        <div
          key={p.patternId}
          className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-2"
        >
          <span>
            {row.patternName} · {p.correct}/{p.total}
          </span>
          <Button
            size="xs"
            onClick={() =>
              onReview(
                patterns.findIndex(v => v.apiId === p.patternId),
                row
              )
            }
          >
            {t('Ôn mẫu này', 'Review pattern')}
          </Button>
        </div>
      );
    }
    return (
      <Card className="grid min-w-0 gap-4 [overflow-wrap:anywhere]">
        <div className="flex flex-wrap items-center gap-4">
          <strong className="rounded-full border-2 border-edge bg-action/15 p-4 text-section">
            {Math.round((result.correct * 100) / result.total)}%
          </strong>
          <div>
            <h2 className="m-0 text-section">
              {result.crownAwarded
                ? t('♛ Đã vượt tổng ôn', '♛ Lesson cleared')
                : t('Kết quả tổng ôn', 'Review results')}
            </h2>
            {result.correct}/{result.total} · {clock(receipt.current!.durationMs)}
            {result.pointsAwarded > 0 && ' · +' + result.pointsAwarded + ' XP'}
          </div>
        </div>
        {saveFailed && (
          <p role="alert">
            {t('Chưa lưu được dấu trên trình duyệt.', 'Local stamp could not be saved.')}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {!book && weak.length > 0 && (
            <Button
              variant="primary"
              onClick={() => restart({ mode: 'drill', patternIds: weak.map(p => p.patternId) })}
            >
              {t(
                'Luyện ngay ' + weak.length + ' mẫu yếu',
                'Drill ' + weak.length + ' weak patterns'
              )}
            </Button>
          )}
          <Button onClick={() => restart(review)}>{t('Làm lượt mới', 'New attempt')}</Button>
          {drill && (
            <Button onClick={() => restart({ mode: 'full' })}>
              {t('Ôn cả bài', 'Full review')}
            </Button>
          )}
          {result.crownAwarded && onNext && (
            <Button onClick={onNext}>{t('Sang bài tiếp theo', 'Next lesson')}</Button>
          )}
          <Button onClick={onClose}>
            {book ? t('Về sách', 'Back to book') : t('Về bài học', 'Back to lesson')}
          </Button>
        </div>
        {book && (
          <div>
            <h3>{t('Theo bài học', 'By lesson')}</h3>
            {result.byLesson.map(l => (
              <div key={l.lessonId}>
                {lessonNames?.[l.lessonId] ??
                  result.items.find(i => i.lessonId === l.lessonId)?.lessonSlug}{' '}
                · {l.correct}/{l.total}
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {result.byTrap.map(g => (
            <span key={g.trap} className="rounded-control bg-action/10 px-3 py-1 text-ui">
              {trapLabel(g.trap, en)} · {g.correct}/{g.total}
            </span>
          ))}
        </div>
        {weak.length > 0 && (
          <div>
            <h3>{t('Cần ôn lại', 'Needs review')}</h3>
            {weak.map(patternRow)}
          </div>
        )}
        {!!strong.length && (
          <details>
            <summary className="cursor-pointer font-bold">
              {t('Đã vững', 'Solid')} ({strong.length})
            </summary>
            {strong.map(patternRow)}
          </details>
        )}
        <div className="flex flex-wrap gap-2">
          <Button pressed={!wrong} onClick={() => setWrong(false)}>
            {t('Tất cả', 'All')} ({result.total})
          </Button>
          <Button pressed={wrong} onClick={() => setWrong(true)}>
            {t('Chỉ câu sai', 'Incorrect')} ({result.total - result.correct})
          </Button>
        </div>
        {result.items.map((d, i) =>
          wrong && d.correct ? null : (
            <article className="grid gap-2 rounded-control border border-line p-4" key={d.id}>
              <strong>
                {i + 1}. {names[d.kind]} · {d.patternName} ·{' '}
                {d.correct ? t('Đúng', 'Correct') : t('Sai', 'Incorrect')}
              </strong>
              <div lang="en" className="text-learning">
                {d.referenceSentence}
              </div>
              {!d.correct && <del className="text-danger">{d.userAnswerDisplay}</del>}
              <strong className="text-success">{d.correctAnswerDisplay}</strong>
              <div className="rounded-control bg-action/10 p-3">
                <b>{trapLabel(d.trap, en)}</b>
                <div lang="vi">{d.explanationVi}</div>
              </div>
            </article>
          )
        )}
      </Card>
    );
  }
  const answeredCount = quiz.items.filter(answered).length;
  const remaining = quiz.items.length - answeredCount;
  return (
    <Card padding="none" className="mx-auto grid w-full max-w-6xl gap-0 overflow-hidden">
      <header className="grid gap-3 border-b border-line px-4 py-4 sm:px-6">
        {modes}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="m-0 text-xl font-bold">
              {book
                ? t('Tổng ôn toàn cuốn', 'Book review')
                : drill
                  ? t('Củng cố mẫu yếu', 'Weak patterns')
                  : t('Tổng ôn trộn mẫu', 'Lesson review')}
            </h2>
            <p className="m-0 mt-1 text-caption text-ink-muted">
              {t('Đã trả lời', 'Answered')} {answeredCount}/{quiz.items.length}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="xs"
              variant="ghost"
              pressed={timer}
              aria-label={t('Đồng hồ', 'Timer')}
              onClick={() => setTimer(!timer)}
            >
              <Clock3 size={15} aria-hidden="true" />
              {timer ? <Timer start={start} /> : t('Hiện giờ', 'Show timer')}
            </Button>
            {exit}
          </div>
        </div>
        <ProgressBar
          value={answeredCount}
          max={quiz.items.length}
          aria-label={t('Số câu đã trả lời', 'Answered')}
        />
      </header>
      <div className="grid min-w-0 lg:grid-cols-[minmax(0,1fr)_13rem]">
        <div className="grid min-w-0 content-start gap-5 p-4 sm:p-6">
          <div className="flex flex-wrap items-center gap-2 text-caption">
            <span className="rounded-full bg-link/10 px-2.5 py-1 font-bold text-link">
              {names[item.kind]}
            </span>
            <strong className="text-ink-muted">
              {t('Câu', 'Question')} {index + 1}/{quiz.items.length}
            </strong>
          </div>
          <div data-question="" data-boss="" data-dict-ignore="" className="min-w-0">
            <GrammarQuestionInput
              key={item.id}
              kind={item.kind}
              question={item.question}
              draft={draft}
              onChange={change}
              disabled={busy || error}
              en={en}
              review
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
            <Button variant="ghost" disabled={busy || !index} onClick={() => setIndex(index - 1)}>
              <ArrowLeft size={15} aria-hidden="true" />
              {t('Câu trước', 'Previous')}
            </Button>
            <div className="flex items-center gap-2">
              {index < quiz.items.length - 1 ? (
                <>
                  {!answered(item) && (
                    <Button variant="ghost" disabled={busy} onClick={() => setIndex(index + 1)}>
                      {t('Để sau', 'Skip for now')}
                    </Button>
                  )}
                  <Button
                    variant="primary"
                    disabled={busy || !answered(item)}
                    onClick={() => setIndex(index + 1)}
                  >
                    {t('Câu tiếp', 'Next')}
                    <ArrowRight size={15} aria-hidden="true" />
                  </Button>
                </>
              ) : remaining > 0 ? (
                <Button
                  variant="primary"
                  disabled={busy}
                  onClick={() => setIndex(quiz.items.findIndex(q => !answered(q)))}
                >
                  {t('Tới câu chưa trả lời', 'Go to unanswered')}
                </Button>
              ) : (
                <Button variant="primary" busy={busy} disabled={busy} onClick={() => void submit()}>
                  {t('Nộp bài', 'Submit')}
                </Button>
              )}
            </div>
          </div>
          {error && (
            <div role="alert">
              {t(
                'Chưa nhận được kết quả. Đáp án vẫn được giữ.',
                'No result yet. Answers are preserved.'
              )}{' '}
              <Button onClick={() => void submit()}>{t('Thử lại', 'Retry')}</Button>{' '}
              <Button onClick={() => restart(review)}>{t('Tải lượt mới', 'Reload quiz')}</Button>
            </div>
          )}
        </div>
        <aside className="grid content-start gap-4 border-t border-line bg-surface-muted/25 p-4 sm:p-5 lg:border-l lg:border-t-0">
          <h3 className="m-0 flex items-center gap-2 text-ui font-bold">
            <Layers size={16} className="text-link" />
            {t('Các câu trong lượt ôn', 'Review questions')}
          </h3>
          <nav className="grid grid-cols-5 gap-2" aria-label={t('Chọn câu', 'Questions')}>
            {quiz.items.map((question, position) => (
              <button
                key={question.id}
                type="button"
                disabled={busy}
                aria-current={position === index ? 'step' : undefined}
                aria-label={
                  t('Câu ', 'Question ') +
                  (position + 1) +
                  (answered(question) ? t(', đã trả lời', ', answered') : '')
                }
                onClick={() => setIndex(position)}
                className={
                  'relative grid min-h-9 cursor-pointer place-items-center rounded-lg border text-ui font-bold transition-colors disabled:cursor-wait ' +
                  (position === index
                    ? 'border-link bg-link text-surface shadow-[1px_2px_0_var(--nh-shadow-color)]'
                    : answered(question)
                      ? 'border-link/30 bg-link/10 text-link hover:border-link'
                      : 'border-edge/20 bg-surface text-ink-muted hover:border-link')
                }
              >
                {position + 1}
                {answered(question) && (
                  <Check size={9} className="absolute right-0.5 top-0.5" aria-hidden="true" />
                )}
              </button>
            ))}
          </nav>
          <div className="grid gap-2 text-caption text-ink-muted">
            <span className="flex items-center gap-2">
              <Check size={14} className="text-link" />
              {answeredCount} {t('câu đã trả lời', 'answered')}
            </span>
            <span className="flex items-center gap-2">
              <Flag size={14} />
              {remaining} {t('câu còn lại', 'remaining')}
            </span>
          </div>
          <p className="m-0 border-t border-line pt-3 text-caption leading-relaxed text-ink-muted">
            {t(
              'Bạn có thể chọn lại từng câu để sửa trước khi nộp.',
              'You can revisit any question and edit your answer before submitting.'
            )}
          </p>
        </aside>
      </div>
    </Card>
  );
}
