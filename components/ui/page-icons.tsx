import type { ReactNode } from 'react';

const gold = '#ffd458';
const sky = '#8bb7ff';
const mint = '#72dfbc';
const coral = '#ff8972';
const lilac = '#c1a5ff';
const paper = '#fff6dc';

function Illustration({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="1.28em"
      height="1.28em"
      viewBox="0 0 40 40"
      fill="none"
      stroke="#30273f"
      strokeWidth="2.35"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="inline-block shrink-0 -rotate-6 overflow-visible align-middle drop-shadow-[0_1.5px_0_#30273f] dark:drop-shadow-[0_1px_0_#fff0bd]"
    >
      {children}
    </svg>
  );
}

export function PathIcon() {
  return (
    <Illustration>
      <path d="M9 30h15a6 6 0 0 0 0-12H12a5 5 0 0 1 0-10h3" strokeWidth="6" />
      <path d="M9 30h15a6 6 0 0 0 0-12H12a5 5 0 0 1 0-10h3" stroke={mint} strokeWidth="2.5" />
      <path d="M21 18V3l15 3-5 4 4 5-14-3" fill={coral} />
      <circle cx="8" cy="30" r="5" fill={gold} />
      <path d="M6.5 29l1-1M24 6l4 1" stroke={paper} />
    </Illustration>
  );
}

export function HomeIcon() {
  return (
    <Illustration>
      <path fill={sky} d="M7 17v17h26V17L20 6Z" />
      <path fill={coral} d="M2 17 18 3q2-2 4 0l16 14-4 4L20 9 6 21Z" />
      <path fill={gold} d="M15 34v-8a5 5 0 0 1 10 0v8Z" />
    </Illustration>
  );
}

export function CardsIcon() {
  return (
    <Illustration>
      <rect x="10" y="5" width="26" height="24" rx="4" fill={coral} transform="rotate(14 23 17)" />
      <rect x="3" y="11" width="27" height="24" rx="4" fill={sky} />
      <path d="m10 29 6-13 6 13m-10-4h8" stroke={paper} strokeWidth="3" />
      <path fill={gold} d="m29 4 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" />
    </Illustration>
  );
}

export function NotebookIcon() {
  return (
    <Illustration>
      <rect x="7" y="4" width="27" height="32" rx="4" fill={gold} />
      <path fill={coral} d="M22 4h7v13l-3.5-3-3.5 3Z" />
      <path d="M4 11h6m-6 9h6m-6 9h6m5-7h13m-13 5h8" />
    </Illustration>
  );
}

export function GrammarIcon() {
  return (
    <Illustration>
      <path fill={mint} d="M2 10h36v24q-10-2-18 2-8-4-18-2Z" />
      <path fill={paper} d="M4 6q9-2 16 3 7-5 16-3v24q-9-2-16 3-7-5-16-3Zm16 4v22" />
      <path fill={coral} d="M8 5h7v13l-3.5-3L8 18Z" />
      <path d="M9 23h6m10-9 6-1m-6 6 6-1m-6 6 5-1" />
    </Illustration>
  );
}

export function ListeningIcon() {
  return (
    <Illustration>
      <path fill={gold} d="M3 24v-4a17 17 0 0 1 34 0v4h-5v-4a12 12 0 0 0-24 0v4Z" />
      <rect x="3" y="18" width="9" height="16" rx="4" fill={sky} />
      <rect x="28" y="18" width="9" height="16" rx="4" fill={sky} />
      <path d="M16 24v4m4-8v12m4-9v6" stroke={gold} />
    </Illustration>
  );
}

export function PhoneticsIcon() {
  return (
    <Illustration>
      <path fill={sky} d="M8 5h24q5 0 5 5v15q0 5-5 5H19l-9 7v-7H8q-5 0-5-5V10q0-5 5-5Z" />
      <path d="M10 16v4m5-8v12m5-9v6m5-11v15m5-10v4" />
    </Illustration>
  );
}

export function ExamIcon() {
  return (
    <Illustration>
      <rect x="6" y="6" width="28" height="31" rx="4" fill={mint} />
      <rect x="10" y="10" width="20" height="23" rx="2" fill={paper} />
      <rect x="14" y="3" width="12" height="8" rx="2" fill={gold} />
      <path d="m14 18 2 2 3-4m-5 10 2 2 3-4m4-6h3m-3 8h3" />
    </Illustration>
  );
}

export function WritingIcon() {
  return (
    <Illustration>
      <path fill={gold} d="M4 34 7 23 27 3q2-2 4 0l6 6q1 2-1 4L16 33Z" />
      <path fill={coral} d="m23 7 4-4q2-2 4 0l6 6q1 2-1 4l-4 4Z" />
      <path fill={paper} d="m7 23 9 10-12 1Z" />
      <path d="M18 36h17" stroke={sky} strokeWidth="3" />
    </Illustration>
  );
}

export function SpeakingIcon() {
  return (
    <Illustration>
      <rect x="12" y="3" width="16" height="23" rx="8" fill={lilac} />
      <path d="M12 12h5m-5 5h5m3 14v5m-6 0h12" />
      <path d="M6 17a14 14 0 0 0 28 0" strokeWidth="6" />
      <path d="M6 17a14 14 0 0 0 28 0" stroke={gold} strokeWidth="2" />
    </Illustration>
  );
}

export function WorkIcon() {
  return (
    <Illustration>
      <path d="M13 11V7q0-3 3-3h8q3 0 3 3v4" strokeWidth="4" />
      <rect x="3" y="10" width="34" height="24" rx="4" fill={coral} />
      <path fill={gold} d="M3 14q0-4 4-4h26q4 0 4 4v6q-17 6-34 0Z" />
      <rect x="16" y="19" width="8" height="7" rx="2" fill={paper} />
    </Illustration>
  );
}

export function UpgradeIcon() {
  return (
    <Illustration>
      <path fill={gold} d="M6 33 2 10l10 7 8-13 8 13 10-7-4 23Zm0-6h28" />
      <path fill={coral} d="m20 14 4 5-4 5-4-5Z" />
    </Illustration>
  );
}

export function SettingsIcon() {
  return (
    <Illustration>
      <path
        fill={lilac}
        d="M16 3h8l1 5 4 2 5-1 4 7-4 4v2l3 4-4 7-5-2-4 2-1 5h-7l-1-5-4-2-5 1-4-7 4-4v-3l-3-4 4-7 5 2 3-1Z"
      />
      <circle cx="20" cy="20" r="7" fill={gold} />
      <circle cx="20" cy="20" r="3" fill={paper} />
    </Illustration>
  );
}

export function AccountIcon() {
  return (
    <Illustration>
      <circle cx="20" cy="12" r="9" fill={gold} />
      <path fill={sky} d="M5 35a15 13 0 0 1 30 0Z" />
      <path d="M17 11v1m6-1v1m-5 4q2 2 4 0" />
    </Illustration>
  );
}

export function DashboardIcon() {
  return (
    <Illustration>
      <rect x="4" y="18" width="9" height="17" rx="2" fill={sky} />
      <rect x="15" y="5" width="9" height="30" rx="2" fill={gold} />
      <rect x="26" y="12" width="9" height="23" rx="2" fill={mint} />
    </Illustration>
  );
}

export function AssessmentIcon() {
  return (
    <Illustration>
      <circle cx="18" cy="22" r="16" fill={coral} />
      <circle cx="18" cy="22" r="11" fill={paper} />
      <circle cx="18" cy="22" r="5" fill={gold} />
      <path d="m18 22 12-12" />
      <path fill={mint} d="m28 12 1-6 6-5v5h4l-5 6Z" />
    </Illustration>
  );
}

export function ReviewIcon() {
  return (
    <Illustration>
      <path d="m24 24 10 10" strokeWidth="8" />
      <path d="m24 24 10 10" stroke={gold} strokeWidth="4" />
      <circle cx="16" cy="16" r="13" fill={mint} />
      <path d="m9 16 5 5 9-10" strokeWidth="3" />
    </Illustration>
  );
}

export function SupportIcon() {
  return (
    <Illustration>
      <path fill={mint} d="M8 5h24q5 0 5 5v15q0 5-5 5H19l-9 7v-7H8q-5 0-5-5V10q0-5 5-5Z" />
      <path fill={coral} d="M20 25C2 14 16 8 20 14c4-6 18 0 0 11Z" />
    </Illustration>
  );
}
