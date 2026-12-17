import type { Metadata } from 'next';
import { RouteSkeleton } from '../../components/ui/loading-skeleton';
import { Suspense } from 'react';
import { ListeningPractice } from '../../components/listening-practice';

export const metadata: Metadata = {
  title: 'Luyện nghe Dictation & Shadowing — TomTOEIC',
  description:
    'Luyện nghe chép chính tả Dictation và nhại giọng Shadowing theo từng câu với phiên âm IPA và bản dịch.',
};

export default function ListeningPage() {
  return (
    <Suspense fallback={<RouteSkeleton kind="media" />}>
      <ListeningPractice />
    </Suspense>
  );
}
