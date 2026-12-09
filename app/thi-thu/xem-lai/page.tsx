import { Suspense } from 'react';
import { ExamReview } from '../../../components/exam-review';

export default function Page() {
  return <Suspense fallback={<p role="status">Đang tải…</p>}><ExamReview /></Suspense>;
}
