'use client';

import { useStudyCombo } from './study/use-study-combo';
import { ChoiceUnavailable } from './study/choice-unavailable';
import { ComboPill } from './study/combo-pill';
import { RoundCelebration } from './study/round-celebration';
import { AnswerSuccessBurst } from './study/answer-success-burst';
import { AnswerOption } from './study/answer-option';
import { useAnswerFeedback } from './study/use-answer-feedback';
import { ignoreStudyShortcut, isStudyTextInput, isStudyControl } from '../lib/study-keyboard';
import { StableContent } from './ui/stable-content';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { buildDistractorRound } from '../lib/distractor-engine';
import type { Word } from '../lib/content';
import { cx } from '../lib/ui-variants';
import { fillPrompt, normalizeAnswer } from '../lib/vocabulary';
import { usePreferences } from './preferences-provider';
import { SpeakButton, playPronunciation, stopPronunciation } from './speak-button';
import { StudyModeSwitcher } from './study/study-mode-switcher';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Field } from './ui/field';

const modes = [
  { id: 'flash', label: 'Thẻ lật' },
  { id: 'choice', label: 'Trắc nghiệm' },
  { id: 'typing', label: 'Gõ từ' },
  { id: 'fill', label: 'Điền câu' },
] as const;
type Mode = (typeof modes)[number]['id'];

export function VocabularyPractice({ words }: { words: Word[] }) {
  const [mode, setMode] = useState<Mode>('flash');
  const deck = mode === 'fill' ? words.filter(word => fillPrompt(word) !== null) : words;

  return (
    <Card
      as="section"
      padding="lg"
      className="grid min-w-0 gap-[0.8rem]"
      aria-labelledby="practice-title"
    >
      <h2
        id="practice-title"
        className="m-0 font-ui text-[clamp(1.45rem,2.4vw,1.75rem)] leading-[1.2]"
      >
        Luyện bộ từ
      </h2>
      <StudyModeSwitcher
        variant="inline"
        ariaLabel="Chế độ luyện từ"
        activeMode={mode}
        onSelect={setMode}
        modes={modes.map(item => ({
          id: item.id,
          label: item.label,
          disabled: item.id === 'fill' && !words.some(fillPrompt),
        }))}
      />
      <StableContent>
        <PracticeRound
          key={mode}
          mode={mode}
          deck={deck}
          onSwitchToTyping={() => setMode('typing')}
        />
      </StableContent>
    </Card>
  );
}

export function PracticeRound({
  mode,
  deck,
  onSwitchToTyping,
}: {
  mode: Mode;
  deck: Word[];
  onSwitchToTyping: () => void;
}) {
  const { preferences } = usePreferences();
  const combo = useStudyCombo(),
    feedback = useAnswerFeedback();
  const answerLock = useRef(false);
  const [index, setIndex] = useState(0);
  const [seed, setSeed] = useState('notebook');
  useEffect(() => setSeed(`${Date.now()}:${Math.random()}`), []);
  const questions = useMemo(() => buildDistractorRound(deck, { seed }, 'choice'), [deck, seed]);
  const question = questions[index];
  const choicesUnavailable = mode === 'choice' && question?.fallback;
  const [revealed, setRevealed] = useState(false);
  const [input, setInput] = useState('');
  const [correct, setCorrect] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState<Record<number, boolean>>({});
  const word = deck[index];

  function next() {
    feedback.stop();
    answerLock.current = false;
    setIndex(index + 1);
    setRevealed(false);
    setInput('');
    setCorrect(null);
  }

  function checkValue(value: string) {
    if (!word || !value.trim() || correct !== null || answerLock.current || choicesUnavailable)
      return;
    answerLock.current = true;
    setInput(value);
    const chosen = question?.options.find(option => option.text === value);
    const expected = mode === 'choice' ? word.meaning : word.term;
    const raw = mode === 'choice' ? (chosen?.word.meaning ?? value) : value;
    const right = normalizeAnswer(raw) === normalizeAnswer(expected);
    setAnswered(current => ({ ...current, [index]: right }));
    if (right) setScore(count => count + 1);
    const state = combo.record(right, String(index));
    feedback.play(right, state.streak);
    setCorrect(right);
  }
  function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    checkValue(input);
  }
  function restart() {
    combo.reset();
    feedback.stop();
    answerLock.current = false;
    setSeed(`${Date.now()}:${Math.random()}`);
    setIndex(0);
    setScore(0);
    setAnswered({});
    setInput('');
    setCorrect(null);
    setRevealed(false);
  }
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if (!word || ignoreStudyShortcut(event) || isStudyTextInput(event.target) || event.repeat)
        return;
      if (mode === 'choice' && correct === null && /^[1-4]$/.test(event.key)) {
        const o = question.options[Number(event.key) - 1];
        if (o) {
          event.preventDefault();
          checkValue(o.text);
        }
      } else if (
        correct !== null &&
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

  if (!word)
    return (
      <RoundCelebration
        total={deck.length}
        answered={mode === 'flash' ? index : Object.keys(answered).length}
        correct={mode === 'flash' ? undefined : score}
        completed={
          mode === 'flash' ? index === deck.length : Object.keys(answered).length === deck.length
        }
        kind={mode === 'flash' ? 'view' : 'graded'}
        bestStreak={combo.bestStreak}
        title={mode === 'flash' ? `Đã xem ${deck.length} thẻ` : undefined}
        actions={
          <Button variant="primary" onClick={restart}>
            Luyện lại
          </Button>
        }
      />
    );

  const options = question.options.map(option => option.text);

  return (
    <div
      data-dict-ignore={(mode === 'flash' ? !revealed : correct === null) ? '' : undefined}
      className={cx(
        'relative isolate overflow-hidden grid min-w-0 gap-[0.8rem]',
        correct === true ? 'study-answer-win' : correct === false ? 'study-answer-miss' : ''
      )}
    >
      {correct === true && <AnswerSuccessBurst key={index} streak={combo.streak} />}
      <div className="flex justify-end">
        <ComboPill combo={combo} en={preferences.language === 'en'} />
      </div>
      <p className="m-0 text-ink-muted">
        {index + 1}/{deck.length} từ
      </p>
      {choicesUnavailable ? (
        <ChoiceUnavailable
          en={preferences.language === 'en'}
          hasNext={index < deck.length - 1}
          onSkip={next}
          onSwitch={onSwitchToTyping}
        />
      ) : mode === 'flash' ? (
        <>
          <button
            type="button"
            aria-pressed={revealed}
            onClick={() => {
              setRevealed(current => !current);
              if (!revealed) playPronunciation(word.term, preferences.voice, word.audio);
              else stopPronunciation();
            }}
            className={cx(
              'press-effect sketch-surface flex min-h-[17rem] w-full flex-col items-center justify-center gap-[0.55rem] rounded-control border-2 border-edge p-[clamp(1rem,4vw,2rem)] text-center shadow-card [overflow-wrap:anywhere]',
              revealed ? 'bg-accent' : 'bg-surface-muted'
            )}
          >
            <span
              className="block font-reading text-[clamp(2.1rem,6vw,3.65rem)] font-bold leading-[1.09] tracking-[-0.04em] text-ink"
              lang="en"
            >
              {word.term}
            </span>
            {word.ipa && <span>{word.ipa}</span>}
            {revealed && (
              <span className="grid gap-[0.22rem]">
                <strong className="text-[1.16rem] text-link">{word.meaning}</strong>
                {word.example && <span lang="en">{word.example}</span>}
                {word.translation && <span>{word.translation}</span>}
              </span>
            )}
            <span className="mt-[0.55rem] flex items-center gap-[0.45rem] text-ui font-bold text-link">
              {revealed ? 'Ẩn nghĩa' : 'Lật xem nghĩa'}
            </span>
          </button>
          <div className="flex flex-wrap items-center gap-[0.65rem]">
            <SpeakButton text={word.term} audio={word.audio} />
            <Button variant="primary" onClick={next}>
              {index + 1 === deck.length ? 'Hoàn tất' : 'Thẻ tiếp'}
            </Button>
          </div>
        </>
      ) : (
        <form
          className="study-question-enter grid min-w-0 gap-[0.8rem]"
          onSubmit={check}
          key={index}
        >
          {mode === 'choice' ? (
            <fieldset
              className="m-0 grid min-w-0 gap-[0.6rem] border-0 p-0"
              disabled={correct !== null}
            >
              <legend className="mb-[0.8rem] p-0">
                “<span lang="en">{word.term}</span>” có nghĩa là gì?
              </legend>
              {options.map((option, i) => (
                <AnswerOption
                  key={option}
                  index={i}
                  label={option}
                  lang="vi"
                  state={
                    correct === null
                      ? undefined
                      : i === question.correctIndex
                        ? input === option
                          ? 'correct'
                          : 'missed'
                        : input === option
                          ? 'incorrect'
                          : undefined
                  }
                  disabled={correct !== null}
                  correctLabel="Đúng"
                  incorrectLabel="Chưa đúng"
                  onSelect={() => checkValue(option)}
                />
              ))}
            </fieldset>
          ) : (
            <Field label={mode === 'fill' ? 'Điền từ còn thiếu' : 'Gõ từ tiếng Anh'}>
              <strong className="block text-[1.16rem]" lang={mode === 'fill' ? 'en' : 'vi'}>
                {mode === 'fill' ? fillPrompt(word) : word.meaning}
              </strong>
              <input
                type="text"
                lang="en"
                autoComplete="off"
                spellCheck={false}
                value={input}
                disabled={correct !== null}
                onChange={event => setInput(event.target.value)}
                className="min-h-11 w-full rounded-control border-2 border-edge bg-surface px-[0.65rem] py-[0.45rem]"
              />
            </Field>
          )}
          <div className="h-14 overflow-y-auto" role="status">
            {correct !== null && (
              <p
                className={cx(
                  'study-feedback-panel m-0 text-ui font-bold',
                  correct ? 'text-success' : 'text-danger'
                )}
              >
                {correct
                  ? 'Chính xác.'
                  : `Đáp án: ${mode === 'choice' ? word.meaning : word.term}.`}
              </p>
            )}
          </div>
          <div className="min-h-11">
            {correct === null ? (
              <Button
                type="submit"
                variant="primary"
                disabled={!input.trim()}
                className="justify-self-start"
              >
                Kiểm tra
              </Button>
            ) : (
              <Button variant="primary" onClick={next} className="justify-self-start">
                {index + 1 === deck.length ? 'Xem kết quả' : 'Câu tiếp'}
              </Button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
