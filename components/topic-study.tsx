'use client';

import Image from 'next/image';
import Link from 'next/link';
import { BookOpen, Check, ChevronLeft, ChevronRight, Keyboard, Layers, Headphones, Shuffle, Play, Pause, Star, X, PencilLine, Puzzle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { topicCopy, topics, wordKey, type Topic } from '../lib/content';
import { normalizeAnswer, fillPrompt } from '../lib/vocabulary';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { SpeakButton } from './speak-button';
import { usePageTitle } from './ui-text';
import { StudyShortcuts } from './study-shortcuts';
import { TopicFlashcard } from './topic-flashcard';

const modes = [
  ['flash', Layers, 'Flashcard', 'Flashcards'],
  ['choice', BookOpen, 'Trắc nghiệm', 'Quiz'],
  ['typing', Keyboard, 'Gõ từ', 'Typing'],
  ['fill', PencilLine, 'Điền câu', 'Gap fill'],
  ['listening', Headphones, 'Nghe chép', 'Dictation'],
  ['match', Puzzle, 'Ghép từ', 'Matching'],
] as const;
type Mode = typeof modes[number][0];

export function TopicStudy({ topic, cover, bookHref, level }: { topic: Topic; cover: string; bookHref: string; level: string }) {
  const { preferences, ui } = usePreferences();
  const { progress, ready, saveLesson, flag } = useProgress();
  const en = preferences.language === 'en';
  const label = (vi: string, english: string) => en ? english : vi;
  const { title } = topicCopy(topic, preferences.language);
  usePageTitle(title);
  const [order, setOrder] = useState(topic.words.map((_, index) => index));
  const [position, setPosition] = useState(0);
  const [mode, setMode] = useState<Mode>('flash');
  const [example, setExample] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [automatic, setAutomatic] = useState(false);
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState<boolean | null>(null);
  const [matching, setMatching] = useState<number | null>(null);
  const [matched, setMatched] = useState<number[]>([]);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, boolean>>({});
  const [typingAnswers, setTypingAnswers] = useState<Record<string, boolean>>({});
  const [fillAnswers, setFillAnswers] = useState<Record<string, boolean>>({});
  const typingInput = useRef<HTMLInputElement>(null);
  const word = topic.words[order[position]];
  const saved = progress.lessons[topic.slug]?.value;
  const known = saved?.knownWords ?? {};
  const knownCount = topic.words.filter(item => known[item.term]).length;
  const prompt = fillPrompt(word);
  const expectedOption = mode === 'fill' ? word.term : word.meaning;
  const distractors = [...new Set([
    ...topic.words.map(item => mode === 'fill' ? item.term : item.meaning),
    ...topics.flatMap(item => item.words.map(entry => mode === 'fill' ? entry.term : entry.meaning)),
  ])].filter(option => normalizeAnswer(option) !== normalizeAnswer(expectedOption)).slice(0, 3);
  const options = [...distractors];
  options.splice(order[position] % (distractors.length + 1), 0, expectedOption);
  const choiceAnswers = mode === 'fill' ? fillAnswers : quizAnswers;
  const quizCorrect = Object.values(choiceAnswers).filter(Boolean).length;
  const quizAnswered = Object.keys(choiceAnswers).length;
  const typingCorrect = Object.values(typingAnswers).filter(Boolean).length;
  const typingAnswered = Object.keys(typingAnswers).length;

  useEffect(() => {
    if (mode === 'typing' && result === null) typingInput.current?.focus({ preventScroll: true });
  }, [mode, position, result]);

  function advance() {
    setPosition(current => (current + 1) % order.length);
    setRevealed(false);
    setAnswer('');
    setResult(null);
  }
  function remember(value: boolean) {
    const knownWords = { ...known, [word.term]: value };
    saveLesson(topic.slug, { ...(saved ?? { stage: 'cards', card: 0, question: 0, answers: {} }), knownWords });
    advance();
  }
  useEffect(() => {
    if (!automatic || mode !== 'flash') return;
    const timer = window.setInterval(() => {
      setPosition(current => (current + 1) % order.length);
      setRevealed(false);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [automatic, mode, order.length]);
  useEffect(() => {
    function keydown(event: globalThis.KeyboardEvent) {
      if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.isComposing || document.querySelector('dialog[open]')) return;
      const target = event.target;
      const editing = target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable="true"]');
      if (mode !== 'flash' && mode !== 'match' && result !== null && (event.key === 'Enter' || (event.code === 'Space' && !editing))) {
        event.preventDefault();
        advance();
        return;
      }
      if (!editing && (mode === 'choice' || mode === 'fill') && result === null && /^[1-4]$/.test(event.key)) {
        const option = options[Number(event.key) - 1];
        if (option) { event.preventDefault(); check(option); }
      }
    }
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  });
  function changeMode(value: Mode) {
    if (value === 'choice' && mode !== 'choice') { setQuizAnswers({}); setPosition(0); }
    if (value === 'typing' && mode !== 'typing') { setTypingAnswers({}); setPosition(0); }
    if (value === 'fill' && mode !== 'fill') { setFillAnswers({}); setPosition(0); }
    setMode(value); setAutomatic(false); setResult(null); setAnswer(''); setRevealed(false); setMatching(null); setMatched([]);
  }
  function shuffle() {
    setQuizAnswers({});
    setTypingAnswers({});
    setFillAnswers({});
    const next = [...order];
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [next[i], next[j]] = [next[j], next[i]];
    }
    setOrder(next); setPosition(0); setRevealed(false); setAnswer(''); setResult(null);
  }
  function check(value: string) {
    if (result !== null) return;
    const correct = normalizeAnswer(value) === normalizeAnswer(mode === 'choice' ? word.meaning : word.term);
    setAnswer(value);
    setResult(correct);
    if (mode === 'choice') setQuizAnswers(current => ({ ...current, [word.term]: correct }));
    if (mode === 'typing') setTypingAnswers(current => ({ ...current, [word.term]: correct }));
    if (mode === 'fill') setFillAnswers(current => ({ ...current, [word.term]: correct }));
  }

  return <section className="study-catalog topic-study">
    <header className="study-catalog-intro">
      <div className="topic-study-top">
        <Link className="book-topics-back text-link" href={bookHref}><ChevronLeft size={17} />{label('Về cuốn', 'Back to book')} {level}</Link>
        <StudyShortcuts onOpen={() => setAutomatic(false)} />
      </div>
      <div className="book-topics-meta"><span className="book-topics-tag"><BookOpen size={16} />{level} · {label('Chủ đề', 'Topic')}</span><span>{ui('wordCount', { count: topic.words.length })}</span></div>
      <h1><Star aria-hidden="true" /><span>{title}</span></h1>
    </header>

    <div className="topic-study-toolbar">
      {mode === 'flash' && <div className="topic-study-tabs">
        <button className="button secondary" aria-pressed={!example} onClick={() => { setExample(false); setRevealed(false); }}>{ui('vocabulary')}</button>
        <button className="button secondary" aria-pressed={example} disabled={!topic.words.some(item => item.example)} onClick={() => { setExample(true); setRevealed(false); }}>{label('Ví dụ', 'Examples')}</button>
      </div>}
      <div className="actions topic-study-toolbar-actions">
        <span className="topic-study-counter" aria-live="polite">
          {mode === 'match' ? `${matched.length}/${topic.words.length}` : `${position + 1}/${order.length}`}
        </span>
        {mode === 'flash' && <button className="button secondary" aria-pressed={automatic} onClick={() => setAutomatic(!automatic)}>{automatic ? <Pause size={16} /> : <Play size={16} />}{label('Tự động', 'Auto play')}</button>}
        {mode !== 'match' && <button className="button secondary" onClick={shuffle}><Shuffle size={16} />{label('Xáo trộn', 'Shuffle')}</button>}
      </div>
    </div>

    <section className={`topic-study-player${mode === 'choice' || mode === 'fill' ? ' topic-quiz-player' : ''}${mode === 'typing' ? ' topic-typing-player' : ''}${mode === 'fill' ? ' topic-fill-player' : ''}`} aria-label={label('Luyện từ vựng', 'Vocabulary practice')}>
      <div className="topic-study-audio">
        {(mode === 'typing' || mode === 'fill') && <span className="topic-typing-hint">{label('Bí quá thì nghe', 'Need a hint? Listen')}</span>}
        <SpeakButton shortcut text={((mode === 'flash' && example) || mode === 'fill') && word.example ? word.example : word.term} />
      </div>
      {mode === 'typing' ? <div className="topic-typing">
        <header className="topic-typing-prompt">
          <h2 lang="vi">{word.meaning}</h2>
          <span className="topic-part">{word.part === 'danh từ' ? ui('noun') : word.part}</span>
        </header>
        <form className="topic-typing-form" onSubmit={event => { event.preventDefault(); if (answer.trim()) check(answer); }}>
          <input ref={typingInput} aria-label={label('Gõ từ tiếng Anh', 'Type the English word')} placeholder={label('Gõ từ tiếng Anh…', 'Type the English word…')}
            lang="en" autoComplete="off" autoCapitalize="none" spellCheck={false} value={answer} disabled={result !== null}
            data-result={result === null ? undefined : result ? 'correct' : 'incorrect'}
            onChange={event => setAnswer(event.target.value)} />
          {result === null ?
            <button type="submit" className="button primary" disabled={!answer.trim()}><Keyboard size={18} />{label('Kiểm tra', 'Check answer')}</button> :
            <button type="button" className="button primary" onClick={advance}>{label('Câu tiếp', 'Next question')}<ChevronRight size={18} /></button>}
        </form>
        <div className="topic-typing-feedback" role="status">
          {result === null ?
            <button type="button" className="text-link" onClick={() => {
              setResult(false);
              setTypingAnswers(current => ({ ...current, [word.term]: false }));
            }}>{label('Xem đáp án', 'Show answer')}</button> :
            <p>{ui(result ? 'correct' : 'incorrect')} · <strong lang="en">{word.term}</strong>{word.ipa && <span className="ipa"> {word.ipa}</span>}</p>}
        </div>
        <footer className="topic-quiz-footer">
          <span aria-label={ui('question', { current: position + 1, total: order.length })}>{position + 1}/{order.length}</span>
          <span aria-live="polite">{typingCorrect}/{typingAnswered} {label('đúng', 'correct')}</span>
        </footer>
      </div> : mode === 'choice' || mode === 'fill' ? <div className="topic-quiz">
        <header className="topic-quiz-word">
          {mode === 'fill' ? <>
            <h2 lang="en">{result === null ? prompt : word.example}</h2>
            {word.translation && <p className="topic-fill-translation" lang="vi">{word.translation}</p>}
          </> : <>
            <h2 lang="en">{word.term}</h2>
            <span className="topic-part">{word.part === 'danh từ' ? ui('noun') : word.part}</span>
            {word.ipa && <p className="ipa">{word.ipa}</p>}
          </>}
        </header>
        <div className="topic-quiz-options" role="group" aria-label={mode === 'fill' ? label('Chọn từ còn thiếu', 'Choose the missing word') : label('Chọn nghĩa đúng', 'Choose the correct meaning')}>
          {options.map((option, index) => {
            const correct = normalizeAnswer(option) === normalizeAnswer(expectedOption);
            const selected = answer === option;
            const state = result === null ? undefined : correct ? 'correct' : selected ? 'incorrect' : undefined;
            return <button type="button" className="button secondary topic-quiz-option" key={option} disabled={result !== null}
              data-result={state} onClick={() => check(option)}>
              <span className="topic-quiz-key" aria-hidden="true">{index + 1}</span>
              <span lang={mode === 'fill' ? 'en' : 'vi'}>{option}</span>
              {state && (correct ? <Check size={19} aria-label={ui('correct')} /> : <X size={19} aria-label={ui('incorrect')} />)}
            </button>;
          })}
        </div>
        <div className="topic-quiz-feedback" role="status">
          {result !== null && <><span>{ui(result ? 'correct' : 'incorrect')} · <strong lang={mode === 'fill' ? 'en' : 'vi'}>{expectedOption}</strong></span>
            <button type="button" className="button primary" onClick={advance}>{label('Câu tiếp', 'Next question')}<ChevronRight size={17} /></button></>}
        </div>
        <footer className="topic-quiz-footer">
          <span aria-label={ui('question', { current: position + 1, total: order.length })}>{position + 1}/{order.length}</span>
          <span aria-live="polite">{quizCorrect}/{quizAnswered} {label('đúng', 'correct')}</span>
        </footer>
      </div> : mode === 'match' ? <div className="topic-match">
        <h2>{label('Ghép từ với nghĩa', 'Match words to meanings')}</h2>
        <div className="topic-match-columns">
          <div>{topic.words.map((item, index) => <button className="button secondary" key={item.term} disabled={matched.includes(index)} aria-pressed={matching === index} onClick={() => { setMatching(index); setResult(null); }}>{item.term}</button>)}</div>
          <div>{[...topic.words].reverse().map(item => {
            const index = topic.words.indexOf(item);
            return <button className="button secondary" key={item.term} disabled={matched.includes(index) || matching === null} onClick={() => {
              const correct = matching === index;
              setResult(correct);
              if (correct) { setMatched([...matched, index]); setMatching(null); }
            }}>{item.meaning}</button>;
          })}</div>
        </div>
        <p role="status">{matched.length}/{topic.words.length} {label('cặp đã ghép', 'pairs matched')}{result !== null && <> · {ui(result ? 'correct' : 'incorrect')}</>}</p>
        {matched.length === topic.words.length && <button className="button secondary" onClick={() => { setMatched([]); setResult(null); }}>{label('Chơi lại', 'Play again')}</button>}
      </div> : mode === 'flash' ? <TopicFlashcard key={`${word.term}-${example}`} word={word} cover={cover} example={example} revealed={revealed}
        onFlip={() => setRevealed(!revealed)} part={word.part === 'danh từ' ? ui('noun') : word.part}
        flipLabel={ui(revealed ? 'hideMeaning' : 'flipCard')} /> : <div className="topic-study-dictation">
        <Image className="topic-study-image" src={`/topics/${cover}.webp`} alt="" width={416} height={234} unoptimized />
        <div className="topic-study-question">
          <h2>{label('Nghe và gõ từ bạn nghe được', 'Listen and type the word')}</h2>
          <form className="actions" onSubmit={event => { event.preventDefault(); check(answer); }}>
            <input aria-label={label('Câu trả lời', 'Your answer')} lang="en" autoComplete="off" value={answer} disabled={result !== null} onChange={event => setAnswer(event.target.value)} />
            <button className="button primary" disabled={!answer.trim() || result !== null}>{ui('checkAnswer')}</button>
          </form>
          <p className="topic-study-dictation-feedback" role="status">{result !== null ? <>{ui(result ? 'correct' : 'incorrect')} · <strong lang="en">{word.term}</strong> — <span lang="vi">{word.meaning}</span></> : '\u00A0'}</p>
        </div>
      </div>}
      {mode !== 'choice' && mode !== 'typing' && mode !== 'fill' && <div className="topic-study-player-footer">
        {mode === 'flash' ? <>
          <button className="button secondary" disabled={!ready} onClick={() => remember(false)}><X size={18} />{label('Chưa thuộc', 'Still learning')}</button>
          <button className="button primary" disabled={!ready} onClick={() => remember(true)}><Check size={18} />{label('Đã thuộc', 'Known')}</button>
        </> : mode !== 'match' && <button className="button primary" onClick={advance}>{label('Từ tiếp', 'Next word')}<ChevronRight size={18} /></button>}
      </div>}
    </section>

    <section className="topic-study-modes" aria-label={label('Chọn chế độ học', 'Choose a study mode')}>
      <h2>{label('Chọn chế độ khác', 'Choose a study mode')}</h2>
      <div>{modes.map(([value, Icon, vi, english]) => <button key={value} className="button secondary" aria-pressed={mode === value} disabled={value === 'fill' && !topic.words.every(item => fillPrompt(item))} onClick={() => changeMode(value)}>
        <Icon size={20} /><span>{label(vi, english)}</span>
      </button>)}</div>
    </section>

    <section className="topic-word-section">
      <div className="topic-study-list-heading">
        <h2>{label('Danh sách từ vựng', 'Vocabulary list')}</h2>
        <span>{knownCount}/{topic.words.length} {label('đã thuộc', 'known')}</span>
        <button className="button secondary" disabled={!ready} aria-pressed={topic.words.every(item => progress.flags[wordKey(topic, item)]?.value)} onClick={() => {
          const add = !topic.words.every(item => progress.flags[wordKey(topic, item)]?.value);
          topic.words.forEach(item => flag(wordKey(topic, item), add));
        }}><Star size={17} />{label('Ôn tập cả bộ', 'Review this set')}</button>
      </div>
      <div className="topic-word-grid">{topic.words.map((item, index) => {
        const isFlagged = progress.flags[wordKey(topic, item)]?.value ?? false;
        return <article className="topic-word-card" key={item.term}>
          <div className="topic-word-definition">
            <div className="topic-word-term"><small>{index + 1}</small><h3 lang="en">{item.term}</h3><span className="topic-part">{item.part === 'danh từ' ? ui('noun') : item.part}</span></div>
            <div>{item.ipa && <p className="ipa">{item.ipa}</p>}<strong lang="vi">{item.meaning}</strong></div>
            <div className="topic-word-actions"><SpeakButton text={item.term} /><button className="button secondary" disabled={!ready} aria-label={ui('reviewLater')} aria-pressed={isFlagged} onClick={() => flag(wordKey(topic, item), !isFlagged)}><Star size={17} fill={isFlagged ? 'currentColor' : 'none'} /></button></div>
          </div>
          {item.example && <div className="topic-word-example"><Image src={`/topics/${cover}.webp`} alt="" width={100} height={70} unoptimized /><div><p lang="en">{item.example}</p><p lang="vi" className="muted">{item.translation}</p></div><SpeakButton text={item.example} /></div>}
        </article>;
      })}</div>
    </section>
  </section>;
}
