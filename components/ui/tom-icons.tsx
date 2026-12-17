import type { CSSProperties, SVGProps } from 'react';
import { cx } from '../../lib/ui-variants';

export type TomIconProps = SVGProps<SVGSVGElement> & {
  size?: number;
};

function iconStyle(tint: string, accent?: string): CSSProperties {
  return {
    '--icon-tint': tint,
    ...(accent ? { '--icon-accent': accent } : {}),
  } as CSSProperties;
}

function baseProps(
  size: number,
  className: string | undefined,
  tint: string,
  accent: string | undefined,
  rest: SVGProps<SVGSVGElement>
) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.85,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: cx('tom-icon', className),
    style: { ...iconStyle(tint, accent), ...rest.style },
    ...rest,
  };
}

export function TomMenuIcon({ size = 21, className, ...rest }: TomIconProps) {
  return (
    <svg {...baseProps(size, className, '#5b9bff', '#f4c84c', rest)}>
      <rect
        className="tom-icon-fill"
        x="2.5"
        y="3.5"
        width="19"
        height="3.5"
        rx="1.75"
        stroke="none"
      />
      <rect
        className="tom-icon-accent"
        x="2.5"
        y="10.25"
        width="15"
        height="3.5"
        rx="1.75"
        stroke="none"
      />
      <rect
        className="tom-icon-fill"
        x="2.5"
        y="17"
        width="19"
        height="3.5"
        rx="1.75"
        stroke="none"
      />
      <rect x="2.5" y="3.5" width="19" height="3.5" rx="1.75" />
      <rect x="2.5" y="10.25" width="15" height="3.5" rx="1.75" />
      <rect x="2.5" y="17" width="19" height="3.5" rx="1.75" />
    </svg>
  );
}

/** Trang chủ: cozy notebook house with arched doorway */
export function TomHomeIcon({ size = 21, className, ...rest }: TomIconProps) {
  return (
    <svg {...baseProps(size, className, '#5b9bff', '#f4c84c', rest)}>
      <path
        className="tom-icon-fill"
        stroke="none"
        d="M4.5 10.7 12 4.4l7.5 6.3v8.1a1.7 1.7 0 0 1-1.7 1.7H6.2a1.7 1.7 0 0 1-1.7-1.7v-8.1Z"
      />
      <path
        className="tom-icon-accent"
        stroke="none"
        d="M9.75 20.5v-5.2a2.25 2.25 0 0 1 4.5 0v5.2h-4.5Z"
      />
      <path d="M3 11.2 11.25 4.2a1.15 1.15 0 0 1 1.5 0L21 11.2" />
      <path d="M5 9.8v8.9a1.8 1.8 0 0 0 1.8 1.8h10.4a1.8 1.8 0 0 0 1.8-1.8V9.8" />
      <path d="M9.75 20.5v-5.1a2.25 2.25 0 0 1 4.5 0v5.1" />
    </svg>
  );
}

/** Lộ trình học: winding stepping-stone roadmap with destination flag */
export function TomRoadmapIcon({ size = 21, className, ...rest }: TomIconProps) {
  return (
    <svg {...baseProps(size, className, '#36c997', '#f4c84c', rest)}>
      <path className="tom-icon-fill" stroke="none" d="M14.5 4.2h5.2l-1.3 2.4 1.3 2.4h-5.2V4.2Z" />
      <circle className="tom-icon-accent" stroke="none" cx="6.2" cy="18.2" r="2.6" />
      <path d="M14.5 11.2V4.2h5.2l-1.3 2.4 1.3 2.4h-5.2" />
      <path d="M8.7 18.2h5.1a3.2 3.2 0 0 0 0-6.4h-3.6a3 3 0 0 1 0-6h1.3" />
      <circle cx="6.2" cy="18.2" r="2.3" />
    </svg>
  );
}

/** Sổ tay từ vựng: spiral notebook with bookmark tab and writing lines */
export function TomVocabIcon({ size = 21, className, ...rest }: TomIconProps) {
  return (
    <svg {...baseProps(size, className, '#f3be46', '#5b9bff', rest)}>
      <rect
        className="tom-icon-fill"
        stroke="none"
        x="5.5"
        y="3.5"
        width="13.5"
        height="17"
        rx="2.4"
      />
      <path className="tom-icon-accent" stroke="none" d="M13.5 3.5h3.2v5.4l-1.6-1.2-1.6 1.2V3.5Z" />
      <rect x="5.5" y="3.5" width="13.5" height="17" rx="2.4" />
      <path d="M3.5 7.5h3.2M3.5 12h3.2M3.5 16.5h3.2" />
      <path d="M13.5 3.5v5.4l1.6-1.2 1.6 1.2V3.5" />
      <path d="M9.5 13h5.8M9.5 16.2h4" />
    </svg>
  );
}

/** Bộ từ: stacked flashcard deck with highlight corner */
export function TomSetsIcon({ size = 18, className, ...rest }: TomIconProps) {
  return (
    <svg {...baseProps(size, className, '#6a98ff', '#f3be46', rest)}>
      <rect
        className="tom-icon-fill"
        stroke="none"
        x="3.5"
        y="7.2"
        width="13.8"
        height="12.3"
        rx="2.2"
      />
      <rect x="3.5" y="7.2" width="13.8" height="12.3" rx="2.2" />
      <path d="M7.2 7.2V5.8A2.1 2.1 0 0 1 9.3 3.7h9a2.1 2.1 0 0 1 2.1 2.1v8.2a2.1 2.1 0 0 1-2.1 2.1h-1" />
      <path d="M7.2 11.8h6.4M7.2 15.1h4.1" />
    </svg>
  );
}

/** Sổ tay cá nhân: pocket journal with golden ribbon bookmark */
export function TomNotebookIcon({ size = 18, className, ...rest }: TomIconProps) {
  return (
    <svg {...baseProps(size, className, '#f0b454', '#36c997', rest)}>
      <rect className="tom-icon-fill" stroke="none" x="5" y="3.5" width="14" height="17" rx="2.4" />
      <path
        className="tom-icon-accent"
        stroke="none"
        d="M12.5 3.5h3.5v6.2l-1.75-1.35L12.5 9.7V3.5Z"
      />
      <rect x="5" y="3.5" width="14" height="17" rx="2.4" />
      <path d="M8.5 3.5v17" />
      <path d="M12.5 3.5v6.2l1.75-1.35L16 9.7V3.5" />
    </svg>
  );
}

/** Bảng phát âm: acoustic soundwave badge with balanced frequency bars */
export function TomPhoneticsIcon({ size = 18, className, ...rest }: TomIconProps) {
  return (
    <svg {...baseProps(size, className, '#38bdf8', '#f3be46', rest)}>
      <rect
        className="tom-icon-fill"
        stroke="none"
        x="3.2"
        y="4.5"
        width="17.6"
        height="15"
        rx="4.2"
      />
      <rect x="3.2" y="4.5" width="17.6" height="15" rx="4.2" />
      <path d="M7.3 10.5v3M10.4 8.2v7.6M13.6 9.5v5M16.7 10.8v2.4" />
    </svg>
  );
}

/** Ngữ pháp: structured syntax blueprint book with highlighted formula bar */
export function TomGrammarIcon({ size = 21, className, ...rest }: TomIconProps) {
  return (
    <svg {...baseProps(size, className, '#9682fb', '#f3be46', rest)}>
      <path
        className="tom-icon-fill"
        stroke="none"
        d="M12 6.2c-2.2-1.5-5.2-2-8.2-1.7v12.8c3-.3 6 .2 8.2 1.7 2.2-1.5 5.2-2 8.2-1.7V4.5c-3-.3-6 .2-8.2 1.7Z"
      />
      <rect
        className="tom-icon-accent"
        stroke="none"
        x="5.8"
        y="8.2"
        width="4.2"
        height="2.4"
        rx=".8"
      />
      <path d="M12 6.2c-2.2-1.5-5.2-2-8.2-1.7v12.8c3-.3 6 .2 8.2 1.7" />
      <path d="M12 6.2c2.2-1.5 5.2-2 8.2-1.7v12.8c-3-.3-6 .2-8.2 1.7" />
      <path d="M12 6.2V19" />
      <path d="M14.7 9.3h3M14.7 12.6h2.3M6.3 12.6h3.2" />
    </svg>
  );
}

/** Shadowing & Dictation: cushioned studio headphones with center audio wave */
export function TomListeningIcon({ size = 21, className, ...rest }: TomIconProps) {
  return (
    <svg {...baseProps(size, className, '#52a8ff', '#f47292', rest)}>
      <rect
        className="tom-icon-fill"
        stroke="none"
        x="3.5"
        y="13"
        width="3.7"
        height="6.2"
        rx="1.6"
      />
      <rect
        className="tom-icon-fill"
        stroke="none"
        x="16.8"
        y="13"
        width="3.7"
        height="6.2"
        rx="1.6"
      />
      <path d="M4.2 14.2v-2.2a7.8 7.8 0 0 1 15.6 0v2.2" />
      <rect x="3.5" y="13" width="3.7" height="6.2" rx="1.6" />
      <rect x="16.8" y="13" width="3.7" height="6.2" rx="1.6" />
      <path d="M10.2 14.6v2.2M12 13.4v4.6M13.8 14.6v2.2" />
    </svg>
  );
}

/** Thi thử: TOEIC exam clipboard with verified checkmarks */
export function TomExamIcon({ size = 21, className, ...rest }: TomIconProps) {
  return (
    <svg {...baseProps(size, className, '#34c77b', '#f3be46', rest)}>
      <rect className="tom-icon-fill" stroke="none" x="5" y="5" width="14" height="15.5" rx="2.3" />
      <rect
        className="tom-icon-accent"
        stroke="none"
        x="8.8"
        y="3"
        width="6.4"
        height="3.4"
        rx="1.2"
      />
      <path d="M9 5H7.3A2.3 2.3 0 0 0 5 7.3v10.9a2.3 2.3 0 0 0 2.3 2.3h9.4a2.3 2.3 0 0 0 2.3-2.3V7.3A2.3 2.3 0 0 0 16.7 5H15" />
      <rect x="8.8" y="3" width="6.4" height="3.4" rx="1.2" />
      <path d="m8.6 11.4 1.3 1.3 2.4-2.5M14 11.8h2" />
      <path d="m8.6 15.8 1.3 1.3 2.4-2.5M14 16.2h2" />
    </svg>
  );
}

/** Luyện viết: classic fountain pen nib sketching on a ruled notebook line */
export function TomWritingIcon({ size = 21, className, ...rest }: TomIconProps) {
  return (
    <svg {...baseProps(size, className, '#f47292', '#f3be46', rest)}>
      <path
        className="tom-icon-fill"
        stroke="none"
        d="m14.8 4.2 5 5-9.7 9.7-5.3.8.8-5.3 9.2-10.2Z"
      />
      <path d="m13.9 5.1 5 5" />
      <path d="M15.4 3.6a2.1 2.1 0 0 1 3 0l2 2a2.1 2.1 0 0 1 0 3l-9.9 9.9-5.7 1.1 1.1-5.7 9.5-10.3Z" />
      <path d="M13.5 20.5H20" />
    </svg>
  );
}

/** Luyện nói: broadcast studio microphone with twin sound waves */
export function TomSpeakingIcon({ size = 21, className, ...rest }: TomIconProps) {
  return (
    <svg {...baseProps(size, className, '#c084fc', '#52a8ff', rest)}>
      <rect
        className="tom-icon-fill"
        stroke="none"
        x="8.6"
        y="3.5"
        width="6.8"
        height="10.2"
        rx="3.4"
      />
      <rect x="8.6" y="3.5" width="6.8" height="10.2" rx="3.4" />
      <path d="M5.8 10.6a6.2 6.2 0 0 0 12.4 0" />
      <path d="M12 16.8v3.7M8.8 20.5h6.4" />
      <path d="M19.5 6.8a3.2 3.2 0 0 1 0 4.2" />
    </svg>
  );
}

/** TomWork: workplace business briefcase with golden clasp */
export function TomWorkIcon({ size = 21, className, ...rest }: TomIconProps) {
  return (
    <svg {...baseProps(size, className, '#d99b43', '#5b9bff', rest)}>
      <rect
        className="tom-icon-fill"
        stroke="none"
        x="3.5"
        y="7.5"
        width="17"
        height="12.5"
        rx="2.4"
      />
      <rect
        className="tom-icon-accent"
        stroke="none"
        x="10.2"
        y="11.8"
        width="3.6"
        height="2.6"
        rx=".7"
      />
      <rect x="3.5" y="7.5" width="17" height="12.5" rx="2.4" />
      <path d="M8.6 7.5V5.6A1.6 1.6 0 0 1 10.2 4h3.6a1.6 1.6 0 0 1 1.6 1.6v1.9" />
      <path d="M3.8 12.4c2.4 1 5.2 1.5 8.2 1.5s5.8-.5 8.2-1.5" />
      <path d="M10.8 12.6h2.4" />
    </svg>
  );
}

/** Bảng xếp hạng: champion trophy cup with star emblem */
export function TomLeaderboardIcon({ size = 21, className, ...rest }: TomIconProps) {
  return (
    <svg {...baseProps(size, className, '#f2c94c', '#f59e0b', rest)}>
      <path className="tom-icon-fill" stroke="none" d="M7 4.2h10v5.3a5 5 0 0 1-10 0V4.2Z" />
      <path d="M7 4.2h10v5.3a5 5 0 0 1-10 0V4.2Z" />
      <path d="M7 6.2H4.6a1.6 1.6 0 0 0-1.6 1.6v1.1A3.4 3.4 0 0 0 6.4 12.3H7" />
      <path d="M17 6.2h2.4A1.6 1.6 0 0 1 21 7.8v1.1a3.4 3.4 0 0 1-3.4 3.4H17" />
      <path d="M12 14.5v5.5M8.5 20h7" />
    </svg>
  );
}

/** Nâng cấp: royal three-peak crown with jewel accents */
export function TomUpgradeIcon({ size = 21, className, ...rest }: TomIconProps) {
  return (
    <svg {...baseProps(size, className, '#f5b82e', '#f47292', rest)}>
      <path
        className="tom-icon-fill"
        stroke="none"
        d="M4.2 17.5 3.4 8.5l4.4 3.4L12 5.6l4.2 6.3 4.4-3.4-.8 9H4.2Z"
      />
      <path d="M4.2 17.5 3.4 8.5l4.4 3.4L12 5.6l4.2 6.3 4.4-3.4-.8 9H4.2Z" />
      <path d="M5 20h14" />
      <circle cx="12" cy="14.2" r=".9" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Cài đặt: balanced 6-lobe tactile gear with duotone hub */
export function TomSettingsIcon({ size = 21, className, ...rest }: TomIconProps) {
  return (
    <svg {...baseProps(size, className, '#94a3b8', '#5b9bff', rest)}>
      <path
        className="tom-icon-fill"
        stroke="none"
        d="M12 4.2c.9 0 1.4.8 1.9 1.3.5.5 1.4.3 2.2.7.8.4 1 1.3 1.2 2 .2.7 1.1 1.2 1.1 2.1v3.4c0 .9-.9 1.4-1.1 2.1-.2.7-.4 1.6-1.2 2-.8.4-1.7.2-2.2.7-.5.5-1 1.3-1.9 1.3s-1.4-.8-1.9-1.3c-.5-.5-1.4-.3-2.2-.7-.8-.4-1-1.3-1.2-2-.2-.7-1.1-1.2-1.1-2.1v-3.4c0-.9.9-1.4 1.1-2.1.2-.7.4-1.6 1.2-2 .8-.4 1.7-.2 2.2-.7.5-.5 1-1.3 1.9-1.3Z"
      />
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </svg>
  );
}
