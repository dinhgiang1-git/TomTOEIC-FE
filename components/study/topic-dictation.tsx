'use client';

import { Check, ChevronRight, Lightbulb, RotateCcw, Shuffle, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAttemptDuration } from './use-attempt-duration';
import { checkVocabularyForPoints } from '../../lib/leaderboard-api';
import { useProgress } from '../progress-provider';
import type { Word } from '../../lib/content';
import { ignoreStudyShortcut, isStudyControl, isStudyTextInput } from '../../lib/study-keyboard';
import { cx } from '../../lib/ui-variants';
import { normalizeAnswer } from '../../lib/vocabulary';
import { usePreferences } from '../preferences-provider';
import { SpeakButton, playPronunciation, stopPronunciation } from '../speak-button';
import { Button } from '../ui/button';
import { StudyScore } from './study-score';
import { StudyShell } from './study-shell';
import { useAnswerFeedback } from './use-answer-feedback';

const speeds = [0.5, 0.8, 1, 1.5, 2] as const;
type Speed = (typeof speeds)[number];

const difficultyTabClass =
  'relative z-[1] inline-flex min-h-7 items-center justify-center border-0 bg-transparent px-2.5 py-0.5 font-inherit text-caption font-bold leading-[1.25] transition-[color,background-color,transform] duration-240 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--app-focus)] active:scale-[0.97] motion-reduce:transition-none';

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

export function TopicDictation({ words }: { words: Word[] }) {
  const { preferences } = usePreferences();
  const label = (vi: string, en: string) => (preferences.language === 'en' ? en : vi);
  const available = words.filter(word => word.example.trim());
  const [order, setOrder] = useState(() => available.map((_, idx) => idx));
  const [difficulty, setDifficulty] = useState<'easy' | 'hard'>('easy');
  const [position, setPosition] = useState(0);
  const [results, setResults] = useState<Record<number, boolean>>({});
  const [round, setRound] = useState(0);
  const [speed, setSpeed] = useState<Speed>(1);

  if (available.length === 0) {
    return <p role="status">{label('Chưa có câu ví dụ để luyện nghe.', 'No example sentences are available yet.')}</p>;
  }

  const safePos = Math.min(position, available.length - 1);
  const wordIndex = order[safePos] ?? 0;
  const word = available[wordIndex] ?? available[0];
  const currentResult = results[safePos];
  const last = safePos === available.length - 1;
  const answeredCount = Object.keys(results).length;
  const correctCount = Object.values(results).filter(Boolean).length;

  function restart() {
    stopPronunciation();
    setPosition(0);
    setResults({});
    setRound(value => value + 1);
  }

  function shuffleOrder() {
    stopPronunciation();
    const nextOrder = available.map((_, idx) => idx);
    for (let i = nextOrder.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [nextOrder[i], nextOrder[j]] = [nextOrder[j], nextOrder[i]];
    }
    setOrder(nextOrder);
    setPosition(0);
    setResults({});
    setRound(value => value + 1);
  }

  function next() {
    stopPronunciation();
    if (last) restart();
    else setPosition(safePos + 1);
  }

  const toolbar = (
    <div className="flex min-h-[2.2rem] flex-wrap items-center justify-end gap-2">
      <span className="px-2 py-1 text-sm tabular-nums" aria-live="polite">
        {safePos + 1}/{available.length}
      </span>
      <Button variant="secondary" size="xs" onClick={shuffleOrder}>
        <Shuffle size={16} aria-hidden="true" />
        {label('Xáo trộn', 'Shuffle')}
      </Button>
    </div>
  );

  const headerBar = (
    <div className="mx-4 mt-3 flex items-center justify-end border-b border-edge pb-2.5 @[35rem]:mx-6">
      <div
        role="group"
        aria-label={label('Độ khó', 'Difficulty')}
        className="relative isolate inline-grid grid-cols-2 overflow-hidden rounded-[0.38rem] border-[1.5px] border-edge bg-surface"
      >
        <span
          aria-hidden="true"
          className={cx(
            'pointer-events-none absolute inset-y-0 left-0 z-0 w-1/2 bg-[#182942] transition-transform duration-320 ease-[cubic-bezier(0.22,1.12,0.36,1)] motion-reduce:transition-none',
            difficulty === 'hard' ? 'translate-x-full' : 'translate-x-0',
          )}
        />
        <button
          type="button"
          aria-pressed={difficulty === 'easy'}
          className={cx(
            difficultyTabClass,
            difficulty === 'easy' ? 'text-[#fff5df]' : 'text-ink/85 hover:bg-accent/55 hover:text-accent-ink',
          )}
          onClick={() => {
            if (difficulty === 'easy') return;
            setDifficulty('easy');
            restart();
          }}
        >
          {label('Dễ · Ghép', 'Easy · Match')}
        </button>
        <button
          type="button"
          aria-pressed={difficulty === 'hard'}
          className={cx(
            difficultyTabClass,
            difficulty === 'hard' ? 'text-[#fff5df]' : 'text-ink/85 hover:bg-accent/55 hover:text-accent-ink',
          )}
          onClick={() => {
            if (difficulty === 'hard') return;
            setDifficulty('hard');
            restart();
          }}
        >
          {label('Khó · Gõ', 'Hard · Type')}
        </button>
      </div>
    </div>
  );

  return (
    <StudyShell
      label={label('Luyện nghe chép', 'Dictation practice')}
      toolbar={toolbar}
      audio={headerBar}
      tone={currentResult === false ? 'incorrect' : currentResult === true ? 'correct' : 'default'}
      progress={((safePos + 1) / available.length) * 100}
    >
      <DictationRound
        key={`${difficulty}-${safePos}-${word.id ?? word.term}-${round}`}
        word={word}
        difficulty={difficulty}
        speed={speed}
        onSpeedChange={value => {
          setSpeed(value);
          playPronunciation(word.example, preferences.voice, word.audio, 'EXAMPLE', false, value);
        }}
        onCheck={correct =>
          setResults(current => (current[safePos] === undefined ? { ...current, [safePos]: correct } : current))
        }
        onNext={next}
        nextLabel={last ? label('Luyện lại', 'Practise again') : label('Tiếp', 'Next')}
      />
      <div className="px-4 pb-3 @[35rem]:px-6">
        <StudyScore
          current={safePos + 1}
          total={available.length}
          correct={correctCount}
          answered={answeredCount}
          questionLabel={label('Tiến độ câu', 'Sentence progress')}
          correctLabel={label('đúng', 'correct')}
        />
      </div>
    </StudyShell>
  );
}

function DictationRound({
  word,
  difficulty,
  speed,
  onSpeedChange,
  onCheck,
  onNext,
  nextLabel,
}: {
  word: Word;
  difficulty: 'easy' | 'hard';
  speed: Speed;
  onSpeedChange: (value: Speed) => void;
  onCheck: (correct: boolean) => void;
  onNext: () => void;
  nextLabel: string;
}) {
  const { preferences } = usePreferences();
  const feedbackSound = useAnswerFeedback();
  const { user } = useProgress();
  const [pointsError, setPointsError] = useState(false);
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
  const takeDuration = useAttemptDuration(`${user?.id ?? 'guest'}:${word.id ?? word.term}:${difficulty}`, result === null);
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
    if (difficulty === 'hard') field.current?.focus({ preventScroll: true });
  }, [sentence, difficulty]);

  function check(value: string) {
    if (result !== null) return;
    const correct = normalizeSentence(value) === normalizeSentence(sentence);
    stopPronunciation();
    feedbackSound.play(correct);
    setResult(correct);
    onCheck(correct);
    if (user && word.id) {
      void checkVocabularyForPoints(word.id, 'dictation', value, takeDuration()).catch(() => setPointsError(true));
    }
  }

  function pick(index: number) {
    if (result !== null || selected.includes(index)) return;
    const nextSelected = [...selected, index];
    setSelected(nextSelected);
    if (nextSelected.length === pieces.length) {
      check(nextSelected.map(item => pieces[item]).join(' '));
    }
  }

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (ignoreStudyShortcut(event)) return;
      const editing = isStudyTextInput(event.target);
      if (
        result !== null &&
        !editing &&
        !isStudyControl(event.target) &&
        (event.key === 'Enter' || event.code === 'Space')
      ) {
        event.preventDefault();
        feedbackSound.stop();
        onNext();
        return;
      }
      if (difficulty === 'easy' && !editing && result === null) {
        if (/^[1-9]$/.test(event.key)) {
          const index = bank[Number(event.key) - 1];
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
              <span key={charIdx} className="font-bold text-ink">
                {char}
              </span>
            ) : (
              <span
                key={charIdx}
                aria-hidden="true"
                className="inline-block w-[0.58em] border-b-2 border-ink-muted/65 leading-none"
              >
                {'\u00A0'}
              </span>
            );
          })}
        </span>
      );
    });
  }

  const speedControl = (
    <div className="flex flex-wrap items-center justify-end gap-1" role="group" aria-label={label('Tốc độ nghe', 'Playback speed')}>
      <span className="me-1 text-caption text-ink-muted">{label('Tốc độ', 'Speed')}</span>
      {speeds.map(item => {
        const active = speed === item;
        return (
          <button
            key={item}
            type="button"
            aria-pressed={active}
            onClick={() => onSpeedChange(item)}
            className={cx(
              'min-h-[1.6rem] rounded-[0.3rem] border px-2 py-0 font-ui text-caption font-bold leading-[1.3] transition-colors',
              active
                ? 'border-[#182942] bg-[#182942] text-[#fff5df]'
                : 'border-edge bg-surface text-ink hover:bg-accent/55',
            )}
          >
            {item}x
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="flex flex-1 flex-col px-4 @[35rem]:px-6">
      {pointsError && <p role="status" className="text-ui text-ink-muted">{label('Chưa đồng bộ được lượt luyện này. Bạn vẫn có thể học tiếp.', 'This attempt could not sync. You can keep practising.')}</p>}
      {/* Middle stage */}
      <div className="flex flex-1 flex-col items-center justify-center py-4">
        {result !== null ? (
          <div className="grid max-w-[60ch] gap-1.5 text-center" role="status">
            <div
              className={cx(
                'inline-flex items-center justify-center gap-1.5 text-[1.02rem] font-bold',
                result ? 'text-[var(--app-answer-correct-ink)]' : 'text-[var(--app-answer-incorrect-ink)]',
              )}
            >
              {result ? <Check size={18} strokeWidth={2.5} aria-hidden="true" /> : <X size={18} strokeWidth={2.5} aria-hidden="true" />}
              <span>{result ? label('Tuyệt cà là vời!', 'Awesome job!') : label('Hơi lệch pha chút xíu thôi :))', 'Not quite right — check the sentence!')}</span>
            </div>
            <p className="m-0 text-[clamp(1.25rem,2.2vw,1.6rem)] font-bold leading-[1.38]" lang="en">
              {sentence}
            </p>
            {word.translation && (
              <p className="m-0 text-[1rem] italic text-ink-muted" lang="vi">
                {word.translation}
              </p>
            )}
          </div>
        ) : difficulty === 'easy' ? (
          <div
            className="flex flex-wrap content-center items-center justify-center gap-2"
            role="group"
            aria-label={label('Câu đã ghép', 'Assembled sentence')}
          >
            {pieces.map((_, slot) => {
              const chosenIdx = selected[slot];
              return chosenIdx === undefined ? (
                <span
                  key={slot}
                  className="h-10 min-w-14 rounded-control border-2 border-dashed border-edge/55 bg-surface/35"
                  aria-hidden="true"
                />
              ) : (
                <Button
                  key={slot}
                  size="xs"
                  onClick={() => setSelected(selected.filter((_, pos) => pos !== slot))}
                  aria-label={`${label('Bỏ mảnh', 'Remove word')} ${pieces[chosenIdx]}`}
                >
                  <span lang="en">{pieces[chosenIdx]}</span>
                  <X size={13} aria-hidden="true" />
                </Button>
              );
            })}
          </div>
        ) : (
          <div
            aria-label={label('Gợi ý chữ cái', 'Letter hints')}
            className="flex max-w-[62ch] flex-wrap items-baseline justify-center gap-x-3.5 gap-y-2 text-[clamp(1.2rem,2.1vw,1.5rem)] tracking-[0.02em]"
            lang="en"
          >
            {renderMaskedSentence()}
          </div>
        )}
      </div>

      {/* Bottom controls */}
      <div className="grid gap-2.5 border-t border-edge pt-2.5 pb-2">
        {speedControl}

        {difficulty === 'hard' ? (
          <form
            className="grid gap-2.5"
            onSubmit={event => {
              event.preventDefault();
              if (result !== null) {
                feedbackSound.stop();
                onNext();
                return;
              }
              if (input.trim()) check(input);
            }}
          >
            <div className="flex items-center gap-2.5">
              <SpeakButton
                shortcut
                iconOnly
                size="md"
                rate={speed}
                text={sentence}
                audio={word.audio}
                kind="EXAMPLE"
                label={label('Nghe câu', 'Listen to the sentence')}
                buttonClassName="min-w-[2.75rem]"
              />
              <input
                ref={field}
                aria-label={label('Gõ lại câu bạn vừa nghe', 'Type the sentence you heard')}
                placeholder={label('Gõ lại câu bạn vừa nghe...', 'Type the sentence you just heard...')}
                lang="en"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={input}
                disabled={result !== null}
                onChange={event => setInput(event.target.value)}
                className={cx(
                  'min-h-[2.75rem] w-full min-w-0 flex-1 rounded-[0.45rem] border bg-surface px-3.5 font-ui text-[1rem] text-ink placeholder:text-ink-muted placeholder:opacity-80',
                  result === true
                    ? 'border-dashed border-[var(--app-answer-correct-edge)] bg-[var(--app-answer-correct-bg)] text-[var(--app-answer-correct-ink)]'
                    : result === false
                      ? 'border-[var(--app-answer-incorrect-edge)] bg-[var(--app-answer-incorrect-bg)] text-[var(--app-answer-incorrect-ink)]'
                      : 'border-edge',
                )}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              {result === null ? (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    disabled={hints >= totalHints}
                    onClick={() => {
                      setHints(current => Math.min(totalHints, current + 1));
                      field.current?.focus({ preventScroll: true });
                    }}
                    className="bg-[#f2ccb8] text-[#3a241b] hover:not-disabled:bg-[#eabaa1] dark:bg-[#4a342a] dark:text-[#fce8dc]"
                  >
                    <Lightbulb size={15} aria-hidden="true" />
                    {label('Gợi ý', 'Hint')} ({hints}/{totalHints})
                  </Button>
                  <Button
                    type="submit"
                    variant="dark"
                    size="xs"
                    disabled={!input.trim()}
                    className="ms-auto min-w-[6.5rem]"
                  >
                    <Check size={15} aria-hidden="true" />
                    {label('Kiểm tra', 'Check')}
                  </Button>
                </>
              ) : (
                <Button
                  type="submit"
                  variant="dark"
                  size="xs"
                  className="ms-auto gap-1 rounded-[0.45rem] px-3.5 shadow-none"
                >
                  {nextLabel}
                  <ChevronRight size={16} aria-hidden="true" />
                </Button>
              )}
            </div>
          </form>
        ) : (
          <div className="grid gap-2.5">
            <div className="flex items-start gap-2.5">
              <SpeakButton
                shortcut
                iconOnly
                size="md"
                rate={speed}
                text={sentence}
                audio={word.audio}
                kind="EXAMPLE"
                label={label('Nghe câu', 'Listen to the sentence')}
                buttonClassName="min-w-[2.75rem]"
              />
              <div
                className="flex min-h-[2.75rem] flex-1 flex-wrap items-center justify-center gap-2"
                role="group"
                aria-label={label('Các mảnh câu', 'Sentence word bank')}
              >
                {bank.map((pieceIdx, pos) => (
                  <Button
                    key={pieceIdx}
                    size="xs"
                    disabled={selected.includes(pieceIdx) || result !== null}
                    onClick={() => pick(pieceIdx)}
                    aria-label={`${pos + 1}. ${pieces[pieceIdx]}`}
                  >
                    <span className="inline-grid h-5 w-5 place-items-center rounded-[0.28rem] border border-edge/60 text-caption text-ink-muted">
                      {pos + 1}
                    </span>
                    <span lang="en">{pieces[pieceIdx]}</span>
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              {result === null ? (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    disabled={selected.length === 0}
                    onClick={() => setSelected(current => current.slice(0, -1))}
                  >
                    <RotateCcw size={14} aria-hidden="true" />
                    {label('Bỏ mảnh vừa xếp', 'Undo last word')}
                  </Button>
                  <button
                    type="button"
                    className="ms-auto cursor-pointer border-0 bg-transparent px-1 py-1 font-inherit text-ui text-ink-muted underline underline-offset-[0.2em]"
                    onClick={() => check('')}
                  >
                    {label('Xem đáp án', 'Show answer')}
                  </button>
                </>
              ) : (
                <Button
                  type="button"
                  variant="dark"
                  size="xs"
                  onClick={() => {
                    feedbackSound.stop();
                    onNext();
                  }}
                  className="ms-auto gap-1 rounded-[0.45rem] px-3.5 shadow-none"
                >
                  {nextLabel}
                  <ChevronRight size={16} aria-hidden="true" />
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
