import { RouteSkeleton } from '../../components/ui/loading-skeleton';
import { Suspense } from 'react';
import { ListeningPractice } from '../../components/listening-practice';

export default function ListeningPage() {
  return <Suspense fallback={<RouteSkeleton kind="media" />}><ListeningPractice /></Suspense>;
}
