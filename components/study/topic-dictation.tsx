'use client';

import {
  Check,
  ChevronRight,
  Eye,
  Headphones,
  Keyboard,
  Lightbulb,
  PencilLine,
  Puzzle,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAttemptDuration } from './use-attempt-duration';
import { vocabularySaveErrorMessage } from '../../lib/vocabulary-save-error';
import { useProgress } from '../progress-provider';
import type { Word } from '../../lib/content';
import { ignoreStudyShortcut, isStudyControl, isStudyTextInput } from '../../lib/study-keyboard';
import { cx } from '../../lib/ui-variants';
import { normalizeAnswer } from '../../lib/vocabulary';
import { usePreferences } from '../preferences-provider';
import { SpeakButton, stopPronunciation } from '../speak-button';
import { Button } from '../ui/button';
import { SegmentedControl, segmentButtonClass } from '../ui/segmented-control';
import { StudyShell } from './study-shell';
import { useStudyCombo } from './use-study-combo';
import { ComboPill } from './combo-pill';
import { AnswerSuccessBurst } from './answer-success-burst';
import { useAnswerFeedback } from './use-answer-feedback';

const speeds = [1, 0.8, 0.5, 1.25] as const;
type Speed = (typeof speeds)[number];

const difficultyTabClass = cx(segmentButtonClass, 'whitespace-nowrap');

function normalizeSentence(value: string) {
  return normalizeAnswer(value.replace(/\p{P}/gu, ''));
}

function isHintChar(char: string) {
  return /[\p{L}\p{N}]/u.test(char);
}

function countHintChars(sentence: string) {
  let count = 0;
  for (const char of sentence) {
    if (isHintChar(char)) count += 1;
  }
  return count;
}

type GradeWord = (
  word: Word,
  mode: 'choice' | 'typing' | 'fill' | 'dictation',
  answer: string,
  localCorrect: boolean,
  durationMs?: number
) => Promise<boolean | undefined>;
export function TopicDictation({
  words,
  grade,
  onReport,
  onFinish,
  blocked,
  saveError,
  active = true,
  onBusyChange,
}: {
  onBusyChange?: (busy: boolean) => void;
  active?: boolean;
  words: Word[];
  blocked: boolean;
  saveError?: Error;
  grade: GradeWord;
  onReport: (word: Word, correct: boolean, best?: number) => void;
  onFinish: () => void;
}) {
  const { preferences } = usePreferences();
  const label = (vi: string, en: string) => (preferences.language === 'en' ? en : vi);
  const available = words.filter(word => word.example.trim());
  const [difficulty, setDifficulty] = useState<'easy' | 'hard'>('easy');
  const [position, setPosition] = useState(0);
  const combo = useStudyCombo();
  const feedback = useAnswerFeedback();
  const [results, setResults] = useState<Record<number, boolean>>({});
  const [round, setRound] = useState(0);
  const [speed, setSpeed] = useState<Speed>(1);
  const [busy, setBusy] = useState(false);
  const handleBusy = useCallback(
    (value: boolean) => {
      setBusy(value);
      onBusyChange?.(value);
    },
    [onBusyChange]
  );
  const controlsBlocked = blocked || busy;

  if (available.length === 0) {
    return (
      <p role="status">
        {label('Chưa có câu ví dụ để luyện nghe.', 'No example sentences are available yet.')}
      </p>
    );
  }

  const safePos = Math.min(position, available.length - 1);
  const word = available[safePos] ?? available[0];
  const currentResult = results[safePos];
  const last = safePos === available.length - 1;
  const answeredCount = Object.keys(results).length;
  const correctCount = Object.values(results).filter(Boolean).length;

  function restart() {
    stopPronunciation();
    setPosition(0);
    combo.reset();
    feedback.stop();
    setResults({});
    setRound(value => value + 1);
  }

  function next() {
    stopPronunciation();
    feedback.stop();
    if (last) onFinish();
    else setPosition(safePos + 1);
  }

  const toolbar = (
    <div className="vocab-study-toolbar flex min-h-[2.25rem] flex-wrap items-center gap-2">
      <SegmentedControl
        size="sm"
        activeIndex={difficulty === 'hard' ? 1 : 0}
        count={2}
        role="group"
        aria-label={label('Độ khó', 'Difficulty')}
      >
        <button
          type="button"
          aria-pressed={difficulty === 'easy'}
          disabled={controlsBlocked}
          className={cx(
            difficultyTabClass,
            difficulty === 'easy'
              ? 'text-action-ink'
              : 'text-ink/85 enabled:hover:bg-accent/55 enabled:hover:text-accent-ink'
          )}
          onClick={() => {
            if (controlsBlocked || difficulty === 'easy') return;
            setDifficulty('easy');
            restart();
          }}
        >
          <Puzzle size={15} aria-hidden="true" />
          {label('Dễ · Ghép', 'Easy · Match')}
        </button>
        <button
          type="button"
          aria-pressed={difficulty === 'hard'}
          disabled={controlsBlocked}
          className={cx(
            difficultyTabClass,
            difficulty === 'hard'
              ? 'text-action-ink'
              : 'text-ink/85 enabled:hover:bg-accent/55 enabled:hover:text-accent-ink'
          )}
          onClick={() => {
            if (controlsBlocked || difficulty === 'hard') return;
            setDifficulty('hard');
            restart();
          }}
        >
          <Keyboard size={15} aria-hidden="true" />
          {label('Khó · Gõ', 'Hard · Type')}
        </button>
      </SegmentedControl>

      {combo.streak >= 2 && <ComboPill combo={combo} en={preferences.language === 'en'} />}
      <div className="ms-auto flex items-center gap-2">
        <span
          className="inline-flex min-h-8 items-center rounded-md border border-edge/20 bg-surface/90 px-2.5 text-caption font-bold tabular-nums text-ink-muted"
          aria-live="polite"
          aria-label={label('Tiến độ câu', 'Sentence progress')}
        >
          {safePos + 1}/{available.length}
        </span>
      </div>
    </div>
  );

  return (
    <StudyShell
      label={label('Luyện nghe chép', 'Dictation practice')}
      toolbar={toolbar}
      tone={currentResult === false ? 'incorrect' : currentResult === true ? 'correct' : 'default'}
      className={cx(
        'dictation-shell',
        currentResult === true
          ? 'study-answer-win'
          : currentResult === false
            ? 'study-answer-miss'
            : undefined
      )}
      progress={(answeredCount / available.length) * 100}
    >
      {currentResult === true && (
        <AnswerSuccessBurst key={`${round}:${safePos}`} streak={combo.streak} />
      )}
      <DictationRound
        key={`${difficulty}-${safePos}-${word.id ?? word.term}-${round}`}
        word={word}
        active={active}
        onBusyChange={handleBusy}
        blocked={blocked}
        difficulty={difficulty}
        speed={speed}
        onSpeedChange={setSpeed}
        grade={grade}
        saveError={saveError}
        onCheck={correct => {
          setResults(current => ({ ...current, [safePos]: correct }));
          const state = combo.record(correct, `${round}:${safePos}`);
          feedback.play(correct, state.streak);
          onReport(word, correct, state.bestStreak);
        }}
        onNext={next}
        nextLabel={last ? label('Hoàn thành lượt', 'Finish round') : label('Tiếp', 'Next')}
      />
      <footer
        className="flex flex-wrap items-center justify-between gap-2 border-t border-edge/12 bg-surface/45 px-4 py-2.5 text-caption tabular-nums text-ink-muted dark:bg-surface/25 @[35rem]:px-6"
        aria-live="polite"
      >
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <span
            aria-hidden="true"
            className={cx(
              'h-2 w-2 rounded-full',
              correctCount > 0 ? 'bg-[var(--app-answer-correct-edge)]' : 'bg-edge/30'
            )}
          />
          {correctCount}/{answeredCount} {label('đúng', 'correct')}
        </span>
        <span className="hidden items-center gap-1.5 text-ink-muted/80 @[35rem]:inline-flex">
          <kbd className="rounded-[0.28rem] border border-edge/25 bg-surface px-1.5 py-0.5 font-mono text-[11px] font-bold leading-none text-ink">
            R
          </kbd>
          {label('nghe lại', 'replay')}
          {difficulty === 'easy' && (
            <>
              <span aria-hidden="true" className="opacity-45">
                ·
              </span>
              <kbd className="rounded-[0.28rem] border border-edge/25 bg-surface px-1.5 py-0.5 font-mono text-[11px] font-bold leading-none text-ink">
                1–9
              </kbd>
              {label('chọn từ', 'pick')}
              <span aria-hidden="true" className="opacity-45">
                ·
              </span>
              <kbd className="rounded-[0.28rem] border border-edge/25 bg-surface px-1.5 py-0.5 font-mono text-[11px] font-bold leading-none text-ink">
                ⌫
              </kbd>
              {label('hoàn tác', 'undo')}
            </>
          )}
        </span>
      </footer>
    </StudyShell>
  );
}

export function DictationRound({
  active,
  blocked = false,
  onBusyChange,
  word,
  difficulty,
  speed,
  onSpeedChange,
  onCheck,
  grade,
  saveError,
  onNext,
  nextLabel,
}: {
  active: boolean;
  blocked?: boolean;
  onBusyChange?: (busy: boolean) => void;
  word: Word;
  difficulty: 'easy' | 'hard';
  speed: Speed;
  onSpeedChange: (value: Speed) => void;
  onCheck: (correct: boolean) => void;
  grade: GradeWord;
  saveError?: Error;
  onNext: () => void;
  nextLabel: string;
}) {
  const { preferences } = usePreferences();
  const feedbackSound = useAnswerFeedback();
  const { user } = useProgress();
  const [pointsError, setPointsError] = useState(false);
  const [checking, setChecking] = useState(false);
  const checkLock = useRef(false);
  const pending = useRef<{ value: string; correct: boolean; duration?: number } | null>(null);
  const en = preferences.language === 'en';
  const label = (vi: string, english: string) => (en ? english : vi);

  const sentence = word.example.trim();
  const pieces = sentence.split(/\s+/);
  const totalHints = Math.max(1, countHintChars(sentence));

  const [bank, setBank] = useState(() => pieces.map((_, index) => index).reverse());
  const [selected, setSelected] = useState<number[]>([]);
  const [input, setInput] = useState('');
  const [hints, setHints] = useState(1);
  const [result, setResult] = useState<boolean | null>(null);
  const [submittedValue, setSubmittedValue] = useState('');
  const takeDuration = useAttemptDuration(
    `${user?.id ?? 'guest'}:${word.id ?? word.term}:${difficulty}`,
    active && result === null
  );
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const shuffled = sentence.split(/\s+/).map((_, index) => index);
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    if (shuffled.length > 1 && shuffled.every((value, index) => value === index)) {
      [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
    }
    setBank(shuffled);
  }, [sentence, difficulty]);

  useEffect(() => {
    if (!active) {
      stopPronunciation();
      feedbackSound.stop();
    } else if (difficulty === 'hard') field.current?.focus({ preventScroll: true });
  }, [active, difficulty]);

  useEffect(() => {
    onBusyChange?.(checking || pointsError);
    return () => onBusyChange?.(false);
  }, [checking, pointsError, onBusyChange]);

  async function syncCheck(command: NonNullable<typeof pending.current>) {
    if (checkLock.current) return;
    checkLock.current = true;
    setChecking(true);
    setPointsError(false);
    const verdict = await grade(
      word,
      'dictation',
      command.value,
      command.correct,
      command.duration
    );
    if (verdict === undefined) setPointsError(true);
    else {
      pending.current = null;
      setResult(verdict);
      onCheck(verdict);
    }
    checkLock.current = false;
    setChecking(false);
  }
  function check(value: string) {
    if (!active || blocked || result !== null || checkLock.current) return;
    const correct = normalizeSentence(value) === normalizeSentence(sentence);
    stopPronunciation();
    setSubmittedValue(value.trim());
    setResult(correct);
    const command = { value, correct, duration: takeDuration() };
    pending.current = command;
    void syncCheck(command);
  }

  function pick(index: number) {
    if (!active || blocked || result !== null || selected.includes(index)) return;
    const nextSelected = [...selected, index];
    setSelected(nextSelected);
    if (nextSelected.length === pieces.length) {
      check(nextSelected.map(item => pieces[item]).join(' '));
    }
  }

  const remaining = bank.filter(index => !selected.includes(index));

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (!active || blocked || checkLock.current || pending.current || ignoreStudyShortcut(event))
        return;
      const editing = isStudyTextInput(event.target);
      if (
        result !== null &&
        !editing &&
        !isStudyControl(event.target) &&
        (event.key === 'Enter' || event.code === 'Space')
      ) {
        event.preventDefault();
        feedbackSound.stop();
        if (!checkLock.current && !pending.current) onNext();
        return;
      }
      if (difficulty === 'easy' && !editing && result === null) {
        if (/^[1-9]$/.test(event.key)) {
          const index = remaining[Number(event.key) - 1];
          if (index !== undefined) {
            event.preventDefault();
            if (event.target instanceof HTMLElement) event.target.blur();
            pick(index);
          }
        } else if (event.key === 'Backspace') {
          event.preventDefault();
          setSelected(current => current.slice(0, -1));
        }
      }
    }
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  });

  function renderMaskedSentence() {
    let seen = 0;
    return pieces.map((token, wordIdx) => {
      const chars = [...token];
      return (
        <span key={wordIdx} className="inline-flex items-baseline gap-[0.18em]">
          {chars.map((char, charIdx) => {
            if (!isHintChar(char)) {
              if (char === "'" || char === '’' || char === '-') {
                return (
                  <span key={charIdx} className="text-ink-muted">
                    {char}
                  </span>
                );
              }
              return null;
            }
            seen += 1;
            const visible = seen <= hints;
            return visible ? (
              <span key={charIdx} className="dictation-hint-revealed font-bold text-ink">
                {char}
              </span>
            ) : (
              <span
                key={charIdx}
                aria-hidden="true"
                className="inline-block w-[0.58em] border-b-2 border-edge/45 leading-none"
              >
                {'\u00A0'}
              </span>
            );
          })}
        </span>
      );
    });
  }

  const locked = blocked || checking || pointsError;
  const quietAction =
    'inline-flex min-h-8 items-center justify-center gap-1.5 rounded-md border border-transparent bg-transparent px-2.5 text-caption font-semibold text-ink-muted transition-colors hover:border-edge/20 hover:bg-surface hover:text-ink disabled:opacity-40';
  const sheetProgress =
    difficulty === 'easy'
      ? pieces.length > 0
        ? Math.min(100, Math.round((selected.length / pieces.length) * 100))
        : 0
      : Math.min(100, Math.round((hints / totalHints) * 100));
  function next() {
    if (!locked && !checkLock.current && !pending.current) {
      feedbackSound.stop();
      onNext();
    }
  }

  return (
    <div className="study-question-enter mx-auto flex w-full max-w-[52rem] flex-1 flex-col px-4 pt-5 pb-4 @[35rem]:px-6 @[35rem]:pt-6 @[35rem]:pb-5">
      {pointsError && (
        <div
          role="alert"
          className="mb-3 flex flex-wrap items-center gap-2 rounded-lg bg-warning/10 p-3 text-ui"
        >
          <span>{vocabularySaveErrorMessage(saveError, en)}</span>
          <Button
            size="sm"
            disabled={checking}
            onClick={() => pending.current && void syncCheck(pending.current)}
          >
            {label('Thử lưu lại', 'Retry saving')}
          </Button>
        </div>
      )}

      <div className="dictation-audio-hero flex flex-col items-center">
        <div className="dictation-audio-console inline-flex flex-wrap items-center justify-center gap-2 rounded-full border-2 border-edge/28 bg-surface/95 p-1.5 shadow-[2px_3px_0_color-mix(in_srgb,var(--nh-shadow-color)_14%,transparent)] dark:border-edge/35 dark:bg-surface/90">
          <SpeakButton
            shortcut={active}
            shortcutKey="r"
            size="md"
            rate={speed}
            text={sentence}
            audio={word.audio}
            kind="EXAMPLE"
            label={label('Nghe câu', 'Listen')}
            playingLabel={label('Đang phát…', 'Playing…')}
            buttonClassName="dictation-listen-button min-h-11 min-w-[11.25rem] rounded-full px-5 font-bold"
          />
          <button
            type="button"
            className={cx(
              'dictation-speed-btn inline-flex min-h-11 min-w-[4.4rem] cursor-pointer items-center justify-center gap-1 rounded-full border px-3.5 text-ui font-bold tabular-nums transition-[border-color,background-color,color,transform] duration-150 active:scale-[0.97]',
              speed === 1
                ? 'border-edge/22 bg-surface-muted/85 text-ink hover:border-link hover:bg-accent/45'
                : 'border-link/55 bg-accent/65 text-link hover:border-link'
            )}
            aria-label={label(
              `Tốc độ ${speed} lần. Bấm để đổi tốc độ`,
              `Speed ${speed} times. Activate to change speed`
            )}
            onClick={() => {
              stopPronunciation();
              onSpeedChange(speeds[(speeds.indexOf(speed) + 1) % speeds.length]);
            }}
          >
            <span>{speed}x</span>
            <span aria-hidden="true" className="text-ink-muted">
              ↻
            </span>
          </button>
        </div>
        <p className="mt-2.5 mb-0 text-center text-caption font-medium text-ink-muted">
          {difficulty === 'easy'
            ? label(
                `Nghe và ghép ${pieces.length} từ thành câu hoàn chỉnh`,
                `Listen and arrange ${pieces.length} words into a sentence`
              )
            : label(
                'Nghe kỹ rồi viết lại câu bạn vừa nghe.',
                'Listen carefully, then write the sentence.'
              )}
        </p>
      </div>

      <div className="mt-4 flex flex-1 flex-col justify-center gap-4">
        <div
          className="dictation-sheet relative overflow-hidden rounded-xl border-2 border-edge/32 bg-surface text-start shadow-[2px_3px_0_color-mix(in_srgb,var(--nh-shadow-color)_14%,transparent)] dark:border-edge/40"
          data-state={
            result === true
              ? 'correct'
              : result === false
                ? 'incorrect'
                : selected.length > 0
                  ? 'active'
                  : 'idle'
          }
        >
          <div className="dictation-sheet-header flex min-h-10 flex-wrap items-center justify-between gap-2 border-b border-edge/12 bg-surface-muted/45 px-4 py-2 dark:bg-surface-muted/35">
            {result !== null ? (
              <div
                className={cx(
                  'inline-flex items-center gap-1.5 text-ui font-bold',
                  result
                    ? 'text-[var(--app-answer-correct-ink)]'
                    : 'text-[var(--app-answer-incorrect-ink)]'
                )}
              >
                <span
                  aria-hidden="true"
                  className={cx(
                    'inline-grid h-5 w-5 place-items-center rounded-full',
                    result
                      ? 'bg-[var(--app-answer-correct-edge)]/20 text-[var(--app-answer-correct-ink)]'
                      : 'bg-[var(--app-answer-incorrect-edge)]/20 text-[var(--app-answer-incorrect-ink)]'
                  )}
                >
                  {result ? (
                    <Check size={13} strokeWidth={2.75} />
                  ) : (
                    <X size={13} strokeWidth={2.75} />
                  )}
                </span>
                {result
                  ? label('Tuyệt cà là vời!', 'Awesome job!')
                  : label('Chưa đúng rồi — cùng nghe lại nhé.', 'Not quite — let’s listen again.')}
              </div>
            ) : difficulty === 'easy' ? (
              <>
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 text-caption font-bold text-ink">
                    <PencilLine size={14} aria-hidden="true" className="text-link" />
                    {label('Câu của bạn', 'Your sentence')}
                  </span>
                  <span className="rounded-full border border-edge/18 bg-surface px-2 py-0.5 text-caption font-bold tabular-nums text-ink-muted">
                    {selected.length} / {pieces.length} {label('từ', 'words')}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {selected.length > 0 ? (
                    <>
                      <button
                        type="button"
                        className={quietAction}
                        disabled={locked}
                        onClick={() => setSelected(current => current.slice(0, -1))}
                      >
                        <RotateCcw size={13} aria-hidden="true" />
                        {label('Hoàn tác', 'Undo')}
                      </button>
                      <button
                        type="button"
                        className={quietAction}
                        disabled={locked}
                        onClick={() => setSelected([])}
                      >
                        {label('Xóa hết', 'Clear')}
                      </button>
                    </>
                  ) : (
                    <span className="hidden items-center gap-1 text-caption text-ink-muted/75 @[30rem]:inline-flex">
                      <Sparkles size={13} aria-hidden="true" className="text-link/70" />
                      {label('Nhấn từ hoặc phím 1–9', 'Tap words or press 1–9')}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5 text-caption font-bold text-ink">
                  <Lightbulb size={14} aria-hidden="true" className="text-link" />
                  {label('Gợi ý chữ cái', 'Letter hints')}
                </span>
                <span className="rounded-full border border-edge/18 bg-surface px-2 py-0.5 text-caption font-bold tabular-nums text-ink-muted">
                  {hints} / {totalHints}
                </span>
              </>
            )}
          </div>

          {result === null && (
            <div aria-hidden="true" className="h-[3px] w-full bg-edge/8">
              <div
                className="h-full bg-action transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                style={{ width: `${sheetProgress}%` }}
              />
            </div>
          )}

          <div className="dictation-notebook-lines flex min-h-[7.25rem] items-center justify-center px-4 py-4 @[35rem]:px-6 @[35rem]:py-5">
            {result !== null ? (
              <div
                className="dictation-correction mx-auto grid w-full gap-2 text-center"
                data-missed={result === false || undefined}
                role="status"
              >
                {!result && submittedValue && (
                  <p
                    className="dictation-attempt m-0 break-words text-ui text-[var(--app-answer-incorrect-ink)]/85"
                    lang="en"
                  >
                    <del>{submittedValue}</del>
                  </p>
                )}
                <p
                  className="m-0 break-words text-[clamp(1.2rem,2.3vw,1.6rem)] font-bold leading-relaxed text-ink"
                  lang="en"
                >
                  {sentence}
                </p>
                {word.translation && (
                  <p
                    className="m-0 border-t border-edge/12 pt-2 text-ui italic text-ink-muted"
                    lang="vi"
                  >
                    {word.translation}
                  </p>
                )}
              </div>
            ) : difficulty === 'easy' ? (
              <div
                className="flex w-full flex-wrap items-center justify-center gap-2"
                role="group"
                aria-label={label('Câu đã ghép', 'Assembled sentence')}
              >
                {selected.length === 0 && (
                  <div className="dictation-empty-cue inline-flex flex-wrap items-center justify-center gap-2.5 rounded-full border border-edge/18 bg-surface px-4 py-2 text-center shadow-[0_1.5px_0_color-mix(in_srgb,var(--app-edge)_12%,transparent)]">
                    <span
                      aria-hidden="true"
                      className="inline-grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent/75 text-link"
                    >
                      <Headphones size={15} />
                    </span>
                    <p className="m-0 max-w-[34ch] text-ui leading-snug text-ink-muted">
                      {label(
                        'Nghe câu rồi chọn các từ bên dưới để ghép…',
                        'Listen, then select words below to build the sentence…'
                      )}
                    </p>
                  </div>
                )}
                {selected.map(pieceIdx => (
                  <button
                    key={pieceIdx}
                    type="button"
                    disabled={locked}
                    className="dictation-chip-in dictation-selected-chip group relative inline-flex min-h-10 max-w-full cursor-pointer items-center gap-1 rounded-lg border-2 border-link/55 bg-accent/65 px-3.5 py-1.5 text-[1rem] font-semibold break-words text-ink transition-[transform,border-color,background-color] hover:-translate-y-0.5 hover:border-link hover:bg-accent/85 motion-reduce:transform-none motion-reduce:transition-none"
                    aria-label={`${label('Bỏ mảnh', 'Remove word')} ${pieces[pieceIdx]}`}
                    onClick={() =>
                      setSelected(current => current.filter(index => index !== pieceIdx))
                    }
                  >
                    <span lang="en">{pieces[pieceIdx]}</span>
                    <X
                      size={12}
                      aria-hidden="true"
                      className="shrink-0 opacity-45 transition-opacity group-hover:opacity-95 group-focus-visible:opacity-95"
                    />
                  </button>
                ))}
                {selected.length > 0 && selected.length < pieces.length && (
                  <span aria-hidden="true" className="dictation-caret" />
                )}
              </div>
            ) : (
              <div
                aria-label={label('Gợi ý chữ cái', 'Letter hints')}
                className="mx-auto flex max-w-full flex-wrap items-baseline justify-center gap-x-3.5 gap-y-2.5 text-[1.22rem]"
                lang="en"
              >
                {renderMaskedSentence()}
              </div>
            )}
          </div>
        </div>

        {difficulty === 'easy' ? (
          <div
            className="mx-auto flex w-full max-w-[46rem] flex-wrap items-center justify-center gap-x-2.5 gap-y-3 pt-1.5 pb-1"
            role="group"
            aria-label={label('Các mảnh câu', 'Sentence word bank')}
          >
            {bank.map(pieceIdx => {
              const used = selected.includes(pieceIdx);
              const shortcutIndex = remaining.indexOf(pieceIdx);
              return (
                <button
                  key={pieceIdx}
                  type="button"
                  disabled={used || result !== null || locked}
                  data-word-index={pieceIdx}
                  data-used={used || undefined}
                  aria-hidden={used || undefined}
                  aria-label={
                    shortcutIndex >= 0 && shortcutIndex < 9
                      ? `${shortcutIndex + 1}. ${pieces[pieceIdx]}`
                      : pieces[pieceIdx]
                  }
                  onClick={() => pick(pieceIdx)}
                  className={cx(
                    'dictation-word-chip relative inline-flex min-h-10 max-w-full cursor-pointer items-center justify-center rounded-lg border-2 border-edge/38 bg-surface px-3.5 py-2 text-[1rem] font-semibold break-words text-ink motion-reduce:transform-none motion-reduce:transition-none',
                    used && 'dictation-word-ghost'
                  )}
                >
                  <span lang="en" className={used ? 'opacity-0' : undefined}>
                    {pieces[pieceIdx]}
                  </span>
                  {!used && shortcutIndex < 9 && (
                    <span
                      aria-hidden="true"
                      className="dictation-keycap pointer-events-none absolute -top-2 -left-1.5 inline-grid h-[1.15rem] min-w-[1.15rem] place-items-center rounded-[0.32rem] border border-edge/28 bg-surface-muted px-1 font-mono text-[10px] font-bold leading-none text-ink-muted"
                    >
                      {shortcutIndex + 1}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <form
            className="mx-auto grid w-full max-w-[42rem] gap-3"
            onSubmit={event => {
              event.preventDefault();
              if (result !== null) next();
              else if (input.trim()) check(input);
            }}
          >
            <input
              ref={field}
              aria-label={label('Gõ lại câu bạn vừa nghe', 'Type the sentence you heard')}
              placeholder={label('Gõ lại câu bạn vừa nghe…', 'Type the sentence you just heard…')}
              lang="en"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              value={input}
              disabled={result !== null || blocked}
              onChange={event => setInput(event.target.value)}
              className="min-h-12 w-full min-w-0 rounded-xl border-2 border-edge/42 bg-surface px-4 py-2.5 font-ui text-[1.05rem] font-medium text-ink shadow-[inset_0_1px_2px_rgba(40,35,43,0.06)] transition-[border-color,box-shadow] duration-150 placeholder:text-ink-muted/70 focus-visible:border-edge focus-visible:shadow-[0_0_0_3px_color-mix(in_srgb,var(--app-edge)_10%,transparent)] focus-visible:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              {result === null && (
                <>
                  <button
                    type="button"
                    className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-edge/25 bg-surface px-3 text-caption font-semibold text-ink-muted transition-colors hover:border-link hover:text-ink disabled:cursor-default disabled:opacity-40"
                    disabled={hints >= totalHints || locked}
                    onClick={() => {
                      setHints(current => Math.min(totalHints, current + 1));
                      field.current?.focus({ preventScroll: true });
                    }}
                  >
                    <Lightbulb size={15} aria-hidden="true" className="text-link" />
                    {label('Gợi ý chữ', 'Letter hint')} ({hints}/{totalHints})
                  </button>
                  <Button type="submit" variant="dark" size="sm" disabled={!input.trim() || locked}>
                    <Check size={15} aria-hidden="true" />
                    {label('Kiểm tra', 'Check')}
                  </Button>
                </>
              )}
            </div>
          </form>
        )}
      </div>

      <div className="mt-4 flex min-h-10 items-center justify-end gap-2">
        {result === null ? (
          <button
            type="button"
            disabled={locked}
            className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-transparent px-2.5 text-caption font-semibold text-ink-muted transition-colors hover:border-edge/20 hover:bg-surface/80 hover:text-ink disabled:opacity-40"
            onClick={() => check('')}
          >
            <Eye size={14} aria-hidden="true" />
            {label('Xem đáp án', 'Show answer')}
          </button>
        ) : (
          <div className="flex items-center gap-2.5">
            <span className="hidden text-caption text-ink-muted @[30rem]:inline">
              {label('Nhấn Enter để tiếp tục', 'Press Enter to continue')}
            </span>
            <Button type="button" variant="dark" size="sm" disabled={locked} onClick={next}>
              {nextLabel}
              <ChevronRight size={16} aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
