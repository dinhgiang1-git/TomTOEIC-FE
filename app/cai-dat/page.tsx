import type { Metadata } from 'next';
import { SettingsIcon } from '../../components/ui/page-icons';
import { SettingsLauncher } from '../../components/settings-modal';
import { PageContainer } from '../../components/ui/page-container';
import { UiPageTitle, UiText } from '../../components/ui-text';

export const metadata: Metadata = {
  title: 'Cài đặt — TomTOEIC',
  description:
    'Tùy chỉnh giao diện sáng/tối, phong cách hiển thị, giọng đọc và tùy chọn học tập trên TomTOEIC.',
};

export default function SettingsPage() {
  return (
    <PageContainer
      variant="wide"
      className="account-dot-paper account-sketch rounded-[22px] border-2 border-[var(--account-edge)] p-[clamp(1.25rem,4.8vw,4.5rem)] text-[var(--account-ink)] max-[600px]:rounded-[14px] max-[600px]:px-[0.9rem] max-[600px]:py-[1.2rem]"
    >
      <UiPageTitle id="settingsLabel" />
      <header className="mb-5 border-b-2 border-edge pb-[1.15rem]">
        <h1 className="flex items-center gap-2.5 m-0 mb-1.5 font-ui text-[clamp(1.75rem,3vw,2rem)] font-bold leading-[1.2] tracking-[-0.025em]">
          <SettingsIcon />
          <span className="min-w-0 [overflow-wrap:anywhere]">
            <UiText id="settingsLabel" />
          </span>
        </h1>
      </header>
      <SettingsLauncher />
    </PageContainer>
  );
}
