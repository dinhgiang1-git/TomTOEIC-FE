import { RouteSkeleton } from '../../components/ui/loading-skeleton';
import { Suspense } from 'react';
import { DiagnosticAssessment } from '../../components/diagnostic-assessment';

export default function DiagnosticPage() {
  return <Suspense fallback={<RouteSkeleton kind="exam" />}><DiagnosticAssessment /></Suspense>;
}
