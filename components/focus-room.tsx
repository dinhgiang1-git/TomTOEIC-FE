'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Flag,
  Clock3,
  ArrowRight,
  ArrowLeft,
  Check,
  X,
  Send,
  Grid2X2,
  Maximize2,
  Play,
  Pause,
  RotateCw,
} from 'lucide-react';
import { ExamIcon, ListeningIcon, NotebookIcon } from './ui/page-icons';
import { readingDocuments } from './sample-reading';
import { SampleConversionCard } from './sample-conversion-card';
import { useAttemptDuration } from './study/use-attempt-duration';
import { mergePassageHighlight, type PassageHighlight } from '../lib/exam-navigation';
import s from './sample-room.module.css';
export const names = [
  'Photographs',
  'Question–Response',
  'Conversations',
  'Talks',
  'Incomplete Sentences',
  'Text Completion',
  'Reading Comprehension',
];
type Translate = (vi: string, english: string) => string;

function clock(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
}

function ListeningBar({
  src,
  t,
  reading,
  disabled,
  auto,
  setAuto,
}: {
  src: string;
  t: Translate;
  reading: boolean;
  disabled: boolean;
  auto: boolean;
  setAuto?: (value: boolean) => void;
}) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, play] = useState(false);
  const [elapsed, seek] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, fail] = useState(false);
  const [volume, change] = useState(1);
  const [manual, setManual] = useState(false);
  useEffect(() => {
    const element = ref.current!;
    let active = true;
    if (auto && setAuto && !disabled)
      void element.play().catch(() => {
        if (active) setManual(true);
      });
    return () => {
      active = false;
      element.pause();
    };
  }, [auto, setAuto, disabled]);
  function toggle() {
    const audio = ref.current!;
    if (error) {
      fail(false);
      audio.load();
    }
    if (audio.paused)
      void audio.play().catch(e => {
        if (e.name !== 'AbortError') fail(true);
      });
    else audio.pause();
  }
  return (
    <div className={s.audio} data-hidden={reading && !playing}>
      <audio
        ref={ref}
        src={src}
        preload="metadata"
        onPlay={() => {
          if (disabled) ref.current?.pause();
          else {
            play(true);
            setManual(false);
          }
        }}
        onPause={() => play(false)}
        onError={() => {
          fail(true);
          play(false);
        }}
        onTimeUpdate={e => seek(e.currentTarget.currentTime)}
        onDurationChange={e =>
          setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)
        }
        onVolumeChange={e => change(e.currentTarget.muted ? 0 : e.currentTarget.volume)}
      />
      <button
        disabled={disabled}
        onClick={toggle}
        aria-label={
          error
            ? t('Thử lại', 'Retry')
            : playing
              ? t('Tạm dừng', 'Pause')
              : t('Phát bài nghe', 'Play audio')
        }
      >
        {error ? (
          <RotateCw />
        ) : playing ? (
          <Pause fill="currentColor" />
        ) : (
          <Play fill="currentColor" />
        )}
      </button>
      {error ? (
        <span role="alert">
          {t('Không tải được bài nghe. Nhấn để thử lại.', 'Audio unavailable. Press retry.')}
        </span>
      ) : (
        <>
          <span>{clock(elapsed)}</span>
          <input
            type="range"
            min={0}
            max={duration}
            value={elapsed}
            step="any"
            disabled={disabled || !duration}
            aria-label={t('Tua bài nghe', 'Seek')}
            aria-valuetext={clock(elapsed)}
            onChange={e => {
              ref.current!.currentTime = +e.target.value;
              seek(+e.target.value);
            }}
          />
          <span>{duration ? clock(duration) : '--:--'}</span>
          <button
            aria-label={volume ? t('Tắt tiếng', 'Mute') : t('Bật tiếng', 'Unmute')}
            onClick={() => {
              const el = ref.current!;
              el.muted = !!volume;
              if (!volume && !el.volume) el.volume = 1;
            }}
          >
            <span
              aria-hidden="true"
              className="tom-speaker"
              data-volume={!volume ? 'muted' : volume < 0.5 ? 'low' : 'high'}
            />
          </button>
          <input
            type="range"
            aria-label={t('Âm lượng', 'Volume')}
            max={1}
            step=".01"
            value={volume}
            onChange={e => {
              ref.current!.muted = false;
              ref.current!.volume = +e.target.value;
            }}
          />
        </>
      )}
      {setAuto && (
        <label className={s.auto}>
          <input
            type="checkbox"
            disabled={disabled}
            checked={auto}
            onChange={e => setAuto(e.target.checked)}
          />
          {t('Tự phát', 'Autoplay')}
        </label>
      )}
      {manual && !playing && <span role="status">{t('Nhấn phát để nghe', 'Press Play')}</span>}
    </div>
  );
}

function ReadingPassage({
  text: raw,
  en,
  compact = false,
}: {
  text: string;
  en: boolean;
  compact?: boolean;
}) {
  const text = compact ? raw.replace(/\r?\n[ \t]*\r?\n+/g, '\n') : raw;
  const blocks = raw.trim().split(/\r?\n\s*\r?\n/);
  const isChat =
    blocks.length >= 4 &&
    blocks.length % 2 === 0 &&
    blocks.every((line, i) =>
      i % 2 === 0 ? /^\d{1,2}:\d{2}$/.test(line) : /^[^:\n]{1,50}:/.test(line)
    );
  const root = useRef<HTMLDivElement>(null);
  const [ranges, setRanges] = useState<PassageHighlight[]>([]);

  const [tool, setTool] = useState<{ range: PassageHighlight; top: number; left: number } | null>(
    null
  );
  useEffect(() => {
    if (isChat) return;
    function update() {
      const node = root.current;
      const selection = window.getSelection();
      const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
      if (
        !node ||
        !range ||
        range.collapsed ||
        !node.contains(range.commonAncestorContainer) ||
        !range.toString().trim()
      ) {
        setTool(null);
        return;
      }
      const prefix = range.cloneRange();
      prefix.selectNodeContents(node);
      prefix.setEnd(range.startContainer, range.startOffset);
      const start = prefix.toString().length;
      const rect = range.getBoundingClientRect();
      const parent = node.getBoundingClientRect();
      const bottom =
        node.closest('.' + s.material)?.getBoundingClientRect().bottom ?? window.innerHeight;
      setTool({
        range: { start, end: start + range.toString().length },
        top: (rect.bottom + 50 > bottom ? rect.top - 48 : rect.bottom + 4) - parent.top,
        left: Math.max(0, Math.min(rect.left - parent.left, parent.width - 210)),
      });
    }
    document.addEventListener('selectionchange', update);
    return () => document.removeEventListener('selectionchange', update);
  }, [isChat]);

  if (!isChat)
    return (
      <div className={s.passage}>
        {(!compact || tool) && (
          <div
            className={compact ? s.tools : s.inlineTools}
            style={compact && tool ? { top: tool.top, left: tool.left } : undefined}
            onMouseDown={event => event.preventDefault()}
          >
            <button
              onClick={() => {
                if (!tool) return;
                setRanges(old => mergePassageHighlight(text, old, tool.range));
                window.getSelection()?.removeAllRanges();
              }}
            >
              {compact
                ? en
                  ? 'Highlight'
                  : 'Tô sáng'
                : en
                  ? 'Highlight selection'
                  : 'Tô sáng đoạn đã chọn'}
            </button>
            {(!compact || ranges.length > 0) && (
              <button
                disabled={!ranges.length}
                onClick={() => {
                  setRanges([]);
                  window.getSelection()?.removeAllRanges();
                }}
              >
                {en ? 'Clear highlights' : 'Bỏ tô sáng'}
              </button>
            )}
          </div>
        )}
        <div
          ref={root}
          lang="en"
          className={compact ? undefined : 'text-justify [text-align-last:left]'}
        >
          {ranges.map(({ start, end }, i) => (
            <span key={start}>
              {text.slice(i ? ranges[i - 1].end : 0, start)}
              <mark>{text.slice(start, end)}</mark>
            </span>
          ))}
          {text.slice(ranges.at(-1)?.end ?? 0)}
        </div>
      </div>
    );

  return (
    <div lang="en" className="grid gap-3">
      {blocks.map((time, i) => {
        if (i % 2) return null;
        const message = blocks[i + 1];
        const split = message.indexOf(':') + 1;
        return (
          <div key={i} className="grid grid-cols-[5ch_minmax(0,1fr)] gap-3">
            <time className="text-ink-muted tabular-nums">{time}</time>
            <span>
              <strong>{message.slice(0, split)}</strong>
              {message.slice(split)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export type RoomGroup = {
  part: number;
  passage: string;
  images: string[];
  instructions?: string | null;
  clip?: string | null;
  questions: {
    number: string;
    text: string;
    choices: string[];
    keys?: string[];
    correctAnswer?: string;
  }[];
};

type RoomState = {
  parts: number[];
  answers: Record<string, string>;
  flags: string[];
  index: number;
  readingNumber?: string;
  done: boolean;
  end: number;
};

type RoomProps = {
  paper?: number;
  a: RoomState;
  en: boolean;
  title: string;
  audio: string;
  groups: RoomGroup[];
  seconds: number;
  warning?: React.ReactNode;
  status?: string;
  blocked?: boolean;
  submitting?: boolean;
  retrySubmit?: string;
  exit: () => void;
  navigate: (index: number, number?: string) => void;
  onAnswer: (number: string, key: string | null, flagged: boolean, elapsed: number) => void;
  onSubmit: () => void;
};

export function FocusRoom({
  paper,
  a,
  en,
  title,
  audio,
  groups,
  seconds,
  warning,
  exit,
  navigate,
  onAnswer,
  onSubmit,
  blocked = false,
  submitting,
  retrySubmit,
  status,
}: RoomProps) {
  const t: Translate = (vi, english) => (en ? english : vi);
  const room = useRef<HTMLDialogElement>(null);
  const prompt = useRef<HTMLDialogElement>(null);
  const zoom = useRef<HTMLDialogElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const map = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState('all');
  const [expanded, expand] = useState(false);
  const [leaving, leave] = useState(false);
  const [image, preview] = useState('');
  const [autoAudio, setAutoAudio] = useState(false);
  const group = groups[a.index];
  const track = audio || group.clip;
  const takeDuration = useAttemptDuration(
    a.index + '/' + a.readingNumber + '/' + JSON.stringify([a.answers, a.flags]),
    !blocked && !a.done
  );
  function choose(n: string, key: string | null, flagged = a.flags.includes(n)) {
    if (!blocked && !a.done) onAnswer(n, key, flagged, takeDuration() ?? 0);
  }
  const reading = group.part === 7;
  const current = Math.max(
    0,
    group.questions.findIndex(q => q.number === a.readingNumber)
  );
  const activeNumber = group.questions[current].number;
  const hasPrevious = !!reading && current > 0;
  const hasNext = !!reading && current < group.questions.length - 1;
  const questions = groups.flatMap((g, index) =>
    g.questions.map(q => ({ ...q, part: g.part, index }))
  );
  const total = questions.length;
  const answered = Object.keys(a.answers).length;
  const correct = questions.filter(q => a.answers[q.number] === q.correctAnswer).length;
  const label = t('Câu ', 'Question ');
  const single = group.questions.length === 1;
  const short =
    group.part <= 2 &&
    group.questions.every(q =>
      q.choices.every(choice => !choice.trim() || /^[A-D]\.$/.test(choice))
    );
  const last = !hasNext && a.index === groups.length - 1;
  const firstNumber = group.questions[0].number;
  const submit = t('Nộp bài', 'Submit');
  const back = t('Thoát', 'Exit');
  useEffect(() => {
    const el = room.current!;
    el.showModal();
    content.current?.focus({ preventScroll: true });
    const desktop = window.matchMedia('(min-width: 901px)');
    const collapse = () => {
      if (desktop.matches) expand(false);
    };
    desktop.addEventListener('change', collapse);
    return () => {
      desktop.removeEventListener('change', collapse);
      el.close();
    };
  }, []);
  useEffect(() => {
    if (a.done || blocked) {
      prompt.current?.close();
      zoom.current?.close();
      expand(false);
      room.current?.querySelector('audio')?.pause();
    }
  }, [a.done, blocked]);
  useEffect(() => {
    const list = map.current!;
    const item = list.querySelector<HTMLElement>('[aria-current=true]');
    if (item) item.scrollIntoView({ block: 'nearest' });
    else list.scrollTop = 0;
  }, [a.index, activeNumber, expanded, filter]);

  useEffect(() => {
    if (expanded)
      room.current
        ?.querySelector<HTMLButtonElement>('aside button')
        ?.focus({ preventScroll: true });
  }, [expanded]);

  useEffect(() => {
    const area = content.current;
    if (!reading || !area) return;
    // Restore the question after resuming a test or changing the column layout.
    const align = () =>
      area.querySelector('[data-active=true]')?.scrollIntoView({ block: 'start' });
    align();
    window.addEventListener('resize', align);
    return () => window.removeEventListener('resize', align);
  }, [reading, a.index, a.done]);

  function go(index: number, number?: string) {
    if (index < 0 || index >= groups.length) return;
    if (paper && !a.done && a.end && Date.now() >= a.end) return;

    navigate(index, number);
    expand(false);
    requestAnimationFrame(() => {
      const area = content.current;
      if (!area) return;
      area.scrollTop = 0;
      const target = area.querySelector<HTMLElement>('[data-number="' + number + '"]');
      if (target && (groups[index].part === 7 || target !== area.querySelector('[data-number]'))) {
        target.scrollIntoView({ block: 'start' });
      }
      area.focus({ preventScroll: true });
    });
  }
  function step(direction: 1 | -1) {
    if (direction === 1 ? hasNext : hasPrevious) {
      go(a.index, group.questions[current + direction].number);
      return;
    }
    const index = a.index + direction;
    const target = groups[index];
    if (!target) return;
    const previousSet = direction === -1 && target.part === 7;
    go(index, previousSet ? target.questions[target.questions.length - 1].number : undefined);
  }
  function ask(isExit: boolean) {
    if (isExit && a.done) return exit();
    leave(isExit);
    prompt.current!.showModal();
  }
  function shortcut(e: React.KeyboardEvent) {
    if (
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.shiftKey ||
      expanded ||
      (e.target as Element).closest('input, dialog dialog')
    )
      return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      if (!e.repeat) step(e.key === 'ArrowLeft' ? -1 : 1);
    } else if ((single || reading) && !a.done && /^[a-d]$/i.test(e.key)) {
      const letter = e.key.toUpperCase();
      const q = group.questions[current];
      if (q.keys ? q.keys.includes(letter) : 'ABCD'.indexOf(letter) < q.choices.length)
        choose(q.number, letter);
    }
  }
  return (
    <dialog
      ref={room}
      aria-label={title}
      className={s.room}
      onKeyDown={shortcut}
      onCancel={e => {
        e.preventDefault();
        if (expanded) expand(false);
        else ask(true);
      }}
    >
      <header className={s.bar} inert={expanded}>
        <div>
          <button aria-label={back} onClick={() => ask(true)}>
            <ArrowLeft />
            <span>{back}</span>
          </button>
          <strong>
            <ExamIcon />
            <span>{title}</span>
            <span>
              {title
                .replace('Sample TOEIC Test ', t('Đề ', 'Test '))
                .replace(
                  /^TOEIC LR Collection (\d+) Test (\d+)$/i,
                  t('Bộ $1 · Đề $2', 'Set $1 · Test $2')
                )}
            </span>
          </strong>
          {status && (
            <small className={s.sync} role="status">
              {status}
            </small>
          )}
          {a.done ? (
            <b className={s.result}>
              {t('Đúng', 'Correct')} {correct}/{total}
            </b>
          ) : (
            <>
              <div role="timer" className={s.timer} data-urgent={!!a.end && seconds <= 300}>
                <Clock3 />
                {a.end ? clock(seconds) : t('Tự do', 'Untimed')}
              </div>
              <button
                className={s.primary}
                disabled={submitting}
                onClick={() => (retrySubmit ? onSubmit() : ask(false))}
              >
                {retrySubmit || submit}
                <Send />
              </button>
            </>
          )}
        </div>
      </header>
      {warning}
      <div className={s.layout} data-reading={reading}>
        <article className={s.sheet} inert={expanded}>
          <div className={s.heading}>
            <b>
              {group.part <= 4 ? <ListeningIcon /> : <NotebookIcon />} Part {group.part}
            </b>
            <strong>{names[group.part - 1]}</strong>
            <span className="sr-only" aria-live="polite">
              {label}
              {group.questions.map(q => q.number).join(', ')}
            </span>
            <div className={s.actions}>
              <button
                className={s.mobile}
                title={t('Bảng câu hỏi', 'Question map')}
                aria-label={t('Bảng câu hỏi', 'Question map') + ' ' + answered + '/' + total}
                aria-expanded={expanded}
                onClick={() => expand(true)}
              >
                <Grid2X2 />
                {answered}/{total}
              </button>
              {single && !a.done && (
                <button
                  disabled={blocked}
                  aria-label={t('Đánh dấu', 'Flag')}
                  aria-pressed={a.flags.includes(firstNumber)}
                  onClick={() => toggleFlag(firstNumber)}
                >
                  <Flag />
                  <span>{t('Đánh dấu', 'Flag')}</span>
                </button>
              )}
              <button
                disabled={!a.index && !hasPrevious}
                onClick={() => step(-1)}
                title={t('Trước', 'Previous')}
                aria-label={t('Trước', 'Previous')}
              >
                <ArrowLeft />
              </button>
              <button
                disabled={last}
                onClick={() => step(1)}
                title={t('Tiếp theo', 'Next')}
                aria-label={t('Tiếp theo', 'Next')}
              >
                <ArrowRight />
              </button>
            </div>
          </div>
          {track && (
            <ListeningBar
              key={audio || a.index}
              src={track}
              t={t}
              reading={!!audio && group.part > 4}
              disabled={blocked}
              auto={autoAudio}
              setAuto={audio ? undefined : setAutoAudio}
            />
          )}
          <div
            className={s.content}
            data-review={a.done}
            ref={content}
            tabIndex={-1}
            key={a.index + '/' + firstNumber + '/' + a.done}
          >
            {a.done && Boolean(paper) && (
              <SampleConversionCard groups={groups} answers={a.answers} en={en} />
            )}
            {!reading && group.instructions && (
              <p className="mb-3 whitespace-pre-wrap" lang="en">
                {group.instructions}
              </p>
            )}
            <div
              className={
                reading || group.passage || (!short && group.images.length) ? s.split : s.stack
              }
            >
              {(reading || group.passage || group.images.length > 0) && (
                <div className={s.material}>
                  {reading && group.instructions && (
                    <p className="mb-3" lang="en">
                      {group.instructions}
                    </p>
                  )}
                  {reading ? (
                    readingDocuments(paper, Number(firstNumber), group.passage).map((text, i) => (
                      <div className={s.document} key={i}>
                        <ReadingPassage text={text} en={en} compact />
                      </div>
                    ))
                  ) : group.part === 6 ? (
                    <ReadingPassage text={group.passage} en={en} />
                  ) : (
                    group.passage
                  )}
                  {group.images.map(src => (
                    <button
                      key={src}
                      aria-label={t('Phóng to hình', 'Enlarge image')}
                      onClick={() => {
                        preview(src);
                        zoom.current!.showModal();
                      }}
                    >
                      <img src={src} alt={label + firstNumber} />
                      <Maximize2 />
                    </button>
                  ))}
                </div>
              )}
              <div className={s.questions}>
                {group.questions.map(q => {
                  const n = q.number;
                  const marked = a.flags.includes(n);
                  return (
                    <section
                      key={n}
                      data-number={n}
                      data-active={reading && n === activeNumber}
                      onFocusCapture={() => {
                        if (reading && n !== activeNumber) navigate(a.index, n);
                      }}
                    >
                      <div className={s.row}>
                        <strong>
                          {label}
                          {n}
                        </strong>
                        {!a.done && a.answers[n] && (
                          <button
                            className={s.clear}
                            disabled={blocked}
                            onClick={() => choose(n, null)}
                          >
                            {t('Bỏ lựa chọn', 'Clear choice')}
                          </button>
                        )}
                        {!single && !a.done && (
                          <button
                            disabled={blocked}
                            aria-label={t('Đánh dấu ', 'Flag ') + n}
                            aria-pressed={marked}
                            onClick={() => toggleFlag(n)}
                          >
                            <Flag />
                          </button>
                        )}
                        {a.done && marked && <Flag fill="currentColor" />}
                      </div>
                      {q.text && <p lang="en">{q.text}</p>}
                      <div className={short ? s.short : s.options}>
                        {q.choices.map((choice, i) => {
                          const letter = q.keys?.[i] ?? 'ABCD'[i];
                          const on = a.answers[n] === letter;
                          const right = a.done && letter === q.correctAnswer;
                          return (
                            <button
                              key={letter}
                              disabled={blocked || a.done}
                              aria-pressed={on}
                              lang="en"
                              data-state={
                                right ? 'right' : on ? (a.done ? 'wrong' : 'selected') : ''
                              }
                              onClick={() => choose(n, letter)}
                            >
                              <b>{letter}</b>
                              {q.keys ? choice : choice.replace(/^[A-D]\.\s*/, '')}
                              {right || (on && !a.done) ? <Check /> : on ? <X /> : null}
                            </button>
                          );
                        })}
                      </div>
                      {a.done && (
                        <small>
                          {t('Bạn chọn', 'Your answer')} {a.answers[n] || '—'} ·{' '}
                          {t('Đáp án', 'Answer')} {q.correctAnswer}
                        </small>
                      )}
                    </section>
                  );
                })}
              </div>
            </div>
          </div>
        </article>
        <aside className={s.side} data-open={expanded}>
          <div className={s.row}>
            <strong>
              <NotebookIcon />
              {t('Bảng câu hỏi', 'Question map')}
            </strong>
            <button
              className={s.mobile}
              onClick={() => expand(false)}
              aria-label={t('Đóng', 'Close')}
            >
              <X />
            </button>
            <b>
              {answered}/{total}
            </b>
          </div>
          <progress max={total} value={answered} aria-label={t('Đã trả lời', 'Answered')} />
          <div className={s.filters}>
            {[
              ['all', t('Tất cả', 'All')],
              ['blank', t('Trống ', 'Blank ') + (total - answered)],
              ['flag', t('Đánh dấu ', 'Flagged ') + a.flags.length],
            ].map(([key, text]) => (
              <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>
                {key === 'flag' && <Flag />}
                {text}
              </button>
            ))}
          </div>
          <div className={s.list} ref={map}>
            {a.parts.map(part => {
              const items = questions.filter(q => q.part === part);
              const visible = items.filter(
                q =>
                  filter === 'all' ||
                  (filter === 'blank' ? !a.answers[q.number] : a.flags.includes(q.number))
              );
              return (
                visible.length > 0 && (
                  <div key={part}>
                    <div className={s.row}>
                      <b>Part {part}</b>
                      <small>
                        {items.filter(q => a.answers[q.number]).length}/{items.length}
                      </small>
                    </div>
                    <div className={s.grid}>
                      {visible.map(q => {
                        const n = q.number;
                        const answer = a.answers[n];
                        return (
                          <button
                            key={n}
                            onClick={() => go(q.index, n)}
                            aria-current={q.index === a.index && (!reading || n === activeNumber)}
                            aria-label={
                              label +
                              n +
                              (answer ? ' · ' + answer : '') +
                              (a.flags.includes(n) ? t(' · Đánh dấu', ' · Flagged') : '')
                            }
                            data-state={
                              a.done
                                ? answer === q.correctAnswer
                                  ? 'right'
                                  : 'wrong'
                                : answer
                                  ? 'selected'
                                  : ''
                            }
                          >
                            {n}
                            {q.index === a.index && (!reading || n === activeNumber) && (
                              <svg
                                aria-hidden="true"
                                className={s.circle}
                                viewBox="0 0 50 44"
                                preserveAspectRatio="none"
                              >
                                <path d="M39 5C23-2 2 5 2 23S22 46 38 39C54 32 50 3 29 3L19 4" />
                              </svg>
                            )}
                            {a.flags.includes(n) && <Flag />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )
              );
            })}
            {filter === 'blank' &&
              answered === total &&
              t('Đã trả lời tất cả các câu.', 'All questions answered.')}
            {filter === 'flag' &&
              !a.flags.length &&
              t('Chưa có câu nào được đánh dấu.', 'No flagged questions.')}
          </div>
          <small className={s.keys}>
            {(single || reading) && !a.done && (
              <>
                <kbd>A–{group.part === 2 ? 'C' : 'D'}</kbd> {t('Chọn', 'Select')}
              </>
            )}
            <kbd>← →</kbd> {t('Chuyển câu', 'Navigate')}
          </small>
        </aside>
      </div>
      <dialog
        ref={zoom}
        className={s.zoom}
        onClick={() => zoom.current?.close()}
        onCancel={e => e.stopPropagation()}
      >
        <button aria-label={t('Thu nhỏ', 'Close image')}>
          <X />
          {image && <img src={image} alt={label + firstNumber} />}
        </button>
      </dialog>
      <dialog ref={prompt} className={s.confirm} onCancel={e => e.stopPropagation()}>
        <strong>
          {leaving ? t('Thoát phòng thi?', 'Leave the test?') : t('Nộp bài?', 'Submit test?')}
        </strong>
        <p>
          {t('Đã trả lời ', 'Answered ')}
          {answered}/{total} · {total - answered}
          {t(' câu trống', ' blank')} · {a.flags.length}
          {t(' câu đánh dấu', ' flagged')}
        </p>
        {leaving && !!a.end && (
          <p>{t('Đồng hồ vẫn chạy sau khi thoát.', 'The timer keeps running after you leave.')}</p>
        )}
        {!leaving && !paper && (
          <p>{t('Câu bỏ trống được tính sai.', 'Unanswered questions count as incorrect.')}</p>
        )}
        {warning}
        <div className={s.row}>
          <button onClick={() => prompt.current?.close()}>{t('Làm tiếp', 'Continue')}</button>
          <button
            className={s.primary}
            onClick={() => {
              prompt.current?.close();
              if (leaving) return exit();
              setFilter('all');

              onSubmit();
              if (content.current) content.current.scrollTop = 0;
            }}
          >
            {leaving ? back : submit}
          </button>
        </div>
      </dialog>
    </dialog>
  );

  function toggleFlag(n: string) {
    choose(n, a.answers[n] ?? null, !a.flags.includes(n));
  }
}
