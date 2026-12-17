import Link from 'next/link';
import { ArrowRight, BookOpen, CheckCheck, RotateCcw } from 'lucide-react';
import type { summarizeVocabularyRound } from '../../lib/vocabulary-round';
import { Button } from '../ui/button';
import { RoundCelebration } from './round-celebration';

type Props = {
  summary: ReturnType<typeof summarizeVocabularyRound>;
  known: number;
  total: number;
  remote: boolean;
  en: boolean;
  bookHref: string;
  onReview: () => void;
  onRestart: () => void;
  onStudyAll?: () => void;
  bestStreak?: number;
  pointsEarned?: number;
};
export function VocabularyRoundComplete({
  summary,
  known,
  total,
  en,
  bookHref,
  onReview,
  onRestart,
  onStudyAll,
  bestStreak,
  pointsEarned,
}: Props) {
  const t = (vi: string, english: string) => (en ? english : vi);
  const mastered = total > 0 && known >= total;
  const percent = total ? Math.round((100 * Math.min(known, total)) / total) : 0;
  return (
    <div data-vocabulary-complete>
      <RoundCelebration
        total={summary.total}
        answered={summary.answered}
        correct={summary.correct}
        completed={summary.complete}
        bestStreak={bestStreak}
        pointsEarned={pointsEarned}
        title={mastered ? t('Bạn đã thuộc trọn chủ đề!', 'You know the whole topic!') : undefined}
        description={
          summary.review.length
            ? t(
                `Ôn lại ${summary.review.length} từ còn khó để nhớ chắc hơn nhé.`,
                `Revisit ${summary.review.length} tricky words to make them stick.`
              )
            : t('Giữ nhịp học này nhé!', 'Keep this learning rhythm going!')
        }
        actions={
          <>
            <Button variant="primary" onClick={summary.review.length ? onReview : onRestart}>
              <RotateCcw size={17} aria-hidden="true" />
              {summary.review.length
                ? t(
                    `Ôn ${summary.review.length} từ còn khó`,
                    `Review ${summary.review.length} tricky words`
                  )
                : t('Luyện lại lượt này', 'Practise this round again')}
            </Button>
            <Link
              href={bookHref}
              className="press-effect inline-flex min-h-11 items-center justify-center gap-2 rounded-control border-2 border-edge bg-surface px-4 py-2 text-ui font-semibold text-ink no-underline shadow-card"
            >
              {t('Về danh sách chủ đề', 'Back to topics')}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </>
        }
      >
        <p className="m-0 text-caption text-ink-muted">
          {t('Đã thuộc trong chủ đề', 'Known in this topic')}:{' '}
          <strong className="font-semibold text-link">
            {known}/{total} · {percent}%
          </strong>
        </p>
        {onStudyAll && (
          <Button variant="ghost" size="sm" onClick={onStudyAll}>
            <BookOpen size={15} />
            {t('Học lại cả chủ đề', 'Practise the whole topic')}
          </Button>
        )}
      </RoundCelebration>
    </div>
  );
}
