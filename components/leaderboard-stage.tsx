import type { CSSProperties } from 'react';

export function WinnerCrown() {
  return (
    <svg
      aria-hidden="true"
      className="lb-crown"
      viewBox="0 0 60 40"
      fill="#ffca3a"
      stroke="#251e3a"
      strokeWidth="2.6"
      strokeLinejoin="round"
    >
      <path d="M6 11 19 19 30 5l11 14 13-8-6 22H12Z" />
      <path d="m12 18 6 5 11-13" stroke="#fff5bc" strokeWidth="3" fill="none" />
      <path d="m30 16 5 6-5 6-5-6Z" fill="#ff675c" strokeWidth="2" />
      <rect x="10" y="30" width="40" height="7" rx="3" fill="#ffe679" />
      <circle cx="6" cy="10" r="4" />
      <circle cx="30" cy="5" r="4" />
      <circle cx="54" cy="10" r="4" />
    </svg>
  );
}

export function Medal({ rank }: { rank: number }) {
  return (
    <svg
      viewBox="0 0 44 48"
      className="lb-medal"
      aria-hidden="true"
      stroke="#25223d"
      strokeWidth="2"
      strokeLinejoin="round"
    >
      <path d="m11 25-7 20 8-3 5 5 6-19m10-3 7 20-8-3-5 5-6-19" fill="var(--ribbon)" />
      <path
        d="M22 1 28 4l7 1 3 7 3 7-3 7-3 7-7 1-6 3-6-3-7-1-3-7-3-7 3-7 3-7 7-1Z"
        fill="var(--medal)"
      />
      <circle cx="22" cy="19" r="13.2" fill="var(--shine)" stroke="var(--rim)" strokeWidth="1.8" />
      <path d="M12 18q1-8 10-9" fill="none" stroke="#fff" strokeLinecap="round" />
      <text
        x="22"
        y="26"
        textAnchor="middle"
        fill="#25223d"
        strokeWidth=".65"
        fontWeight="bold"
        fontSize="21"
      >
        {rank}
      </text>
    </svg>
  );
}

function Floodlight() {
  return (
    <svg viewBox="0 0 110 122" fill="none" stroke="#191b3b" strokeWidth="3.5">
      <path d="M41 122 61 34M31 122l20-88M31 115l15-11-9-11 14-10-8-13 13-10" />
      <g transform="rotate(19 54 35)">
        <rect x="12" y="15" width="85" height="42" rx="7" fill="#515688" />
        {Array.from({ length: 10 }, (_, i) => (
          <rect
            key={i}
            x={18 + (i % 5) * 15.5}
            y={21 + Math.floor(i / 5) * 16}
            width="11.5"
            height="13"
            rx="2.5"
            stroke="#fff"
            strokeWidth="1.5"
            fill="#ffecbc"
          />
        ))}
      </g>
    </svg>
  );
}

export function Stadium({ celebrate }: { celebrate: boolean }) {
  return (
    <div className="lb-scene" aria-hidden="true">
      <div className="lb-rays" />
      {['left', 'right'].map((side, i) => (
        <div key={side} className={'lb-side lb-' + side}>
          <div className="lb-beam" />
          <div className="lb-light">
            <Floodlight />
          </div>
          <svg
            viewBox="0 0 144 136"
            fill="none"
            stroke="#19283e"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="lb-mascot"
          >
            <use href={'/brand/book-covers.svg#' + (i ? 'ielts-b1' : 'toeic-a2')} />
          </svg>
          <div className="lb-rail" />
        </div>
      ))}
      {Array.from({ length: celebrate ? 56 : 26 }, (_, i) => (
        <i
          key={i}
          style={
            {
              left: 2 + ((i * 37) % 96) + '%',
              '--top': 3 + ((i * 53) % 36) + '%',
              '--fall-time': 6 + (i % 5) * 0.7 + 's',
              '--phase': -((i * 1.73) % 8) + 's',
              '--tilt': ((i * 43) % 180) + 'deg',
              '--delay': ((i * 71) % 620) + 'ms',
              '--paper': ['#ffda69', '#86dcff', '#fa8da1', '#a89bff', '#8df6c5'][i % 5],
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
