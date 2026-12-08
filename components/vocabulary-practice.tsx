'use client';

import { useState, type FormEvent } from 'react';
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
  const uniqueMeanings = new Set(words.map(word => normalizeAnswer(word.meaning)));
  const deck = mode === 'fill' ? words.filter(word => fillPrompt(word) !== null) : words;

  return (
    <Card as="section" padding="lg" className="grid min-w-0 gap-[0.8rem]" aria-labelledby="practice-title">
      <h2 id="practice-title" className="m-0 font-ui text-[clamp(1.45rem,2.4vw,1.75rem)] leading-[1.2]">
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
          disabled: (item.id === 'choice' && uniqueMeanings.size < 2) || (item.id === 'fill' && !words.some(fillPrompt)),
        }))}
      />
      <PracticeRound key={mode} mode={mode} deck={deck} />
    </Card>
  );
}

function PracticeRound({ mode, deck }: { mode: Mode; deck: Word[] }) {
  const { preferences } = usePreferences();
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [input, setInput] = useState('');
  const [correct, setCorrect] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const word = deck[index];

  function next() {
    setIndex(index + 1);
    setRevealed(false);
    setInput('');
    setCorrect(null);
  }

  function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!word || !input.trim() || correct !== null) return;
    const expected = mode === 'choice' ? word.meaning : word.term;
    const right = normalizeAnswer(input) === normalizeAnswer(expected);
    if (right) setScore(score + 1);
    setCorrect(right);
  }

  if (!word) {
    return (
      <div className="rounded-control border border-edge bg-surface-muted p-[0.8rem]">
        <p className="m-0" role="status">
          {mode === 'flash' ? `Đã xem ${deck.length} thẻ.` : `Đúng ${score}/${deck.length} câu.`}
        </p>
        <Button
          variant="primary"
          className="mt-2"
          onClick={() => {
            setIndex(0);
            setScore(0);
          }}
        >
          Luyện lại
        </Button>
      </div>
    );
  }

  const meanings = new Map(deck.map(item => [normalizeAnswer(item.meaning), item.meaning]));
  meanings.delete(normalizeAnswer(word.meaning));
  const options = [...meanings.values()].slice(0, 3);
  options.splice((index + 1) % (options.length + 1), 0, word.meaning);

  return (
    <div className="grid min-w-0 gap-[0.8rem]">
      <p className="m-0 text-ink-muted">
        {index + 1}/{deck.length} từ
      </p>
      {mode === 'flash' ? (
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
              revealed ? 'bg-accent' : 'bg-surface-muted',
            )}
          >
            <span className="block font-reading text-[clamp(2.1rem,6vw,3.65rem)] font-bold leading-[1.09] tracking-[-0.04em] text-ink" lang="en">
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
        <form className="grid min-w-0 gap-[0.8rem]" onSubmit={check} key={index}>
          {mode === 'choice' ? (
            <fieldset className="m-0 grid min-w-0 gap-[0.6rem] border-0 p-0" disabled={correct !== null}>
              <legend className="mb-[0.8rem] p-0">
                “<span lang="en">{word.term}</span>” có nghĩa là gì?
              </legend>
              {options.map(option => (
                <label
                  className="flex min-h-12 cursor-pointer items-center gap-[0.73rem] rounded-control border border-edge px-[0.82rem] py-[0.57rem] hover:bg-surface-muted has-[input:checked]:bg-surface-muted"
                  key={option}
                >
                  <input
                    type="radio"
                    name="meaning"
                    checked={input === option}
                    onChange={() => setInput(option)}
                    className="m-0 h-[1.05rem] w-[1.05rem] flex-none appearance-auto accent-[var(--app-action)]"
                  />
                  {option}
                </label>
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
          {correct === null ? (
            <Button type="submit" variant="primary" disabled={!input.trim()} className="justify-self-start">
              Kiểm tra
            </Button>
          ) : (
            <>
              <p
                role="status"
                className={cx('m-0 inline-flex items-center gap-[0.29rem] text-ui font-bold', correct ? 'text-success' : 'text-danger')}
              >
                {correct ? 'Chính xác.' : `Đáp án: ${mode === 'choice' ? word.meaning : word.term}.`}
              </p>
              <Button variant="primary" onClick={next} className="justify-self-start">
                {index + 1 === deck.length ? 'Xem kết quả' : 'Câu tiếp'}
              </Button>
            </>
          )}
        </form>
      )}
    </div>
  );
}
