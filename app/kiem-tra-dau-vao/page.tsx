import { Suspense } from 'react';
import { DiagnosticAssessment } from '../../components/diagnostic-assessment';

export default function DiagnosticPage() {
  return <Suspense fallback={<p role="status">Đang tải bài kiểm tra…</p>}><DiagnosticAssessment /></Suspense>;
}
