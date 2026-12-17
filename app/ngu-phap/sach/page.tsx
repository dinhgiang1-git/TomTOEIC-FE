import { GrammarIcon } from '../../../components/ui/page-icons';
import type { Metadata } from 'next';
import { GrammarShelf } from '../../../components/grammar-shelf';
import { CatalogHeader } from '../../../components/ui/catalog-header';
import { PageContainer } from '../../../components/ui/page-container';
import { UiPageTitle, UiText } from '../../../components/ui-text';

export const metadata: Metadata = {};

export default function GrammarCatalogPage() {
  return <PageContainer data-page="catalog" className="grow py-[clamp(0.8rem,3vw,2.25rem)]">
    <UiPageTitle id="grammarNotebook" />
    <CatalogHeader
      title={<UiText id="grammarNotebook" />}
      description={<UiText id="grammarIntro" />}
      icon={<GrammarIcon />}
    />
    <GrammarShelf heading="h2" />
  </PageContainer>;
}
