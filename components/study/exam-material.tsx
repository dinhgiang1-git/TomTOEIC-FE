import { Fragment, useEffect, useRef, useState } from 'react';
import type { ExamGroup } from '../../lib/exam-api';
import { mergePassageHighlight, type PassageHighlight } from '../../lib/exam-navigation';
import { Button } from '../ui/button';

export function ExamMaterial({
  group,
  en,
  transcript,
  autoPlay = false,
  disabled = false,
  highlight = false,
}: {
  group: ExamGroup;
  en: boolean;
  transcript?: string | null;
  autoPlay?: boolean;
  disabled?: boolean;
  highlight?: boolean;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const passage = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [ranges, setRanges] = useState<PassageHighlight[]>([]);
  useEffect(() => {
    const element = audio.current;
    let alive = true;
    setAutoplayBlocked(false);
    if (element && autoPlay && !disabled) {
      void element.play().catch(() => {
        if (alive) setAutoplayBlocked(true);
      });
    }
    return () => {
      alive = false;
      element?.pause();
    };
  }, [group.id, autoPlay, disabled]);
  function markSelection() {
    const selection = window.getSelection();
    const root = passage.current;
    if (!root || !selection || selection.rangeCount !== 1 || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return;
    const prefix = range.cloneRange();
    prefix.selectNodeContents(root);
    prefix.setEnd(range.startContainer, range.startOffset);
    const start = prefix.toString().length;
    const end = start + range.toString().length;
    setRanges(current => mergePassageHighlight(group.passage ?? '', current, { start, end }));
    selection.removeAllRanges();
  }
  let offset = 0;
  const highlighted = ranges.map(range => {
    const before = group.passage!.slice(offset, range.start);
    offset = range.end;
    return (
      <Fragment key={range.start}>
        {before}
        <mark>{group.passage!.slice(range.start, range.end)}</mark>
      </Fragment>
    );
  });
  return (
    <section
      className="grid min-w-0 content-start gap-4 rounded-control border border-line bg-surface-muted p-4"
      aria-label={en ? 'Question material' : 'Tư liệu câu hỏi'}
    >
      {group.instructions && (
        <p className="m-0 whitespace-pre-wrap text-ui" lang="en">
          {group.instructions}
        </p>
      )}
      {group.imageUrl && (
        <img
          src={group.imageUrl}
          alt={en ? 'Question group illustration' : 'Ảnh của nhóm câu hỏi'}
          className="mx-auto max-h-80 max-w-full object-contain"
          onError={() => setError(true)}
        />
      )}
      {group.audioUrl && (
        <audio
          ref={audio}
          controls
          preload="none"
          src={group.audioUrl}
          aria-label={en ? 'Group audio' : 'Audio nhóm câu hỏi'}
          className="w-full min-w-0"
          onPlay={() => {
            if (disabled) audio.current?.pause();
          }}
          onError={() => setError(true)}
        />
      )}
      {autoplayBlocked && !disabled && (
        <p role="status" className="m-0 text-ui text-ink-muted">
          {en
            ? 'Automatic playback was blocked. Press Play on the audio player.'
            : 'Trình duyệt chưa cho tự phát. Bấm Play trên trình phát audio để bắt đầu.'}
        </p>
      )}
      {group.passage && (
        <>
          {highlight && (
            <div className="flex flex-wrap gap-2">
              <Button size="xs" onClick={markSelection}>
                {en ? 'Highlight selection' : 'Tô sáng đoạn đã chọn'}
              </Button>
              <Button
                size="xs"
                variant="ghost"
                disabled={!ranges.length}
                onClick={() => setRanges([])}
              >
                {en ? 'Clear highlights' : 'Bỏ tô sáng'}
              </Button>
              <span className="text-caption text-ink-muted">
                {en ? 'Temporary notes for this group.' : 'Ghi chú tạm trong nhóm này.'}
              </span>
            </div>
          )}
          <div
            ref={passage}
            tabIndex={0}
            lang="en"
            className="max-h-[65vh] overflow-y-auto whitespace-pre-wrap text-learning leading-relaxed [overflow-wrap:anywhere]"
          >
            {ranges.length ? (
              <>
                {highlighted}
                {group.passage.slice(offset)}
              </>
            ) : (
              group.passage
            )}
          </div>
        </>
      )}
      {transcript && (
        <details open={group.part <= 4} className="text-ui">
          <summary className="cursor-pointer">Transcript</summary>
          <p lang="en" className="mb-0 mt-3 whitespace-pre-wrap text-learning">
            {transcript}
          </p>
        </details>
      )}
      {error && (
        <p role="alert" className="m-0 text-ui text-ink-muted">
          {en
            ? 'An image or audio could not load. Reload the attempt to retry.'
            : 'Chưa tải được ảnh hoặc audio. Hãy tải lại lượt làm bài để thử kết nối.'}
        </p>
      )}
    </section>
  );
}
