import { bookProgressPresentation, type BookProgressDisplay } from '../../lib/book-progress';

export function BookProgressBar({ progress }: { progress?: BookProgressDisplay }) {
  const view = bookProgressPresentation(progress);
  if (!view || view.state === 'loading')
    return <span className="book-progress-indicator" data-state={view ? 'loading' : 'hidden'} />;

  const ratio = view.percent;
  const tier =
    ratio === 0
      ? 'idle'
      : ratio < 1
        ? 'spark'
        : ratio < 25
          ? 'started'
          : ratio < 50
            ? 'quarter'
            : ratio < 75
              ? 'half'
              : ratio < 100
                ? 'final'
                : 'complete';
  const percent =
    ratio === 100 ? '100%' : ratio > 0 && ratio < 1 ? '<1%' : Math.min(99, Math.round(ratio)) + '%';
  return (
    <span className="book-progress-indicator" data-state={view.state}>
      <span className="book-progress-line" data-tier={tier} aria-hidden="true">
        {ratio > 0 && <span style={{ width: ratio + '%' }} />}
      </span>
      <strong className="book-progress-label" aria-hidden="true">
        {percent}
      </strong>
      <span className="sr-only">
        {', '}
        {progress?.detailLabel ?? percent}
      </span>
    </span>
  );
}
