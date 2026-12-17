import type { Metadata } from 'next';
import { StudyCatalog } from '../../components/study-catalog';
import { VocabularyShelf } from '../../components/vocabulary-shelf';
import { UiPageTitle, UiText } from '../../components/ui-text';

export const metadata: Metadata = {
  title: 'Học từ vựng TOEIC & IELTS — TomTOEIC',
  description:
    'Học từ vựng tiếng Anh theo chủ đề từ A1 đến C1–C2 với phát âm, ví dụ và bài tập trắc nghiệm.',
};

export default function VocabularyCatalogPage() {
  return (
    <StudyCatalog
      title={<UiText id="vocabularyCatalog" />}
      description={<UiText id="catalogIntro" />}
    >
      <UiPageTitle id="vocabularyCatalog" />
      <VocabularyShelf heading="h2" />
    </StudyCatalog>
  );
}
