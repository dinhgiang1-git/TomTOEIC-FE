'use client';

import { useEffect, useRef, useState } from 'react';
import { BookOpen, Headphones, Clock3, ArrowRight } from 'lucide-react';
import { FocusRoom, names } from './focus-room';
export type PaperQuestion = {
  questionId: string;
  correctAnswer: string;
  number: string;
  text: string;
  choices: string[];
};
export type PaperGroup = {
  groupId: number;
  passage: string;
  audio: string[];
  images: string[];
  questions: PaperQuestion[];
};
export type PaperPart = {
  part: number;
  count: number;
  groups: PaperGroup[];
};
export type Paper = {
  title: string;
  totalQuestions: number;
  audio: string;
  parts: PaperPart[];
};
import { sampleTotals } from '../lib/sample-stats';
import { useProgress } from './progress-provider';
import { ExamDiscussion } from './exam-discussion';
import { DropdownSelect } from './ui/dropdown-select';
import { Button } from './ui/button';

export type ExamMode = 'parts' | 'full' | 'listening' | 'reading';

export type Attempt = {
  result?: string;
  start: number;
  end: number;
  parts: number[];
  mode?: ExamMode;
  answers: Record<string, string>;
  flags: string[];
  index: number;
  readingNumber?: string;
  done: boolean;
};

const panel =
  'rounded-card border-2 border-edge/60 bg-surface p-4 sm:p-6 shadow-[3px_3px_0_var(--nh-shadow-color)]';
const row = 'flex flex-wrap items-center justify-between gap-3';

export function storageKey(id: number, user: unknown) {
  const owner = typeof user === 'string' && user.trim() ? user.trim() : 'guest';
  return 'sample-toeic-' + id + ':v1:' + owner;
}

export function readAttempts(key: string): Attempt[] {
  const saved: Attempt[] = JSON.parse(localStorage.getItem(key) || '[]');
  return saved.map(a => (a.end && a.end <= Date.now() ? { ...a, done: true } : a));
}

export function ExamSession({
  en,
  test,
  title,
  id,
  start,
}: {
  en: boolean;
  test: Paper;
  title: string;
  id: number;
  start: number;
}) {
  const all = test.parts.map(p => p.part);
  const listeningParts = all.filter(p => p <= 4);
  const readingParts = all.filter(p => p >= 5);
  const groupsFor = (parts: number[]) =>
    test.parts
      .filter(p => parts.includes(p.part))
      .flatMap(p => p.groups.map(g => ({ ...g, part: p.part, clip: g.audio?.[0] ?? null })));
  function score(a: Attempt) {
    const qs = groupsFor(a.parts).flatMap(g => g.questions);
    return qs.filter(q => a.answers[q.number] === q.correctAnswer).length + '/' + qs.length;
  }

  const t = (vi: string, english: string) => (en ? english : vi);
  const { user } = useProgress();
  const key = storageKey(id, user?.id);
  const [records, setRecords] = useState<Attempt[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState<ExamMode>('full');
  const [selected, select] = useState(all);
  const [minutes, limit] = useState(120);
  const [active, show] = useState<Attempt | null>(null);
  const [now, tick] = useState(0);
  const anchor = useRef<HTMLDivElement>(null);
  const totalsController = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      totalsController.current?.abort();
    };
  }, []);

  useEffect(() => {
    try {
      const saved = readAttempts(key);
      setRecords(saved);
      if (start) {
        tick(Date.now());
        show(saved.find(a => a.start === start) ?? null);
      }
      setLoaded(true);
    } catch {
      setFailed(true);
    }
  }, [key, start]);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(
        key,
        JSON.stringify(records.map(a => (a.done && !a.result ? { ...a, result: score(a) } : a)))
      );
    } catch {
      setFailed(true);
    }
  }, [records, loaded, key]);

  const deadline = records.find(a => !a.done)?.end;
  useEffect(() => {
    if (!deadline) return;
    function update() {
      const time = Date.now();
      tick(time);
      if (deadline && time >= deadline) {
        setRecords(prev => prev.map(a => (a.end === deadline ? { ...a, done: true } : a)));
        show(a => (a?.end === deadline ? { ...a, done: true } : a));
      }
    }
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [deadline]);

  function open(a: Attempt | null) {
    tick(Date.now());
    show(a);
    requestAnimationFrame(() => anchor.current?.scrollIntoView({ block: 'start' }));
  }

  function save(a: Attempt) {
    const next =
      a.end && Date.now() >= a.end && active && !active.done ? { ...active, done: true } : a;
    setRecords(prev => [next, ...prev.filter(r => r.start !== next.start)].slice(0, 50));
    show(next);
  }

  const count = test.parts.reduce((n, p) => n + (selected.includes(p.part) ? p.count : 0), 0);
  const draft = records.find(a => !a.done);
  const warning = failed && (
    <p role="alert">{t('Không thể lưu trên thiết bị này.', 'Device storage unavailable.')}</p>
  );
  if (!active)
    return (
      <>
        <div ref={anchor} className={panel + ' grid gap-5 scroll-mt-24'}>
          {warning}
          <div className={row}>
            <h2 className="m-0 text-section font-bold">{title}</h2>
            <div className="flex flex-wrap gap-2">
              {[
                {
                  id: 'parts' as const,
                  label: t('Làm theo Part', 'By Parts'),
                  parts: [] as number[],
                  minutes: 0,
                  disabled: !all.length,
                },
                {
                  id: 'full' as const,
                  label: 'Full Test',
                  parts: [...all],
                  minutes: 120,
                  disabled: !all.length,
                },
                {
                  id: 'listening' as const,
                  label: 'Listening',
                  parts: listeningParts,
                  minutes: 45,
                  disabled: !listeningParts.length,
                },
                {
                  id: 'reading' as const,
                  label: 'Reading',
                  parts: readingParts,
                  minutes: 75,
                  disabled: !readingParts.length,
                },
              ].map(tab => (
                <Button
                  key={tab.id}
                  pressed={mode === tab.id}
                  disabled={tab.disabled}
                  variant={mode === tab.id ? 'primary' : 'secondary'}
                  onClick={() => {
                    setMode(tab.id);
                    select([...tab.parts]);
                    limit(tab.minutes);
                  }}
                >
                  {tab.label}
                </Button>
              ))}
            </div>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            {[Headphones, BookOpen].map((Icon, i) => (
              <div key={i} className="grid content-start gap-2">
                <h3 className="m-0 flex items-center gap-2 pb-1 text-link">
                  <Icon size={20} />
                  {i ? 'Reading' : 'Listening'} · 100 {t('câu', 'questions')}
                </h3>
                {test.parts
                  .filter(p => (i ? p.part > 4 : p.part <= 4))
                  .map(({ part, count }) => {
                    const on = selected.includes(part);
                    const locked = mode === 'full';
                    return (
                      <label
                        key={part}
                        className={
                          'flex items-center gap-3 rounded-xl border p-3 ' +
                          (locked ? 'cursor-not-allowed ' : 'cursor-pointer ') +
                          (on ? 'border-link bg-link/5' : 'border-line')
                        }
                      >
                        <input
                          type="checkbox"
                          className={
                            'size-4' +
                            (locked
                              ? ' cursor-not-allowed accent-neutral-500 grayscale opacity-60'
                              : '')
                          }
                          checked={on}
                          disabled={locked}
                          onChange={() => {
                            if (locked) return;
                            select(
                              on
                                ? selected.filter(n => n !== part)
                                : [...selected, part].sort((a, b) => a - b)
                            );
                            if (mode !== 'parts') {
                              setMode('parts');
                              limit(0);
                            }
                          }}
                        />
                        <strong>Part {part}</strong>
                        <span className="flex-1 text-ui">{names[part - 1]}</span>
                        <span className="text-caption text-ink-muted">{count}</span>
                      </label>
                    );
                  })}
              </div>
            ))}
          </div>
          <div className={row + ' border-t border-line pt-4'}>
            <strong>
              {selected.length} Part · {count} {t('câu', 'questions')}
            </strong>
            <div className="flex max-w-full flex-wrap items-center gap-3">
              <label
                htmlFor="exam-duration-picker"
                className="flex items-center gap-2 text-ui font-semibold"
              >
                <Clock3 size={18} className="text-link" aria-hidden="true" />
                {t('Thời gian', 'Time')}
              </label>
              <DropdownSelect
                id="exam-duration-picker"
                ariaLabel={t('Thời gian làm bài', 'Time limit')}
                className="w-44 max-w-full"
                triggerClassName="tabular-nums"
                value={String(minutes)}
                onChange={value => limit(Number(value))}
                options={[0, 10, 15, 20, 30, 45, 60, 75, 90, 120].map(m => ({
                  value: String(m),
                  label: m ? m + t(' phút', ' min') : t('Không giới hạn', 'Untimed'),
                }))}
              />
            </div>
            {draft && (
              <Button onClick={() => open(draft)}>
                {t('Tiếp tục', 'Resume')} · {Object.keys(draft.answers).length}/
                {groupsFor(draft.parts).flatMap(g => g.questions).length}
              </Button>
            )}
            <Button
              variant="primary"
              disabled={!count || (!loaded && !failed)}
              onClick={() => {
                const start = Date.now();
                const a = {
                  start,
                  end: minutes ? start + minutes * 60000 : 0,
                  parts: selected,
                  mode,
                  answers: {},
                  flags: [],
                  index: 0,
                  done: false,
                };
                setRecords([a, ...records.map(r => ({ ...r, done: true }))].slice(0, 50));
                totalsController.current?.abort();
                const controller = new AbortController();
                totalsController.current = controller;
                void sampleTotals([{ paper: id, start }], controller.signal).catch(() => {
                  /* The catalog retries saved attempts. */
                });
                open(a);
              }}
            >
              {draft ? t('Làm bài mới', 'New attempt') : t('Bắt đầu', 'Start')}{' '}
              <ArrowRight size={17} />
            </Button>
          </div>
        </div>
        <ExamDiscussion paper={id} en={en} />
      </>
    );

  const a = active;
  const groups = groupsFor(a.parts);
  const seconds = Math.max(0, Math.ceil((a.end - now) / 1000));
  const hasListening = a.parts.some(n => n <= 4);
  const hasGroupClips = groups.some(g => g.part <= 4 && !!g.clip);
  const useGroupClips =
    hasGroupClips &&
    (a.mode === 'parts' ||
      (!a.mode && a.parts.join() !== all.join() && a.parts.join() !== listeningParts.join()));
  return (
    <FocusRoom
      paper={id}
      key={a.start}
      {...{ a, en, title, groups, seconds, warning }}
      navigate={(index, readingNumber) => (a.done ? show : save)({ ...a, index, readingNumber })}
      onAnswer={(n, key, flagged) => {
        const answers = { ...a.answers };
        if (key) answers[n] = key;
        else delete answers[n];
        const flags = a.flags.filter(number => number !== n);
        if (flagged) flags.push(n);
        save({ ...a, answers, flags });
      }}
      onSubmit={() => save({ ...a, done: true, index: 0, readingNumber: undefined })}
      audio={hasListening && !useGroupClips ? test.audio : ''}
      exit={() => open(null)}
    />
  );
}
