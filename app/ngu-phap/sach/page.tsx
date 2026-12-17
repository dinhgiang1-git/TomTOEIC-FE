import { GrammarIcon } from '../../../components/ui/page-icons';
import type { Metadata } from 'next';
import { GrammarShelf } from '../../../components/grammar-shelf';
import { CatalogHeader } from '../../../components/ui/catalog-header';
import { PageContainer } from '../../../components/ui/page-container';
import { UiPageTitle, UiText } from '../../../components/ui-text';

export const metadata: Metadata = {
  title: 'Sổ tay ngữ pháp TOEIC — TomTOEIC',
  description:
    'Hệ thống ngữ pháp tiếng Anh TOEIC theo từng cấp độ A1 đến C1–C2 kèm ví dụ dễ hiểu và bài tập thực hành.',
};

export default function GrammarCatalogPage() {
  return (
    <PageContainer data-page="catalog" className="grow py-[clamp(0.8rem,3vw,2.25rem)]">
      <UiPageTitle id="grammarNotebook" />
      <CatalogHeader
        title={<UiText id="grammarNotebook" />}
        description={<UiText id="grammarIntro" />}
        icon={<GrammarIcon />}
      />
      <GrammarShelf heading="h2" />
    </PageContainer>
  );
}
