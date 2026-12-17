'use client';
import { useEffect, useRef } from 'react';
import { Eye, EyeOff, Flag, Maximize2, Minimize2 } from 'lucide-react';
import {
  canExposeCue,
  type CueMeta,
  type StudioCue,
  type StudioMode,
  type StudioWord,
} from '../../lib/listening-studio';
import { ClockedWordLine, WordLine } from './active-cue-stage';
import type { PlaybackClock } from './playback-clock';
import { Button } from '../ui/button';

export function TranscriptSidebar({
  cues,
  content,
  mode,
  opened,
  index,
  flags,
  flaggedOnly,
  setFlaggedOnly,
  toggleFlag,
  choose,
  ipa,
  translation,
  onWord,
  en,
  expand,
  setExpand,
  setIpa,
  setTranslation,
  time,
  clock,
  visible,
}: {
  cues: CueMeta[];
  content: Record<string, StudioCue>;
  mode: StudioMode;
  opened: Set<string>;
  index: number;
  flags: Set<string>;
  flaggedOnly: boolean;
  setFlaggedOnly: (v: boolean) => void;
  toggleFlag: (id: string) => void;
  choose: (i: number) => void;
  ipa: boolean;
  translation: boolean;
  onWord: (w: StudioWord) => void;
  en: boolean;
  expand: boolean;
  setExpand: (v: boolean) => void;
  setIpa: (v: boolean) => void;
  setTranslation: (v: boolean) => void;
  time?: number;
  clock?: PlaybackClock;
  visible?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null),
    manualUntil = useRef(0);
  useEffect(() => {
    if (visible === false || Date.now() < manualUntil.current) return;
    const target = host.current?.querySelector<HTMLElement>('[data-active="true"]');
    if (!target || !host.current) return;
    const delta = target.getBoundingClientRect().top - host.current.getBoundingClientRect().top;
    if (delta < 0 || delta + target.offsetHeight > host.current.clientHeight)
      host.current.scrollTo({
        top: host.current.scrollTop + delta - 12,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      });
  }, [index, visible]);

  return (
    <aside className="studio-transcript">
      <header className="studio-transcript-header">
        <div className="studio-transcript-title">
          <h2>{en ? 'TRANSCRIPT' : 'BẢN CHÉP'}</h2>
          {(flags.size > 0 || flaggedOnly) && (
            <button
              type="button"
              className="studio-flag-filter"
              aria-pressed={flaggedOnly}
              onClick={() => setFlaggedOnly(!flaggedOnly)}
              title={en ? 'Show flagged only' : 'Chỉ hiện câu đã gắn cờ'}
            >
              <Flag size={11} fill={flaggedOnly ? 'currentColor' : 'none'} />
              {flags.size}
            </button>
          )}
        </div>
        <div
          className="studio-transcript-actions"
          role="group"
          aria-label={en ? 'Transcript display' : 'Hiển thị bản chép'}
        >
          <Button
            size="xs"
            variant="ghost"
            pressed={translation}
            aria-label={en ? 'Show Vietnamese translation' : 'Hiện bản dịch tiếng Việt'}
            onClick={() => setTranslation(!translation)}
          >
            {translation ? (
              <Eye size={13} aria-hidden="true" />
            ) : (
              <EyeOff size={13} aria-hidden="true" />
            )}
            {en ? 'VI' : 'Dịch'}
          </Button>
          <Button
            size="xs"
            variant="ghost"
            pressed={ipa}
            aria-label={en ? 'Show pronunciation' : 'Hiện phiên âm'}
            onClick={() => setIpa(!ipa)}
          >
            {ipa ? <Eye size={13} aria-hidden="true" /> : <EyeOff size={13} aria-hidden="true" />}
            {en ? 'IPA' : 'Phiên âm'}
          </Button>
          <Button
            size="xs"
            variant="ghost"
            pressed={expand}
            aria-label={
              expand
                ? en
                  ? 'Collapse transcript'
                  : 'Thu gọn bản chép'
                : en
                  ? 'Expand transcript'
                  : 'Mở rộng bản chép'
            }
            onClick={() => setExpand(!expand)}
          >
            {expand ? (
              <Minimize2 size={13} aria-hidden="true" />
            ) : (
              <Maximize2 size={13} aria-hidden="true" />
            )}
          </Button>
        </div>
      </header>
      <div
        ref={host}
        className="studio-cue-list"
        onWheel={() => {
          manualUntil.current = Date.now() + 5000;
        }}
        onTouchMove={() => {
          manualUntil.current = Date.now() + 5000;
        }}
        onKeyDown={e => {
          if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(e.key))
            manualUntil.current = Date.now() + 5000;
        }}
        tabIndex={0}
        aria-label={en ? 'Sentences' : 'Các câu'}
      >
        {cues.map((cue, i) => {
          if (flaggedOnly && !flags.has(cue.id)) return null;
          const visible = canExposeCue(mode, cue.id, opened),
            text = visible ? content[cue.id] : undefined;
          return (
            <article
              key={cue.id}
              onClick={event => {
                if (!(event.target as HTMLElement).closest('button,a,input,select')) choose(i);
              }}
              data-active={i === index}
              className={'studio-cue ' + (i === index ? 'is-active' : '')}
            >
              <div className="studio-cue-heading">
                <button
                  type="button"
                  onClick={() => choose(i)}
                  aria-current={i === index ? 'step' : undefined}
                >
                  <span className="studio-cue-number">#{i + 1}</span>
                </button>
                <button
                  type="button"
                  className="studio-flag"
                  aria-pressed={flags.has(cue.id)}
                  aria-label={(en ? 'Flag sentence ' : 'Gắn cờ câu ') + (i + 1)}
                  onClick={() => toggleFlag(cue.id)}
                >
                  <Flag size={13} fill={flags.has(cue.id) ? 'currentColor' : 'none'} />
                </button>
              </div>
              {text ? (
                <>
                  {clock && i === index ? (
                    <ClockedWordLine cue={text} ipa={ipa} clock={clock} onWord={onWord} />
                  ) : (
                    <WordLine
                      cue={text}
                      ipa={ipa}
                      time={i === index ? time : undefined}
                      onWord={onWord}
                    />
                  )}
                  {translation && text.textVi && <p lang="vi">{text.textVi}</p>}
                </>
              ) : (
                <div className="studio-concealed">
                  <span>
                    {mode === 'dictation'
                      ? en
                        ? 'Not completed'
                        : 'Chưa hoàn thành'
                      : en
                        ? 'Transcript unavailable'
                        : 'Chưa có bản chép'}
                  </span>
                  <span aria-hidden="true" className="studio-skeleton-line" />
                </div>
              )}
            </article>
          );
        })}
        {flaggedOnly && !flags.size && (
          <p className="studio-empty-note">
            {en ? 'Flag a sentence to practise it here.' : 'Gắn cờ câu bạn muốn luyện lại ở đây.'}
          </p>
        )}
        {!cues.length && (
          <p className="studio-empty-note">
            {en
              ? 'This video has no verified timed transcript yet.'
              : 'Video chưa có bản chép với thời gian được xác minh.'}
          </p>
        )}
      </div>
    </aside>
  );
}
