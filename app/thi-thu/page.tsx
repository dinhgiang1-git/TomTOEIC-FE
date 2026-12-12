import { RouteSkeleton } from '../../components/ui/loading-skeleton';
import { Suspense } from 'react';
import { ExamCatalog } from '../../components/exam-catalog';

export default function Page() {
  return <Suspense fallback={<RouteSkeleton kind="cards" />}><ExamCatalog /></Suspense>;
}
