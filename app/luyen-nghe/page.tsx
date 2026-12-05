import type { Metadata } from 'next';
import { ListeningPractice } from '../../components/listening-practice';
import { topics } from '../../lib/content';

export const metadata: Metadata = { title: 'Shadowing & Dictation' };

export default function ListeningPage() {
  return <>
    <header className="page-intro">
      <h1>Shadowing &amp; Dictation</h1>
      <p>Nghe–nhại và chép chính tả với các câu trong bài Văn phòng. Giọng đọc do trình duyệt hoặc thiết bị cung cấp.</p>
    </header>
    <ListeningPractice words={topics[0].words} />
  </>;
}
