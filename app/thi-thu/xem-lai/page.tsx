import type { Metadata } from 'next';
import { RouteSkeleton } from '../../../components/ui/loading-skeleton';
import { Suspense } from 'react';
import { ExamReview } from '../../../components/exam-review';

export const metadata: Metadata = {
  title: 'Xem lại bài thi thử — TomTOEIC',
  description:
    'Xem chi tiết điểm số, đáp án đúng và lời giải tiếng Việt cho bài thi thử TOEIC của bạn.',
};

export default function Page() {
  return (
    <Suspense fallback={<RouteSkeleton kind="exam" />}>
      <ExamReview />
    </Suspense>
  );
}
