'use client';

import { useEffect, useState } from 'react';
import { useProgress } from './progress-provider';
import { formatBillingDate, loadUsage, type Usage } from '../lib/billing-api';

export function TurnHint({ en, revision }: { en: boolean; revision?: string | number }) {
  const { user } = useProgress();
  const [state, setState] = useState<{ owner: string; usage: Usage }>();
  const owner = user?.id;
  useEffect(() => {
    if (!owner) return;
    const ctrl = new AbortController();
    loadUsage(ctrl.signal)
      .then(usage => {
        if (!ctrl.signal.aborted) setState({ owner, usage });
      })
      .catch(() => {}); // Do not interrupt grading if the optional balance is unavailable.
    return () => ctrl.abort();
  }, [owner, revision]);
  if (!state || state.owner !== owner) return null;
  const { study, studyAvailable } = state.usage;
  const remaining = study.remaining;
  return (
    <span className="block text-caption text-ink-muted" role="status">
      {studyAvailable === false
        ? en
          ? 'AI grading is off. Basic feedback remains available.'
          : 'AI chưa bật. Bạn vẫn có thể chấm cơ bản.'
        : remaining > 0
          ? en
            ? remaining + ' coaching turns available now.'
            : 'Hiện còn ' + remaining + ' lượt học AI.'
          : (en
              ? 'No AI turns left. You can continue without AI. Check again at '
              : 'Hết lượt AI. Bạn vẫn có thể làm bài. Kiểm tra lại lúc ') +
            formatBillingDate(study.nextResetAt, en)}
    </span>
  );
}
