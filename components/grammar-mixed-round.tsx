'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Lightbulb, RotateCcw, Undo2, X } from 'lucide-react';
import { checkGrammarMcq, type GrammarMcq } from '../lib/grammar-mcq-api';
import {
  checkGrammarCloze,
  checkGrammarError,
  type GrammarCloze,
  type GrammarErrorSpot,
} from '../lib/grammar-studio-api';
import { gradeGrammarTranslation } from '../lib/grammar-api';
import { chunkSentence, tileCoach } from '../lib/grammar-round-plan';
import { sentenceTokens, sentenceDistractors, matchesTileSequence } from '../lib/grammar-studio';
import { shuffledWithSeed } from '../lib/distractor-engine';
import type { GrammarExample } from '../lib/grammar-learning';
import type { PracticeProgress, PracticeResult } from '../lib/grammar-progress';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { AnswerSuccessBurst } from './study/answer-success-burst';
import { RoundCelebration } from './study/round-celebration';
import { useAnswerFeedback } from './study/use-answer-feedback';

export type GrammarRoundItem =
  | { id: string; kind: 'mcq'; question: GrammarMcq }
  | { id: string; kind: 'cloze'; question: GrammarCloze }
  | { id: string; kind: 'error_spot'; question: GrammarErrorSpot }
  | { id: string; kind: 'tiles' | 'vi_en' | 'en_vi'; question: GrammarExample };

export type GrammarQuestionDraft = {
  answer: string;
  selectedIndex?: number;
  bounds: [number, number];
  tileIds: string[];
};
export const emptyQuestionDraft = (): GrammarQuestionDraft => ({
  answer: '',
  bounds: [0, 0],
  tileIds: [],
});

export function GrammarQuestionInput({
  kind,
  question,
  draft,
  onChange,
  disabled,
  en,
  review = false,
}: {
  kind: 'mcq' | 'cloze' | 'error_spot' | 'tiles' | 'vi_en' | 'en_vi';
  question: unknown;
  draft: GrammarQuestionDraft;
  onChange: (d: GrammarQuestionDraft) => void;
  disabled: boolean;
  en: boolean;
  review?: boolean;
}) {
  const q = question as GrammarMcq &
    GrammarErrorSpot &
    GrammarCloze & {
      promptVi: string;
      mismatch?: number;
      extra?: boolean;
      tokens: { id: string; text: string }[];
      hint?: string;
    };
  const [anchor, setAnchor] = useState<number>();
  const options = useMemo(
    () => (kind === 'mcq' ? shuffledWithSeed(q.options, `${q.id}:${q.revision}:studio`) : []),
    [kind, q.id, q.revision]
  );

  if (kind === 'mcq') {
    const selectedText =
      draft.selectedIndex === undefined
        ? '______'
        : q.options.find(o => o.index === draft.selectedIndex)?.text;
    return (
      <div className="grid gap-4">
        <div className="book-grid-paper [--book-grid-line:color-mix(in_srgb,var(--app-ink)_4.5%,transparent)] rounded-control border border-edge/15 bg-paper/90 px-4 py-4 sm:px-5">
          <p lang="en" className="m-0 text-prompt font-semibold leading-snug text-ink">
            {q.before}
            <span className="mx-1 inline-block min-w-14 rounded bg-accent/70 px-2 py-0.5 text-center text-link border-b-2 border-link">
              {selectedText}
            </span>
            {q.after}
          </p>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {options.map((o, idx) => (
            <Button
              key={o.index}
              disabled={disabled}
              pressed={draft.selectedIndex === o.index}
              className="justify-start text-start"
              onClick={() => onChange({ ...draft, selectedIndex: o.index })}
            >
              <span className="grid size-6 shrink-0 place-items-center rounded border border-current/25 text-xs font-bold">
                {String.fromCharCode(65 + idx)}
              </span>
              <span lang="en">{o.text}</span>
            </Button>
          ))}
        </div>
      </div>
    );
  }

  if (kind === 'cloze' || kind === 'vi_en' || kind === 'en_vi') {
    return (
      <div className="grid gap-3.5">
        <div className="book-grid-paper [--book-grid-line:color-mix(in_srgb,var(--app-ink)_4.5%,transparent)] rounded-control border border-edge/15 bg-paper/90 px-4 py-4 sm:px-5">
          <p
            lang={kind === 'vi_en' ? 'vi' : 'en'}
            className="m-0 text-prompt font-semibold leading-snug text-ink"
          >
            {kind === 'vi_en' || kind === 'en_vi' ? (
              q.promptVi
            ) : (
              <>
                {q.before}
                <span className="mx-1 inline-block min-w-16 rounded bg-accent/70 px-2 py-0.5 text-center text-link border-b-2 border-link">
                  {draft.answer.trim() || '______'}
                </span>
                {q.after}
              </>
            )}
          </p>
        </div>
        {q.hint && (
          <details className="rounded-control border border-warning/40 bg-warning/10 px-3.5 py-2">
            <summary className="flex cursor-pointer items-center gap-1.5 text-caption font-semibold text-ink">
              <Lightbulb size={14} className="text-[var(--warning-text)]" aria-hidden="true" />
              {en ? 'Keyword hint' : 'Gợi ý từ khóa'}
            </summary>
            <p className="mb-0 mt-1.5 text-ui text-ink/90">{q.hint}</p>
          </details>
        )}
        <label className="grid gap-1.5 text-caption font-semibold text-ink">
          {en ? 'Your answer' : 'Câu trả lời của bạn'}
          <textarea
            data-learning-input
            lang={kind === 'en_vi' ? 'vi' : 'en'}
            rows={2}
            maxLength={kind === 'cloze' ? 300 : 2000}
            disabled={disabled}
            value={draft.answer}
            placeholder={
              kind === 'cloze'
                ? en
                  ? 'Type the missing word or phrase…'
                  : 'Nhập từ hoặc cụm từ còn thiếu…'
                : kind === 'vi_en'
                  ? en
                    ? 'Write the English sentence…'
                    : 'Viết câu tiếng Anh tương ứng…'
                  : en
                    ? 'Write the Vietnamese meaning…'
                    : 'Viết nghĩa tiếng Việt theo cách bạn hiểu…'
            }
            onChange={e => onChange({ ...draft, answer: e.target.value })}
            className="w-full rounded-control border-2 border-edge/35 bg-surface p-3 text-learning text-ink transition-[border-color,box-shadow] duration-150 focus:border-edge focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--app-edge)_10%,transparent)] focus:outline-none focus-visible:outline-none"
          />
        </label>
      </div>
    );
  }

  if (kind === 'error_spot') {
    return (
      <div className="grid gap-4">
        <p className="m-0 text-caption text-ink-muted">
          {en
            ? 'Select the incorrect word; tap a second word to extend the span. Then choose a repair.'
            : 'Chạm vào từ sai trong câu (chạm thêm từ cuối nếu muốn chọn cả cụm), rồi chọn cách sửa bên dưới.'}
        </p>
        <div
          className="book-grid-paper [--book-grid-line:color-mix(in_srgb,var(--app-ink)_4.5%,transparent)] flex flex-wrap gap-1.5 rounded-control border border-edge/15 bg-paper/90 p-4"
          lang="en"
        >
          {(q.tokens as unknown as string[]).map((word, i) => {
            const selected = i >= draft.bounds[0] && i < draft.bounds[1];
            return (
              <button
                key={i}
                type="button"
                disabled={disabled}
                aria-pressed={selected}
                onClick={() => {
                  if (anchor === undefined) {
                    setAnchor(i);
                    onChange({ ...draft, selectedIndex: undefined, bounds: [i, i + 1] });
                  } else {
                    onChange({
                      ...draft,
                      selectedIndex: undefined,
                      bounds: [Math.min(anchor, i), Math.max(anchor, i) + 1],
                    });
                    setAnchor(undefined);
                  }
                }}
                className={`cursor-pointer rounded-control border px-2.5 py-1 text-learning font-medium transition-colors ${
                  selected
                    ? 'border-danger bg-danger/12 font-bold text-danger underline decoration-danger decoration-2 underline-offset-4'
                    : 'border-transparent bg-surface/65 text-ink hover:border-warning/60 hover:bg-warning/15'
                }`}
              >
                {word}
              </button>
            );
          })}
        </div>
        <div hidden={draft.bounds[1] <= draft.bounds[0]} className="grid gap-2">
          <span className="text-caption font-semibold text-ink-muted">
            {en ? 'Choose the fix' : 'Chọn cách sửa đúng'}
          </span>
          <div className="flex flex-wrap gap-2">
            {q.correctionOptions.map(o => (
              <Button
                key={o.index}
                size="sm"
                pressed={draft.selectedIndex === o.index}
                disabled={disabled}
                onClick={() => onChange({ ...draft, selectedIndex: o.index })}
              >
                <span lang="en">{o.text}</span>
              </Button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const bank = q.tokens as unknown as { id: string; text: string }[];
  const used = new Set(draft.tileIds);
  return (
    <div className="grid min-w-0 gap-3">
      <div className="book-grid-paper rounded-xl border border-edge/15 bg-paper px-4 py-4 [--book-grid-line:color-mix(in_srgb,var(--app-ink)_4%,transparent)] sm:px-5">
        <p className="m-0 mb-2 text-caption font-semibold text-ink-muted">
          {en ? 'Build the English sentence' : 'Ghép câu tiếng Anh theo nghĩa sau'}
        </p>
        <p className="m-0 text-xl font-semibold leading-relaxed text-ink" lang="vi">
          {q.promptVi}
        </p>
      </div>
      <div className="grid gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-ui font-semibold">{en ? 'Your sentence' : 'Câu của bạn'}</span>
          <div className="flex items-center gap-1">
            <Button
              size="xs"
              variant="ghost"
              disabled={disabled || !draft.tileIds.length}
              onClick={() => onChange({ ...draft, tileIds: draft.tileIds.slice(0, -1) })}
            >
              <Undo2 size={13} aria-hidden="true" />
              {en ? 'Undo' : 'Gỡ từ cuối'}
            </Button>
            <Button
              size="xs"
              variant="ghost"
              disabled={disabled || !draft.tileIds.length}
              onClick={() => onChange({ ...draft, tileIds: [] })}
            >
              <RotateCcw size={13} aria-hidden="true" />
              {en ? 'Clear' : 'Xóa câu'}
            </Button>
          </div>
        </div>
        <div
          role="group"
          aria-label={en ? 'Your sentence' : 'Câu của bạn'}
          className={
            'flex min-h-20 flex-wrap content-start items-start gap-2 rounded-xl border-2 p-3 transition-colors ' +
            (draft.tileIds.length
              ? 'border-link/35 bg-link/5'
              : 'border-dashed border-edge/25 bg-surface-muted/30')
          }
        >
          {draft.tileIds.length ? (
            draft.tileIds.map((id, index) => (
              <Button
                key={id}
                size="sm"
                disabled={disabled}
                className={
                  index === q.mismatch
                    ? 'border-warning bg-warning/15 text-ink underline decoration-wavy'
                    : 'border-link/30 bg-surface text-link'
                }
                aria-label={(en ? 'Remove ' : 'Bỏ từ ') + bank.find(tile => tile.id === id)?.text}
                onClick={() =>
                  onChange({ ...draft, tileIds: draft.tileIds.filter((_, i) => i !== index) })
                }
              >
                <span lang="en">{bank.find(tile => tile.id === id)?.text}</span>
                <X size={12} aria-hidden="true" />
              </Button>
            ))
          ) : (
            <span className="self-center px-1 text-ui text-ink-muted">
              {en
                ? 'Choose words below to build your sentence'
                : 'Chọn các từ bên dưới để bắt đầu ghép câu'}
            </span>
          )}
        </div>
      </div>
      <div className="grid gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-ui font-semibold">{en ? 'Word bank' : 'Các từ cho sẵn'}</span>
          {q.extra && (
            <span className="text-caption text-ink-muted">
              {en ? 'Some words are extra.' : 'Có từ không cần dùng.'}
            </span>
          )}
        </div>
        <div
          role="group"
          aria-label={en ? 'Word bank' : 'Các từ cho sẵn'}
          className="flex flex-wrap content-start gap-2 rounded-xl border border-edge/15 bg-surface-muted/40 p-3"
        >
          {bank.map(tile => (
            <Button
              key={tile.id}
              size="sm"
              disabled={disabled || used.has(tile.id)}
              className={used.has(tile.id) ? 'opacity-30 line-through' : 'bg-surface'}
              onClick={() => onChange({ ...draft, tileIds: [...draft.tileIds, tile.id] })}
            >
              <span lang="en">{tile.text}</span>
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function GrammarMixedRound({
  items: availableItems,
  active = true,
  onPracticeProgress,
  title,
  plan,
  onNextPattern,
  savedPractice,
  lastPattern,
}: {
  plan?: (round: number) => GrammarRoundItem[];
  savedPractice?: 'mastered' | PracticeResult;
  lastPattern?: boolean;
  onNextPattern?: () => boolean | void;
  items: GrammarRoundItem[];
  active?: boolean;
  onPracticeProgress?: (p: PracticeProgress) => void;
  title?: string;
}) {
  const { preferences } = usePreferences();
  const { user } = useProgress();
  const en = preferences.language === 'en';
  const round = useRef(0);
  const promptTop = useRef<HTMLHeadingElement>(null);
  const moveToPrompt = useRef(false);
  useEffect(() => {
    const heading = promptTop.current;
    if (!moveToPrompt.current || !heading) return;
    moveToPrompt.current = false;
    heading.focus({ preventScroll: true });
    const box = heading.getBoundingClientRect();
    const container = heading.closest('dialog')?.getBoundingClientRect();
    if (box.top < Math.max(64, container?.top ?? 0) || box.bottom > window.innerHeight) {
      heading.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  });
  const [reviewing, setReviewing] = useState(false);
  const [grouped, setGrouped] = useState(true);
  const [revision, setRevision] = useState(0);
  const [snapshot, setItems] = useState<GrammarRoundItem[] | null>(null);
  const items = snapshot ?? availableItems;
  function edit(value: GrammarQuestionDraft) {
    if (!snapshot) setItems(items);
    setDraft(value);
  }
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState(emptyQuestionDraft);
  const [result, setResult] = useState<{
    correct?: boolean;
    reference?: string;
    explanation?: string;
  }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const originalTotal = useRef(0);
  const [outcomes, setOutcomes] = useState<Record<string, boolean | undefined>>({});
  const [answers, setAnswers] = useState<Record<string, boolean | undefined>>({});
  const request = useRef<AbortController | null>(null);
  const locked = useRef(false);
  const feedback = useAnswerFeedback();
  const q = items[index];
  const tokens = useMemo(
    () => (q?.kind === 'tiles' ? sentenceTokens(q.question.english) : []),
    [q]
  );
  const long = tokens.filter(t => /[\p{L}\p{N}]/u.test(t)).length >= 10;
  const chunks = long && grouped;
  const expected = useMemo(() => (chunks ? chunkSentence(tokens) : tokens), [chunks, tokens]);
  const tileBank = useMemo(() => {
    if (q?.kind !== 'tiles') return [];
    const choices = chunks ? expected : [...expected, ...sentenceDistractors(tokens)];
    return shuffledWithSeed(
      choices.map((text, id) => ({ id: String(id), text })),
      q.id + ':' + round.current
    );
  }, [q, expected, chunks, tokens, items]);
  const actual = draft.tileIds.map(id => tileBank.find(t => t.id === id)?.text ?? '');
  const mismatch = actual.findIndex((token, i) => token !== expected[i]);
  const question =
    q?.kind === 'tiles'
      ? {
          promptVi: q.question.vietnamese,
          tokens: tileBank,
          extra: tileBank.length > expected.length,
          mismatch: result?.correct === false ? mismatch : -1,
        }
      : q?.kind === 'vi_en' || q?.kind === 'en_vi'
        ? {
            promptVi: q.kind === 'vi_en' ? q.question.vietnamese : q.question.english,
            hint: q.kind === 'vi_en' ? q.question.hint : undefined,
          }
        : q?.question;

  useEffect(() => () => request.current?.abort(), [user?.id]);

  function record(value: { correct?: boolean; reference?: string; explanation?: string }) {
    locked.current = true;
    if (!snapshot) setItems(items);
    setResult(value);
    if (value.correct !== undefined) feedback.play(value.correct);
    // Keep the first score separate from mastery across retries and smaller review rounds.
    const first = !(q.id in answers);
    const scores = first ? { ...answers, [q.id]: value.correct } : answers;
    if (first) setAnswers(scores);
    if (!reviewing) originalTotal.current = items.length;
    if (q.id in outcomes && (value.correct === undefined || outcomes[q.id] === value.correct))
      return;
    const next = { ...outcomes, [q.id]: value.correct };
    setOutcomes(next);
    const values = Object.values(next);
    const attempts = Object.values(scores);
    onPracticeProgress?.({
      ...(!reviewing && first && attempts.length === items.length
        ? {
            firstScore: {
              total: items.length,
              graded: attempts.filter(v => v !== undefined).length,
              correct: attempts.filter(Boolean).length,
            },
          }
        : {}),
      answered: values.length,
      graded: values.filter(v => v !== undefined).length,
      correct: values.filter(v => v === true).length,
      total: originalTotal.current,
    });
  }

  async function check() {
    if (!q || !active || locked.current) return;
    if ((q.kind === 'mcq' || q.kind === 'error_spot') && draft.selectedIndex === undefined) return;
    if (q.kind === 'error_spot' && draft.bounds[0] === draft.bounds[1]) return;
    if ((q.kind === 'cloze' || q.kind === 'vi_en' || q.kind === 'en_vi') && !draft.answer.trim())
      return;
    if (q.kind === 'tiles' && !draft.tileIds.length) return;
    locked.current = true;
    if (!snapshot) setItems(items);
    setBusy(true);
    setError(false);
    const controller = new AbortController();
    request.current = controller;
    try {
      let value: { correct?: boolean; reference?: string; explanation?: string };
      if (q.kind === 'mcq') {
        const r = await checkGrammarMcq(q.question, draft.selectedIndex!, controller.signal);
        value = {
          correct: r.correct,
          reference:
            q.question.before +
            q.question.options.find(o => o.index === r.correctIndex)?.text +
            q.question.after,
          explanation: r.explanations[draft.selectedIndex!],
        };
      } else if (q.kind === 'cloze') {
        const r = await checkGrammarCloze(q.question, draft.answer, controller.signal);
        value = { correct: r.correct, reference: r.referenceAnswer, explanation: r.explanationVi };
      } else if (q.kind === 'error_spot') {
        const r = await checkGrammarError(
          q.question,
          draft.bounds,
          draft.selectedIndex!,
          controller.signal
        );
        value = {
          correct: r.correct,
          reference: r.correctedSentence,
          explanation: r.explanationVi,
        };
      } else if (q.kind === 'tiles') {
        value = {
          correct: matchesTileSequence(actual, expected),
          reference: q.question.english,
          explanation: tileCoach(actual, expected, en),
        };
      } else {
        if (!q.question.exerciseId) throw Error('No grading source');
        const r = await gradeGrammarTranslation(
          q.question.exerciseId,
          draft.answer,
          q.kind === 'en_vi' ? 'vi' : 'en',
          controller.signal,
          Boolean(user)
        );
        if (r.verdict === 'unavailable' || r.source === 'unavailable') throw Error('Unavailable');
        value = {
          correct: r.verdict === 'correct',
          reference: r.referenceTranslation,
          explanation: r.feedback,
        };
      }
      if (!controller.signal.aborted) record(value);
    } catch {
      if (!controller.signal.aborted) {
        setError(true);
        locked.current = false;
      }
    } finally {
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
      }
    }
  }

  function restart(missed?: GrammarRoundItem[]) {
    request.current?.abort();
    request.current = null;
    setBusy(false);
    moveToPrompt.current = true;
    if (!missed) {
      round.current++;
      setOutcomes({});
    }
    setReviewing(!!missed);
    setItems(missed ?? plan?.(round.current) ?? availableItems);
    setGrouped(true);
    setRevision(r => r + 1);
    setIndex(0);
    setDraft(emptyQuestionDraft());
    setResult(undefined);
    setAnswers({});
    setError(false);
    locked.current = false;
    feedback.stop();
  }

  const retryable = result?.correct === false;

  function retryQuestion(updated: GrammarQuestionDraft = emptyQuestionDraft()) {
    if (!active || busy || !retryable) return;
    feedback.stop();
    setDraft(updated);
    if (!updated.tileIds.length) {
      moveToPrompt.current = true;
      setRevision(r => r + 1);
    }
    setResult(undefined);
    locked.current = false;
  }

  function next() {
    if (!result) return;
    feedback.stop();
    setGrouped(true);
    moveToPrompt.current = true;
    setIndex(i => i + 1);
    setDraft(emptyQuestionDraft());
    setResult(undefined);
    setError(false);
    locked.current = false;
  }

  const continueLabel = lastPattern
    ? en
      ? 'Back to patterns'
      : 'Về danh sách mẫu'
    : en
      ? 'Next pattern'
      : 'Mẫu tiếp theo';
  const restored = snapshot ? undefined : savedPractice;
  if (restored || !q) {
    if (!active) return null;
    const missed = restored ? [] : items.filter(item => outcomes[item.id] !== true);
    const attempts = Object.values(answers);
    const score = restored === 'mastered' ? undefined : restored;
    const total = restored ? (score?.total ?? 0) : items.length;
    const answered = restored ? total : attempts.length;
    const correct = restored
      ? score && score.graded === total
        ? score.correct
        : undefined
      : attempts.every(v => v !== undefined)
        ? attempts.filter(Boolean).length
        : undefined;
    return (
      <RoundCelebration
        total={total}
        answered={answered}
        correct={correct}
        completed={!!restored || (total > 0 && answered === total)}
        description={
          reviewing
            ? en
              ? 'Review does not change the original score.'
              : 'Lượt ôn giữ nguyên điểm ban đầu.'
            : undefined
        }
        actions={
          <>
            {missed.length > 0 && (
              <Button variant="primary" onClick={() => restart(missed)}>
                {missed.some(item => outcomes[item.id] === undefined)
                  ? en
                    ? 'Retry remaining questions'
                    : 'Làm lại câu chưa đạt'
                  : en
                    ? 'Review mistakes'
                    : 'Ôn câu sai'}{' '}
                ({missed.length})
              </Button>
            )}
            {onNextPattern && (
              <Button variant="primary" onClick={onNextPattern}>
                {continueLabel} <ChevronRight size={16} />
              </Button>
            )}
            {items.length > 0 && (
              <Button onClick={() => restart()}>{en ? 'New round' : 'Luyện lượt mới'}</Button>
            )}
          </>
        }
      />
    );
  }

  const kindLabel = {
    mcq: en ? 'Multiple choice' : 'Trắc nghiệm',
    tiles: en ? 'Build a sentence' : 'Ghép câu',
    cloze: en ? 'Cloze' : 'Điền khuyết',
    error_spot: en ? 'Spot the error' : 'Săn lỗi sai',
    vi_en: en ? 'Translate into English' : 'Dịch Việt → Anh',
    en_vi: en ? 'Translate into Vietnamese' : 'Dịch Anh → Việt',
  }[q.kind];

  const translation = q.kind === 'vi_en' || q.kind === 'en_vi';
  const incomplete =
    q.kind === 'tiles'
      ? !draft.tileIds.length
      : q.kind === 'mcq' || q.kind === 'error_spot'
        ? draft.selectedIndex === undefined
        : !draft.answer.trim();
  const current = index + 1;
  const summary = reviewing ? (en ? 'Review mistakes' : 'Ôn câu sai') : title;

  return (
    <Card padding="md" className="grid min-w-0 gap-3 sm:gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2
          tabIndex={-1}
          ref={promptTop}
          className="m-0 scroll-mt-20 text-section font-bold outline-none"
        >
          {kindLabel}
        </h2>
        <span className="rounded-full bg-accent/60 px-2.5 py-1 text-caption font-semibold tabular-nums text-link">
          {en ? 'Question' : 'Câu'} {current}/{items.length}
        </span>
      </div>
      <ol className="m-0 flex list-none gap-1.5 p-0" aria-label={summary}>
        {items.map((item, i) => {
          const outcome = item.id in answers ? outcomes[item.id] : undefined;
          const status =
            outcome === true
              ? en
                ? 'Correct'
                : 'Đúng'
              : outcome === false
                ? en
                  ? 'Review'
                  : 'Cần ôn'
                : i < index
                  ? en
                    ? 'Self checked'
                    : 'Tự đối chiếu'
                  : en
                    ? 'Not answered'
                    : 'Chưa trả lời';
          return (
            <li
              key={item.id}
              aria-current={i === index ? 'step' : undefined}
              title={status}
              className={
                'h-1.5 flex-1 rounded-full ' +
                (outcome === true
                  ? 'bg-success'
                  : outcome === false
                    ? 'bg-warning'
                    : i === index
                      ? 'bg-link'
                      : 'bg-edge/15')
              }
            >
              <span className="sr-only">
                {i + 1} · {status}
              </span>
            </li>
          );
        })}
      </ol>
      {reviewing && (
        <span className="text-caption font-semibold text-link">
          {summary} · {en ? 'Practice only' : 'Không đổi điểm'}
        </span>
      )}
      {long && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-caption text-ink-muted">
          <span>{en ? 'Long sentence' : 'Câu dài'}</span>
          <Button
            size="xs"
            variant="ghost"
            disabled={busy || !active || !!result || draft.tileIds.length > 0}
            onClick={() => {
              if (!snapshot) setItems(items);
              setGrouped(g => !g);
            }}
          >
            {grouped
              ? en
                ? 'Split into words'
                : 'Tách từng từ'
              : en
                ? 'Group words'
                : 'Ghép theo cụm'}
          </Button>
        </div>
      )}
      <div key={q.id + ':' + revision} className="study-question-enter relative min-w-0">
        {result?.correct && (
          <div className="pointer-events-none absolute inset-0 z-10 overflow-clip">
            <AnswerSuccessBurst />
            <span role="status" className="sr-only">
              {en ? 'Correct' : 'Chính xác'}
            </span>
          </div>
        )}
        <GrammarQuestionInput
          kind={q.kind}
          question={question}
          draft={draft}
          onChange={retryable && q.kind === 'tiles' ? retryQuestion : edit}
          disabled={busy || (!!result && !(retryable && q.kind === 'tiles')) || !active}
          en={en}
        />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-edge/15 pt-3">
        {translation && !retryable && (
          <Button
            className={result ? 'invisible' : undefined}
            disabled={busy || !active || !!result}
            onClick={() =>
              record({ reference: q.kind === 'vi_en' ? q.question.english : q.question.vietnamese })
            }
          >
            {en ? 'Compare without grading' : 'Tự đối chiếu không chấm'}
          </Button>
        )}
        {retryable && (
          <Button
            type="button"
            variant="primary"
            disabled={busy || !active}
            onClick={() => retryQuestion()}
          >
            <RotateCcw size={16} aria-hidden="true" />
            {en ? 'Try again' : 'Làm lại'}
          </Button>
        )}
        <Button
          className={translation ? 'w-56 max-w-full [--nh-press:0px]' : 'w-28 [--nh-press:0px]'}
          variant={retryable ? 'secondary' : 'primary'}
          busy={busy}
          disabled={busy || !active || (!result && incomplete)}
          onClick={result ? next : () => void check()}
        >
          {result
            ? en
              ? 'Next'
              : 'Tiếp'
            : translation
              ? en
                ? 'Check · up to 1 turn'
                : 'Kiểm tra · tối đa 1 lượt'
              : en
                ? 'Check'
                : 'Kiểm tra'}
          {result && <ChevronRight size={16} aria-hidden="true" />}
        </Button>
      </div>

      {((result && !result.correct) || error) && (
        <div aria-live="polite">
          {result && (
            <div
              role="status"
              className={`study-feedback-panel grid gap-1.5 rounded-control border px-4 py-3 ${
                retryable ? 'border-warning/55 bg-warning/12' : 'border-line bg-surface-muted/65'
              }`}
            >
              <strong className="flex items-center gap-1.5 text-ui">
                {retryable && <RotateCcw size={15} aria-hidden="true" />}
                {retryable
                  ? en
                    ? 'Compare and try again'
                    : 'Cùng đối chiếu lại nhé'
                  : en
                    ? 'Self comparison · not graded'
                    : 'Tự đối chiếu · chưa chấm điểm'}
              </strong>
              {result.reference && (
                <p
                  className="m-0 text-learning font-semibold text-ink"
                  lang={q.kind === 'en_vi' ? 'vi' : 'en'}
                >
                  {result.reference}
                </p>
              )}
              {result.explanation && (
                <p className="m-0 text-ui leading-relaxed text-ink">{result.explanation}</p>
              )}
              {retryable && q.kind === 'tiles' && (
                <p className="m-0 text-caption text-ink-muted">
                  {en
                    ? 'Tap a word to edit, or try again to start over.'
                    : 'Chạm vào từ để sửa hoặc bấm Làm lại để ghép từ đầu.'}
                </p>
              )}
            </div>
          )}
          {error && (
            <p
              role="alert"
              className="m-0 rounded-control border border-danger/35 bg-danger/10 px-4 py-3 text-ui text-danger"
            >
              {en
                ? 'Could not check. Retry; your answer has been kept.'
                : 'Chưa chấm được. Thử lại nhé, câu trả lời vẫn được giữ.'}
            </p>
          )}
          {error && (
            <Button className="mt-2" disabled={busy} onClick={() => restart()}>
              {en ? 'Start a fresh round' : 'Bắt đầu lượt mới'}
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}
