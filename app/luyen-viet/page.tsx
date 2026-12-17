import type { Metadata } from 'next';
import { WritingCatalog } from '../../components/writing-catalog';

export const metadata: Metadata = {
  title: 'Luyện viết TOEIC — TomTOEIC',
  description: 'Luyện viết câu, email và bài luận TOEIC Writing theo đề mẫu kèm nhận xét chi tiết.',
};

export default function Page() {
  return <WritingCatalog />;
}
