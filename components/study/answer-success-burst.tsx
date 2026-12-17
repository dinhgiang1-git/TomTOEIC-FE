import type { CSSProperties } from 'react';
import { burstTier } from '../../lib/study-feedback';

// Deterministic paper pieces: no random hydration, timers, canvas or pointer interception.
const pieces = Array.from({ length: 30 }, (_, index) => {
  const angle = (index / 30) * Math.PI * 2;
  const radius = 92 + (index % 4) * 24;
  return {
    '--burst-x': `${Math.cos(angle) * radius}px`,
    '--burst-y': `${Math.sin(angle) * radius * 0.62 - 28}px`,
    '--burst-spin': `${(index % 2 ? 1 : -1) * (110 + index * 19)}deg`,
    '--burst-delay': `${(index % 5) * 18}ms`,
    '--burst-color': ['#f2d94e', '#7d9eff', '#92d9ac', '#ffd7a0'][index % 4],
  } as CSSProperties;
});

export function AnswerSuccessBurst({ streak = 1 }: { streak?: number }) {
  const tier = burstTier(streak),
    count = [14, 20, 26, 30][tier];
  return (
    <div className="answer-success-burst" data-tier={tier} aria-hidden="true">
      <span className="answer-success-halo" />
      {tier >= 2 && <span className="answer-success-halo answer-success-halo-second" />}
      {pieces.slice(0, count).map((style, index) => (
        <span
          key={index}
          style={
            {
              ...style,
              '--burst-x': `${Math.cos((index / count) * Math.PI * 2) * (92 + (index % 4) * 24)}px`,
              '--burst-y': `${Math.sin((index / count) * Math.PI * 2) * (92 + (index % 4) * 24) * 0.62 - 28}px`,
            } as CSSProperties
          }
          className="answer-success-piece"
        />
      ))}
      <span className="answer-success-stamp">
        <svg viewBox="0 0 64 64" width="72" height="72" focusable="false" fill="none">
          <path
            className="answer-success-orbit"
            d="M32 5C48 3 60 16 59 33C58 50 48 60 31 59C14 60 4 48 5 31C4 16 16 5 32 5Z"
          />
          <path className="answer-success-check" pathLength="1" d="m19 32 9 10 19-22" />
        </svg>
        {streak >= 3 && (
          <b className="answer-success-combo">
            {streak}×{tier === 3 ? ' ★' : ''}
          </b>
        )}
      </span>
    </div>
  );
}
