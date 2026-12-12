import { RouteSkeleton } from '../../../components/ui/loading-skeleton';
import { Suspense } from 'react';
import { ExamReview } from '../../../components/exam-review';

export default function Page() {
  return <Suspense fallback={<RouteSkeleton kind="exam" />}><ExamReview /></Suspense>;
}
