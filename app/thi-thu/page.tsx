import type { Metadata } from 'next';
import { RouteSkeleton } from '../../components/ui/loading-skeleton';
import { Suspense } from 'react';
import { ExamCatalog } from '../../components/exam-catalog';

export const metadata: Metadata = {
  title: 'Thi thử TOEIC — TomTOEIC',
  description:
    'Kho đề thi thử TOEIC đầy đủ Listening & Reading sát đề thật, chấm điểm tự động và giải thích chi tiết.',
};

export default function Page() {
  return (
    <Suspense fallback={<RouteSkeleton kind="cards" />}>
      <ExamCatalog />
    </Suspense>
  );
}
