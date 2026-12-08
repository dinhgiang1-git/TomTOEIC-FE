import { Suspense } from 'react';
import { ListeningPractice } from '../../components/listening-practice';

export default function ListeningPage() {
  return <Suspense fallback={<p role="status">Đang tải bài luyện nghe…</p>}><ListeningPractice /></Suspense>;
}
