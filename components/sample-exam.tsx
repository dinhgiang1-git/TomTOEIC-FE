'use client';

import { useEffect, useRef, useState } from 'react';
import { BookOpen, Headphones, Clock3, ArrowRight } from 'lucide-react';
import { FocusRoom, names } from './focus-room';
export type Paper = typeof import('./sample-toeic.json');
import { sampleTotals } from '../lib/sample-stats';
import { useProgress } from './progress-provider';
import { ExamDiscussion } from './exam-discussion';
import { DropdownSelect } from './ui/dropdown-select';
import { Button } from './ui/button';

export type Attempt = {
  result?: string;
  start: number;
  end: number;
  parts: number[];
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
  const groupsFor = (parts: number[]) =>
    test.parts
      .filter(p => parts.includes(p.part))
      .flatMap(p => p.groups.map(g => ({ ...g, part: p.part })));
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
              {[[...all], [1, 2, 3, 4], [5, 6, 7]].map((parts, i) => (
                <Button
                  key={i}
                  pressed={selected.join() === parts.join()}
                  variant={selected.join() === parts.join() ? 'primary' : 'secondary'}
                  onClick={() => {
                    select(parts);
                    limit([120, 45, 75][i]);
                  }}
                >
                  {['Full Test', 'Listening', 'Reading'][i]}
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
                    return (
                      <label
                        key={part}
                        className={
                          'flex cursor-pointer items-center gap-3 rounded-xl border p-3 ' +
                          (on ? 'border-link bg-link/5' : 'border-line')
                        }
                      >
                        <input
                          type="checkbox"
                          className="size-4"
                          checked={on}
                          onChange={() => {
                            select(
                              on ? selected.filter(n => n !== part) : [...selected, part].sort()
                            );
                            limit(0);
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
      audio={a.parts.some(n => n <= 4) ? test.audio : ''}
      exit={() => open(null)}
    />
  );
}
