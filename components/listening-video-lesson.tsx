'use client';

import { StableContent } from './ui/stable-content';

import Link from 'next/link';
import { ArrowLeft, ExternalLink, Pause, Play, Repeat2, RotateCcw, Save } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { videoPath, videoTime, type ListeningVideoDetail } from '../lib/listening-video-api';
import { cx } from '../lib/ui-variants';
import { useListeningResource } from './study/use-listening-resource';
import { useVideoProgress } from './study/use-video-progress';
import { ListeningRecorder } from './study/listening-recorder';
import { YouTubePlayer, type YouTubeControl, type PlaybackRange } from './study/youtube-player';
import { VideoCuePractice } from './study/video-cue-practice';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { ApiFeedback } from './api-feedback';
import { MediaLessonSkeleton } from './ui/loading-skeleton';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { ProgressBar } from './ui/progress-bar';
import { SegmentedControl, segmentButtonClass } from './ui/segmented-control';
import { usePageTitle } from './ui-text';

export function ListeningVideoLesson({ id }: { id: string }) {
  const resource = useListeningResource<ListeningVideoDetail>(videoPath(id));
  const { user, ready } = useProgress();
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const back = <Link href="/luyen-nghe/" className="mb-5 inline-flex items-center gap-2 text-ui text-link underline underline-offset-4"><ArrowLeft size={16} aria-hidden="true" />{en ? 'Video library' : 'Thư viện video'}</Link>;
  return <>{back}{!resource.data || !ready ? <ApiFeedback error={resource.error} retry={resource.retry} loading={<MediaLessonSkeleton />} /> : <VideoWorkspace key={id + ':' + resource.data.contentVersion + ':' + (user?.id ?? 'guest')} video={resource.data} owner={user?.id ?? 'guest'} account={Boolean(user)} en={en} />}</>;
}
function VideoWorkspace({ video, owner, account, en }: { video: ListeningVideoDetail; owner: string; account: boolean; en: boolean }) {
  usePageTitle(video.title);
  const t = (vi: string, english: string) => en ? english : vi;
  const player = useRef<YouTubeControl>(null);
  const progress = useVideoProgress(video, owner, account);
  const [playerReady, setPlayerReady] = useState(false);
  const [rates, setRates] = useState([1]);
  const [rate, setRate] = useState(1);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [start, setStart] = useState<number | null>(null);
  const [end, setEnd] = useState<number | null>(null);
  const [activeRange, setActiveRange] = useState<PlaybackRange | undefined>();
  const [loop, setLoop] = useState(false);
  const [rangeMessage, setRangeMessage] = useState('');
  const [cueIndex, setCueIndex] = useState(0);
  const [mode, setMode] = useState<'listen' | 'notes' | 'shadow' | 'dictation'>('listen');
  const [notes, setNotes] = useState('');
  const restored = useRef(false);
  const cue = video.cues[cueIndex];
  const selectedCueRange = cue && start === cue.startMs && end === cue.endMs;
  const validRange = start !== null && end !== null && (selectedCueRange ? end > start : end - start >= 1000);
  const timed = video.capabilities.timedTranscript && video.cues.length > 0;
  const modes = [
    { id: 'listen' as const, name: t('Nghe hiểu', 'Listen') },
    { id: 'notes' as const, name: t('Nghe & ghi lại', 'Listen & write') },
    ...(video.capabilities.dictation && timed ? [{ id: 'dictation' as const, name: t('Chép chính tả', 'Dictation') }] : []),
    ...(video.capabilities.shadowing ? [{ id: 'shadow' as const, name: t('Nói theo', 'Shadowing') }] : []),
  ];
  useEffect(() => {
    if (!progress.ready || progress.needsReset || restored.current) return;
    restored.current = true;
    const savedMode = progress.checkpoint.mode;
    const canDictate = timed && video.capabilities.dictation;
    const nextMode = ((savedMode === 'dictation' && !canDictate) || (savedMode === 'shadow' && !video.capabilities.shadowing)) ? 'listen' : savedMode;
    setMode(nextMode);
    const savedCue = video.cues.findIndex(item => item.id === progress.checkpoint.cueId);
    if (savedCue >= 0) {
      const selected = video.cues[savedCue];
      setCueIndex(savedCue);
      setStart(selected.startMs);
      setEnd(selected.endMs);
      setActiveRange({ startMs: selected.startMs, endMs: selected.endMs });
    }
  }, [progress.ready, progress.needsReset, progress.checkpoint.mode, progress.checkpoint.cueId, timed, video.capabilities.dictation, video.capabilities.shadowing, video.cues]);

  function savePosition(positionMs: number) {
    if (progress.needsReset) return;
    progress.save({ positionMs, contentVersion: video.contentVersion, mode: mode === 'notes' ? 'listen' : mode, cueId: mode === 'dictation' ? cue?.id : undefined });
  }
  function playRange() {
    if (!validRange || start === null || end === null) return;
    setActiveRange({ startMs: start, endMs: end });
    player.current?.seek(start);
    player.current?.play();
  }
  function chooseCue(index: number) {
    const selected = video.cues[index];
    player.current?.pause();
    setCueIndex(index);
    setStart(selected.startMs);
    setEnd(selected.endMs);
    setActiveRange({ startMs: selected.startMs, endMs: selected.endMs });
    player.current?.seek(selected.startMs);
  }
  return <div className="grid min-w-0 grid-cols-1 gap-6">
    <header>
      <p className="mb-2 mt-0 text-caption text-link">{video.channel.title} · {video.level}</p>
      <h1 className="m-0 text-page font-bold">{video.title}</h1>
      <p className="mb-0 mt-2 max-w-prose text-ui text-ink-muted">{video.description}</p>
    </header>
    <div className="grid min-w-0 grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(20rem,1fr)]">
      <section className="min-w-0" aria-label={t('Video và điều khiển phát', 'Video and playback controls')}>
        <YouTubePlayer ref={player} youtubeId={video.media.youtubeId} title={video.title} en={en} range={activeRange} loop={loop}
          onAvailabilityChange={setPlayerReady}
          onReady={values => {
            setRates(values.length ? values : [1]);
            setRate(1);
            if (mode === 'dictation' && cue) player.current?.seek(cue.startMs);
          }}
          onTime={(position, length) => { setTime(Math.floor(position / 1000) * 1000); if (length > 0) setDuration(length); }}
          onPause={savePosition} />
        <div className="grid gap-3 rounded-card border border-line bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-ui tabular-nums" aria-label={t('Vị trí phát video', 'Video playback position')}>{videoTime(time)} / {duration ? videoTime(duration) : '—'}</span>
            <label className="inline-flex items-center gap-2 text-ui">{t('Tốc độ', 'Speed')}<select aria-label={t('Tốc độ video', 'Video playback speed')} disabled={!playerReady} value={rate} className="min-h-11 rounded-control border border-line bg-surface px-2" onChange={event => { const value = Number(event.target.value); setRate(value); player.current?.rate(value); }}>{rates.map(value => <option key={value} value={value}>{value}×</option>)}</select></label>
          </div>
          <p className="m-0 text-ui text-ink-muted">{t('Chọn A ở đầu câu, B ở cuối câu để nghe lại đoạn bạn muốn luyện.', 'Set A at the start and B at the end of the passage you want to practise.')}</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={!playerReady} onClick={() => { const position = player.current?.time() ?? 0; setStart(position); if (end !== null && end - position < 1000) setEnd(null); setActiveRange(undefined); setRangeMessage(''); }}>{t('Đặt A', 'Set A')} · {start === null ? '—' : videoTime(start)}</Button>
            <Button size="sm" disabled={!playerReady || start === null} onClick={() => { const position = player.current?.time() ?? 0; if (start !== null && position - start >= 1000) { setEnd(position); setActiveRange(undefined); setRangeMessage(''); } else setRangeMessage(t('Chọn điểm B sau điểm A ít nhất một giây.', 'Choose B at least one second after A.')); }}>{t('Đặt B', 'Set B')} · {end === null ? '—' : videoTime(end)}</Button>
            <Button size="sm" pressed={loop} disabled={!validRange} onClick={() => setLoop(value => !value)}><Repeat2 size={16} aria-hidden="true" />{t('Lặp đoạn', 'Loop')}</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" disabled={!playerReady || !validRange} onClick={playRange}><Play size={16} aria-hidden="true" />{t('Nghe đoạn A–B', 'Play A–B')}</Button>
            <Button size="sm" disabled={!playerReady} onClick={() => player.current?.pause()}><Pause size={16} aria-hidden="true" />{t('Tạm dừng', 'Pause')}</Button>
            <Button size="sm" variant="ghost" disabled={start === null && end === null} onClick={() => { setStart(null); setEnd(null); setActiveRange(undefined); setLoop(false); setRangeMessage(''); }}><RotateCcw size={15} aria-hidden="true" />{t('Bỏ đoạn', 'Clear range')}</Button>
          </div>
          <p className="m-0 min-h-6 text-caption text-ink-muted" role="status">{rangeMessage}</p>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-ui">
          <a href={video.media.watchUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 text-link underline underline-offset-4">{t('Mở trên YouTube', 'Open on YouTube')}<ExternalLink size={14} aria-hidden="true" /></a>
          <a href={video.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 text-link underline underline-offset-4">{t('Bài học gốc', 'Original lesson')}<ExternalLink size={14} aria-hidden="true" /></a>
        </div>
        <p className="mb-0 mt-1 text-caption text-ink-muted">{video.attribution}</p>
      </section>

      <section className="grid min-w-0 grid-cols-1 gap-4" aria-label={t('Không gian luyện tập', 'Practice workspace')}>
        <SegmentedControl activeIndex={modes.findIndex(item => item.id === mode)} count={modes.length} role="group" aria-label={t('Cách luyện video', 'Video practice mode')} className="w-full">
          {modes.map(item => <button key={item.id} type="button" aria-pressed={mode === item.id} className={cx(segmentButtonClass, 'min-h-12 px-2 py-2 text-ui', mode === item.id && 'text-action-ink')} onClick={() => { player.current?.pause(); setMode(item.id); if (item.id === 'dictation' && cue) chooseCue(cueIndex); }}>{item.name}</button>)}
        </SegmentedControl>
        <StableContent className="min-h-[24rem]">
          {mode === 'shadow' ? <ListeningRecorder key="video-recorder" en={en} beforeRecord={() => player.current?.pause()} />
            : mode === 'dictation' && cue ? <VideoCuePractice key={cue.id} video={video} cueId={cue.id} en={en} />
            : mode === 'notes' ? <Card padding="md" className="grid gap-3">
              <label htmlFor={'notes-' + video.id} className="text-learning font-semibold">{t('Bạn nghe được gì?', 'What did you hear?')}</label>
              <p className="m-0 text-ui text-ink-muted">{t('Nghe đoạn A–B rồi ghi lại bằng tiếng Anh. Mở bài học gốc để tự đối chiếu.', 'Play the A–B passage and write it in English. Compare with the original lesson.')}</p>
              <textarea id={'notes-' + video.id} lang="en" rows={7} maxLength={5000} value={notes} onChange={event => setNotes(event.target.value)} placeholder={t('Viết điều bạn nghe được…', 'Write what you hear…')} className="w-full min-w-0 resize-y rounded-control border border-line bg-surface px-4 py-3 text-learning outline-link" />
              <p className="m-0 text-caption text-ink-muted">{t('Ghi chép này dùng để tự luyện và được xóa khi rời video.', 'These practice notes are cleared when you leave the video.')}</p>
            </Card> : <Card padding="md" className="grid gap-4">
              <h2 className="m-0 text-section font-bold">{t('Nghe một đoạn, hiểu một ý', 'One passage, one idea')}</h2>
              <ol className="m-0 grid gap-4 pl-5 text-learning">
                <li>{t('Xem video một lượt để nắm tình huống.', 'Watch once to understand the situation.')}</li>
                <li>{t('Đặt A–B quanh một câu ngắn và nghe lại vài lần.', 'Set A–B around a short sentence and replay it.')}</li>
                <li>{t('Chuyển sang nói theo, thu giọng và tự nghe lại.', 'Switch to shadowing, record and listen to yourself.')}</li>
              </ol>
              {!video.capabilities.timedTranscript && <p className="m-0 border-t border-line pt-3 text-ui text-ink-muted">{t('Bài này luyện bằng đoạn A–B tự chọn. Phụ đề theo câu đang được biên tập.', 'Practise with your own A–B range. Sentence-timed captions are being prepared.')}</p>}
            </Card>}
        </StableContent>
        {timed && <div className="grid min-w-0 gap-3 rounded-card border border-line bg-surface p-4">
          <div className="flex items-center justify-between gap-2 text-ui"><strong>{t('Các câu trong bài', 'Lesson sentences')}</strong><span>{cueIndex + 1}/{video.cues.length}</span></div>
          <ProgressBar value={cueIndex + 1} max={video.cues.length} aria-label={t('Câu đang luyện', 'Current sentence')} />
          <div className="grid max-h-48 grid-cols-3 gap-2 overflow-y-auto">{video.cues.map((item, index) => <Button key={item.id} size="xs" pressed={cueIndex === index} disabled={!playerReady} onClick={() => chooseCue(index)}>{index + 1} · {videoTime(item.startMs)}</Button>)}</div>
        </div>}
        <div className="grid gap-2 border-t border-line pt-4 text-ui">
          {progress.ready && !progress.needsReset && progress.checkpoint.positionMs > 0 && <Button size="sm" disabled={!playerReady} onClick={() => { setActiveRange(undefined); player.current?.seek(Math.min(progress.checkpoint.positionMs, duration || progress.checkpoint.positionMs)); player.current?.play(); }}>{t('Tiếp tục từ', 'Continue from')} {videoTime(progress.checkpoint.positionMs)}</Button>}
          {progress.needsReset ? <><p className="m-0">{t('Nội dung video đã cập nhật. Chọn bắt đầu lại để lưu vị trí theo bản mới.', 'This lesson has changed. Restart to save your position in the new version.')}</p><Button size="sm" onClick={() => { player.current?.pause(); player.current?.seek(0); progress.reset(); }}>{t('Bắt đầu lại', 'Restart')}</Button></> : <Button size="sm" disabled={!playerReady || !progress.ready || progress.status === 'saving'} onClick={() => savePosition(player.current?.time() ?? time)}><Save size={16} aria-hidden="true" />{t('Lưu vị trí', 'Save position')}</Button>}
          <p className="m-0 min-h-6 text-caption text-ink-muted" role="status">
            {progress.storageError ? t('Chưa lưu được trên thiết bị này.', 'Could not save on this device.') : progress.status === 'saving' ? t('Đang lưu…', 'Saving…') : progress.status === 'synced' ? t('Vị trí đã đồng bộ với tài khoản.', 'Position synced to your account.') : progress.status === 'local' ? t('Vị trí lưu trên thiết bị này.', 'Position saved on this device.') : t('Chưa đồng bộ được vị trí.', 'Position could not sync.')}
          </p>
          {(progress.status === 'error' || progress.status === 'conflict') && <Button variant="ghost" size="sm" onClick={progress.reload}>{t('Tải lại vị trí từ tài khoản', 'Reload account position')}</Button>}
        </div>
      </section>
    </div>
  </div>;
}
