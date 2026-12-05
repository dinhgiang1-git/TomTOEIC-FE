import { StudyCatalog } from '../../components/study-catalog';
import { VocabularyShelf } from '../../components/vocabulary-shelf';
import { UiPageTitle, UiText } from '../../components/ui-text';

export default function VocabularyCatalogPage() {
  return <StudyCatalog
    title={<UiText id="vocabularyCatalog" />}
    description={<UiText id="catalogIntro" />}
  >
    <UiPageTitle id="vocabularyCatalog" />
    <VocabularyShelf heading="h2" />
  </StudyCatalog>;
}
