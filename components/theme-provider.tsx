'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

const themeKey = 'so-tay-anh-ngu/theme';
type Theme = 'system' | 'light' | 'dark';

const ThemeContext = createContext<{
  theme: Theme;
  saveTheme: (theme: Theme) => void;
  themeStorageError: boolean;
} | null>(null);

function parseTheme(value: string | null): Theme {
  return value === 'light' || value === 'dark' ? value : 'system';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>('system');
  const [themeStorageError, setThemeStorageError] = useState(false);

  useEffect(() => {
    try {
      setTheme(parseTheme(localStorage.getItem(themeKey)));
    } catch {
      // The system preference still applies when storage is blocked.
    }
    function onStorage(event: StorageEvent) {
      if (event.key === themeKey || event.key === null) setTheme(parseTheme(event.newValue));
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    function applyTheme() {
      document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && system.matches));
    }
    applyTheme();
    system.addEventListener('change', applyTheme);
    return () => system.removeEventListener('change', applyTheme);
  }, [theme]);

  function saveTheme(choice: Theme) {
    setTheme(choice);
    try {
      if (choice === 'system') localStorage.removeItem(themeKey);
      else localStorage.setItem(themeKey, choice);
      setThemeStorageError(false);
    } catch {
      setThemeStorageError(true);
    }
  }

  return <ThemeContext.Provider value={{ theme, saveTheme, themeStorageError }}>{children}</ThemeContext.Provider>;
}

export function ThemeSettings() {
  const settings = useContext(ThemeContext);
  if (!settings) throw new Error('ThemeSettings requires ThemeProvider');

  return (
    <section className="study-panel study-stack" aria-label="Tùy chọn giao diện">
      <label className="study-field">
        <span>Giao diện</span>
        <select value={settings.theme} onChange={event => settings.saveTheme(parseTheme(event.target.value))}>
          <option value="system">Theo hệ thống</option>
          <option value="light">Sáng</option>
          <option value="dark">Tối</option>
        </select>
      </label>
      {settings.themeStorageError && <p className="notice" role="status">Trình duyệt đang chặn lưu tùy chọn. Giao diện đã chọn áp dụng cho tab này.</p>}
    </section>
  );
}
