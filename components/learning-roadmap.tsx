'use client';

import Link from 'next/link';
import { Check, ChevronRight, RefreshCw, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { completeRoadmapTask, loadCurrentRoadmap, loadDiagnosticAvailability, safeRoadmapHref, type CurrentRoadmap, type DiagnosticAvailability } from '../lib/assessment-api';
import { DiagnosticUnavailable } from './diagnostic-assessment';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { CourseProgress, TopicList } from './topic-list';
import { ReturnHighlight } from './return-highlight';
import { Button } from './ui/button';
import { PanelSkeleton, ListSkeleton } from './ui/loading-skeleton';
import { Card } from './ui/card';
import { PageContainer } from './ui/page-container';
import { ProgressBar } from './ui/progress-bar';
import { usePageTitle } from './ui-text';

export function LearningRoadmap() {
  const { user, ready } = useProgress();
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  usePageTitle(en ? 'Your learning path' : 'Lộ trình học');
  return <PageContainer className="grid gap-6 py-4">
    <header><h1 className="m-0 text-page font-bold">{en ? 'Your learning path' : 'Lộ trình học'}</h1><p className="mb-0 mt-2 text-ui text-ink-muted">{en ? 'Choose a steady daily pace and work through one task at a time.' : 'Chọn một nhịp học đều, hoàn thành từng việc nhỏ mỗi ngày.'}</p></header>
    {!ready ? <p role="status">{en ? 'Loading account…' : 'Đang tải tài khoản…'}</p> : <PersonalRoadmap key={user?.id ?? 'guest'} signedIn={Boolean(user)} en={en} />}
    <section aria-labelledby="free-choice-topics"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 id="free-choice-topics" className="m-0 text-section font-bold">{en ? 'Explore topics at your own pace' : 'Tự chọn chủ đề để học'}</h2><CourseProgress /></div><TopicList /></section>
  </PageContainer>;
}
function PersonalRoadmap({ signedIn, en }: { signedIn: boolean; en: boolean }) {
  const t = (vi: string, english: string) => en ? english : vi;
  const signIn = useAuthModal();
  const [data, setData] = useState<CurrentRoadmap | null>(null);
  const [availability, setAvailability] = useState<DiagnosticAvailability | null>(null);
  const [error, setError] = useState(false);
  const [availabilityError, setAvailabilityError] = useState(false);
  const [loading, setLoading] = useState(signedIn);
  const [revision, setRevision] = useState(0);
  const [completing, setCompleting] = useState<string | null>(null);
  const [completionError, setCompletionError] = useState(false);
  const mutation = useRef<AbortController | null>(null);
  const lock = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    setAvailabilityError(false);
    loadDiagnosticAvailability(controller.signal).then(value => { if (!controller.signal.aborted) setAvailability(value); }).catch(() => { if (!controller.signal.aborted) setAvailabilityError(true); });
    if (signedIn) {
      setLoading(true); setError(false);
      loadCurrentRoadmap(controller.signal).then(value => { if (!controller.signal.aborted) setData(value); }).catch(() => { if (!controller.signal.aborted) setError(true); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }
    return () => controller.abort();
  }, [signedIn, revision]);
  useEffect(() => () => mutation.current?.abort(), []);
  async function complete(id: string) {
    if (lock.current) return;
    lock.current = true; setCompleting(id); setCompletionError(false);
    const controller = new AbortController(); mutation.current = controller;
    try {
      const saved = await completeRoadmapTask(id, controller.signal);
      if (controller.signal.aborted) return;
      setData(current => current ? { ...current, tasks: current.tasks.map(task => task.id === saved.id ? saved : task) } : current);
      setRevision(value => value + 1);
    } catch { if (!controller.signal.aborted) setCompletionError(true); }
    finally { if (!controller.signal.aborted) { setCompleting(null); lock.current = false; } }
  }
  const prompt = availability?.ready ? <Card className="grid gap-3"><h2 className="m-0 text-section font-bold">{t('Bắt đầu từ một lượt kiểm tra ngắn', 'Start with a short assessment')}</h2><p className="m-0 text-ui text-ink-muted">{t('Xác định điểm bắt đầu và nhận các nhiệm vụ phù hợp với thời gian học mỗi ngày.', 'Find your starting point and get tasks matched to your daily study time.')}</p>{signedIn ? <Link href="/kiem-tra-dau-vao/" className="min-h-11 text-ui font-semibold text-link underline underline-offset-4">{t('Làm bài kiểm tra đầu vào', 'Take starting assessment')}<ChevronRight size={16} aria-hidden="true" className="ml-1 inline" /></Link> : <Button variant="primary" className="justify-self-start" onClick={signIn}>{t('Đăng nhập để tạo lộ trình', 'Sign in to create your plan')}</Button>}</Card> : availability ? <DiagnosticUnavailable availability={availability} en={en} /> : <Card><p className="m-0 text-ui" role={availabilityError ? 'alert' : 'status'}>{availabilityError ? t('Chưa kiểm tra được bài đầu vào. Bạn vẫn có thể tự chọn chủ đề bên dưới.', 'Assessment availability could not load. You can explore the topics below.') : t('Đang kiểm tra bài đầu vào…', 'Checking assessment availability…')}</p>{availabilityError && <Button size="sm" className="mt-3" onClick={() => setRevision(value => value + 1)}>{t('Thử lại', 'Try again')}</Button>}</Card>;
  if ((signedIn && !data && loading && !error) || (!availability && !availabilityError && !data)) return <div className="grid gap-4"><PanelSkeleton label={t('Đang tải lộ trình…', 'Loading learning plan…')} /><ListSkeleton kind="rows" count={3} /></div>;
  if (signedIn && !data && (loading || error)) return <Card className="grid min-h-64 content-center justify-items-center gap-4"><p className="m-0 text-ui" role={error ? 'alert' : 'status'}>{error ? t('Chưa tải được lộ trình cá nhân.', 'Your learning plan could not load.') : t('Đang tải lộ trình…', 'Loading learning plan…')}</p>{error && <Button onClick={() => setRevision(value => value + 1)}>{t('Thử lại', 'Try again')}</Button>}</Card>;
  if (!data?.plan) return prompt;
  const completed = data.tasks.filter(task => task.completedAt).length;
  return <div className="grid gap-5">
    <Card padding="lg" className="grid gap-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="m-0 text-caption text-ink-muted">{t('Ước lượng đầu vào → Mục tiêu', 'Starting estimate → Goal')}</p><h2 className="mb-0 mt-1 text-page font-bold tabular-nums">{data.plan.currentScore} <span className="text-ink-muted">→</span> {data.plan.targetScore}</h2></div><Button size="sm" variant="ghost" disabled={loading} onClick={() => setRevision(value => value + 1)}><RefreshCw size={16} aria-hidden="true" />{t('Làm mới', 'Refresh')}</Button></div><p className="m-0 text-ui text-ink-muted">{data.plan.dailyMinutes} {t('phút/ngày', 'min/day')} · {data.plan.targetDays} {t('ngày dự kiến', 'target days')}</p><p className="m-0 text-caption text-ink-muted">{t('Mốc đầu vào là ước lượng tham khảo nội bộ; mục tiêu không phải cam kết điểm thi.', 'The starting score is an internal reference estimate; the goal is not a score guarantee.')}</p><div className="flex flex-wrap items-center gap-x-5 gap-y-2"><Link href={'/kiem-tra-dau-vao/?attempt=' + encodeURIComponent(data.plan.diagnosticAttemptId)} className="text-ui text-link underline underline-offset-4">{t('Xem kết quả đầu vào', 'View starting assessment result')}</Link><Link href="/kiem-tra-dau-vao/?retake=1" className="inline-flex items-center gap-1.5 text-ui font-semibold text-link underline underline-offset-4"><RotateCcw size={15} aria-hidden="true" />{t('Làm lại kiểm tra đầu vào', 'Retake diagnostic')}</Link></div></Card>
    <Card className="grid gap-4"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="m-0 text-section font-bold">{t('Hôm nay học gì?', 'Today’s tasks')}</h2><span className="text-ui tabular-nums">{completed}/{data.tasks.length}</span></div>{data.tasks.length > 0 && <ProgressBar value={completed} max={data.tasks.length} aria-label={t('Nhiệm vụ hôm nay đã xong', 'Today’s completed tasks')} />}
      {data.tasks.length ? <ReturnHighlight as="ol" scope="daily-tasks" className="m-0 grid list-none divide-y divide-line p-0">{data.tasks.map(task => {
        const href = safeRoadmapHref(task.targetRef);
        return <li key={task.id} data-return-card={task.id} className="return-highlight-card flex flex-wrap items-center justify-between gap-3 py-4"><div className="min-w-0 flex-1"><p className="m-0 text-learning font-semibold [overflow-wrap:anywhere]">{task.title}</p><p className="mb-0 mt-1 text-caption text-ink-muted">{task.estimatedMinutes} {t('phút dự kiến', 'estimated min')} · {task.taskDate}</p>{href ? <Link href={href} className="mt-2 inline-flex min-h-11 items-center gap-1 text-ui text-link underline underline-offset-4">{t('Mở bài', 'Open task')}<ChevronRight size={15} aria-hidden="true" /></Link> : <p className="mb-0 mt-2 text-caption text-ink-muted">{t('Liên kết bài học chưa khả dụng. Hãy làm mới lộ trình.', 'This task link is unavailable. Refresh the plan.')}</p>}</div><Button size="sm" disabled={Boolean(task.completedAt) || Boolean(completing) || loading} onClick={() => void complete(task.id)}>{task.completedAt ? <><Check size={16} aria-hidden="true" />{t('Đã làm', 'Done')}</> : completing === task.id ? t('Đang lưu…', 'Saving…') : t('Đánh dấu đã làm', 'Mark done')}</Button></li>;
      })}</ReturnHighlight> : <p className="m-0 text-ui text-ink-muted">{t('Chưa có nhiệm vụ phù hợp từ nội dung đang mở. Bạn có thể tự chọn chủ đề bên dưới.', 'No suitable tasks are available from the current content. Explore topics below.')}</p>}
      <p className="m-0 min-h-6 text-ui text-ink-muted" role="status">{completionError ? t('Chưa xác nhận hoàn thành nhiệm vụ. Bạn có thể thử lại.', 'Task completion was not confirmed. You can retry.') : error ? t('Chưa làm mới được. Đang giữ dữ liệu tải gần nhất.', 'Refresh failed. Showing the last loaded data.') : loading ? t('Đang cập nhật lộ trình…', 'Updating plan…') : ''}</p>
      {!data.contentReady && <p className="m-0 border-l-2 border-warning pl-3 text-caption text-ink-muted">{t('Một số nội dung chưa sẵn sàng, nên hôm nay có thể có ít nhiệm vụ hơn dự kiến.', 'Some content is not ready, so today may have fewer tasks than planned.')}</p>}
      <p className="m-0 border-t border-line pt-3 text-caption text-ink-muted">{t('Tuần này', 'This week')}: {data.weeklyProgress.completed}/{data.weeklyProgress.total} {t('nhiệm vụ đã sinh', 'generated tasks')} · {data.weeklyProgress.fromDate} – {data.weeklyProgress.toDate}</p><p className="m-0 text-caption text-ink-muted">{t('Đánh dấu là tự theo dõi, không cộng điểm hay chuỗi ngày học.', 'Marking tasks done is a personal checklist and does not award points or streak days.')}</p>
    </Card>
  </div>;
}
