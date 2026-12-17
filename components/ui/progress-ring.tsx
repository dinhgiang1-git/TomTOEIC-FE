export function ProgressRing({ value, label }: { value: number; label: string }) {
  const percent = Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 20 20"
      role="img"
      aria-label={label}
      className="shrink-0 text-link"
    >
      <circle
        cx="10"
        cy="10"
        r="7.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        opacity=".18"
      />
      <circle
        cx="10"
        cy="10"
        r="7.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeDasharray={`${(percent * 47.124) / 100} 47.124`}
        strokeLinecap="round"
        transform="rotate(-90 10 10)"
      />
    </svg>
  );
}
