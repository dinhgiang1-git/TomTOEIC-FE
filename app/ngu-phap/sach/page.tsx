import type { Metadata } from 'next';
import { BookOpen } from 'lucide-react';
import { GrammarShelf } from '../../../components/grammar-shelf';
import { CatalogHeader } from '../../../components/ui/catalog-header';
import { PageContainer } from '../../../components/ui/page-container';
import { UiPageTitle, UiText } from '../../../components/ui-text';

export const metadata: Metadata = {};

export default function GrammarCatalogPage() {
  return <PageContainer data-page="catalog" className="py-[clamp(0.8rem,3vw,2.25rem)]">
    <UiPageTitle id="grammarNotebook" />
    <CatalogHeader
      title={<UiText id="grammarNotebook" />}
      description={<UiText id="grammarIntro" />}
      icon={<BookOpen className="size-8 shrink-0 text-ink" aria-hidden="true" />}
    />
    <GrammarShelf heading="h2" />
  </PageContainer>;
}
