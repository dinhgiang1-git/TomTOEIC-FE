import { Suspense } from 'react';
import { ExamCatalog } from '../../components/exam-catalog';

export default function Page() {
  return <Suspense fallback={<p role="status">Đang tải…</p>}><ExamCatalog /></Suspense>;
}
