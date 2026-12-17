'use client';
import { usePremiumPrompt } from '../premium-prompt';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { CheckCheck, ChevronRight, BookOpen } from 'lucide-react';
import { CompletionConfetti } from './completion-confetti';
import { useAnswerFeedback } from './use-answer-feedback';
export function LessonMasteryBanner({
  learned,
  total,
  celebration = 0,
  nextHref,
  en = false,
}: {
  learned: number;
  total: number;
  celebration?: number;
  nextHref?: string;
  en?: boolean;
}) {
  const promptPremium = usePremiumPrompt();
  const complete = total > 0 && learned === total,
    feedback = useAnswerFeedback(),
    played = useRef(0);
  useEffect(() => {
    if (complete && celebration > played.current) {
      played.current = celebration;
      feedback.playComplete('great');
    }
  }, [complete, celebration, feedback.playComplete]);
  return (
    <div
      className="lesson-mastery-banner relative isolate h-[8rem] overflow-hidden rounded-card border-2 border-edge bg-surface px-4 py-3 sm:h-[6.5rem]"
      data-complete={complete || undefined}
    >
      {complete && celebration > 0 && <CompletionConfetti key={celebration} />}
      <div className="relative z-[1] flex h-full items-center gap-3">
        <span
          className={`grid size-11 shrink-0 place-items-center rounded-control border-2 border-edge ${complete ? 'bg-accent' : 'bg-surface-muted'}`}
          aria-hidden="true"
        >
          {complete ? (
            <CheckCheck className={celebration > 0 ? 'check-pop' : ''} />
          ) : (
            <BookOpen size={22} />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="m-0 font-bold" role="status">
            {complete
              ? en
                ? 'Lesson mastered!'
                : 'Bạn đã nắm trọn bài học!'
              : en
                ? 'One pattern at a time'
                : 'Vững từng mẫu, chắc từng bài'}
          </p>
          <p className="m-0 text-caption text-ink-muted">
            {learned}/{total} {en ? 'patterns marked learned' : 'mẫu đã đánh dấu nắm vững'}
          </p>
          {complete && nextHref && (
            <Link
              aria-haspopup={nextHref.startsWith('/nang-cap/') ? 'dialog' : undefined}
              onClick={
                nextHref.startsWith('/nang-cap/')
                  ? event => promptPremium('grammar', undefined, event)
                  : undefined
              }
              href={nextHref}
              scroll={false}
              className="mt-1 inline-flex min-h-8 items-center gap-1 text-ui font-semibold text-link underline underline-offset-4"
            >
              {nextHref.startsWith('/nang-cap/')
                ? en
                  ? 'Unlock the next lesson with Premium'
                  : 'Mở bài tiếp theo với Premium'
                : en
                  ? 'Next lesson'
                  : 'Sang bài học tiếp theo'}
              <ChevronRight size={16} />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
