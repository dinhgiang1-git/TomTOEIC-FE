import type { Metadata } from 'next';
import { GrammarShelf } from '../../../components/grammar-shelf';
import { StudyCatalog } from '../../../components/study-catalog';

export const metadata: Metadata = { title: 'Sổ tay ngữ pháp' };

export default function GrammarCatalogPage() {
  return <StudyCatalog
    title="Sổ tay ngữ pháp"
    description="Chọn cấp độ để xem bài ngữ pháp và luyện dịch câu."
  >
    <GrammarShelf heading="h2" />
  </StudyCatalog>;
}
