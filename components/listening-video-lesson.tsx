'use client';
import { videoPath, type ListeningVideoDetail } from '../lib/listening-video-api';
import { useListeningResource } from './study/use-listening-resource';
import { useVideoProgress } from './study/use-video-progress';
import { useProgress } from './progress-provider';
import { usePreferences } from './preferences-provider';
import { StudioShell } from './listening-studio/studio-shell';
import { ApiFeedback } from './api-feedback';
import { MediaLessonSkeleton } from './ui/loading-skeleton';
import { Button } from './ui/button';
export function ListeningVideoLesson({ id }: { id: string }) {
  const r = useListeningResource<ListeningVideoDetail>(videoPath(id));
  const { user, ready } = useProgress();
  const { preferences } = usePreferences();
  if (!r.data || !ready)
    return <ApiFeedback error={r.error} retry={r.retry} loading={<MediaLessonSkeleton />} />;
  return (
    <VideoWorkspace
      key={`${id}:${r.data.contentVersion}:${user?.id ?? 'guest'}`}
      video={r.data}
      owner={user?.id ?? 'guest'}
      account={!!user}
      en={preferences.language === 'en'}
      reload={r.retry}
    />
  );
}
function VideoWorkspace({
  video,
  owner,
  account,
  en,
  reload,
}: {
  video: ListeningVideoDetail;
  owner: string;
  account: boolean;
  en: boolean;
  reload: () => void;
}) {
  const p = useVideoProgress(video, owner, account);
  if (!p.ready) return <MediaLessonSkeleton />;
  if (p.needsReset)
    return (
      <div role="alert">
        <p>
          {en
            ? 'Video content changed. Reset your saved position to continue.'
            : 'Video đã đổi nội dung. Đặt lại vị trí lưu để tiếp tục.'}
        </p>
        <Button onClick={p.reset}>{en ? 'Start updated video' : 'Bắt đầu phiên bản mới'}</Button>
      </div>
    );
  return (
    <>
      <div className="studio-sync" role="status">
        {p.storageError
          ? en
            ? 'Device storage unavailable'
            : 'Chưa lưu được trên thiết bị'
          : p.status === 'synced'
            ? en
              ? 'Position synced'
              : 'Đã đồng bộ vị trí'
            : p.status === 'saving'
              ? en
                ? 'Saving position…'
                : 'Đang lưu vị trí…'
              : en
                ? 'Position saved on this device'
                : 'Vị trí lưu trên thiết bị này'}
        {(p.status === 'error' || p.status === 'conflict') && (
          <>
            <span> · {en ? 'Account sync unavailable' : 'Chưa đồng bộ tài khoản'}</span>
            <Button size="xs" onClick={p.reload}>
              {en ? 'Reload progress' : 'Tải tiến độ'}
            </Button>
          </>
        )}
      </div>
      <StudioShell
        video={video}
        owner={owner}
        account={account}
        en={en}
        initial={{
          index: Math.max(
            0,
            video.cues.findIndex(c => c.id === p.checkpoint.cueId)
          ),
          mode: p.checkpoint.mode === 'dictation' ? 'dictation' : 'shadow',
          positionMs: p.checkpoint.positionMs,
        }}
        save={v =>
          p.save({
            cueId: video.cues[v.index]?.id,
            mode: v.mode,
            positionMs: v.positionMs,
            ...(v.completed !== undefined ? { completed: v.completed } : {}),
          })
        }
        reload={reload}
      />
    </>
  );
}
