import type { Metadata } from 'next';
import { RouteSkeleton } from '../../../components/ui/loading-skeleton';
import { Suspense } from 'react';
import { ExamPractice } from '../../../components/exam-practice';

export const metadata: Metadata = {
  title: 'Phòng thi thử TOEIC — TomTOEIC',
  description:
    'Làm bài thi thử TOEIC trực tuyến có đồng hồ đếm ngược, bảng câu hỏi và lưu bài tự động.',
};

export default function Page() {
  return (
    <Suspense fallback={<RouteSkeleton kind="exam" />}>
      <ExamPractice />
    </Suspense>
  );
}
