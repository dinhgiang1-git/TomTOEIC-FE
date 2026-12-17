import type { Metadata } from 'next';
import { RouteSkeleton } from '../../components/ui/loading-skeleton';
import { Suspense } from 'react';
import { DiagnosticAssessment } from '../../components/diagnostic-assessment';

export const metadata: Metadata = {
  title: 'Kiểm tra đầu vào TOEIC — TomTOEIC',
  description:
    'Đánh giá nhanh trình độ tiếng Anh hiện tại để xây dựng lộ trình luyện thi TOEIC phù hợp.',
};

export default function DiagnosticPage() {
  return (
    <Suspense fallback={<RouteSkeleton kind="exam" />}>
      <DiagnosticAssessment />
    </Suspense>
  );
}
