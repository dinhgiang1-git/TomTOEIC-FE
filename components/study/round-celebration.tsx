'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CheckCheck, Star, Flame } from 'lucide-react';
import { celebrationTier } from '../../lib/study-feedback';
import { loadLeaderboard } from '../../lib/leaderboard-api';
import { useProgress } from '../progress-provider';
import { usePreferences } from '../preferences-provider';
import { ProgressBar } from '../ui/progress-bar';
import { CompletionConfetti } from './completion-confetti';
import { useAnswerFeedback } from './use-answer-feedback';
import { useCountUp } from './use-count-up';
export function RoundCelebration({
  total,
  answered,
  correct,
  completed,
  bestStreak = 0,
  pointsEarned = 0,
  title,
  description,
  children,
  actions,
  kind = 'graded',
}: {
  total: number;
  answered: number;
  correct?: number;
  completed: boolean;
  bestStreak?: number;
  pointsEarned?: number;
  title?: string;
  description?: string;
  children?: ReactNode;
  actions: ReactNode;
  kind?: 'graded' | 'review' | 'view';
}) {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const { user } = useProgress();
  const measured = kind === 'graded' && correct !== undefined;
  const tier =
    kind === 'review' && completed && answered > 0
      ? 'great'
      : celebrationTier(total, measured ? correct : undefined, completed);
  const accuracy =
    total > 0 && measured
      ? Math.round((100 * Math.min(total, Math.max(0, correct!))) / total)
      : undefined;
  const correctCount = useCountUp(correct ?? answered),
    percent = useCountUp(accuracy ?? 0),
    points = useCountUp(pointsEarned);
  const [streak, setStreak] = useState<{ owner: string; days: number }>();
  const feedback = useAnswerFeedback(),
    played = useRef(false);
  useEffect(() => {
    if (!played.current && answered > 0) {
      played.current = true;
      feedback.playComplete(tier);
    }
    return () => feedback.stop();
  }, []); // one celebration per mounted round
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    void loadLeaderboard('streak', true, controller.signal)
      .then(data => {
        const value = data.self?.currentStreak;
        if (!controller.signal.aborted && Number.isInteger(value) && value! >= 0)
          setStreak({ owner: user.id, days: value! });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [user?.id]);
  const label =
    tier === 'perfect'
      ? en
        ? 'Perfect 100%'
        : 'Hoàn hảo 100%'
      : kind === 'review'
        ? en
          ? 'Review rhythm kept!'
          : 'Đã giữ nhịp ôn!'
        : tier === 'great'
          ? en
            ? 'A page of progress!'
            : 'Tiến bộ rõ rệt!'
          : en
            ? 'Every attempt counts'
            : 'Thêm một bước tiến!';
  return (
    <div
      className="round-celebration relative isolate overflow-hidden rounded-card"
      data-tier={tier}
    >
      {tier !== 'encourage' && (
        <CompletionConfetti intensity={tier === 'perfect' ? 'perfect' : 'standard'} />
      )}
      <div className="relative z-[1] mx-auto grid max-w-[42rem] justify-items-center gap-5 px-3 py-6 text-center sm:px-6 sm:py-8">
        <span
          aria-hidden="true"
          className="round-celebration-mark relative grid size-20 place-items-center rounded-card border-2 border-edge bg-accent text-ink shadow-card"
        >
          <CheckCheck size={40} />
          {tier === 'perfect' && (
            <Star className="round-celebration-star absolute -right-3 -top-3 size-8 fill-current" />
          )}
        </span>
        <div>
          <p className="m-0 text-caption font-bold uppercase tracking-wide text-link">{label}</p>
          <h3 className="mb-0 mt-3 text-page font-bold leading-tight">
            {title ??
              (completed
                ? en
                  ? 'You finished this round!'
                  : 'Bạn đã hoàn thành lượt này!'
                : en
                  ? 'See you on your next page'
                  : 'Hẹn bạn ở trang vở tiếp theo')}
          </h3>
          {description && <p className="mb-0 mt-3 text-ui text-ink-muted">{description}</p>}
        </div>
        {answered > 0 && (
          <dl
            className={`m-0 grid w-full ${measured ? 'grid-cols-3' : 'grid-cols-1'} divide-x divide-line border-y border-line py-4`}
          >
            <div>
              <dd className="m-0 tabular-nums font-bold text-section">
                {answered}/{total}
              </dd>
              <dt className="text-caption text-ink-muted">
                {kind === 'review'
                  ? en
                    ? 'Cards reviewed'
                    : 'Thẻ đã ôn'
                  : en
                    ? 'Practised'
                    : 'Đã luyện'}
              </dt>
            </div>
            {measured && (
              <>
                <div>
                  <dd className="m-0 tabular-nums font-bold text-section">
                    <span className="count-up-value" aria-hidden="true">
                      {correctCount}
                    </span>
                    <span className="sr-only">{correct}</span>
                  </dd>
                  <dt className="text-caption text-ink-muted">
                    {en ? 'Correct / recalled' : 'Làm đúng / nhớ được'}
                  </dt>
                </div>
                <div>
                  <dd className="m-0 tabular-nums font-bold text-section">
                    <span className="count-up-value" aria-hidden="true">
                      {percent}%
                    </span>
                    <span className="sr-only">{accuracy}%</span>
                  </dd>
                  <dt className="text-caption text-ink-muted">
                    {en ? 'This round' : 'Trong lượt này'}
                  </dt>
                </div>
              </>
            )}
          </dl>
        )}
        {tier === 'encourage' && total > 0 && (
          <div className="w-full">
            <ProgressBar
              value={answered}
              max={total}
              aria-label={en ? 'Practice completed' : 'Tiến độ luyện tập'}
            />
          </div>
        )}
        <div className="flex h-[4.5rem] flex-wrap content-start justify-center gap-2 overflow-y-auto text-caption">
          {bestStreak > 1 && (
            <span className="celebration-reward">
              {en ? 'Best run' : 'Chuỗi đúng dài nhất'}: {bestStreak}
            </span>
          )}
          {pointsEarned > 0 && (
            <span className="celebration-reward">
              <span className="count-up-value" aria-hidden="true">
                +{points}
              </span>
              <span className="sr-only">+{pointsEarned}</span> {en ? 'learning points' : 'điểm học'}
            </span>
          )}
          {streak && streak.owner === user?.id && streak.days > 0 && (
            <span className="celebration-reward">
              <Flame size={14} aria-hidden="true" />
              {en ? 'Study streak' : 'Chuỗi học'}: {streak.days} {en ? 'days' : 'ngày'}
            </span>
          )}
        </div>
        {children}
        <div className="grid w-full gap-3 sm:grid-cols-2">{actions}</div>
      </div>
    </div>
  );
}
