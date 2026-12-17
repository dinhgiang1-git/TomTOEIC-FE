import type { Metadata } from 'next';
import { PronunciationChart } from '../../../components/pronunciation-chart';

export const metadata: Metadata = {
  title: 'Bảng phiên âm IPA — TomTOEIC',
  description:
    'Luyện phát âm chuẩn 44 âm IPA tiếng Anh với ví dụ minh họa và âm thanh mẫu trên TomTOEIC.',
};

export default function PronunciationPage() {
  return <PronunciationChart />;
}
