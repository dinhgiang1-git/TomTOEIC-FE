'use client';
import { Download } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { loadGrowthSummary } from '../lib/billing-api';
import { examEstimatedScore, type ExamResult } from '../lib/exam-api';
import { downloadScoreCardPng } from '../lib/score-card';
import { useProgress } from './progress-provider';
import { RoundCelebration } from './study/round-celebration';
import { Button } from './ui/button';
import { Card } from './ui/card';

export function ExamResultSummary({
  result,
  en,
  reviewLink = true,
}: {
  result: ExamResult;
  en: boolean;
  reviewLink?: boolean;
}) {
  const t = (vi: string, english: string) => (en ? english : vi);
  const { user } = useProgress();
  const [exporting, setExporting] = useState(false);

  async function handleDownloadCard() {
    if (exporting) return;
    setExporting(true);
    let referralCode: string | null = null;
    if (user) {
      try {
        const growth = await loadGrowthSummary();
        referralCode = growth.referralCode;
      } catch {
        /* non-blocking */
      }
    }
    downloadScoreCardPng({
      learnerName: user?.displayName || t('Học viên TomTOEIC', 'TomTOEIC Learner'),
      testTitle: result.testTitle,
      estimatedTotal: result.estimatedTotal,
      estimatedListening: result.estimatedListening,
      estimatedReading: result.estimatedReading,
      correctCount: result.correctCount,
      totalCount: result.questionCount,
      parts: result.parts.map(p => ({
        part: p.part,
        correct: p.correctCount,
        total: p.questionCount,
        pct: p.accuracyPercent,
      })),
      referralCode,
      en,
    });
    setExporting(false);
  }

  return (
    <div className="grid gap-4">
      {reviewLink && (
        <RoundCelebration
          key={result.attemptId}
          total={result.questionCount}
          answered={result.questionCount}
          correct={result.correctCount}
          completed={!result.timedOut}
          pointsEarned={result.pointsAwarded}
          title={t('Đã hoàn thành bài thi thử', 'Practice test finished')}
          description={t(
            'Xem lại lời giải để chốt những câu còn khó nhé.',
            'Review explanations to learn from the tricky questions.'
          )}
          actions={
            <Link
              href={'/thi-thu/xem-lai/?attempt=' + encodeURIComponent(result.attemptId)}
              className="min-h-11 text-ui font-semibold text-link underline"
            >
              {t('Xem đáp án và lời giải', 'Review answers and explanations')}
            </Link>
          }
        />
      )}
      <Card padding="lg" className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="m-0 text-ui text-link">{t('Ước lượng tham khảo', 'Reference estimate')}</p>
          <Button
            size="xs"
            variant="secondary"
            disabled={exporting}
            onClick={() => void handleDownloadCard()}
          >
            <Download size={14} aria-hidden="true" />
            {exporting
              ? t('Đang xuất ảnh…', 'Exporting…')
              : t('Tải thẻ điểm PNG', 'Download score card')}
          </Button>
        </div>
        <h2 className="m-0 text-section font-bold">{result.testTitle}</h2>
        <div className="grid grid-cols-3 gap-3 text-center">
          {[
            ['Listening', result.estimatedListening],
            ['Reading', result.estimatedReading],
            [t('Tổng', 'Total'), result.estimatedTotal],
          ].map(([label, score]) => (
            <div key={String(label)}>
              <p className="m-0 text-caption text-ink-muted">{label}</p>
              <strong className="text-page tabular-nums">
                {examEstimatedScore(score as number | null)}
              </strong>
            </div>
          ))}
        </div>
        <p className="m-0 text-learning">
          {result.correctCount}/{result.questionCount} {t('câu đúng', 'correct')}
        </p>
        <p className="m-0 text-ui text-ink-muted">
          {t(
            'Đây là ước lượng từ tỷ lệ làm đúng, không phải bảng quy đổi ETS hoặc điểm dự đoán đã hiệu chỉnh. Kỹ năng không có trong đề và điểm tổng không đủ hai kỹ năng được để trống.',
            'This is an accuracy-based estimate, not an ETS conversion or calibrated prediction. Absent sections and totals without both sections are left blank.'
          )}
        </p>
        {result.timedOut && (
          <p className="m-0 text-ui text-ink-muted">
            {t(
              'Bài đã hết giờ; chỉ các đáp án lưu trước hạn được chấm.',
              'Time expired; only answers saved before the deadline were graded.'
            )}
          </p>
        )}
        {result.pointsAwarded > 0 && (
          <p className="m-0 text-caption text-link">
            {t(
              `Máy chủ đã ghi nhận ${result.pointsAwarded} điểm cho lượt này.`,
              `The server recorded ${result.pointsAwarded} point(s) for this attempt.`
            )}
          </p>
        )}
        <div className="grid gap-2 border-t border-line pt-3">
          {result.parts.map(item => (
            <p key={item.part} className="m-0 flex justify-between gap-3 text-ui">
              <strong>Part {item.part}</strong>
              <span>
                {item.correctCount}/{item.questionCount} · {item.accuracyPercent}%
              </span>
            </p>
          ))}
        </div>
        {reviewLink && (
          <Link
            href={'/thi-thu/xem-lai/?attempt=' + encodeURIComponent(result.attemptId)}
            className="min-h-11 text-ui font-semibold text-link underline underline-offset-4"
          >
            {t('Xem đáp án và lời giải', 'Review answers and explanations')}
          </Link>
        )}
        <Link href="/thi-thu/" className="min-h-11 text-ui text-link underline underline-offset-4">
          {t('Về danh sách đề', 'Back to tests')}
        </Link>
      </Card>
    </div>
  );
}
