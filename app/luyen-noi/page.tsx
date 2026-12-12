import { RouteSkeleton } from '../../components/ui/loading-skeleton';
import { Suspense } from 'react';
import { SpeakingCoach } from '../../components/speaking-coach';

export default function SpeakingCoachPage() {
  return (
    <Suspense fallback={<RouteSkeleton kind="media" />}>
      <SpeakingCoach />
    </Suspense>
  );
}
