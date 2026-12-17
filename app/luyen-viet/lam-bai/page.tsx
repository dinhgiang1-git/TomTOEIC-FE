import type { Metadata } from 'next';
import { RouteSkeleton } from '../../../components/ui/loading-skeleton';
import { Suspense } from 'react';
import { WritingPractice } from '../../../components/writing-practice';

export const metadata: Metadata = {
  title: 'Làm bài luyện viết — TomTOEIC',
  description:
    'Không gian làm bài luyện viết TOEIC Writing với đồng hồ bấm giờ và tự động lưu bản nháp.',
};

export default function Page() {
  return (
    <Suspense fallback={<RouteSkeleton kind="writing" />}>
      <WritingPractice />
    </Suspense>
  );
}
