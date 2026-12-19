'use client';

import { CardsIcon } from '../ui/page-icons';
import Link from 'next/link';
import Image from 'next/image';
import { ChevronDown, ChevronRight, List } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { topicCopy, type Topic, type Word } from '../../lib/content';
import { useUnitLearning } from '../use-unit-learning';
import { usePreferences } from '../preferences-provider';
import { SpeakButton, stopPronunciation } from '../speak-button';
import { formatPartOfSpeech } from '../../lib/vocabulary';
import { wordImage } from '../../lib/vocabulary-api';
import { ApiFeedback } from '../api-feedback';
import { usePageTitle } from '../ui-text';
import { Button } from '../ui/button';
import { PageContainer } from '../ui/page-container';
import { VocabularyRoundComplete } from './vocabulary-round-complete';
import {
  recordRoundAnswer,
  summarizeVocabularyRound,
  type RoundAnswers,
} from '../../lib/vocabulary-round';

type Round = { id: number; words: Word[] };

export function VocabularyLearningSpace({
  topic,
  cover,
  bookHref,
  level,
  renderPlayer,
}: {
  topic: Topic;
  cover: string;
  bookHref: string;
  level: string;
  renderPlayer: (
    words: Word[],
    finish: () => void,
    report: (word: Word, correct: boolean, best?: number) => void,
    learning: ReturnType<typeof useUnitLearning>,
    initialMode: 'flash' | 'typing'
  ) => ReactNode;
}) {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const t = (vi: string, english: string) => (en ? english : vi);
  const title = topicCopy(topic, preferences.language).title;
  usePageTitle(title);
  const learning = useUnitLearning(topic);
  // Enter a topic directly with every word, including words already known.
  const [round, setRound] = useState<Round>(() => ({ id: 0, words: [...topic.words] }));
  const [completed, setCompleted] = useState<{ words: Word[]; answers: RoundAnswers } | null>(null);
  const answers = useRef<RoundAnswers>({});
  const bestStreak = useRef(0);
  const sequence = useRef(0);
  const studyHeading = useRef<HTMLHeadingElement>(null);
  const known = topic.words.filter(learning.known).length;
  function focusHeading() {
    requestAnimationFrame(() => {
      studyHeading.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    });
  }
  function start(words: Word[]) {
    if (!words.length || !learning.ready || learning.saving) return;
    stopPronunciation();
    answers.current = {};
    bestStreak.current = 0;
    learning.resetPoints();
    setCompleted(null);
    setRound({ id: ++sequence.current, words: [...words] });
    focusHeading();
  }
  function finish() {
    stopPronunciation();
    setCompleted({ words: round.words, answers: { ...answers.current } });
    focusHeading();
  }
  const summary = completed ? summarizeVocabularyRound(completed.words, completed.answers) : null;
  return (
    <PageContainer
      as="section"
      className="@container min-w-0 max-w-[64rem] py-[clamp(0.8rem,3vw,2.25rem)]"
    >
      <nav
        aria-label={t('Điều hướng phân cấp', 'Breadcrumb')}
        className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted"
      >
        <Link href="/so-tay-tu-vung/bo-tu/" className="text-link underline underline-offset-4">
          {t('Bộ từ vựng', 'Vocabulary sets')}
        </Link>
        <ChevronRight size={13} aria-hidden="true" />
        <Link href={bookHref} className="text-link underline underline-offset-4">
          {level}
        </Link>
        <ChevronRight size={13} aria-hidden="true" />
        <span aria-current="page">{title}</span>
      </nav>
      <div className="sketch-surface overflow-hidden rounded-card border-2 border-edge bg-surface shadow-[3px_3px_0_var(--nh-shadow-color)] dark:border-edge/85">
        <header className="px-4 pt-5 sm:px-6 sm:pt-6">
          <p className="mb-1.5 mt-0 text-xs font-semibold text-link">
            {level} · {topic.words.length} {t('từ vựng', 'words')}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="flex items-center gap-2.5 m-0 text-[clamp(1.65rem,3vw,2.2rem)] font-bold leading-tight">
              <CardsIcon />
              <span className="min-w-0 [overflow-wrap:anywhere]">{title}</span>
            </h1>
            {!completed && (
              <Button
                size="xs"
                variant="ghost"
                disabled={learning.saving || Boolean(learning.error)}
                onClick={finish}
              >
                {t('Kết thúc lượt', 'End round')}
              </Button>
            )}
          </div>
        </header>
        {learning.loadError && (
          <div className="px-4 sm:px-6">
            <ApiFeedback error={learning.loadError} retry={learning.retry} />
          </div>
        )}
        <section
          aria-labelledby="vocabulary-round-title"
          className="min-w-0 px-4 py-5 sm:px-6 sm:py-6"
        >
          <h2 ref={studyHeading} tabIndex={-1} id="vocabulary-round-title" className="sr-only">
            {completed
              ? t('Tổng kết lượt học', 'Round summary')
              : t('Lượt học của bạn', 'Your study round')}
          </h2>
          {completed && summary ? (
            <VocabularyRoundComplete
              bestStreak={bestStreak.current}
              pointsEarned={learning.pointsEarned}
              summary={summary}
              known={known}
              total={topic.words.length}
              remote={learning.remote}
              en={en}
              bookHref={bookHref}
              onReview={() => start(summary.review)}
              onRestart={() => start(completed.words)}
              onStudyAll={
                completed.words.length < topic.words.length ? () => start(topic.words) : undefined
              }
            />
          ) : round.words.length ? (
            <div key={round.id}>
              {renderPlayer(
                round.words,
                finish,
                (word, correct, best) => {
                  if (best) bestStreak.current = Math.max(bestStreak.current, best);
                  answers.current = recordRoundAnswer(round.words, answers.current, word, correct);
                },
                learning,
                'flash'
              )}
            </div>
          ) : (
            <p role="status">{t('Chủ đề này chưa có từ vựng.', 'This topic has no words yet.')}</p>
          )}
        </section>
      </div>
      {topic.words.length > 0 && (
        <section
          aria-labelledby="vocabulary-word-list-title"
          className="mt-6 min-w-0 overflow-hidden rounded-card border border-line bg-surface"
        >
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line/60 px-4 py-4 sm:px-5">
            <div className="flex items-center gap-2.5">
              <List size={18} className="text-ink-muted" aria-hidden="true" />
              <h2 id="vocabulary-word-list-title" className="m-0 text-lg font-bold">
                {t('Danh sách từ vựng', 'Vocabulary list')}
              </h2>
            </div>
            <span className="rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium tabular-nums text-ink-muted">
              {topic.words.length} {t('từ vựng', 'words')}
            </span>
          </header>
          <ol className="m-0 grid list-none grid-cols-1 gap-px bg-line/50 p-0 @[42rem]:grid-cols-2">
            {topic.words.map((word, index) => (
              <li
                key={word.id ?? `${word.term}-${index}`}
                className="flex items-start gap-3 bg-surface p-3.5 transition-colors duration-150 hover:bg-surface-muted sm:gap-3.5 sm:px-5 sm:py-4 motion-reduce:transition-none"
              >
                <Image
                  src={wordImage(word, cover)}
                  alt=""
                  width={80}
                  height={80}
                  unoptimized
                  className="h-16 w-16 shrink-0 rounded-xl border border-line/50 bg-[#f8f7f2] object-cover sm:h-[4.5rem] sm:w-[4.5rem]"
                />
                <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <h3 className="m-0 text-lg font-bold" lang="en">
                      {word.term}
                    </h3>
                    {word.ipa && <span className="text-xs text-ink-muted">{word.ipa}</span>}
                    {word.part && (
                      <span className="text-xs italic text-ink-muted" lang="en">
                        {formatPartOfSpeech(word.part)}
                      </span>
                    )}
                  </div>
                  <p className="mb-0 mt-1 text-sm leading-snug" lang="vi">
                    {word.meaning}
                  </p>
                  {(word.example ||
                    word.translation ||
                    Boolean(word.additionalMeanings?.length)) && (
                    <details className="group mt-2 text-sm">
                      <summary className="flex w-fit cursor-pointer list-none items-center gap-1 rounded-sm text-xs text-ink-muted transition-colors hover:text-link focus-visible:outline-2 focus-visible:outline-offset-4 group-open:text-link [&::-webkit-details-marker]:hidden">
                        <span className="group-open:hidden">{t('Chi tiết', 'Details')}</span>
                        <span className="hidden group-open:inline">
                          {t('Thu gọn', 'Show less')}
                        </span>
                        <span className="sr-only">: {word.term}</span>
                        <ChevronDown
                          size={12}
                          aria-hidden="true"
                          className="transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
                        />
                      </summary>
                      <div className="mt-2.5 space-y-2 border-l-2 border-line pl-3 leading-relaxed">
                        {word.additionalMeanings?.map(meaning => (
                          <p key={meaning.id} className="m-0" lang="vi">
                            {meaning.part && (
                              <span className="text-ink-muted">
                                ({formatPartOfSpeech(meaning.part)}){' '}
                              </span>
                            )}
                            {meaning.meaning}
                          </p>
                        ))}
                        {word.example && (
                          <p className="m-0 text-ink-muted" lang="en">
                            {word.example}
                          </p>
                        )}
                        {word.translation && (
                          <p className="m-0 italic text-ink-muted" lang="vi">
                            {word.translation}
                          </p>
                        )}
                      </div>
                    </details>
                  )}
                </div>
                <div className="shrink-0 self-start">
                  <SpeakButton
                    text={word.term}
                    audio={word.audio}
                    label={t(`Nghe phát âm: ${word.term}`, `Listen to pronunciation: ${word.term}`)}
                    iconOnly
                    size="sm"
                    buttonClassName="h-9! min-h-9! w-9! min-w-9! rounded-full border-transparent! bg-transparent! shadow-none! hover:bg-surface-muted! hover:border-line!"
                  />
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
    </PageContainer>
  );
}
