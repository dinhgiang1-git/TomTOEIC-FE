'use client';

import { Mic, Square, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../ui/button';

/** Recordings stay in memory on this device; never uploaded. */
export function ListeningRecorder({ beforeRecord, en }: { beforeRecord: () => void; en: boolean }) {
  const [state, setState] = useState<'idle' | 'requesting' | 'recording' | 'ready'>('idle');
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const generation = useRef(0);
  const recordingUrl = useRef('');
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stop = () => { if (recorder.current?.state === 'recording') recorder.current.stop(); stream.current?.getTracks().forEach(track => track.stop()); if (timer.current) clearInterval(timer.current); };
  useEffect(() => () => { generation.current++; stop(); if (recordingUrl.current) URL.revokeObjectURL(recordingUrl.current); }, []);
  async function record() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError(en ? 'Recording requires a supported browser and a secure connection.' : 'Trình duyệt chưa hỗ trợ ghi âm. Hãy dùng Chrome/Edge qua HTTPS hoặc localhost.'); return;
    }
    const request = ++generation.current;
    beforeRecord(); setError(''); setState('requesting');
    try {
      const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (request !== generation.current) { audioStream.getTracks().forEach(track => track.stop()); return; }
      stream.current = audioStream;
      const mediaRecorder = new MediaRecorder(audioStream);
      recorder.current = mediaRecorder;
      const chunks: BlobPart[] = [];
      mediaRecorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      mediaRecorder.onerror = () => { stop(); if (request === generation.current) { setError(en ? 'Recording failed. Please try again.' : 'Ghi âm bị gián đoạn. Hãy thử lại.'); setState('idle'); } };
      mediaRecorder.onstop = () => {
        if (request !== generation.current) return;
        if (recordingUrl.current) URL.revokeObjectURL(recordingUrl.current);
        const blob = new Blob(chunks, { type: mediaRecorder.mimeType || 'audio/webm' });
        recordingUrl.current = blob.size ? URL.createObjectURL(blob) : '';
        setUrl(recordingUrl.current); setState(blob.size ? 'ready' : 'idle');
      };
      mediaRecorder.start(); setSeconds(0); setState('recording');
      let elapsed = 0;
      timer.current = setInterval(() => { elapsed++; setSeconds(elapsed); if (elapsed >= 90) stop(); }, 1000);
    } catch (cause) {
      stream.current?.getTracks().forEach(track => track.stop());
      if (request !== generation.current) return;
      setState('idle');
      setError(cause instanceof DOMException && cause.name === 'NotAllowedError'
        ? (en ? 'Microphone access was not granted. Allow it in your browser to record.' : 'Chưa được cấp quyền micro. Bạn có thể bật quyền trong trình duyệt để ghi âm.')
        : (en ? 'Unable to open the microphone. Check your device and try again.' : 'Chưa mở được micro. Hãy kiểm tra thiết bị và thử lại.'));
    }
  }
  return <div className="grid gap-4 rounded-control border border-line bg-surface p-4 sm:p-5">
    <div><h3 className="m-0 text-base font-bold">{en ? 'Your turn to speak' : 'Đến lượt bạn nói'}</h3><p className="mb-0 mt-1 text-sm text-ink-muted">{en ? 'Listen to the model, record, then compare the rhythm and stress.' : 'Nghe mẫu, nói theo rồi nghe lại nhịp điệu và trọng âm của bạn.'}</p></div>
    <div className="flex flex-wrap items-center gap-3">
      {state === 'recording' ? <Button variant="danger" onClick={stop}><Square size={16} aria-hidden="true" />{en ? 'Stop recording' : 'Dừng ghi âm'} · {seconds}s</Button>
        : <Button variant="primary" disabled={state === 'requesting'} onClick={() => void record()}>{state === 'ready' ? <RotateCcw size={17} aria-hidden="true" /> : <Mic size={17} aria-hidden="true" />}{state === 'requesting' ? (en ? 'Opening microphone…' : 'Đang mở micro…') : state === 'ready' ? (en ? 'Record again' : 'Thu lại') : (en ? 'Record my voice' : 'Thu giọng của tôi')}</Button>}
      {state === 'recording' && <span role="status" className="text-sm text-danger">{en ? 'Recording · up to 90 seconds' : 'Đang ghi · tối đa 90 giây'}</span>}
    </div>
    {state === 'ready' && url && <audio controls src={url} className="w-full" aria-label={en ? 'Your recording' : 'Bản ghi âm của bạn'} />}
    {error && <p role="alert" className="m-0 text-sm text-danger">{error}</p>}
    <p className="m-0 text-xs text-ink-muted">{en ? 'Recording stays on this device and is cleared when you leave this sentence. No automatic pronunciation score.' : 'Bản thu chỉ ở thiết bị này và được xóa khi rời câu. Bạn tự nghe và đối chiếu, chưa có chấm phát âm tự động.'}</p>
  </div>;
}
