'use client';

import { StableContent } from './ui/stable-content';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ClipboardList, LockKeyhole, RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { examEstimatedScore, examTypeLabel, loadCurrentExam, loadExamCatalog, loadExamHistory, startExam, type ExamHistory, type ExamSummary } from '../lib/exam-api';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { ReturnHighlight } from './return-highlight';
import { rememberReturnedCard } from '../lib/return-highlight';
import { Button } from './ui/button';
import { ButtonLink } from './ui/button-link';
import { ListSkeleton, PanelSkeleton } from './ui/loading-skeleton';
import { Card } from './ui/card';
import { PageContainer } from './ui/page-container';
import { usePageTitle } from './ui-text';

export function ExamCatalog() {
  const { user, ready } = useProgress(); const { preferences } = usePreferences(); const login = useAuthModal(); const en = preferences.language === 'en'; const requested = useSearchParams().get('test');
  usePageTitle(en ? 'Practice tests' : 'Thi thử');
  return <PageContainer className="grid gap-5 py-4"><header><h1 className="m-0 flex items-center gap-3 text-page font-bold"><ClipboardList size={28} aria-hidden="true" />{en ? 'Practice tests' : 'Thi thử'}</h1><p className="mb-0 mt-2 text-ui text-ink-muted">{en ? 'Mini tests, Part practice and full practice tests using reviewed content.' : 'Bài ngắn, luyện từng Part và đề đầy đủ từ nội dung đã được duyệt.'}</p></header>{!ready ? <PanelSkeleton label={en ? 'Loading account…' : 'Đang tải tài khoản…'} /> : !user ? <Card><h2 className="m-0 text-section font-bold">{en ? 'Keep your test history' : 'Lưu lại các lượt làm bài'}</h2><p className="text-ui text-ink-muted">{en ? 'Sign in to view available tests and save your answers.' : 'Đăng nhập để xem đề đang mở và lưu đáp án trên tài khoản.'}</p><Button variant="primary" onClick={login}>{en ? 'Sign in' : 'Đăng nhập'}</Button></Card> : <PrivateCatalog key={user.id} en={en} requested={requested} />}</PageContainer>;
}
function PrivateCatalog({ en, requested }: { en: boolean; requested: string | null }) {
  const t = (vi: string, english: string) => en ? english : vi; const router = useRouter();
  const [items, setItems] = useState<ExamSummary[] | null>(null); const [history, setHistory] = useState<ExamHistory[] | null>(null);
  const [revision, setRevision] = useState(0); const [loading, setLoading] = useState(true); const [error, setError] = useState(false); const [historyError, setHistoryError] = useState(false);
  const [opening, setOpening] = useState<string | null>(null); const [startError, setStartError] = useState(false);
  const job = useRef<{ slug: string; requestId: string } | null>(null); const request = useRef<AbortController | null>(null); const lock = useRef(false);
  useEffect(() => { const controller = new AbortController(); setLoading(true); setError(false); setHistoryError(false);
    loadExamCatalog(controller.signal).then(value => { if (!controller.signal.aborted) setItems(value.items); }).catch(() => { if (!controller.signal.aborted) setError(true); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    loadExamHistory(controller.signal).then(value => { if (!controller.signal.aborted) setHistory(value.items); }).catch(() => { if (!controller.signal.aborted) setHistoryError(true); });
    return () => controller.abort(); }, [revision]);
  useEffect(() => () => request.current?.abort(), []);
  async function open(exam: ExamSummary) {
    if (exam.locked || lock.current) return; lock.current = true; setOpening(exam.slug); setStartError(false);
    const controller = new AbortController(); request.current = controller;
    try {
      const current = await loadCurrentExam(exam.slug, controller.signal);
      if (controller.signal.aborted) return;
      if (!job.current || job.current.slug !== exam.slug) job.current = { slug: exam.slug, requestId: crypto.randomUUID() };
      const attempt = current.attempt ?? await startExam(exam.slug, job.current.requestId, controller.signal);
      if (!controller.signal.aborted) { rememberReturnedCard('exams', 'exam:' + exam.id); router.push('/thi-thu/lam-bai/?attempt=' + encodeURIComponent(attempt.id)); }
    } catch { if (!controller.signal.aborted) setStartError(true); }
    finally { if (!controller.signal.aborted) { lock.current = false; setOpening(null); } }
  }
  const date = (value: string) => new Intl.DateTimeFormat(en ? 'en-GB' : 'vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
  const shown = requested ? items?.filter(item => item.slug === requested) : items;
  return <ReturnHighlight scope="exams" className="contents">{requested && <p className="m-0 text-ui text-ink-muted">{t('Đề được chọn từ lộ trình.', 'Test selected from your learning plan')} <Link href="/thi-thu/" className="text-link underline underline-offset-4">{t('Xem mọi đề', 'View all tests')}</Link></p>}<div className="flex flex-wrap items-center justify-between gap-3"><h2 className="m-0 text-section font-bold">{t('Đề đang mở', 'Available tests')}</h2><Button size="sm" disabled={loading || Boolean(opening)} onClick={() => setRevision(value => value + 1)}><RefreshCw size={16} aria-hidden="true" />{t('Làm mới', 'Refresh')}</Button></div>
    {error && <p role="alert" className="m-0 text-ui text-ink-muted">{t('Chưa tải được danh sách mới nhất. Hãy thử làm mới.', 'The latest catalog could not load. Please refresh.')}</p>}
    <StableContent pending={loading && !error}>
    {!items ? loading ? <ListSkeleton kind="cards" count={2} label={t('Đang tải danh sách…', 'Loading catalog…')} /> : <Card className="min-h-64"><p role="status">{loading ? t('Đang tải đề…', 'Loading tests…') : t('Danh sách đề chưa khả dụng.', 'Test catalog is unavailable.')}</p></Card> : shown?.length === 0 ? <Card className="grid min-h-64 content-center gap-3"><h3 className="m-0 text-section font-bold">{requested ? t('Đề được chọn chưa khả dụng', 'The selected test is unavailable') : t('Đề thi đang được chuẩn bị', 'Test content is being prepared')}</h3><p className="m-0 text-ui text-ink-muted">{requested ? t('Hãy chọn đề khác hoặc làm mới lộ trình. Không có bài được tự mở.', 'Choose another test or refresh your plan. No attempt has been started.') : t('Đề sẽ xuất hiện khi quản trị viên nhập nội dung có quyền sử dụng và mở xuất bản.', 'Tests appear once an administrator imports reviewed content with usage rights and publishes it.')}</p></Card> : <div className="grid gap-4 md:grid-cols-2">{shown?.map(exam => <article key={exam.id} className="notebook-card-hit"><Card data-return-card={'exam:' + exam.id} className="return-highlight-card notebook-card grid h-full content-start gap-3"><p className="m-0 text-caption font-semibold text-link">{examTypeLabel(exam.testType, en)}</p><h3 className="m-0 text-section font-bold"><span className="notebook-card-mark">{exam.title}</span></h3><p className="m-0 text-ui text-ink-muted">{exam.questionCount} {t('câu', 'questions')} · {exam.durationMinutes} {t('phút', 'min')}</p><p className="m-0 text-caption text-ink-muted">Part {exam.parts.join(', ')}</p>{exam.bestEstimatedTotal != null && <p className="m-0 text-caption text-ink-muted">{t('Ước lượng tổng tốt nhất', 'Best total estimate')}: {examEstimatedScore(exam.bestEstimatedTotal)}</p>}{exam.locked ? <ButtonLink href="/nang-cap/" variant="secondary"><LockKeyhole size={16} aria-hidden="true" />{t('Mở khóa với Pro / Intensive', 'Unlock with Pro / Intensive')}</ButtonLink> : <Button variant="primary" disabled={Boolean(opening) || loading} onClick={() => void open(exam)}>{opening === exam.slug ? t('Đang mở…', 'Opening…') : t('Bắt đầu / Tiếp tục', 'Start / Continue')}</Button>}</Card></article>)}</div>}
</StableContent>
    <p className="m-0 min-h-7 text-ui text-ink-muted" role="status">{startError && t('Chưa xác nhận mở bài. Bấm lại cùng đề để khôi phục hoặc thử lại lượt vừa tạo.', 'The attempt could not be confirmed. Select the same test to resume or retry its creation.')}</p>
    <section className="grid gap-4"><h2 className="m-0 text-section font-bold">{t('Lịch sử của bạn', 'Your test history')}</h2>{historyError ? <p role="alert" className="m-0 text-ui text-ink-muted">{t('Chưa tải được lịch sử. Hãy làm mới để thử lại.', 'History could not load. Refresh to retry.')}</p> : !history ? <ListSkeleton kind="rows" count={3} label={t('Đang tải lịch sử…', 'Loading history…')} /> : !history.length ? <p className="m-0 text-ui text-ink-muted">{t('Chưa có lượt làm bài được ghi nhận.', 'No test attempts have been recorded.')}</p> : <ol className="m-0 grid list-none divide-y divide-line rounded-control border border-line bg-surface px-4 py-1">{history.map(item => <li key={item.id} data-return-card={'attempt:' + item.id} className="return-highlight-card flex flex-wrap items-center justify-between gap-3 py-4"><div><p className="m-0 text-learning font-semibold">{item.testTitle}</p><p className="mb-0 mt-1 text-caption text-ink-muted">{date(item.startedAt)} · {item.status === 'SUBMITTED' ? t('Đã nộp', 'Submitted') : item.status === 'EXPIRED' ? t('Hết giờ', 'Expired') : t('Đang làm', 'In progress')}</p>{item.status === 'SUBMITTED' && <p className="mb-0 mt-1 text-caption text-ink-muted">{t('Ước lượng tổng', 'Estimated total')}: {examEstimatedScore(item.estimatedTotal)}</p>}</div><Link href={(item.status === 'SUBMITTED' ? '/thi-thu/xem-lai/' : '/thi-thu/lam-bai/') + '?attempt=' + encodeURIComponent(item.id)} className="min-h-11 text-ui text-link underline underline-offset-4">{item.status === 'SUBMITTED' ? t('Xem lại', 'Review') : t('Mở lượt làm bài', 'Open attempt')}</Link></li>)}</ol>}</section>
    <p className="m-0 border-t border-line pt-4 text-caption text-ink-muted">{t('Điểm hiển thị là ước lượng tham khảo từ bài luyện, không phải quy đổi ETS hoặc dự đoán điểm thi đã hiệu chỉnh. Đề chỉ có một kỹ năng không có điểm tổng.', 'Scores are reference estimates for practice, not ETS conversions or calibrated score predictions. Single-section tests have no total score.')}</p></ReturnHighlight>;}
