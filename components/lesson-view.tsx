'use client';

import { Bookmark, Check, RotateCcw, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { getQuestions, getScore, topics, wordKey, type Topic } from '../lib/content';
import { firstLesson, type Lesson } from '../lib/progress';
import { useProgress } from './progress-provider';

export function LessonView({ topic }: { topic: Topic }) {
  const { progress, ready, saveLesson, flag } = useProgress();
  const [flipped, setFlipped] = useState(false);
  const [message, setMessage] = useState('');
  const stepTitle = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);
  const saved = progress.lessons[topic.slug]?.value ?? firstLesson;
  const questions = getQuestions(topic);
  const state = {
    ...saved,
    card: Math.min(saved.card, topic.words.length - 1),
    question: Math.min(saved.question, questions.length - 1),
  };
  const card = topic.words[state.card];
  const question = questions[state.question];
  const isFlagged = progress.flags[wordKey(topic, card)]?.value ?? false;
  const nextTopic = topics[topics.findIndex(item => item.slug === topic.slug) + 1];
  const results = state.completed ?? {};

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    stepTitle.current?.focus({ preventScroll: true });
    stepTitle.current?.scrollIntoView({ block: 'nearest' });
  }, [state.card, state.question, state.stage]);

  function navigate(update: Partial<Lesson>) {
    setMessage('');
    setFlipped(false);
    moveFocus.current = true;
    saveLesson(topic.slug, { ...state, ...update });
  }

  function beginQuiz(reset = false) {
    navigate(reset ? { stage: 'quiz', question: 0, answers: {} } : { stage: 'quiz' });
  }

  function selectAnswer(index: number) {
    setMessage('');
    saveLesson(topic.slug, { ...state, answers: { ...state.answers, [question.id]: index } });
  }

  function advanceQuiz() {
    const unanswered = questions.findIndex(item => state.answers[item.id] === undefined);
    if (state.question < questions.length - 1) {
      navigate({ question: state.question + 1 });
    } else if (unanswered >= 0) {
      setFlipped(false);
      moveFocus.current = unanswered !== state.question;
      if (unanswered !== state.question) saveLesson(topic.slug, { ...state, question: unanswered });
      setMessage('Hãy trả lời câu này trước khi nộp bài.');
    } else {
      navigate({ stage: 'result', completed: state.answers, completedAt: Date.now() });
    }
  }

  function revealCard() {
    setFlipped(value => !value);
    if (!progress.lessons[topic.slug]) saveLesson(topic.slug, state);
  }

  function toggleCardFlag() {
    if (!progress.lessons[topic.slug]) saveLesson(topic.slug, state);
    flag(wordKey(topic, card), !isFlagged);
  }

  return (
    <div className="lesson-layout">
      <Link className="text-link back-link" href="/lo-trinh/">Về lộ trình</Link>
      <header className="page-intro lesson-intro"><h1>{topic.title}</h1><p>{topic.description}</p></header>
      {!ready ? <p role="status">Đang tải tiến độ…</p> :
        <>
          <ol className="lesson-steps" aria-label="Các bước học">
            {([['cards', 'Từ vựng'], ['quiz', 'Trắc nghiệm'], ['result', 'Kết quả']] as const).map(([stage, name], index) => (
              <li key={stage} aria-current={state.stage === stage ? 'step' : undefined}><span>{index + 1}</span>{name}</li>
            ))}
          </ol>
          {state.stage === 'cards' && (
            <section className="study-panel" aria-labelledby="step-title">
              <h2 className="step-title" id="step-title" tabIndex={-1} ref={stepTitle}>Thẻ {state.card + 1} / {topic.words.length}</h2>
              <progress value={state.card + 1} max={topic.words.length} aria-label="Tiến độ học thẻ từ" />
              <button type="button" className="flashcard" onClick={revealCard} aria-pressed={flipped}>
                <span className="flashcard-term" lang="en">{card.term}</span>
                <span className="ipa">{card.ipa} <span aria-hidden="true">·</span> {card.part}</span>
                {flipped ? <span className="card-definition">
                  <strong>{card.meaning}</strong>
                  <span lang="en">{card.example}</span>
                  <span className="muted">{card.translation}</span>
                </span> : <span className="card-hint">Thử nhớ nghĩa của từ trước khi lật thẻ.</span>}
                <span className="flip-label"><RotateCcw size={16} aria-hidden="true" /> {flipped ? 'Ẩn nghĩa' : 'Lật thẻ'}</span>
              </button>
              <div className="actions study-actions">
                <button className="button secondary" type="button" disabled={state.card === 0} onClick={() => navigate({ card: state.card - 1 })}>Thẻ trước</button>
                <button className="button secondary" type="button" aria-pressed={isFlagged} onClick={toggleCardFlag}>
                  <Bookmark size={17} fill={isFlagged ? 'currentColor' : 'none'} aria-hidden="true" /> Cần ôn lại
                </button>
                {state.card + 1 < topic.words.length ? (
                  <button type="button" className="button primary" onClick={() => navigate({ card: state.card + 1 })}>Thẻ tiếp</button>
                ) : <button type="button" className="button primary" onClick={() => beginQuiz()}>Làm trắc nghiệm</button>}
              </div>
              {state.card + 1 < topic.words.length && <button type="button" className="text-link" onClick={() => beginQuiz()}>Chuyển sang trắc nghiệm</button>}
            </section>
          )}
          {state.stage === 'quiz' && (
            <section className="study-panel" aria-labelledby="step-title">
              <h2 id="step-title" className="step-title" tabIndex={-1} ref={stepTitle}>Câu {state.question + 1} / {questions.length}</h2>
              <progress value={questions.filter(item => state.answers[item.id] !== undefined).length} max={questions.length} aria-label="Số câu đã trả lời" />
              <fieldset className="quiz-options">
                <legend>
                  {question.fill ? <><span className="muted">Điền từ thích hợp</span><strong lang="en">{question.prompt}</strong></> : <strong>{question.prompt}</strong>}
                </legend>
                {question.options.map((option, index) => (
                  <label className="quiz-option" key={option}>
                    <input type="radio" name="answer" checked={state.answers[question.id] === index} onChange={() => selectAnswer(index)} />
                    <span lang={question.fill ? 'en' : undefined}>{option}</span>
                  </label>
                ))}
              </fieldset>
              {message && <p className="notice" role="status">{message}</p>}
              <div className="actions study-actions">
                <button type="button" className="button secondary" disabled={state.question === 0} onClick={() => navigate({ question: state.question - 1 })}>Câu trước</button>
                <button type="button" className="button primary" onClick={advanceQuiz}>{state.question + 1 < questions.length ? 'Câu tiếp' : 'Nộp bài'}</button>
              </div>
              <button className="text-link" type="button" onClick={() => navigate({ stage: 'cards' })}>Xem lại thẻ từ</button>
            </section>
          )}
          {state.stage === 'result' && (
            <section aria-labelledby="step-title">
              <div className="study-panel result-panel">
                <h2 id="step-title" tabIndex={-1} ref={stepTitle}>Kết quả bài học</h2>
                <p className="result-score">{getScore(topic, results)}<span>/{questions.length}</span></p>
                <p className="muted">câu trả lời đúng</p>
                <div className="actions">
                  {nextTopic ? <Link className="button primary" href={`/bai-hoc/${nextTopic.slug}/`}>Học chủ đề tiếp theo</Link> :
                    <Link className="button primary" href="/on-tap/">Đến phần ôn tập</Link>}
                  <button className="button secondary" type="button" onClick={() => beginQuiz(true)}>Làm lại trắc nghiệm</button>
                </div>
              </div>
              <h2 className="explanation-title">Lời giải từng câu</h2>
              <ol className="explanations">
                {questions.map(item => {
                  const right = results[item.id] === item.correctIndex;
                  const marked = progress.flags[wordKey(topic, item.word)]?.value ?? false;
                  return (
                    <li key={item.id}>
                      <div className="explanation-heading">
                        <span className={right ? 'answer-right' : 'answer-wrong'}>
                          {right ? <Check size={18} aria-hidden="true" /> : <X size={18} aria-hidden="true" />}
                          {right ? 'Đúng' : 'Sai'}
                        </span>
                        <strong lang="en">{item.word.term}</strong>
                      </div>
                      <p>{item.prompt}</p>
                      {!right && <p>Bạn chọn <strong>{item.options[results[item.id]] ?? 'Chưa trả lời'}</strong>.</p>}
                      <p><strong lang="en">{item.word.term}</strong> nghĩa là <strong>{item.word.meaning}</strong>.</p>
                      <p lang="en">{item.word.example}</p>
                      <p className="muted">{item.word.translation}</p>
                      <button className="text-link" type="button" aria-pressed={marked} onClick={() => flag(wordKey(topic, item.word), !marked)}>
                        <Bookmark size={16} fill={marked ? 'currentColor' : 'none'} aria-hidden="true" /> Cần ôn lại
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}
        </>}
    </div>
  );
}
