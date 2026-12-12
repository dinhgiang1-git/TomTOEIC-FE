import { RouteSkeleton } from '../../../components/ui/loading-skeleton';
import { Suspense } from 'react';
import { WritingPractice } from '../../../components/writing-practice';
export default function Page() { return <Suspense fallback={<RouteSkeleton kind="writing" />}><WritingPractice /></Suspense>; }
