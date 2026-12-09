import { Suspense } from 'react';
import { ExamPractice } from '../../../components/exam-practice';

export default function Page() {
  return <Suspense fallback={<p role="status">Đang tải…</p>}><ExamPractice /></Suspense>;
}
