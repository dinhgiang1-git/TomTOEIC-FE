import type { Metadata } from 'next';
import '@fontsource/lora/latin-700.css';
import { ProgressProvider } from '../components/progress-provider';
import { AppShell } from '../components/app-shell';
import { SiteFooter } from '../components/site-footer';
import { ThemeProvider } from '../components/theme-provider';
import { AuthModalProvider } from '../components/auth-modal';
import { PreferencesProvider } from '../components/preferences-provider';
import { SettingsModalProvider } from '../components/settings-modal';
import { DevToolsGuard } from '../components/devtools-guard';
import './globals.css';

export const metadata: Metadata = {
  title: 'TomTOEIC — Học Tiếng Anh Cùng Tom & Jerry',
  description:
    'Học từ vựng tiếng Anh theo chủ đề, luyện trắc nghiệm và xem lời giải tiếng Việt. Dành cho người mới luyện TOEIC.',
  icons: { icon: { url: '/brand/tom-toeic-icon-stylized.png', type: 'image/png', sizes: '64x64' } },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" className="dark" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var theme=localStorage.getItem('tomtoeic/theme');document.documentElement.classList.toggle('dark',theme!=='light'&&(theme!=='system'||window.matchMedia('(prefers-color-scheme: dark)').matches));var rawPrefs=localStorage.getItem('tomtoeic/preferences');var prefs=rawPrefs?JSON.parse(rawPrefs):null;document.documentElement.dataset.uiStyle=prefs&&prefs.appearance==='sketch'?'sketch':'neo';}catch{}})();`,
          }}
        />
      </head>
      <body>
        <ThemeProvider>
          <PreferencesProvider>
            <ProgressProvider>
              <AuthModalProvider>
                <SettingsModalProvider>
                  <DevToolsGuard>
                    <AppShell footer={<SiteFooter />}>{children}</AppShell>
                  </DevToolsGuard>
                </SettingsModalProvider>
              </AuthModalProvider>
            </ProgressProvider>
          </PreferencesProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
