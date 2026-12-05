import type { Metadata } from 'next';
import { GrammarShelf } from '../../../components/grammar-shelf';
import { StudyCatalog } from '../../../components/study-catalog';
import { UiPageTitle, UiText } from '../../../components/ui-text';

export const metadata: Metadata = {};

export default function GrammarCatalogPage() {
  return <StudyCatalog
    title={<UiText id="grammarNotebook" />}
    description={<UiText id="grammarIntro" />}
  >
    <UiPageTitle id="grammarNotebook" />
    <GrammarShelf heading="h2" />
  </StudyCatalog>;
}
