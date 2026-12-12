import { RouteSkeleton } from '../../components/ui/loading-skeleton';
import { Suspense } from 'react';
import { TomWorkSimulator } from '../../components/tomwork-simulator';

export default function TomWorkPage() {
  return (
    <Suspense fallback={<RouteSkeleton kind="media" />}>
      <TomWorkSimulator />
    </Suspense>
  );
}
