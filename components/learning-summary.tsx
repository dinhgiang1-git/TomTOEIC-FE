'use client';

import { StableContent } from './ui/stable-content';

import { RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { loadLearningSummary, type LearningDomain, type LearningSummary } from '../lib/analytics-api';
import { cx } from '../lib/ui-variants';
import { usePreferences } from './preferences-provider';
import { StatsSkeleton } from './ui/loading-skeleton';
import { Button } from './ui/button';
import { SegmentedControl, segmentButtonClass } from './ui/segmented-control';

const domainNames: Record<LearningDomain, [string, string]> = {
  VOCABULARY: ['Từ vựng', 'Vocabulary'], GRAMMAR: ['Ngữ pháp', 'Grammar'], LISTENING: ['Luyện nghe', 'Listening'],
  DIAGNOSTIC: ['Kiểm tra đầu vào', 'Diagnostic'], EXAM: ['Thi thử', 'Mock tests'],
  SPEAKING: ['Luyện nói', 'Speaking'], WRITING: ['Luyện viết', 'Writing'],
};
const skillNames: Record<string, [string, string]> = {
  vocab_choice: ['Trắc nghiệm từ vựng', 'Vocabulary quiz'], vocab_typing: ['Gõ từ', 'Vocabulary typing'],
  vocab_fill: ['Điền từ vào câu', 'Vocabulary gap fill'], vocab_dictation: ['Nghe chép câu ví dụ', 'Example dictation'],
  grammar_translation_vi: ['Dịch Anh → Việt', 'English → Vietnamese'], grammar_translation_en: ['Dịch Việt → Anh', 'Vietnamese → English'],
  listening_dictation: ['Nghe chép câu', 'Sentence dictation'], video_dictation: ['Nghe chép video', 'Video dictation'],
};

export function LearningSummaryPanel({ userId, className }: { userId: string; className?: string }) {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const t = (vi: string, english: string) => en ? english : vi;
  const [days, setDays] = useState(30);
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<{ key: string; data?: LearningSummary; error?: boolean; busy: boolean }>({ key: '', busy: true });
  const key = `${userId}:${days}`;
  const current = state.key === key ? state : undefined;
  const data = current?.data;
  const busy = !current || current.busy;
  useEffect(() => {
    const controller = new AbortController();
    setState(previous => ({ key, data: previous.key === key ? previous.data : undefined, busy: true }));
    loadLearningSummary(days, controller.signal)
      .then(value => { if (!controller.signal.aborted) setState({ key, data: value, busy: false }); })
      .catch(() => { if (!controller.signal.aborted) setState(previous => ({ key, data: previous.key === key ? previous.data : undefined, error: true, busy: false })); });
    return () => controller.abort();
  }, [key, days, revision]);
  const number = (value: number, digits = 0) => new Intl.NumberFormat(en ? 'en-GB' : 'vi-VN', { maximumFractionDigits: digits }).format(value);
  const percent = (value: number | null | undefined) => value == null ? '—' : number(value, 1) + '%';
  const date = (value: string) => { const [year, month, day] = value.split('-'); return `${day}/${month}/${year}`; };

  return <section className={className} aria-labelledby="learning-summary-title" aria-busy={busy}>
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 id="learning-summary-title" className="m-0 text-section font-bold">{t('Nhịp học của bạn', 'Your learning activity')}</h2><p className="mb-0 mt-1 text-ui text-ink-muted">{t('Nhìn lại các lượt luyện đã được ghi nhận trên tài khoản.', 'Review the practice recorded on your account.')}</p></div>
      <Button size="sm" variant="ghost" disabled={busy} onClick={() => setRevision(value => value + 1)}><RefreshCw size={16} aria-hidden="true" className={busy ? 'animate-spin motion-reduce:animate-none' : undefined} />{t('Làm mới', 'Refresh')}</Button>
    </header>
    <SegmentedControl count={3} activeIndex={[7, 30, 90].indexOf(days)} role="group" aria-label={t('Khoảng thống kê', 'Summary period')} className="mb-5 mt-4 w-full sm:w-auto">
      {[7, 30, 90].map(value => <button key={value} type="button" aria-pressed={days === value} onClick={() => setDays(value)} className={cx(segmentButtonClass, 'min-h-11 px-4 py-2 text-ui', days === value && 'text-action-ink')}>{value} {t('ngày', 'days')}</button>)}
    </SegmentedControl>
    <StableContent key={userId} pending={!data && !current?.error} className="min-h-[24rem]">
      {!data && !current?.error ? <StatsSkeleton label={t('Đang tải nhịp học…', 'Loading learning activity…')} /> : !data ? <div className="grid min-h-[24rem] content-center justify-items-center gap-3 text-center" role={current?.error ? 'alert' : 'status'}>
        <p className="m-0 text-ui text-ink-muted">{current?.error ? t('Chưa tải được thống kê. Việc học và tài khoản vẫn hoạt động bình thường.', 'Statistics could not load. Learning and your account are still available.') : t('Đang tải nhịp học…', 'Loading learning activity…')}</p>
        {current?.error && <Button size="sm" onClick={() => setRevision(value => value + 1)}>{t('Thử lại', 'Try again')}</Button>}
      </div> : <>
        {current?.error && <p className="mb-4 mt-0 border-l-2 border-warning pl-3 text-ui text-ink-muted" role="status">{t('Chưa làm mới được. Dưới đây là dữ liệu tải thành công gần nhất.', 'Refresh failed. Showing the last successfully loaded data.')}</p>}
        <dl className="m-0 grid gap-4 border-y border-line py-5 sm:grid-cols-3">
          <div><dt className="text-ui text-ink-muted">{t('Lượt được chấm', 'Graded attempts')}</dt><dd className="m-0 mt-1 text-page font-bold tabular-nums">{number(data.gradedCount)}</dd><dd className="m-0 mt-1 text-caption text-ink-muted">{number(data.eventCount)} {t('hoạt động được ghi nhận', 'recorded activities')}</dd></div>
          <div><dt className="text-ui text-ink-muted">{t('Độ chính xác', 'Accuracy')}</dt><dd className="m-0 mt-1 text-page font-bold tabular-nums">{percent(data.accuracyPercent)}</dd><dd className="m-0 mt-1 text-caption text-ink-muted">{data.gradedCount ? `${number(data.correctCount)} / ${number(data.gradedCount)} ${t('lượt đúng', 'correct attempts')}` : t('Chưa có lượt được chấm', 'No graded attempts yet')}</dd></div>
          <div><dt className="text-ui text-ink-muted">{t('Thời gian được ghi nhận', 'Recorded time')}</dt><dd className="m-0 mt-1 text-page font-bold tabular-nums">{data.timedEventCount ? data.studyMinutes > 0 && data.studyMinutes < 0.1 ? '<' + number(0.1, 1) : number(data.studyMinutes, 1) : '—'} <span className="text-ui font-normal">{t('phút', 'min')}</span></dd><dd className="m-0 mt-1 text-caption text-ink-muted">{number(data.timedEventCount)} / {number(data.eventCount)} {t('hoạt động có thời gian', 'activities timed')} · {percent(data.durationCoveragePercent)}</dd></div>
        </dl>
        {data.eventCount === 0 && <p className="mb-0 mt-4 text-ui text-ink-muted">{t('Chưa có hoạt động trong khoảng này. Các lượt luyện mới khi đăng nhập sẽ xuất hiện tại đây.', 'No activity in this period. New signed-in practice will appear here.')}</p>}
        <h3 className="mb-3 mt-6 text-learning font-semibold">{t('Theo nội dung học', 'By learning area')}</h3>
        <div className="overflow-x-auto"><table className="w-full border-collapse text-left text-ui">
          <caption className="sr-only">{t('Độ chính xác theo nội dung học', 'Accuracy by learning area')}</caption>
          <thead className="text-caption text-ink-muted"><tr><th scope="col" className="pb-2 pr-3 font-normal">{t('Nội dung', 'Area')}</th><th scope="col" className="pb-2 pr-3 text-right font-normal">{t('Lượt chấm', 'Graded')}</th><th scope="col" className="pb-2 text-right font-normal">{t('Chính xác', 'Accuracy')}</th></tr></thead>
          <tbody>{data.domains.map(item => <tr key={item.domain} className="border-t border-line/60"><th scope="row" className="py-3 pr-3 font-normal">{domainNames[item.domain]?.[en ? 1 : 0] ?? item.domain}</th><td className="py-3 pr-3 text-right tabular-nums">{number(item.gradedCount)}</td><td className="py-3 text-right tabular-nums">{percent(item.accuracyPercent)}</td></tr>)}</tbody>
        </table></div>
        <h3 className="mb-3 mt-6 text-learning font-semibold">{t('Nên luyện thêm', 'Worth practising')}</h3>
        {data.weakSkills.length ? <ul className="m-0 grid list-none gap-3 p-0">{data.weakSkills.map(item => <li key={`${item.domain}:${item.skillTag}`} className="flex items-start justify-between gap-3 border-l-2 border-warning pl-3"><span className="min-w-0 text-ui [overflow-wrap:anywhere]">{skillNames[item.skillTag]?.[en ? 1 : 0] ?? item.skillTag.replaceAll('_', ' ')}<span className="block text-caption text-ink-muted">{number(item.correctCount)} / {number(item.gradedCount)} {t('lượt đúng', 'correct attempts')}</span></span><span className="text-ui tabular-nums">{percent(item.accuracyPercent)}</span></li>)}</ul> : <p className="m-0 text-ui text-ink-muted">{t('Chưa có gợi ý cần luyện thêm trong khoảng này.', 'No practice suggestions for this period yet.')}</p>}
        <p className="mb-0 mt-3 text-caption text-ink-muted">{t(`Gợi ý tổng hợp các nhóm kỹ năng và chế độ luyện có từ ${data.minimumSkillAttempts} lượt chấm trở lên (gồm từ vựng, ngữ pháp, nghe, nói, viết và bài thi thử).`, `Suggestions cover skills and practice modes with at least ${data.minimumSkillAttempts} graded attempts across vocabulary, grammar, listening, speaking, writing, and mock tests.`)}</p>
        <footer className="mt-5 grid gap-2 border-t border-line pt-4 text-caption text-ink-muted">
          <p className="m-0">{date(data.fromDate)} – {date(data.toDate)} · {t('theo giờ Việt Nam', 'Vietnam time')}</p>
          <p className="m-0">{t('Độ chính xác tính cả lượt làm lại; tự đánh dấu đã thuộc và lượt chưa chấm được không tính là đúng hay sai.', 'Accuracy includes repeat attempts. Self-marked learning and ungraded attempts are neither correct nor incorrect.')}</p>
          <p className="m-0">{t('Thời gian là ước lượng ở tab đang hiển thị, trước khi gửi chấm bài. Hoạt động chưa có bộ đếm không được suy thành phút học.', 'Time estimates cover visible-tab practice before submission. Untimed activities are not converted into study minutes.')}</p>
        </footer>
      </>}
    </StableContent>
  </section>;
}
