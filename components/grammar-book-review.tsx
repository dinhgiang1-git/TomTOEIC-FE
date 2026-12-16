'use client';
import { useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { GrammarBossQuiz } from './grammar-boss-quiz';
import { type GrammarLessonDto } from '../lib/grammar-api';
import type { BookMode, BossStatus, Review } from '../lib/grammar-studio-api';
import { trapLabel } from '../lib/review-traps';
import { Button } from './ui/button';
import { Card } from './ui/card';

export function BookReview({
  book,
  en,
  status,
  signed,
  lessons,
  lessonHref,
  onChecked,
  children,
}: {
  book: string;
  en: boolean;
  status?: BossStatus;
  signed: boolean;
  lessons: GrammarLessonDto[];
  lessonHref: (slug: string, pattern?: number) => string;
  onChecked: () => void;
  children: ReactNode;
}) {
  const [mode, setMode] = useState<BookMode>('mixed');
  const [count, setCount] = useState(15);
  const [trap, setTrap] = useState('');
  const [run, setRun] = useState<Review>();
  const router = useRouter();
  const t = (vi: string, english: string) => (en ? english : vi);
  const traps = status?.traps ?? [
    'SENTENCE_ORDER',
    'SV_AGREEMENT',
    'TENSE_VOICE',
    'WORD_FAMILY',
    'PRONOUN_CASE',
    'DETERMINER',
    'PREPOSITION',
    'CONJ_VS_PREP',
    'RELATIVE_CLAUSE',
  ];
  const chosen = traps.includes(trap) ? trap : traps[0];
  if (run)
    return (
      <div className="mb-5">
        <GrammarBossQuiz
          lessonId={book}
          storageId=""
          patterns={[]}
          initial={run}
          signed={signed}
          onChecked={onChecked}
          onClose={() => setRun(undefined)}
          lessonNames={Object.fromEntries(lessons.map((l) => [l.id, (en ? l.titleEn : l.titleVi) || l.slug]))}
          onReview={(_, row) => router.push(lessonHref(row.lessonSlug) + '&reviewPattern=' + encodeURIComponent(row.patternId))}
        />
      </div>
    );
  return (
    <>
      <Card className="mb-5 grid gap-3">
        <h2 className="m-0 text-section">
          {t('Tổng ôn toàn cuốn', 'Book review')} {book === 'c1' ? 'C1–C2' : book.toUpperCase()}
        </h2>
        <div className="flex flex-wrap gap-2">
          {(['mixed', 'weak', 'trap'] as const).map((m) => (
            <Button
              key={m}
              size="sm"
              disabled={(m === 'weak' && (!signed || !status?.weakPatternCount)) || (m === 'trap' && !traps.length)}
              pressed={mode === m}
              onClick={() => setMode(m)}
            >
              {m === 'mixed'
                ? t('Trộn ngẫu nhiên', 'Random mix')
                : m === 'trap'
                  ? t('Theo nhóm bẫy', 'By trap')
                  : t('Chỉ ôn mẫu yếu', 'Weak patterns') +
                    (status ? ' (' + status.weakPatternCount + ')' : !signed ? t(' · Đăng nhập', ' · Sign in') : '')}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {mode === 'trap' && (
            <select
              className="ctrl-field-md max-w-full rounded-control border bg-surface px-2"
              aria-label={t('Nhóm bẫy', 'Trap')}
              value={chosen}
              onChange={(e) => setTrap(e.target.value)}
            >
              {traps.map((k) => (
                <option key={k} value={k}>
                  {trapLabel(k, en)}
                </option>
              ))}
            </select>
          )}
          <select
            className="ctrl-field-md rounded-control border bg-surface px-2"
            aria-label={t('Số câu', 'Questions')}
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
          >
            {[10, 15, 20].map((n) => (
              <option key={n} value={n}>
                {n} {t('câu', 'questions')}
              </option>
            ))}
          </select>
          <Button
            variant="primary"
            disabled={(mode === 'weak' && !status?.weakPatternCount) || (mode === 'trap' && !chosen)}
            onClick={() => setRun({ mode, count, ...(mode === 'trap' ? { trap: chosen } : {}) })}
          >
            {t('Bắt đầu', 'Start')}
          </Button>
        </div>
      </Card>
      {children}
    </>
  );
}
