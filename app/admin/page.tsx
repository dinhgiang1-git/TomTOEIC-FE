import type { Metadata } from 'next';
import { AdminDashboard } from '../../components/admin-dashboard';

import { UiPageTitle } from '../../components/ui-text';

export const metadata: Metadata = {
  title: 'Quản trị hệ thống — TomTOEIC',
  description: 'Bảng điều khiển quản trị nội dung, người dùng và thanh toán TomTOEIC.',
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return (
    <>
      <UiPageTitle id="adminDashboard" />
      <AdminDashboard />
    </>
  );
}
