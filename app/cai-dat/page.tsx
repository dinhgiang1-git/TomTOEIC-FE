import type { Metadata } from 'next';
import { SettingsLauncher } from '../../components/settings-modal';

export const metadata: Metadata = { title: 'Cài đặt' };

export default function SettingsPage() {
  return (
    <div className="account-layout">
      <header className="page-intro">
        <h1>Cài đặt</h1>
      </header>
      <SettingsLauncher />
    </div>
  );
}
