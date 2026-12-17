import type { Metadata } from 'next';
import { CardsIcon } from '../../../components/ui/page-icons';
import { CatalogHeader } from '../../../components/ui/catalog-header';
import { PageContainer } from '../../../components/ui/page-container';
import { UiText } from '../../../components/ui-text';
import { VocabularyShelf } from '../../../components/vocabulary-shelf';

export const metadata: Metadata = {
  title: 'Bộ từ vựng theo chủ đề — TomTOEIC',
  description: 'Khám phá toàn bộ bộ từ vựng TOEIC và IELTS chia theo cấp độ và chủ đề thực tế.',
};

export default function VocabularySetsPage() {
  return (
    <PageContainer data-page="catalog" className="py-[clamp(0.8rem,3vw,2.25rem)]">
      <CatalogHeader
        title={<UiText id="vocabularySetsTitle" />}
        description={<UiText id="vocabularyIntro" />}
        icon={<CardsIcon />}
      />
      <VocabularyShelf heading="h2" />
    </PageContainer>
  );
}
