import type { Metadata } from 'next';
import { VocabularySetsView } from '../../components/vocabulary-sets';

export const metadata: Metadata = {
  title: 'Sổ tay từ vựng — TomTOEIC',
  description:
    'Quản lý sổ tay từ vựng cá nhân, tra cứu bảng phiên âm IPA và ôn tập bộ từ vựng TOEIC.',
};

export default function NotebookPage() {
  return <VocabularySetsView />;
}
