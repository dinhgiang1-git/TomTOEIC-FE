import type { Metadata } from 'next';
import { UpgradePlans } from '../../components/upgrade-plans';

export const metadata: Metadata = {
  title: 'Nâng cấp gói Pro & AI — TomTOEIC',
  description:
    'Mở khóa toàn bộ bộ đề, lộ trình nâng cao và lượt chấm AI cho Speaking, Writing và TomWork trên TomTOEIC.',
};

export default function UpgradePage() {
  return <UpgradePlans />;
}
