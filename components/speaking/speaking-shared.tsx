'use client';

import type { SpeakingTaskType } from '../../lib/speaking-api';

export type SpeechRecognitionAlternativeLike = { transcript: string };
export type SpeechRecognitionResultLike = {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternativeLike;
};
export type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
};
export type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
export type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export const TASK_ORDER: SpeakingTaskType[] = [
  'READ_ALOUD',
  'DESCRIBE_PICTURE',
  'RESPOND_QUESTIONS',
  'EXPRESS_OPINION',
];

export const TASK_META: Record<
  SpeakingTaskType,
  { tone: 'blue' | 'amber' | 'emerald' | 'violet'; partCode: string }
> = {
  READ_ALOUD: { tone: 'blue', partCode: 'TOEIC Q1–2' },
  DESCRIBE_PICTURE: { tone: 'amber', partCode: 'TOEIC Q3–4' },
  RESPOND_QUESTIONS: { tone: 'emerald', partCode: 'TOEIC Q5–7' },
  EXPRESS_OPINION: { tone: 'violet', partCode: 'TOEIC Q11' },
};

export type StudioPhase = 'idle' | 'prep' | 'requesting' | 'recording' | 'ready';

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export function formatSpeakingDate(iso: string, en: boolean): string {
  return new Intl.DateTimeFormat(en ? 'en-GB' : 'vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date(iso));
}

export function FixedDigits({ value }: { value: string }) {
  return (
    <>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true" className="inline-flex items-center">
        {value.split('').map((ch, idx) => (
          <span
            key={idx}
            className={
              ch === ':'
                ? 'inline-block w-[0.35em] text-center'
                : 'inline-block w-[0.65em] text-center'
            }
          >
            {ch}
          </span>
        ))}
      </span>
    </>
  );
}
