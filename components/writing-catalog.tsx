'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { loadCurrentWriting, loadWritingCatalog, loadWritingHistory, startWriting, writingTypeLabel, type WritingAttempt, type WritingPromptSummary } from '../lib/writing-api';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { PageContainer } from './ui/page-container';

export function WritingCatalog() {
  const { user, ready } = useProgress(); const { preferences } = usePreferences(); const login = useAuthModal(); const en = preferences.language === 'en';
  return <PageContainer className="grid max-w-[64rem] gap-5 py-4">
    <header><p className="m-0 text-caption font-semibold text-link">Writing</p><h1 className="mb-0 mt-1 text-page font-bold">{en ? 'Writing practice' : 'Luyện viết'}</h1><p className="mb-0 mt-2 text-ui text-ink-muted">{en ? 'Practise a sentence, an email or an opinion essay. Keep each response in your notebook.' : 'Luyện viết câu, trả lời email và trình bày quan điểm. Lưu từng bài viết trong sổ tay của bạn.'}</p></header>
    <aside className="rounded-control border border-line bg-accent/25 px-4 py-3 text-ui text-ink-muted">{en ? 'You can write and save your work now. AI feedback will be available after the grading service is configured; no score is issued yet.' : 'Bạn có thể viết và lưu bài ngay. Phản hồi AI sẽ có sau khi cấu hình dịch vụ chấm; hiện chưa có điểm đánh giá.'}</aside>
    {!ready ? <p role="status">{en ? 'Loading account…' : 'Đang tải tài khoản…'}</p> : !user ? <Card><h2 className="m-0 text-section font-bold">{en ? 'A notebook for your writing' : 'Lưu lại hành trình luyện viết'}</h2><p className="text-ui text-ink-muted">{en ? 'Sign in to save drafts and continue your writing on another device.' : 'Đăng nhập để lưu bản nháp và tiếp tục bài viết trên thiết bị khác.'}</p><Button variant="primary" onClick={login}>{en ? 'Sign in' : 'Đăng nhập'}</Button></Card> : <PrivateWriting key={user.id} en={en} />}
  </PageContainer>;
}
function PrivateWriting({ en }: { en: boolean }) {
  const t = (vi: string, english: string) => en ? english : vi; const router = useRouter();
  const [items, setItems] = useState<WritingPromptSummary[] | null>(null); const [history, setHistory] = useState<WritingAttempt[] | null>(null);
  const [revision, setRevision] = useState(0); const [error, setError] = useState(false); const [historyError, setHistoryError] = useState(false);
  const [loading, setLoading] = useState(true); const [opening, setOpening] = useState<string | null>(null); const [openError, setOpenError] = useState(false);
  const lock = useRef(false); const job = useRef<{ slug: string; requestId: string } | null>(null); const request = useRef<AbortController | null>(null);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError(false); setHistoryError(false);
    loadWritingCatalog(controller.signal).then(data => { if (!controller.signal.aborted) setItems(data.items); }).catch(() => { if (!controller.signal.aborted) setError(true); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    loadWritingHistory(controller.signal).then(data => { if (!controller.signal.aborted) setHistory(data.items); }).catch(() => { if (!controller.signal.aborted) setHistoryError(true); });
    return () => controller.abort();
  }, [revision]);
  useEffect(() => () => request.current?.abort(), []);
  async function open(item: WritingPromptSummary) {
    if (lock.current) return; lock.current = true; setOpening(item.slug); setOpenError(false);
    const controller = new AbortController(); request.current = controller;
    try {
      const current = await loadCurrentWriting(item.slug, controller.signal);
      if (controller.signal.aborted) return;
      if (!job.current || job.current.slug !== item.slug) job.current = { slug: item.slug, requestId: crypto.randomUUID() };
      const attempt = current.attempt ?? await startWriting(item.slug, job.current.requestId, controller.signal);
      if (!controller.signal.aborted) router.push('/luyen-viet/lam-bai/?attempt=' + encodeURIComponent(attempt.id));
    } catch { if (!controller.signal.aborted) setOpenError(true); }
    finally { if (!controller.signal.aborted) { lock.current = false; setOpening(null); } }
  }
  return <>
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="m-0 text-section font-bold">{t('Chọn bài viết', 'Choose a task')}</h2><Button size="sm" disabled={loading || Boolean(opening)} onClick={() => setRevision(value => value + 1)}><RefreshCw size={16} aria-hidden="true" />{t('Làm mới', 'Refresh')}</Button></div>
    {error && <p role="alert" className="m-0 text-ui text-ink-muted">{t('Chưa tải được danh sách mới nhất. Hãy thử làm mới.', 'The latest list could not load. Please refresh.')}</p>}
    {!items ? <Card className="min-h-56"><p role="status">{loading ? t('Đang tải bài viết…', 'Loading tasks…') : t('Danh sách chưa khả dụng.', 'The list is unavailable.')}</p></Card> : !items.length ? <Card className="grid min-h-56 content-center gap-3"><h3 className="m-0 text-section font-bold">{t('Bài luyện viết đang được chuẩn bị', 'Writing tasks are being prepared')}</h3><p className="m-0 text-ui text-ink-muted">{t('Bài sẽ xuất hiện khi nội dung được duyệt và xuất bản.', 'Tasks appear once reviewed content is published.')}</p></Card> : <div className="grid gap-4 sm:grid-cols-2">{items.map(item => <article key={item.id} className="notebook-card-hit"><Card className="notebook-card grid h-full content-start gap-3"><p className="m-0 text-caption font-semibold text-link">{writingTypeLabel(item.taskType, en)}</p><h3 className="m-0 text-section font-bold"><span className="notebook-card-mark">{item.title}</span></h3><p className="m-0 text-ui text-ink-muted">{Math.ceil(item.timeLimitSeconds / 60)} {t('phút', 'min')} · {item.minWords}–{item.maxWords} {t('từ gợi ý', 'suggested words')}</p><Button variant="primary" disabled={loading || Boolean(opening)} onClick={() => void open(item)}>{opening === item.slug ? t('Đang mở…', 'Opening…') : t('Bắt đầu / Tiếp tục', 'Start / Continue')}</Button></Card></article>)}</div>}
    <p role="status" className="m-0 min-h-7 text-ui text-ink-muted">{openError && t('Chưa xác nhận mở bài. Bấm lại cùng bài để tiếp tục hoặc khôi phục lượt vừa tạo.', 'The attempt could not be confirmed. Select the same task to resume or recover its creation.')}</p>
    <section className="grid gap-4"><h2 className="m-0 text-section font-bold">{t('Bài viết của bạn', 'Your writing')}</h2>{historyError ? <p role="alert">{t('Chưa tải được lịch sử. Hãy thử làm mới.', 'History could not load. Please refresh.')}</p> : !history ? <p role="status">{t('Đang tải lịch sử…', 'Loading history…')}</p> : !history.length ? <p className="m-0 text-ui text-ink-muted">{t('Chưa có bài viết đã lưu.', 'No saved writing yet.')}</p> : <div className="overflow-hidden rounded-card border border-edge bg-surface">{history.map(attempt => <Link key={attempt.id} href={'/luyen-viet/lam-bai/?attempt=' + encodeURIComponent(attempt.id)} className="flex min-h-20 flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 text-ink last:border-0 hover:bg-accent/25"><span><strong className="block text-ui">{attempt.prompt.title}</strong><time dateTime={attempt.startedAt} className="text-caption text-ink-muted">{new Intl.DateTimeFormat(en ? 'en-GB' : 'vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(attempt.startedAt))}</time></span><span className="text-caption text-link">{attempt.status === 'SUBMITTED' ? t('Đã lưu · Chờ cấu hình AI', 'Saved · Awaiting AI setup') : attempt.status === 'EXPIRED' ? t('Đã hết giờ', 'Time ended') : t('Tiếp tục viết', 'Continue writing')}</span></Link>)}</div>}</section>
  </>;
}
