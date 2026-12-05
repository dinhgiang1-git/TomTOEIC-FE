import type { Metadata } from 'next';
import Link from 'next/link';
import { DailyWord } from '../../components/daily-word';
import { topics } from '../../lib/content';

export const metadata: Metadata = { title: 'Từ hôm nay' };

export default function DailyWordPage() {
  const sample = topics[0];
  return <div className="lesson-layout study-stack">
    <header className="page-intro">
      <h1>Từ hôm nay</h1>
      <p>Thẻ đọc nhanh trong trình duyệt, lấy từ bộ Văn phòng.</p>
    </header>
    <DailyWord words={sample.words} />
    <Link className="text-link" href={`/bai-hoc/${sample.slug}/`}>Mở bộ Văn phòng</Link>
  </div>;
}
