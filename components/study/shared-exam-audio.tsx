import { useEffect, useRef, useState } from 'react';

/** Stays mounted when the learner navigates between question groups. */
export function SharedExamAudio({
  url,
  en,
  disabled,
}: {
  url: string;
  en: boolean;
  disabled: boolean;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const player = audio.current;
    setError(false);
    return () => player?.pause();
  }, [url]);
  useEffect(() => {
    if (disabled) audio.current?.pause();
  }, [disabled]);
  return (
    <section
      className="grid gap-2 rounded-control border border-line bg-surface-muted p-4"
      aria-label={en ? 'Listening recording' : 'Bài nghe Listening'}
    >
      <strong className="text-ui">
        {en ? 'Full Listening recording' : 'Audio toàn bộ phần Listening'}
      </strong>
      <p className="m-0 text-caption text-ink-muted">
        {en
          ? 'One track covers Parts 1–4. Selecting a question does not seek the audio. Use the player to skip ahead.'
          : 'Part 1–4 dùng chung một bản thu. Chọn câu không tự tua audio. Bạn có thể tua trên thanh phát.'}
      </p>
      <audio
        ref={audio}
        controls
        preload="metadata"
        src={url}
        className="w-full min-w-0"
        aria-label={en ? 'Full Listening audio' : 'Audio toàn bộ Listening'}
        onPlay={() => {
          if (disabled) audio.current?.pause();
        }}
        onError={() => setError(true)}
      />
      {error && (
        <p role="alert" className="m-0 text-ui text-ink-muted">
          {en
            ? 'The source audio could not load. Check your connection and retry.'
            : 'Chưa tải được audio từ nguồn. Kiểm tra kết nối và thử lại.'}
        </p>
      )}
    </section>
  );
}
