import type { Metadata } from 'next';
import { ThemeSettings } from '../../components/theme-provider';

export const metadata: Metadata = { title: 'Cài đặt' };

export default function SettingsPage() {
  return (
    <div className="account-layout">
      <header className="page-intro">
        <h1>Cài đặt</h1>
      </header>
      <ThemeSettings />
    </div>
  );
}
