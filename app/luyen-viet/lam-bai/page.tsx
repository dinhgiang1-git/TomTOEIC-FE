import { Suspense } from 'react';
import { WritingPractice } from '../../../components/writing-practice';
export default function Page() { return <Suspense fallback={<p role="status">Đang tải…</p>}><WritingPractice /></Suspense>; }
