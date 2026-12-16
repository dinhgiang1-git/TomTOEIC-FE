'use client';

import { useEffect, useRef, useState } from 'react';
import { BookOpen, Headphones, Flag, Clock3, ArrowRight, ArrowLeft, Check, X, Send, Grid2X2, Maximize2, Play, Pause, RotateCw } from 'lucide-react';
import { ExamIcon, ListeningIcon, NotebookIcon } from './ui/page-icons';
import { readingSet } from './sample-reading';
import s from './sample-room.module.css';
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

const names = ['Photographs', 'Question–Response', 'Conversations', 'Talks',
  'Incomplete Sentences', 'Text Completion', 'Reading Comprehension'];
const panel = 'rounded-card border-2 border-edge/60 bg-surface p-4 sm:p-6 shadow-[3px_3px_0_var(--nh-shadow-color)]';
const row = 'flex flex-wrap items-center justify-between gap-3';

export function storageKey(id: number, user: unknown) {
  return 'sample-toeic-' + id + ':v1:' + user;
}

export function readAttempts(key: string): Attempt[] {
  const saved: Attempt[] = JSON.parse(localStorage.getItem(key) || '[]');
  return saved.map(a => a.end && a.end <= Date.now() ? { ...a, done: true } : a);
}

export function ExamSession({ en, test, title, id, start }: {
  en: boolean; test: Paper; title: string; id: number; start: number;
}) {
  const all = test.parts.map(p => p.part);
  const groupsFor = (parts: number[]) => test.parts.filter(p => parts.includes(p.part))
    .flatMap(p => p.groups.map(g => ({ ...g, part: p.part })));
  function score(a: Attempt) {
    const qs = groupsFor(a.parts).flatMap(g => g.questions);
    return qs.filter(q => a.answers[q.number] === q.correctAnswer).length + '/' + qs.length;
  }

  const t = (vi: string, english: string) => en ? english : vi;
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

  useEffect(() => {
    try {
      const saved = readAttempts(key);
      setRecords(saved);
      if (start) {
        tick(Date.now());
        show(saved.find(a => a.start === start) ?? null);
      }
      setLoaded(true);
    } catch { setFailed(true); }
  }, [key, start]);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(key, JSON.stringify(records.map(a => a.done && !a.result ? { ...a, result: score(a) } : a))); }
    catch { setFailed(true); }
  }, [records, loaded, key]);


  const deadline = records.find(a => !a.done)?.end;
  useEffect(() => {
    if (!deadline) return;
    function update() {
      const time = Date.now();
      tick(time);
      if (deadline && time >= deadline) {
        setRecords(prev => prev.map(a => a.end === deadline ? { ...a, done: true } : a));
        show(a => a?.end === deadline ? { ...a, done: true } : a);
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
    const next = a.end && Date.now() >= a.end && active && !active.done
      ? { ...active, done: true } : a;
    setRecords(prev => [next, ...prev.filter(r => r.start !== next.start)].slice(0, 50));
    show(next);
  }

  const count = test.parts.reduce((n,p) => n + (selected.includes(p.part) ? p.count : 0), 0);
  const draft = records.find(a => !a.done);
  const warning = failed && <p role="alert">{t('Không thể lưu trên thiết bị này.', 'Device storage unavailable.')}</p>;
  if (!active) return <>
    <div ref={anchor} className={panel + ' grid gap-5 scroll-mt-24'}>
      {warning}
      <div className={row}>
        <h2 className="m-0 text-section font-bold">{title}</h2>
        <div className="flex flex-wrap gap-2">
          {[[...all], [1,2,3,4], [5,6,7]].map((parts,i) =>
            <Button key={i} pressed={selected.join() === parts.join()}
              variant={selected.join() === parts.join() ? 'primary' : 'secondary'}
              onClick={() => { select(parts); limit([120,45,75][i]); }}>
              {['Full Test','Listening','Reading'][i]}
            </Button>)}
        </div>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        {[Headphones, BookOpen].map((Icon,i) =>
          <div key={i} className="grid content-start gap-2">
            <h3 className="m-0 flex items-center gap-2 pb-1 text-link"><Icon size={20}/>
              {i ? 'Reading' : 'Listening'} · 100 {t('câu','questions')}
            </h3>
            {test.parts.filter(p => i ? p.part > 4 : p.part <= 4).map(({part,count}) => {
              const on = selected.includes(part);
              return <label key={part} className={'flex cursor-pointer items-center gap-3 rounded-xl border p-3 ' +
                (on ? 'border-link bg-link/5' : 'border-line')}>
                <input type="checkbox" className="size-4" checked={on} onChange={() => {
                  select(on ? selected.filter(n => n !== part) : [...selected,part].sort());
                  limit(0);
                }}/>
                <strong>Part {part}</strong>
                <span className="flex-1 text-ui">{names[part-1]}</span>
                <span className="text-caption text-ink-muted">{count}</span>
              </label>;
            })}
          </div>)}
      </div>
      <div className={row + ' border-t border-line pt-4'}>
        <strong>{selected.length} Part · {count} {t('câu','questions')}</strong>
        <div className="flex max-w-full flex-wrap items-center gap-3">
          <label htmlFor="exam-duration-picker" className="flex items-center gap-2 text-ui font-semibold">
            <Clock3 size={18} className="text-link" aria-hidden="true" />
            {t('Thời gian','Time')}
          </label>
          <DropdownSelect
            id="exam-duration-picker"
            ariaLabel={t('Thời gian làm bài', 'Time limit')}
            className="w-44 max-w-full"
            triggerClassName="tabular-nums"
            value={String(minutes)}
            onChange={value => limit(Number(value))}
            options={[0,10,15,20,30,45,60,75,90,120].map(m => ({
              value: String(m),
              label: m ? m + t(' phút',' min') : t('Không giới hạn','Untimed'),
            }))}
          />
        </div>
        {draft && <Button onClick={() => open(draft)}>{t('Tiếp tục','Resume')} · {Object.keys(draft.answers).length}/{groupsFor(draft.parts).flatMap(g => g.questions).length}</Button>}
        <Button variant="primary" disabled={!count || (!loaded && !failed)} onClick={() => {
          const start = Date.now();
          const a = { start, end: minutes ? start + minutes*60000 : 0, parts: selected,
            answers: {}, flags: [], index: 0, done: false };
          setRecords([a, ...records.map(r => ({ ...r, done: true }))].slice(0,50));
          void sampleTotals([{ paper: id, start }], new AbortController().signal).catch(() => { /* The catalog retries saved attempts. */ });
          open(a);
        }}>{draft ? t('Làm bài mới','New attempt') : t('Bắt đầu','Start')} <ArrowRight size={17}/></Button>
      </div>
    </div>
    <ExamDiscussion paper={id} en={en}/>
  </>;

  const a = active;
  const groups = groupsFor(a.parts);
  const seconds = Math.max(0, Math.ceil((a.end-now)/1000));
  return <FocusRoom paper={id} key={a.start} {...{a, en, title, groups, seconds, warning}}
    save={a.done ? show : save} audio={a.parts.some(n => n <= 4) ? test.audio : ''}
    exit={() => open(null)} />;
}

type Groups = (Paper['parts'][number]['groups'][number] & { part: number })[];
type Translate = (vi: string, english: string) => string;

function clock(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
}

function ListeningBar({ src, t, reading }: { src: string; t: Translate; reading: boolean }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, play] = useState(false);
  const [elapsed, seek] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, fail] = useState(false);
  const [volume, change] = useState(1);
  function toggle() {
    const audio = ref.current!;
    if (error) { fail(false); audio.load(); }
    if (audio.paused) void audio.play().catch(e => { if (e.name !== 'AbortError') fail(true); });
    else audio.pause();
  }
  return <div className={s.audio} data-hidden={reading && !playing}>
    <audio ref={ref} src={src} preload="metadata" onPlay={() => play(true)} onPause={() => play(false)}
      onError={() => { fail(true); play(false); }} onTimeUpdate={e => seek(e.currentTarget.currentTime)}
      onDurationChange={e => setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)}
      onVolumeChange={e => change(e.currentTarget.muted ? 0 : e.currentTarget.volume)} />
    <button onClick={toggle} aria-label={error ? t('Thử lại','Retry') : playing ? t('Tạm dừng','Pause') : t('Phát bài nghe','Play audio')}>
      {error ? <RotateCw/> : playing ? <Pause fill="currentColor"/> : <Play fill="currentColor"/>}
    </button>
    {error ? <span role="alert">{t('Không tải được bài nghe. Nhấn để thử lại.', 'Audio unavailable. Press retry.')}</span> : <>
      <span>{clock(elapsed)}</span>
      <input type="range" min={0} max={duration} value={elapsed} step="any" disabled={!duration}
        aria-label={t('Tua bài nghe','Seek')} aria-valuetext={clock(elapsed)}
        onChange={e => { ref.current!.currentTime = +e.target.value; seek(+e.target.value); }}/>
      <span>{duration ? clock(duration) : '--:--'}</span>
      <button aria-label={volume ? t('Tắt tiếng','Mute') : t('Bật tiếng','Unmute')} onClick={() => {
        const el = ref.current!;
        el.muted = !!volume;
        if (!volume && !el.volume) el.volume = 1;
      }}><span aria-hidden="true" className="tom-speaker" data-volume={!volume ? "muted" : volume < .5 ? "low" : "high"}/></button>
      <input type="range" aria-label={t('Âm lượng','Volume')} max={1} step=".01" value={volume}
        onChange={e => { ref.current!.muted = false; ref.current!.volume = +e.target.value; }}/>
    </>}
  </div>;
}

function ReadingPassage({ text }: { text: string }) {
  const blocks = text.trim().split(/\r?\n\s*\r?\n/);
  const isChat = blocks.length >= 4 && blocks.length % 2 === 0 && blocks.every((line, i) =>
    i % 2 === 0 ? /^\d{1,2}:\d{2}$/.test(line) : /^[^:\n]{1,50}:/.test(line));
  if (!isChat) return <div lang="en" className="text-justify [text-align-last:left]">{text}</div>;
  return <div lang="en" className="grid gap-3">
    {blocks.map((time, i) => {
      if (i % 2) return null;
      const message = blocks[i + 1];
      const split = message.indexOf(':') + 1;
      return <div key={i} className="grid grid-cols-[5ch_minmax(0,1fr)] gap-3">
        <time className="text-ink-muted tabular-nums">{time}</time>
        <span><strong>{message.slice(0, split)}</strong>{message.slice(split)}</span>
      </div>;
    })}
  </div>;
}


function FocusRoom({ paper, a, en, title, audio, groups, seconds, save, warning, exit }: {
  paper: number; a: Attempt; en: boolean; title: string; audio: string; groups: Groups; seconds: number;
  save: (next: Attempt) => void; warning: React.ReactNode; exit: () => void;
}) {
  const t: Translate = (vi, english) => en ? english : vi;
  const room = useRef<HTMLDialogElement>(null);
  const prompt = useRef<HTMLDialogElement>(null);
  const zoom = useRef<HTMLDialogElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const map = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState('all');
  const [expanded, expand] = useState(false);
  const [leaving, leave] = useState(false);
  const [image, preview] = useState('');
  const source = groups[a.index];
  const reading = source.part === 7 ? readingSet(paper, Number(source.questions[0].number), source.passage) : null;
  const current = Math.max(0, source.questions.findIndex(q => q.number === a.readingNumber));
  const [reference, setReference] = useState<number | null>(null);
  const doc = reference ?? (reading ? Number(reading.start[current]) - 1 : 0);
  const group = reading ? {...source, questions: [source.questions[current]], passage: reading.documents[doc]} : source;
  const hasPrevious = !!reading && current > 0;
  const hasNext = !!reading && current < source.questions.length - 1;
  const questions = groups.flatMap((g,index) => g.questions.map(q => ({...q, part:g.part, index})));
  const total = questions.length;
  const answered = Object.keys(a.answers).length;
  const correct = questions.filter(q => a.answers[q.number] === q.correctAnswer).length;
  const label = t('Câu ', 'Question ');
  const single = group.questions.length === 1;
  const short = group.part <= 2;
  const last = !hasNext && a.index === groups.length - 1;
  const firstNumber = group.questions[0].number;
  const submit = t('Nộp bài','Submit');
  const back = t('Thoát','Exit');
  useEffect(() => {
    const el = room.current!;
    el.showModal();
    content.current?.focus({preventScroll:true});
    const desktop = window.matchMedia("(min-width: 901px)");
    const collapse = () => { if (desktop.matches) expand(false); };
    desktop.addEventListener("change", collapse);
    return () => { desktop.removeEventListener("change", collapse); el.close(); };
  }, []);
  useEffect(() => {
    if (a.done) {
      prompt.current?.close();
      zoom.current?.close();
      expand(false);
      room.current?.querySelector('audio')?.pause();
    }
  }, [a.done]);
  useEffect(() => {
    const list = map.current!;
    const item = list.querySelector<HTMLElement>('[aria-current=true]');
    if (item) item.scrollIntoView({block:'nearest'});
    else list.scrollTop = 0;
  }, [a.index, firstNumber, expanded, filter]);

  function go(index: number, number?: string) {
    if (index < 0 || index >= groups.length) return;
    if (!a.done && a.end && Date.now() >= a.end) return;
    setReference(null);
    save({...a, index, readingNumber: number});
    expand(false);
    requestAnimationFrame(() => {
      const area = content.current;
      if (!area) return;
      area.scrollTop = 0;
      const target = area.querySelector<HTMLElement>('[data-number="' + number + '"]');
      if (target && target !== area.querySelector("[data-number]")) target.scrollIntoView({block:'start'});
      area.focus({preventScroll:true});
    });
  }
  function step(direction: 1 | -1) {
    if (direction === 1 ? hasNext : hasPrevious) {
      go(a.index, source.questions[current + direction].number);
      return;
    }
    const index = a.index + direction;
    const target = groups[index];
    if (!target) return;
    const previousSet = direction === -1 && target.part === 7 &&
      readingSet(paper, Number(target.questions[0].number), target.passage);
    go(index, previousSet ? target.questions[target.questions.length - 1].number : undefined);
  }
  function ask(isExit: boolean) {
    if (isExit && a.done) return exit();
    leave(isExit);
    prompt.current!.showModal();
  }
  function shortcut(e: React.KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || expanded ||
      (e.target as Element).closest('input, dialog dialog')) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      if (!e.repeat) step(e.key === 'ArrowLeft' ? -1 : 1);
    } else if (single && !a.done && /^[a-d]$/i.test(e.key)) {
      const letter = e.key.toUpperCase();
      if ('ABCD'.indexOf(letter) < group.questions[0].choices.length)
        save({...a, answers:{...a.answers, [firstNumber]:letter}});
    }
  }
  return <dialog ref={room} aria-label={title} className={s.room} onKeyDown={shortcut}
    onCancel={e => { e.preventDefault(); if (expanded) expand(false); else ask(true); }}>
    <header className={s.bar} inert={expanded}>
      <div>
        <button aria-label={back} onClick={() => ask(true)}><ArrowLeft/><span>{back}</span></button>
        <strong><ExamIcon/><span>{title}</span><span>{title.replace("Sample TOEIC Test ", t("Đề ", "Test "))}</span></strong>
        {a.done ? <b className={s.result}>{t('Đúng','Correct')} {correct}/{total}</b> :
          <><div role="timer" className={s.timer} data-urgent={!!a.end && seconds <= 300}>
            <Clock3/>{a.end ? clock(seconds) : t('Tự do','Untimed')}
          </div>
          <button className={s.primary} onClick={() => ask(false)}>{submit}<Send/></button></>}
      </div>
    </header>
    {warning}
    <div className={s.layout}>
      <article className={s.sheet} inert={expanded}>
        <div className={s.heading}>
          <b>{group.part <= 4 ? <ListeningIcon/> : <NotebookIcon/>} Part {group.part}</b>
          <strong>{names[group.part-1]}</strong>
          <span className="sr-only" aria-live="polite">{label}{group.questions.map(q => q.number).join(', ')}</span>
          <div className={s.actions}>
            <button className={s.mobile} title={t('Bảng câu hỏi','Question map')}
              aria-label={t('Bảng câu hỏi','Question map') + ' ' + answered + '/' + total}
              onClick={() => expand(true)}><Grid2X2/>{answered}/{total}</button>
            {single && !a.done && <button aria-label={t('Đánh dấu','Flag')} aria-pressed={a.flags.includes(firstNumber)}
              onClick={() => toggleFlag(firstNumber)}><Flag/><span>{t('Đánh dấu','Flag')}</span></button>}
            <button disabled={!a.index && !hasPrevious} onClick={() => step(-1)}
              title={t('Trước','Previous')} aria-label={t('Trước','Previous')}><ArrowLeft/></button>
            <button disabled={last} onClick={() => step(1)}
              title={t('Tiếp theo','Next')} aria-label={t('Tiếp theo','Next')}><ArrowRight/></button>
          </div>
        </div>
        {audio && <ListeningBar src={audio} t={t} reading={group.part > 4}/>}
        <div className={s.content} data-review={a.done} ref={content} tabIndex={-1} key={a.index + "/" + firstNumber}>
          <div className={group.passage || (!short && group.images.length) ? s.split : s.stack}>
            {(group.passage || group.images.length > 0) && <div className={s.material}>
              {reading ? <>
                <div className={s.sources} role="group" aria-label={t('Tài liệu của nhóm câu','Reading documents')}>
                  {reading.documents.map((_, i) => <button key={i} aria-pressed={i === doc}
                    onClick={event => {
                      setReference(i);
                      event.currentTarget.parentElement?.parentElement?.scrollTo(0, 0);
                    }}>{t('Văn bản ', 'Text ')}{i+1}</button>)}
                </div>
                <ReadingPassage text={group.passage}/>
              </> : group.part >= 6 ? <ReadingPassage text={group.passage}/> : group.passage}
              {group.images.map(src => <button key={src} aria-label={t('Phóng to hình','Enlarge image')}
                onClick={() => { preview(src); zoom.current!.showModal(); }}>
                <img src={src} alt={label + firstNumber}/><Maximize2/>
              </button>)}
            </div>}
            <div className={s.questions}>
              {reading && <div className={s.sources} role="group" aria-label={t('Câu hỏi trong nhóm','Questions in set')}>
                {source.questions.map(q => <button key={q.number} aria-pressed={q.number === firstNumber}
                  onClick={() => go(a.index, q.number)}>{q.number}{a.answers[q.number] && <Check/>}</button>)}
              </div>}
              {group.questions.map(q => {
                const n = q.number;
                const marked = a.flags.includes(n);
                return <section key={n} data-number={n}>
                  <div className={s.row}>
                    <strong>{label}{n}</strong>
                    {!single && !a.done && <button aria-label={t('Đánh dấu ','Flag ') + n}
                      aria-pressed={marked} onClick={() => toggleFlag(n)}><Flag/></button>}
                    {a.done && marked && <Flag fill="currentColor"/>}
                  </div>
                  {q.text && <p lang="en">{q.text}</p>}
                  <div className={short ? s.short : s.options}>
                    {q.choices.map((choice,i) => {
                      const letter = 'ABCD'[i];
                      const on = a.answers[n] === letter;
                      const right = a.done && letter === q.correctAnswer;
                      return <button key={letter} disabled={a.done} aria-pressed={on} lang="en"
                        data-state={right ? 'right' : on ? a.done ? 'wrong' : 'selected' : ''}
                        onClick={() => save({...a, answers:{...a.answers,[n]:letter}})}>
                        <b>{letter}</b>{choice.replace(/^[A-D]\.\s*/, '')}
                        {right || (on && !a.done) ? <Check/> : on ? <X/> : null}
                      </button>;
                    })}
                  </div>
                  {a.done && <small>{t('Bạn chọn','Your answer')} {a.answers[n] || '—'} · {t('Đáp án','Answer')} {q.correctAnswer}</small>}
                </section>;
              })}
            </div>
          </div>
        </div>
      </article>
      <aside className={s.side} data-open={expanded}>
        <div className={s.row}><strong><NotebookIcon/>{t('Bảng câu hỏi','Question map')}</strong>
          <button className={s.mobile} onClick={() => expand(false)} aria-label={t('Đóng','Close')}><X/></button>
          <b>{answered}/{total}</b>
        </div>
        <progress max={total} value={answered} aria-label={t('Đã trả lời','Answered')}/>
        <div className={s.filters}>
          {[
            ['all',t('Tất cả','All')],
            ['blank',t('Trống ','Blank ') + (total-answered)],
            ['flag',t('Đánh dấu ','Flagged ') + a.flags.length],
          ].map(([key,text]) => <button key={key} aria-pressed={filter===key} onClick={() => setFilter(key)}>
            {key === 'flag' && <Flag/>}{text}</button>)}
        </div>
        <div className={s.list} ref={map}>
          {a.parts.map(part => {
            const items = questions.filter(q => q.part === part);
            const visible = items.filter(q => filter === 'all' || (filter === 'blank' ? !a.answers[q.number] : a.flags.includes(q.number)));
            return visible.length > 0 && <div key={part}>
              <div className={s.row}><b>Part {part}</b><small>{items.filter(q => a.answers[q.number]).length}/{items.length}</small></div>
              <div className={s.grid}>
                {visible.map(q => {
                  const n = q.number;
                  const answer = a.answers[n];
                  return <button key={n} onClick={() => go(q.index,n)} aria-current={q.index === a.index && (!reading || n === firstNumber)}
                    aria-label={label + n + (answer ? ' · '+answer : '') + (a.flags.includes(n) ? t(' · Đánh dấu',' · Flagged') : '')}
                    data-state={a.done ? answer === q.correctAnswer ? 'right':'wrong' : answer ? 'selected':''}>
                    {n}{q.index === a.index && (!reading || n === firstNumber) && <svg aria-hidden="true" className={s.circle} viewBox="0 0 50 44" preserveAspectRatio="none">
                      <path d="M39 5C23-2 2 5 2 23S22 46 38 39C54 32 50 3 29 3L19 4"/>
                    </svg>}{a.flags.includes(n) && <Flag/>}
                  </button>;
                })}
              </div>
            </div>;
          })}
          {filter === 'blank' && answered === total && t('Đã trả lời tất cả các câu.','All questions answered.')}
          {filter === 'flag' && !a.flags.length && t('Chưa có câu nào được đánh dấu.','No flagged questions.')}
        </div>
        <small className={s.keys}>{single && !a.done && <><kbd>A–{group.part===2 ? 'C':'D'}</kbd> {t('Chọn','Select')}</>}
          <kbd>← →</kbd> {t('Chuyển câu','Navigate')}</small>
      </aside>
    </div>
    <dialog ref={zoom} className={s.zoom} onClick={() => zoom.current?.close()} onCancel={e => e.stopPropagation()}>
      <button aria-label={t('Thu nhỏ','Close image')}><X/>{image && <img src={image} alt={label + firstNumber}/>}</button>
    </dialog>
    <dialog ref={prompt} className={s.confirm} onCancel={e => e.stopPropagation()}>
      <strong>{leaving ? t('Thoát phòng thi?', 'Leave the test?') : t('Nộp bài?', 'Submit test?')}</strong>
      <p>{t('Đã trả lời ','Answered ')}{answered}/{total} · {total-answered}{t(' câu trống',' blank')} · {a.flags.length}{t(' câu đánh dấu',' flagged')}</p>
      {leaving && !!a.end && <p>{t('Đồng hồ vẫn chạy sau khi thoát.', 'The timer keeps running after you leave.')}</p>}
      {warning}
      <div className={s.row}>
        <button onClick={() => prompt.current?.close()}>{t('Làm tiếp','Continue')}</button>
        <button className={s.primary} onClick={() => {
          prompt.current?.close();
          if (leaving) return exit();
          setFilter('all');
          setReference(null);
          save({...a, done:true, index:0, readingNumber:undefined});
          if (content.current) content.current.scrollTop = 0;
        }}>{leaving ? back : submit}</button>
      </div>
    </dialog>
  </dialog>;

  function toggleFlag(n: string) {
    save({...a, flags:a.flags.includes(n) ? a.flags.filter(x => x !== n) : [...a.flags,n]});
  }
}
