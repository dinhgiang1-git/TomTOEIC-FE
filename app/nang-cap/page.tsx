import type { Metadata } from 'next';
import { UpgradePlans } from '../../components/upgrade-plans';

export const metadata: Metadata = {
  title: 'Gói Hội viên — TomTOEIC',
  description: 'Mở trọn kho đề TOEIC 200 câu và Trợ lý AI cùng gói Hội viên TomTOEIC.',
};

export default function UpgradePage() {
  return <UpgradePlans />;
}
