import { Layers } from 'lucide-react';
import { CatalogHeader } from '../../../components/ui/catalog-header';
import { PageContainer } from '../../../components/ui/page-container';
import { UiText } from '../../../components/ui-text';
import { VocabularyShelf } from '../../../components/vocabulary-shelf';

export default function VocabularySetsPage() {
  return (
    <PageContainer data-page="catalog" className="py-[clamp(0.8rem,3vw,2.25rem)]">
      <CatalogHeader
        title={<UiText id="vocabularySetsTitle" />}
        description={<UiText id="vocabularyIntro" />}
        icon={<Layers className="size-8 shrink-0 text-ink" aria-hidden="true" />}
      />
      <VocabularyShelf heading="h2" />
    </PageContainer>
  );
}
