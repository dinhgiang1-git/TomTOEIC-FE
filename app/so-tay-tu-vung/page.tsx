import type { Metadata } from 'next';
import { VocabularyNotebook } from '../../components/vocabulary-notebook';
import { topics } from '../../lib/content';

export const metadata: Metadata = { title: 'Sổ tay từ vựng' };

export default function NotebookPage() {
  return <>
    <header className="page-intro">
      <h1>Sổ tay từ vựng</h1>
      <p>Lưu từ của bạn theo thư mục, nghe cách đọc và luyện lại. Dữ liệu được lưu trong trình duyệt này.</p>
    </header>
    <VocabularyNotebook sample={topics[0].words} />
  </>;
}
