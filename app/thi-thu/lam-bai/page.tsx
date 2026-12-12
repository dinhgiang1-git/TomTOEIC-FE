import { RouteSkeleton } from '../../../components/ui/loading-skeleton';
import { Suspense } from 'react';
import { ExamPractice } from '../../../components/exam-practice';

export default function Page() {
  return <Suspense fallback={<RouteSkeleton kind="exam" />}><ExamPractice /></Suspense>;
}
