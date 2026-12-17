import type { CSSProperties } from 'react';

const colors = ['#7d9eff', '#f2d94e', '#92d9ac', '#ffd0ab', '#d4b8ff'];
// Stable variation keeps the server and client in sync without randomising on render.
function sample(i: number, channel: number) {
  let n = Math.imul(i + 1, 2654435761) ^ Math.imul(channel + 1, 1597334677);
  n = Math.imul(n ^ (n >>> 16), 2246822507);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
}

export function CompletionConfetti({
  intensity = 'standard',
}: {
  intensity?: 'standard' | 'perfect';
}) {
  const perfect = intensity === 'perfect';
  const burstCount = perfect ? 34 : 22;
  return (
    <div className="completion-confetti" data-intensity={intensity} aria-hidden="true">
      {Array.from({ length: perfect ? 62 : 38 }, (_, i) => {
        const burst = i < burstCount;
        const side = i % 2 ? 1 : -1;
        const reach = side * (8 + sample(i, 0) * 35);
        const spin = (sample(i, 1) < 0.5 ? -1 : 1) * (360 + sample(i, 2) * 550);
        return (
          <i
            key={i}
            className={burst ? 'completion-confetti-burst' : 'completion-confetti-rain'}
            style={
              {
                left: burst ? (side > 0 ? '1%' : '99%') : `${Math.round(sample(i, 3) * 98)}%`,
                backgroundColor: colors[i % colors.length],
                '--paper-x': `${reach.toFixed(2)}cqw`,
                '--paper-y': `-${Math.round(12 + sample(i, 4) * 28)}cqh`,
                '--paper-drift': `${Math.round(sample(i, 5) * 18 - 9)}cqw`,
                '--paper-spin': `${Math.round(spin)}deg`,
                animationDelay: `${Math.round(burst ? sample(i, 6) * 140 + (side < 0 ? 75 : 0) : 180 + sample(i, 6) * 620)}ms`,
                animationDuration: `${Math.round((burst ? 1500 : 1750) + sample(i, 7) * 850)}ms`,
                width: `${5 + (i % 4)}px`,
                height: `${8 + (i % 5)}px`,
                borderRadius: i % 5 === 0 ? '50%' : '1px',
              } as CSSProperties
            }
          />
        );
      })}
    </div>
  );
}
