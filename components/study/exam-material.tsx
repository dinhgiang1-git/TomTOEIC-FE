import { useEffect, useRef, useState } from 'react';
import type { ExamGroup } from '../../lib/exam-api';
export function ExamMaterial({ group, en, transcript }: { group: ExamGroup; en: boolean; transcript?: string | null }) {
  const audio = useRef<HTMLAudioElement>(null); const [error, setError] = useState(false);
  useEffect(() => { const element = audio.current; return () => element?.pause(); }, []);
  return <section className="grid min-w-0 content-start gap-4 rounded-control border border-line bg-surface-muted p-4" aria-label={en ? 'Question material' : 'Tư liệu câu hỏi'}>
    {group.instructions && <p className="m-0 whitespace-pre-wrap text-ui" lang="en">{group.instructions}</p>}
    {group.imageUrl && <img src={group.imageUrl} alt={en ? 'Question group illustration' : 'Ảnh của nhóm câu hỏi'} className="mx-auto max-h-80 max-w-full object-contain" onError={() => setError(true)} />}
    {group.audioUrl && <audio ref={audio} controls preload="none" src={group.audioUrl} aria-label={en ? 'Group audio' : 'Audio nhóm câu hỏi'} className="w-full min-w-0" onError={() => setError(true)} />}
    {group.passage && <div tabIndex={0} lang="en" className="max-h-[65vh] overflow-y-auto whitespace-pre-wrap text-learning leading-relaxed [overflow-wrap:anywhere]">{group.passage}</div>}
    {transcript && <details className="text-ui"><summary className="cursor-pointer">Transcript</summary><p lang="en" className="mb-0 mt-3 whitespace-pre-wrap text-learning">{transcript}</p></details>}
    {error && <p role="alert" className="m-0 text-ui text-ink-muted">{en ? 'An image or audio could not load. Reload the attempt to retry.' : 'Chưa tải được ảnh hoặc audio. Hãy tải lại lượt làm bài để thử kết nối.'}</p>}
  </section>;
}
