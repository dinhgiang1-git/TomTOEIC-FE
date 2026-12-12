import type { CSSProperties } from 'react';

const colors = ['#7d9eff', '#f2d94e', '#92d9ac', '#ffd0ab', '#d4b8ff'];
// Fixed trajectories keep SSR/hydration identical; each piece animates only once.
export function CompletionConfetti({ intensity = 'standard' }: { intensity?: 'standard' | 'perfect' }) {
  return <div className="completion-confetti" data-intensity={intensity} aria-hidden="true">
    {Array.from({ length: 32 }, (_, i) => <i key={'rain-' + i} className="completion-confetti-rain" style={{
      left: `${(i * 37 + 11) % 100}%`, backgroundColor: colors[i % colors.length],
      '--paper-drift': `${((i * 23) % 120) - 60}px`, '--paper-spin': `${(i % 2 ? 1 : -1) * (240 + i * 27)}deg`,
      animationDelay: `${(intensity === 'perfect' ? 450 : 80) + (i % 9) * 95}ms`, animationDuration: `${2800 + (i % 5) * 180}ms`,
      width: `${5 + i % 4}px`, height: `${8 + i % 5}px`, borderRadius: i % 3 === 0 ? '50%' : '1px',
    } as CSSProperties} />)}
    {[-1, 1].flatMap(side => Array.from({ length: 16 }, (_, i) => <i key={`${side}-${i}`} className="completion-confetti-burst" style={{
      left: side === 1 ? '0%' : '100%', backgroundColor: colors[(i + 2) % colors.length],
      '--paper-x': `${side * (70 + i * 14)}px`, '--paper-y': `${-45 - (i % 6) * 26}px`,
      '--paper-end-x': `${side * (130 + i * 19)}px`, '--paper-spin': `${side * (180 + i * 39)}deg`,
      animationDelay: `${i % 4 * 40}ms`, width: `${5 + i % 3}px`, height: `${9 + i % 5}px`,
    } as CSSProperties} />))}
  </div>;
}
