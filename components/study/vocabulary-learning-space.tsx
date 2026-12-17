'use client';

import { CardsIcon } from '../ui/page-icons';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { topicCopy, type Topic, type Word } from '../../lib/content';
import { useUnitLearning } from '../use-unit-learning';
import { usePreferences } from '../preferences-provider';
import { stopPronunciation } from '../speak-button';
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
    </PageContainer>
  );
}
