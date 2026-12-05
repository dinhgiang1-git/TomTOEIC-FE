import type { Metadata } from 'next';
import { StudyCatalog } from '../../components/study-catalog';
import { VocabularyShelf } from '../../components/vocabulary-shelf';

export const metadata: Metadata = { title: 'Sách từ vựng' };

export default function VocabularyCatalogPage() {
  return <StudyCatalog
    title="Sách từ vựng"
    description="Chọn sách TOEIC hoặc IELTS theo cấp độ để xem các chủ đề và luyện từ vựng."
  >
    <VocabularyShelf heading="h2" />
  </StudyCatalog>;
}
