import type { Metadata } from 'next';
import { RouteSkeleton } from '../../components/ui/loading-skeleton';
import { Suspense } from 'react';
import { SpeakingCoach } from '../../components/speaking-coach';

export const metadata: Metadata = {
  title: 'Luyện nói AI Speaking Coach — TomTOEIC',
  description:
    'Luyện nói tiếng Anh TOEIC Speaking với chấm điểm AI tức thì, phân tích phát âm, ngữ pháp và bài mẫu nâng cấp.',
};

export default function SpeakingCoachPage() {
  return (
    <Suspense fallback={<RouteSkeleton kind="media" />}>
      <SpeakingCoach />
    </Suspense>
  );
}
