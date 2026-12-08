export function StudyScore({
  current,
  total,
  correct,
  answered,
  questionLabel,
  correctLabel,
}: {
  current: number;
  total: number;
  correct: number;
  answered: number;
  questionLabel: string;
  correctLabel: string;
}) {
  return (
    <footer className="flex justify-between gap-4 text-ui tabular-nums text-ink-muted">
      <span aria-label={questionLabel}>
        {current}/{total}
      </span>
      <span aria-live="polite">
        {correct}/{answered} {correctLabel}
      </span>
    </footer>
  );
}
