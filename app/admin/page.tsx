import type { Metadata } from 'next';
import { AdminDashboard } from '../../components/admin-dashboard';

import { UiPageTitle } from '../../components/ui-text';

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AdminPage() {
  return <><UiPageTitle id="adminDashboard" /><AdminDashboard /></>;
}
