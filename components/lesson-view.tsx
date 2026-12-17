'use client';

import { CardsIcon } from './ui/page-icons';
import { Check, RotateCcw, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { getQuestions, migrateLegacyAnswers, topicCopy, topics, type Topic } from '../lib/content';
import { firstLesson, type Lesson } from '../lib/progress';
import { cx } from '../lib/ui-variants';
import { ChoiceUnavailable } from './study/choice-unavailable';
import { formatPartOfSpeech } from '../lib/vocabulary';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { speakUtterance } from './speak-button';
import { Button } from './ui/button';
import { ButtonLink } from './ui/button-link';
import { Card } from './ui/card';
import { PageContainer } from './ui/page-container';
import { ProgressBar } from './ui/progress-bar';
import { usePageTitle } from './ui-text';

export function LessonView({
  topic,
  book,
}: {
  topic: Topic;
  book?: { href: string; nextHref?: string };
}) {
  const { progress, ready, saveLesson } = useProgress();
  const [flipped, setFlipped] = useState(false);
  const { ui, preferences } = usePreferences();
  const { title, description } = topicCopy(topic, preferences.language);
  usePageTitle(title);
  const [needsAnswer, setNeedsAnswer] = useState(false);
  const stepTitle = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);
  const rawSaved = progress.lessons[topic.slug]?.value ?? firstLesson;
  const questions = useMemo(
    () => getQuestions(topic, rawSaved.quizSeed),
    [topic, rawSaved.quizSeed]
  );
  const saved = rawSaved.quizSeed
    ? rawSaved
    : {
        ...rawSaved,
        quizSeed: topic.slug,
        answers: migrateLegacyAnswers(topic, rawSaved.answers, questions),
        completed: rawSaved.completed
          ? migrateLegacyAnswers(topic, rawSaved.completed, questions)
          : undefined,
      };

  const state = {
    ...saved,
    card: Math.min(saved.card, topic.words.length - 1),
    question: Math.min(saved.question, questions.length - 1),
  };
  const card = topic.words[state.card];
  const question = questions[state.question];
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
    navigate(
      reset || !rawSaved.quizSeed || !Object.keys(saved.answers).length
        ? { stage: 'quiz', quizSeed: `${Date.now()}:${Math.random()}`, question: 0, answers: {} }
        : { stage: 'quiz' }
    );
  }

  function selectAnswer(index: number) {
    if (question.fallback) return;
    setNeedsAnswer(false);
    saveLesson(topic.slug, { ...state, answers: { ...state.answers, [question.id]: index } });
  }

  function advanceQuiz() {
    const unanswered = questions.findIndex(
      item => !item.fallback && state.answers[item.id] === undefined
    );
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
    speakUtterance(card.term, preferences.voice);
    if (!progress.lessons[topic.slug]) saveLesson(topic.slug, state);
  }

  return (
    <PageContainer variant="reading">
      <Link
        className="mb-[0.72rem] inline-flex items-center gap-[0.4rem] text-ui text-link underline underline-offset-[0.2em]"
        href={book?.href ?? '/lo-trinh/'}
      >
        {ui(book ? 'backToBookTopics' : 'backToPath')}
      </Link>
      <header className="mb-5 border-b-2 border-edge pb-[1.15rem]">
        <h1 className="flex items-center gap-2.5 m-0 mb-1.5 font-ui text-[clamp(1.75rem,3vw,2rem)] font-bold leading-[1.2] tracking-[-0.025em]">
          <CardsIcon />
          <span className="min-w-0 [overflow-wrap:anywhere]">{title}</span>
        </h1>
        {description && <p className="m-0 max-w-[58ch] text-ink-muted">{description}</p>}
      </header>
      {!ready ? (
        <p role="status">{ui('loadingProgress')}</p>
      ) : (
        <>
          <ol
            className="m-0 mb-[1.06rem] flex list-none flex-wrap items-center gap-x-[0.85rem] gap-y-[0.42rem] p-0"
            aria-label={ui('lessonSteps')}
          >
            {(
              [
                ['cards', ui('vocabulary')],
                ['quiz', ui('quiz')],
                ['result', ui('results')],
              ] as const
            ).map(([stage, name], index) => (
              <li
                key={stage}
                aria-current={state.stage === stage ? 'step' : undefined}
                className="flex items-center gap-[0.38rem] text-caption text-ink-muted aria-[current]:font-bold aria-[current]:text-link"
              >
                <span
                  className={cx(
                    'grid h-[1.56rem] w-[1.56rem] place-items-center rounded-control border border-edge text-caption font-bold',
                    state.stage === stage ? 'bg-action text-action-ink' : 'bg-surface'
                  )}
                >
                  {index + 1}
                </span>
                {name}
              </li>
            ))}
          </ol>

          {state.stage === 'cards' && (
            <Card as="section" padding="lg" aria-labelledby="step-title">
              <h2
                className="m-0 font-ui text-base font-bold leading-[1.4] text-ink-muted"
                id="step-title"
                tabIndex={-1}
                ref={stepTitle}
              >
                {ui('flashcard', { current: state.card + 1, total: topic.words.length })}
              </h2>
              <ProgressBar
                value={state.card + 1}
                max={topic.words.length}
                aria-label={ui('cardProgress')}
                className="mt-[0.55rem] mb-[1.3rem]"
              />
              <button
                type="button"
                onClick={revealCard}
                aria-pressed={flipped}
                className={cx(
                  'press-effect sketch-surface flex min-h-[17rem] w-full flex-col items-center justify-center gap-[0.55rem] rounded-control border-2 border-edge p-[clamp(1rem,4vw,2rem)] text-center shadow-card [overflow-wrap:anywhere]',
                  flipped ? 'bg-accent' : 'bg-surface-muted'
                )}
              >
                <span
                  className="block font-reading text-[clamp(2.1rem,6vw,3.65rem)] font-bold leading-[1.09] tracking-[-0.04em] text-ink"
                  lang="en"
                >
                  {card.term}
                </span>
                <span className="text-ui text-ink-muted">
                  {card.ipa && (
                    <>
                      {card.ipa} <span aria-hidden="true">·</span>{' '}
                    </>
                  )}
                  {formatPartOfSpeech(card.part)}
                </span>
                {flipped ? (
                  <span className="grid gap-[0.22rem]">
                    <strong className="text-[1.16rem] text-link" lang="vi">
                      {card.meaning}
                    </strong>
                    {card.example && <span lang="en">{card.example}</span>}
                    {card.translation && (
                      <span className="text-ink-muted" lang="vi">
                        {card.translation}
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="text-ui text-ink-muted">{ui('recallFirst')}</span>
                )}
                <span className="mt-[0.55rem] flex items-center gap-[0.45rem] text-ui font-bold text-link">
                  <RotateCcw size={16} aria-hidden="true" />{' '}
                  {flipped ? ui('hideMeaning') : ui('flipCard')}
                </span>
              </button>
              <div className="mt-[1.1rem] mb-[0.8rem] flex flex-wrap items-center gap-[0.65rem] max-[540px]:grid max-[540px]:grid-cols-2">
                <Button
                  variant="secondary"
                  disabled={state.card === 0}
                  onClick={() => navigate({ card: state.card - 1 })}
                >
                  {ui('previousCard')}
                </Button>
                {state.card + 1 < topic.words.length ? (
                  <Button
                    variant="primary"
                    className="ml-auto max-[540px]:col-span-full max-[540px]:ml-0"
                    onClick={() => navigate({ card: state.card + 1 })}
                  >
                    {ui('nextCard')}
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    className="ml-auto max-[540px]:col-span-full max-[540px]:ml-0"
                    onClick={() => beginQuiz()}
                  >
                    {ui('startQuiz')}
                  </Button>
                )}
              </div>
              {state.card + 1 < topic.words.length && (
                <button
                  type="button"
                  className="inline-flex items-center gap-[0.4rem] border-0 bg-transparent p-0 text-ui text-link underline underline-offset-[0.2em]"
                  onClick={() => beginQuiz()}
                >
                  {ui('skipToQuiz')}
                </button>
              )}
            </Card>
          )}

          {state.stage === 'quiz' && (
            <Card as="section" padding="lg" aria-labelledby="step-title">
              <h2
                id="step-title"
                className="m-0 font-ui text-base font-bold leading-[1.4] text-ink-muted"
                tabIndex={-1}
                ref={stepTitle}
              >
                {ui('question', { current: state.question + 1, total: questions.length })}
              </h2>
              <ProgressBar
                value={
                  questions.filter(item => !item.fallback && state.answers[item.id] !== undefined)
                    .length
                }
                max={questions.filter(item => !item.fallback).length}
                aria-label={ui('answered')}
                className="mt-[0.55rem] mb-[1.3rem]"
              />
              <fieldset className="m-0 grid min-w-0 gap-[0.6rem] border-0 p-0">
                <legend className="mb-[0.8rem] p-0">
                  {question.fill ? (
                    <>
                      <span className="block text-ink-muted">{ui('fillWord')}</span>
                      <strong className="block text-[1.16rem]" lang="en">
                        {question.prompt}
                      </strong>
                    </>
                  ) : (
                    <strong className="block text-[1.16rem]">
                      {ui('meaningQuestion', { term: question.word.term })}
                    </strong>
                  )}
                </legend>
                {question.fallback && (
                  <ChoiceUnavailable
                    en={preferences.language === 'en'}
                    hasNext={state.question < questions.length - 1}
                    onSkip={advanceQuiz}
                    onSwitch={() => navigate({ stage: 'cards', card: state.question })}
                    switchLabel={ui('returnToCards')}
                  />
                )}
                {question.options.map((option, index) => (
                  <label
                    className="flex min-h-12 cursor-pointer items-center gap-[0.73rem] rounded-control border border-edge px-[0.82rem] py-[0.57rem] hover:bg-surface-muted has-[input:checked]:bg-surface-muted"
                    key={option}
                  >
                    <input
                      type="radio"
                      name="answer"
                      checked={state.answers[question.id] === index}
                      onChange={() => selectAnswer(index)}
                      className="m-0 h-[1.05rem] w-[1.05rem] flex-none appearance-auto accent-[var(--app-action)]"
                    />
                    <span lang={question.fill ? 'en' : 'vi'}>{option}</span>
                  </label>
                ))}
              </fieldset>
              {needsAnswer && (
                <p
                  className="mt-3 mb-0 rounded-control border border-danger bg-danger/10 px-[0.85rem] py-[0.7rem] text-danger"
                  role="status"
                >
                  {ui('answerBeforeSubmit')}
                </p>
              )}
              <div className="mt-[1.1rem] mb-[0.8rem] flex flex-wrap items-center gap-[0.65rem] max-[540px]:grid max-[540px]:grid-cols-2">
                <Button
                  variant="secondary"
                  disabled={state.question === 0}
                  onClick={() => navigate({ question: state.question - 1 })}
                >
                  {ui('previousQuestion')}
                </Button>
                <Button
                  variant="primary"
                  className="ml-auto max-[540px]:ml-0"
                  onClick={advanceQuiz}
                >
                  {state.question + 1 < questions.length ? ui('nextQuestion') : ui('submitQuiz')}
                </Button>
              </div>
              <button
                className="inline-flex items-center gap-[0.4rem] border-0 bg-transparent p-0 text-ui text-link underline underline-offset-[0.2em]"
                type="button"
                onClick={() => navigate({ stage: 'cards' })}
              >
                {ui('returnToCards')}
              </button>
            </Card>
          )}

          {state.stage === 'result' && (
            <section aria-labelledby="step-title">
              <Card padding="lg" className="py-[1.65rem] text-center">
                <h2
                  id="step-title"
                  tabIndex={-1}
                  ref={stepTitle}
                  className="m-0 font-ui text-[clamp(1.45rem,2.4vw,1.75rem)] leading-[1.2]"
                >
                  {ui('lessonResults')}
                </h2>
                <p className="mt-2 mb-[0.15rem] font-reading text-[4.4rem] font-bold leading-[1.1] text-link">
                  {
                    questions.filter(
                      item => !item.fallback && results[item.id] === item.correctIndex
                    ).length
                  }
                  <span className="text-[0.6em] text-ink-muted">
                    /{questions.filter(item => !item.fallback).length}
                  </span>
                </p>
                <p className="m-0 text-ink-muted">{ui('correctAnswers')}</p>
                <div className="mt-[0.85rem] flex flex-wrap items-center justify-center gap-[0.65rem]">
                  {nextHref ? (
                    <ButtonLink variant="primary" href={nextHref}>
                      {ui('nextTopic')}
                    </ButtonLink>
                  ) : (
                    <ButtonLink variant="primary" href={book?.href ?? '/tu-vung/'}>
                      {ui(book ? 'backToBookTopics' : 'vocabularySetsTitle')}
                    </ButtonLink>
                  )}
                  <Button variant="secondary" onClick={() => beginQuiz(true)}>
                    {ui('retryQuiz')}
                  </Button>
                </div>
              </Card>
              <h2 className="mt-[1.55rem] mb-0 font-ui text-[clamp(1.45rem,2.4vw,1.75rem)] leading-[1.2]">
                {ui('explanations')}
              </h2>
              <ol className="mt-[0.65rem] mb-0 list-decimal pl-[1.65rem]">
                {questions.map(item => {
                  const right = !item.fallback && results[item.id] === item.correctIndex;
                  return (
                    <li
                      key={item.id}
                      className="border-b border-line pt-[0.88rem] pr-[0.15rem] pb-4 pl-[0.55rem]"
                    >
                      <div className="flex items-center gap-[0.72rem]">
                        <span
                          className={cx(
                            'inline-flex items-center gap-[0.29rem] text-ui font-bold',
                            right ? 'text-success' : 'text-danger'
                          )}
                        >
                          {right ? (
                            <Check size={18} aria-hidden="true" />
                          ) : (
                            <X size={18} aria-hidden="true" />
                          )}
                          {item.fallback
                            ? preferences.language === 'en'
                              ? 'Not enough answer choices'
                              : 'Chưa đủ lựa chọn'
                            : ui(right ? 'correct' : 'incorrect')}
                        </span>
                        <strong lang="en">{item.word.term}</strong>
                      </div>
                      <p className="my-1" lang={item.fill ? 'en' : undefined}>
                        {item.fill ? item.prompt : ui('meaningQuestion', { term: item.word.term })}
                      </p>
                      {!right && !item.fallback && (
                        <p className="my-1">
                          {ui('youChose')}{' '}
                          <strong>{item.options[results[item.id]] ?? ui('unanswered')}</strong>.
                        </p>
                      )}
                      <p className="my-1">
                        <strong lang="en">{item.word.term}</strong> {ui('means')}{' '}
                        <strong lang="vi">{item.word.meaning}</strong>.
                      </p>
                      {item.word.example && (
                        <p className="my-1" lang="en">
                          {item.word.example}
                        </p>
                      )}
                      {item.word.translation && (
                        <p className="my-1 text-ink-muted" lang="vi">
                          {item.word.translation}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          )}
        </>
      )}
    </PageContainer>
  );
}
