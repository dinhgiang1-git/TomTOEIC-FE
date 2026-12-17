'use client';
import { useSearchParams } from 'next/navigation';
import { listeningLessonPath, type ListeningDetail } from '../lib/listening-api';
import { useListeningResource } from './study/use-listening-resource';
import { useListeningProgress } from './study/use-listening-progress';
import { useProgress } from './progress-provider';
import { usePreferences } from './preferences-provider';
import { ListeningVideoLesson } from './listening-video-lesson';
import { ListeningCatalog } from './listening-catalog';
import { StudioShell } from './listening-studio/studio-shell';
import { ApiFeedback } from './api-feedback';
import { MediaLessonSkeleton } from './ui/loading-skeleton';
import { PageContainer } from './ui/page-container';
import { Button } from './ui/button';
export function ListeningPractice() {
  const search = useSearchParams();
  const lesson = search.get('lesson'),
    video = search.get('video'),
    source = search.get('source') === 'audio' ? 'audio' : 'video';
  const active = Boolean(video || lesson);
  return (
    <PageContainer
      variant={active ? 'wide' : 'page'}
      className={active ? '@container py-2 sm:py-3' : '@container py-4'}
    >
      {video ? (
        <ListeningVideoLesson key={video} id={video} />
      ) : lesson ? (
        <ListeningLesson key={lesson} id={lesson} />
      ) : (
        <ListeningCatalog
          key={source}
          initialSource={source}
          explicitSource={search.has('source')}
        />
      )}
    </PageContainer>
  );
}
function ListeningLesson({ id }: { id: string }) {
  const r = useListeningResource<ListeningDetail>(listeningLessonPath(id));
  const { user, ready } = useProgress();
  const { preferences } = usePreferences();
  if (!r.data || !ready)
    return <ApiFeedback error={r.error} retry={r.retry} loading={<MediaLessonSkeleton />} />;
  return (
    <AudioWorkspace
      key={`${id}:${r.data.contentVersion}:${user?.id ?? 'guest'}`}
      lesson={r.data}
      owner={user?.id ?? 'guest'}
      account={!!user}
      en={preferences.language === 'en'}
      reload={r.retry}
    />
  );
}
function AudioWorkspace({
  lesson,
  owner,
  account,
  en,
  reload,
}: {
  lesson: ListeningDetail;
  owner: string;
  account: boolean;
  en: boolean;
  reload: () => void;
}) {
  const p = useListeningProgress(lesson, owner, account);
  if (!p.ready) return <MediaLessonSkeleton />;
  if (p.needsReset)
    return (
      <div role="alert">
        <p>
          {en
            ? 'Lesson content changed. Reset your saved position to continue.'
            : 'Nội dung đã đổi. Đặt lại vị trí lưu để tiếp tục.'}
        </p>
        <Button onClick={p.reset}>{en ? 'Start updated lesson' : 'Bắt đầu phiên bản mới'}</Button>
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
        lesson={lesson}
        owner={owner}
        account={account}
        en={en}
        initial={{
          index: Math.max(
            0,
            lesson.segments.findIndex(c => c.id === p.checkpoint.segmentId)
          ),
          mode: p.checkpoint.mode === 'dictation' ? 'dictation' : 'shadow',
        }}
        save={v =>
          p.save({
            segmentId: lesson.segments[v.index]?.id,
            mode: v.mode,
            ...(v.completed !== undefined ? { completed: v.completed } : {}),
          })
        }
        reload={reload}
      />
    </>
  );
}
