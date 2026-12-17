import type { Metadata } from 'next';
import { RouteSkeleton } from '../../components/ui/loading-skeleton';
import { Suspense } from 'react';
import { TomWorkSimulator } from '../../components/tomwork-simulator';

export const metadata: Metadata = {
  title: 'TomWork — Thực tập tiếng Anh công sở AI — TomTOEIC',
  description:
    'Thực hành giao tiếp tiếng Anh công sở qua các tình huống mô phỏng tương tác cùng trợ lý AI TomWork.',
};

export default function TomWorkPage() {
  return (
    <Suspense fallback={<RouteSkeleton kind="media" />}>
      <TomWorkSimulator />
    </Suspense>
  );
}
