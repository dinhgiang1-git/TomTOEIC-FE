'use client';

import { Bookmark, Check, RotateCcw, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { getQuestions, getScore, topicCopy, topics, wordKey, type Topic } from '../lib/content';
import { firstLesson, type Lesson } from '../lib/progress';
import { useProgress } from './progress-provider';
import { usePreferences } from './preferences-provider';
import { usePageTitle } from './ui-text';

export function LessonView({ topic, book }: { topic: Topic; book?: { href: string; nextHref?: string } }) {
  const { progress, ready, saveLesson, flag } = useProgress();
  const [flipped, setFlipped] = useState(false);
  const { ui, preferences } = usePreferences();
  const { title, description } = topicCopy(topic, preferences.language);
  usePageTitle(title);
  const [needsAnswer, setNeedsAnswer] = useState(false);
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
  const nextHref = book ? book.nextHref : nextTopic && `/bai-hoc/${nextTopic.slug}/`;
  const results = state.completed ?? {};

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    stepTitle.current?.focus({ preventScroll: true });
    stepTitle.current?.scrollIntoView({ block: 'nearest' });
  }, [state.card, state.question, state.stage]);

  function navigate(update: Partial<Lesson>) {
    setNeedsAnswer(false);
    setFlipped(false);
    moveFocus.current = true;
    saveLesson(topic.slug, { ...state, ...update });
  }

  function beginQuiz(reset = false) {
    navigate(reset ? { stage: 'quiz', question: 0, answers: {} } : { stage: 'quiz' });
  }

  function selectAnswer(index: number) {
    setNeedsAnswer(false);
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
      setNeedsAnswer(true);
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
      <Link className="text-link back-link" href={book?.href ?? '/lo-trinh/'}>{ui(book ? 'backToBookTopics' : 'backToPath')}</Link>
      <header className="page-intro lesson-intro"><h1>{title}</h1>{description && <p>{description}</p>}</header>
      {!ready ? <p role="status">{ui('loadingProgress')}</p> :
        <>
          <ol className="lesson-steps" aria-label={ui('lessonSteps')}>
            {([['cards', ui('vocabulary')], ['quiz', ui('quiz')], ['result', ui('results')]] as const).map(([stage, name], index) => (
              <li key={stage} aria-current={state.stage === stage ? 'step' : undefined}><span>{index + 1}</span>{name}</li>
            ))}
          </ol>
          {state.stage === 'cards' && (
            <section className="study-panel" aria-labelledby="step-title">
              <h2 className="step-title" id="step-title" tabIndex={-1} ref={stepTitle}>{ui('flashcard', { current: state.card + 1, total: topic.words.length })}</h2>
              <progress value={state.card + 1} max={topic.words.length} aria-label={ui('cardProgress')} />
              <button type="button" className="flashcard" onClick={revealCard} aria-pressed={flipped}>
                <span className="flashcard-term" lang="en">{card.term}</span>
                <span className="ipa">{card.ipa && <>{card.ipa} <span aria-hidden="true">·</span>{' '}</>}{card.part === 'danh từ' ? ui('noun') : card.part}</span>
                {flipped ? <span className="card-definition">
                  <strong lang="vi">{card.meaning}</strong>
                  {card.example && <span lang="en">{card.example}</span>}
                  {card.translation && <span className="muted" lang="vi">{card.translation}</span>}
                </span> : <span className="card-hint">{ui('recallFirst')}</span>}
                <span className="flip-label"><RotateCcw size={16} aria-hidden="true" /> {flipped ? ui('hideMeaning') : ui('flipCard')}</span>
              </button>
              <div className="actions study-actions">
                <button className="button secondary" type="button" disabled={state.card === 0} onClick={() => navigate({ card: state.card - 1 })}>{ui('previousCard')}</button>
                <button className="button secondary" type="button" aria-pressed={isFlagged} onClick={toggleCardFlag}>
                  <Bookmark size={17} fill={isFlagged ? 'currentColor' : 'none'} aria-hidden="true" /> {ui('reviewLater')}
                </button>
                {state.card + 1 < topic.words.length ? (
                  <button type="button" className="button primary" onClick={() => navigate({ card: state.card + 1 })}>{ui('nextCard')}</button>
                ) : <button type="button" className="button primary" onClick={() => beginQuiz()}>{ui('startQuiz')}</button>}
              </div>
              {state.card + 1 < topic.words.length && <button type="button" className="text-link" onClick={() => beginQuiz()}>{ui('skipToQuiz')}</button>}
            </section>
          )}
          {state.stage === 'quiz' && (
            <section className="study-panel" aria-labelledby="step-title">
              <h2 id="step-title" className="step-title" tabIndex={-1} ref={stepTitle}>{ui('question', { current: state.question + 1, total: questions.length })}</h2>
              <progress value={questions.filter(item => state.answers[item.id] !== undefined).length} max={questions.length} aria-label={ui('answered')} />
              <fieldset className="quiz-options">
                <legend>
                  {question.fill ? <><span className="muted">{ui('fillWord')}</span><strong lang="en">{question.prompt}</strong></> : <strong>{ui('meaningQuestion', { term: question.word.term })}</strong>}
                </legend>
                {question.options.map((option, index) => (
                  <label className="quiz-option" key={option}>
                    <input type="radio" name="answer" checked={state.answers[question.id] === index} onChange={() => selectAnswer(index)} />
                    <span lang={question.fill ? 'en' : 'vi'}>{option}</span>
                  </label>
                ))}
              </fieldset>
              {needsAnswer && <p className="notice" role="status">{ui('answerBeforeSubmit')}</p>}
              <div className="actions study-actions">
                <button type="button" className="button secondary" disabled={state.question === 0} onClick={() => navigate({ question: state.question - 1 })}>{ui('previousQuestion')}</button>
                <button type="button" className="button primary" onClick={advanceQuiz}>{state.question + 1 < questions.length ? ui('nextQuestion') : ui('submitQuiz')}</button>
              </div>
              <button className="text-link" type="button" onClick={() => navigate({ stage: 'cards' })}>{ui('returnToCards')}</button>
            </section>
          )}
          {state.stage === 'result' && (
            <section aria-labelledby="step-title">
              <div className="study-panel result-panel">
                <h2 id="step-title" tabIndex={-1} ref={stepTitle}>{ui('lessonResults')}</h2>
                <p className="result-score">{getScore(topic, results)}<span>/{questions.length}</span></p>
                <p className="muted">{ui('correctAnswers')}</p>
                <div className="actions">
                  {nextHref ? <Link className="button primary" href={nextHref}>{ui('nextTopic')}</Link> :
                    <Link className="button primary" href={book?.href ?? '/on-tap/'}>{ui(book ? 'backToBookTopics' : 'goToReview')}</Link>}
                  <button className="button secondary" type="button" onClick={() => beginQuiz(true)}>{ui('retryQuiz')}</button>
                </div>
              </div>
              <h2 className="explanation-title">{ui('explanations')}</h2>
              <ol className="explanations">
                {questions.map(item => {
                  const right = results[item.id] === item.correctIndex;
                  const marked = progress.flags[wordKey(topic, item.word)]?.value ?? false;
                  return (
                    <li key={item.id}>
                      <div className="explanation-heading">
                        <span className={right ? 'answer-right' : 'answer-wrong'}>
                          {right ? <Check size={18} aria-hidden="true" /> : <X size={18} aria-hidden="true" />}
                          {ui(right ? 'correct' : 'incorrect')}
                        </span>
                        <strong lang="en">{item.word.term}</strong>
                      </div>
                      <p lang={item.fill ? 'en' : undefined}>{item.fill ? item.prompt : ui('meaningQuestion', { term: item.word.term })}</p>
                      {!right && <p>{ui('youChose')} <strong>{item.options[results[item.id]] ?? ui('unanswered')}</strong>.</p>}
                      <p><strong lang="en">{item.word.term}</strong> {ui('means')} <strong lang="vi">{item.word.meaning}</strong>.</p>
                      {item.word.example && <p lang="en">{item.word.example}</p>}
                      {item.word.translation && <p className="muted" lang="vi">{item.word.translation}</p>}
                      <button className="text-link" type="button" aria-pressed={marked} onClick={() => flag(wordKey(topic, item.word), !marked)}>
                        <Bookmark size={16} fill={marked ? 'currentColor' : 'none'} aria-hidden="true" /> {ui('reviewLater')}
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
