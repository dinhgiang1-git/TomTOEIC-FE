'use client';

import { useState, type FormEvent } from 'react';
import type { Word } from '../lib/content';
import { fillPrompt, normalizeAnswer } from '../lib/vocabulary';
import { SpeakButton } from './speak-button';

const modes = [
  { id: 'flash', label: 'Thẻ lật' },
  { id: 'choice', label: 'Trắc nghiệm' },
  { id: 'typing', label: 'Gõ từ' },
  { id: 'fill', label: 'Điền câu' },
] as const;
type Mode = typeof modes[number]['id'];

export function VocabularyPractice({ words }: { words: Word[] }) {
  const [mode, setMode] = useState<Mode>('flash');
  const uniqueMeanings = new Set(words.map(word => normalizeAnswer(word.meaning)));
  const deck = mode === 'fill' ? words.filter(word => fillPrompt(word) !== null) : words;

  return <section className="study-panel practice-panel" aria-labelledby="practice-title">
    <h2 id="practice-title">Luyện bộ từ</h2>
    <div className="actions" role="group" aria-label="Chế độ luyện từ">
      {modes.map(item => (
        <button className="button secondary" type="button" key={item.id} aria-pressed={mode === item.id}
          disabled={(item.id === 'choice' && uniqueMeanings.size < 2) || (item.id === 'fill' && !words.some(fillPrompt))}
          onClick={() => setMode(item.id)}>{item.label}</button>
      ))}
    </div>
    <PracticeRound key={mode} mode={mode} deck={deck} />
  </section>;
}

function PracticeRound({ mode, deck }: { mode: Mode; deck: Word[] }) {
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

  if (!word) return <div className="practice-result">
    <p role="status">{mode === 'flash' ? `Đã xem ${deck.length} thẻ.` : `Đúng ${score}/${deck.length} câu.`}</p>
    <button type="button" className="button primary" onClick={() => { setIndex(0); setScore(0); }}>Luyện lại</button>
  </div>;

  const meanings = new Map(deck.map(item => [normalizeAnswer(item.meaning), item.meaning]));
  meanings.delete(normalizeAnswer(word.meaning));
  const options = [...meanings.values()].slice(0, 3);
  options.splice((index + 1) % (options.length + 1), 0, word.meaning);

  return <div className="practice-round">
    <p className="muted">{index + 1}/{deck.length} từ</p>
    {mode === 'flash' ? <>
      <button className="flashcard" type="button" aria-pressed={revealed} onClick={() => setRevealed(!revealed)}>
        <span className="flashcard-term" lang="en">{word.term}</span>
        {word.ipa && <span>{word.ipa}</span>}
        {revealed && <span className="card-definition">
          <strong>{word.meaning}</strong>
          {word.example && <span lang="en">{word.example}</span>}
          {word.translation && <span>{word.translation}</span>}
        </span>}
        <span className="flip-label">{revealed ? 'Ẩn nghĩa' : 'Lật xem nghĩa'}</span>
      </button>
      <div className="actions">
        <SpeakButton text={word.term} />
        <button className="button primary" type="button" onClick={next}>{index + 1 === deck.length ? 'Hoàn tất' : 'Thẻ tiếp'}</button>
      </div>
    </> : <form className="practice-round" onSubmit={check} key={index}>
      {mode === 'choice' ? <fieldset className="quiz-options" disabled={correct !== null}>
        <legend>“<span lang="en">{word.term}</span>” có nghĩa là gì?</legend>
        {options.map(option => <label className="quiz-option" key={option}>
          <input type="radio" name="meaning" checked={input === option} onChange={() => setInput(option)} />{option}
        </label>)}
      </fieldset> : <label className="study-field">
        <span>{mode === 'fill' ? 'Điền từ còn thiếu' : 'Gõ từ tiếng Anh'}</span>
        <strong lang={mode === 'fill' ? 'en' : 'vi'}>{mode === 'fill' ? fillPrompt(word) : word.meaning}</strong>
        <input type="text" lang="en" autoComplete="off" spellCheck={false} value={input}
          disabled={correct !== null} onChange={event => setInput(event.target.value)} />
      </label>}
      {correct === null ? <button type="submit" className="button primary" disabled={!input.trim()}>Kiểm tra</button> : <>
        <p role="status" className={correct ? 'answer-right' : 'answer-wrong'}>
          {correct ? 'Chính xác.' : `Đáp án: ${mode === 'choice' ? word.meaning : word.term}.`}
        </p>
        <button className="button primary" type="button" onClick={next}>{index + 1 === deck.length ? 'Xem kết quả' : 'Câu tiếp'}</button>
      </>}
    </form>}
  </div>;
}
