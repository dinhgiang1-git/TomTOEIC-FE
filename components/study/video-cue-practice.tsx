'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { ListeningVideoDetail } from '../../lib/listening-video-api';
import { videoPath } from '../../lib/listening-video-api';
import { useAttemptDuration } from './use-attempt-duration';
import { listeningRequest } from '../../lib/listening-api';
import { useProgress } from '../progress-provider';
import { Button } from '../ui/button';
import { Card } from '../ui/card';

type CueResult = { referenceText: string; translation?: string; correct?: boolean };
export function VideoCuePractice({ video, cueId, en }: { video: ListeningVideoDetail; cueId: string; en: boolean }) {
  const { user } = useProgress();
  const id = useId();
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState<CueResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const takeDuration = useAttemptDuration(`${user?.id ?? 'guest'}:${video.id}:${cueId}`, !busy && !result);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const t = (vi: string, english: string) => en ? english : vi;
  async function submit(reveal = false) {
    if (request.current || (!reveal && !answer.trim())) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError(false);
    try {
      const value = await listeningRequest<CueResult>(videoPath(video.id) + '/cues/' + encodeURIComponent(cueId) + (reveal ? '/reveal' : '/check'), {
        method: 'POST', private: !reveal && Boolean(user), signal: controller.signal,
        body: { contentVersion: video.contentVersion, ...(!reveal ? { answer, durationMs: takeDuration() } : {}) },
      });
      if (!controller.signal.aborted) setResult(value);
    } catch { if (!controller.signal.aborted) setError(true); }
    finally { if (!controller.signal.aborted) { request.current = null; setBusy(false); } }
  }
  return <Card padding="md" className="grid gap-3">
    <label htmlFor={id} className="text-learning font-semibold">{t('Câu bạn nghe được', 'Your transcription')}</label>
    <p className="m-0 text-ui text-ink-muted">{t('Chọn câu bên dưới rồi bấm Nghe đoạn A–B.', 'Select a sentence below and press Play A–B.')}</p>
    <textarea id={id} rows={4} lang="en" maxLength={2000} value={answer} readOnly={busy || Boolean(result)} onChange={event => setAnswer(event.target.value)} className="min-w-0 w-full rounded-control border border-line bg-surface p-3 text-learning outline-link" />
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Button size="sm" variant="ghost" disabled={busy} onClick={() => result ? setResult(null) : void submit(true)}>{result ? t('Viết lại', 'Try again') : t('Xem đáp án', 'Reveal answer')}</Button>
      <Button size="sm" variant="primary" disabled={busy || Boolean(result) || !answer.trim()} onClick={() => void submit()}>{busy ? t('Đang kiểm tra…', 'Checking…') : t('Kiểm tra', 'Check')}</Button>
    </div>
    <div className="h-36 overflow-y-auto rounded-control bg-accent/25 p-3" role="status" aria-live="polite">
      {result && <><strong className="text-ui">{result.correct === true ? t('Đúng rồi!', 'Correct!') : result.correct === false ? t('Nghe lại và đối chiếu nhé', 'Listen and compare') : t('Câu tham khảo', 'Reference sentence')}</strong><p className="my-2 text-learning" lang="en">{result.referenceText}</p>{result.translation && <p className="m-0 text-ui text-ink-muted">{result.translation}</p>}</>}
      {error && <p className="m-0 text-ui">{t('Chưa kiểm tra được câu này. Bạn thử lại nhé.', 'Could not check this sentence. Please try again.')}</p>}
    </div>
  </Card>;
}
