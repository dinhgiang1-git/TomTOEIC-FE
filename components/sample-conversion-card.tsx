'use client';

import { ArrowRight, Download, Sparkles, Target } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { loadGrowthSummary } from '../lib/billing-api';
import { downloadScoreCardPng } from '../lib/score-card';
import { useProgress } from './progress-provider';
import { useEntitlement } from './use-entitlement';

type QuestionLike = { number: string | number; correctAnswer?: string };
type GroupLike = { part: number; questions: QuestionLike[] };

function estimateSectionScore(correct: number, total: number): number {
  if (total <= 0) return 0;
  const raw = Math.round(((correct / total) * 495) / 5) * 5;
  return Math.max(5, Math.min(495, raw));
}

export function SampleConversionCard({
  groups,
  answers,
  en,
}: {
  groups: GroupLike[];
  answers: Record<string, string>;
  en: boolean;
}) {
  const t = (vi: string, english: string) => (en ? english : vi);
  const { user } = useProgress();
  const entitlement = useEntitlement(user?.id);
  const [collapsed, setCollapsed] = useState(false);
  const [exporting, setExporting] = useState(false);

  const byPart = new Map<number, { correct: number; total: number }>();
  let listeningCorrect = 0;
  let listeningTotal = 0;
  let readingCorrect = 0;
  let readingTotal = 0;

  for (const g of groups) {
    const stat = byPart.get(g.part) ?? { correct: 0, total: 0 };
    for (const q of g.questions) {
      const right = Boolean(q.correctAnswer && answers[String(q.number)] === q.correctAnswer);
      stat.total++;
      if (right) stat.correct++;
      if (g.part <= 4) {
        listeningTotal++;
        if (right) listeningCorrect++;
      } else {
        readingTotal++;
        if (right) readingCorrect++;
      }
    }
    byPart.set(g.part, stat);
  }

  const totalQuestions = listeningTotal + readingTotal;
  const totalCorrect = listeningCorrect + readingCorrect;
  const wrongCount = Math.max(0, totalQuestions - totalCorrect);
  if (totalQuestions === 0) return null;

  const partRows = [...byPart.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([part, st]) => ({
      part,
      correct: st.correct,
      total: st.total,
      pct: Math.round((st.correct / Math.max(1, st.total)) * 100),
    }));

  const weakest = partRows.reduce((a, b) => (a.pct <= b.pct ? a : b));
  const estL = estimateSectionScore(listeningCorrect, listeningTotal);
  const estR = estimateSectionScore(readingCorrect, readingTotal);
  const estTotal = estL + estR;
  const isPremium = Boolean(entitlement?.canAccessPremiumExams);

  async function handleDownloadCard() {
    if (exporting) return;
    setExporting(true);
    let referralCode: string | null = null;
    if (user) {
      try {
        const growth = await loadGrowthSummary();
        referralCode = growth.referralCode;
      } catch {
        /* fallback without code */
      }
    }
    downloadScoreCardPng({
      learnerName: user?.displayName || t('Học viên TomTOEIC', 'TomTOEIC Learner'),
      testTitle: t('Đề thi thử Sample TOEIC', 'Sample TOEIC Practice Test'),
      estimatedTotal: listeningTotal > 0 && readingTotal > 0 ? estTotal : null,
      estimatedListening: listeningTotal > 0 ? estL : null,
      estimatedReading: readingTotal > 0 ? estR : null,
      correctCount: totalCorrect,
      totalCount: totalQuestions,
      parts: partRows,
      referralCode,
      en,
    });
    setExporting(false);
  }

  return (
    <aside
      aria-label={t('Chẩn đoán kết quả đề Sample', 'Sample test diagnostic summary')}
      className="mb-4 rounded-xl border-2 border-edge bg-surface p-4 shadow-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Target size={18} aria-hidden="true" />
          <strong>
            {t('Chẩn đoán bài làm · Ước tính ', 'Diagnostic Summary · Est. ')}
            {estTotal > 0
              ? `${estTotal} / ${listeningTotal > 0 && readingTotal > 0 ? 990 : 495}`
              : `${totalCorrect}/${totalQuestions}`}
          </strong>
          {listeningTotal > 0 && readingTotal > 0 && (
            <span className="text-caption text-ink-muted">
              (L {estL} · R {estR})
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleDownloadCard()}
            className="inline-flex cursor-pointer items-center gap-1 rounded border border-edge/40 bg-surface-muted px-2.5 py-0.5 text-caption font-semibold text-ink"
          >
            <Download size={13} aria-hidden="true" />
            {exporting ? t('Đang xuất…', 'Exporting…') : t('Tải thẻ điểm', 'Share card')}
          </button>
          <button
            type="button"
            onClick={() => setCollapsed(c => !c)}
            className="cursor-pointer rounded border border-line bg-transparent px-2 py-0.5 text-caption font-semibold text-ink-muted"
          >
            {collapsed ? t('Mở phân tích', 'Show details') : t('Thu gọn', 'Hide')}
          </button>
        </div>
      </div>

      {!collapsed && (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            {partRows.map(row => (
              <span
                key={row.part}
                className={`rounded-control border px-2.5 py-1 text-caption font-semibold tabular-nums ${
                  row.part === weakest.part && row.pct < 80
                    ? 'border-danger/60 bg-danger/10 text-danger'
                    : 'border-line bg-surface-muted/60 text-ink'
                }`}
              >
                Part {row.part}: {row.correct}/{row.total} ({row.pct}%)
              </span>
            ))}
          </div>

          {!isPremium && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-control border border-edge/30 bg-accent/15 px-3.5 py-2.5">
              <div className="min-w-0 flex-1 text-caption">
                <strong className="text-ink">
                  {wrongCount > 0
                    ? t(
                        `Bạn làm sai ${wrongCount} câu — yếu nhất ở Part ${weakest.part} (${weakest.pct}%).`,
                        `You missed ${wrongCount} questions — weakest in Part ${weakest.part} (${weakest.pct}%).`
                      )
                    : t(
                        'Bạn làm đúng trọn vẹn đề Sample này!',
                        'Perfect score on this Sample test!'
                      )}
                </strong>{' '}
                <span className="text-ink-muted">
                  {t(
                    'Mở khóa AI Tutor giải thích từng câu bẫy, 20 đề Full Test chuẩn mới và 24 đề Nói / 20 tình huống TomWork chỉ từ 19.000₫ (hoặc mời 1 bạn nhận 7 ngày miễn phí).',
                    'Unlock AI Tutor trap analysis, 20 full-length tests, and 24 Speaking / 20 TomWork drills from 19,000₫ (or invite 1 friend for 7 free days).'
                  )}
                </span>
              </div>
              <Link
                href="/nang-cap/?from=exam"
                className="press-effect inline-flex shrink-0 items-center gap-1.5 rounded-control border-2 border-edge bg-action px-3 py-1.5 text-caption font-bold text-action-ink no-underline"
              >
                <Sparkles size={14} aria-hidden="true" />
                {t('Mở khóa từ 19.000₫', 'Unlock from 19,000₫')}
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          )}
        </>
      )}
    </aside>
  );
}
