import { SettingsLauncher } from '../../components/settings-modal';

import { UiPageTitle, UiText } from '../../components/ui-text';

export default function SettingsPage() {
  return (
    <div className="account-layout">
      <UiPageTitle id="settingsLabel" />
      <header className="page-intro">
        <h1><UiText id="settingsLabel" /></h1>
      </header>
      <SettingsLauncher />
    </div>
  );
}
