'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Card } from './ui/card';
import { Field } from './ui/field';

const themeKey = 'so-tay-anh-ngu/theme';
type Theme = 'system' | 'light' | 'dark';

const ThemeContext = createContext<{
  theme: Theme;
  saveTheme: (theme: Theme) => void;
  themeStorageError: boolean;
  isDark: boolean;
} | null>(null);

function parseTheme(value: string | null): Theme {
  return value === 'light' || value === 'dark' ? value : 'system';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>('system');
  const [themeStorageError, setThemeStorageError] = useState(false);
  const [isDark, setIsDark] = useState(false);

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
      const dark = theme === 'dark' || (theme === 'system' && system.matches);
      document.documentElement.classList.toggle('dark', dark);
      setIsDark(dark);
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

  return <ThemeContext.Provider value={{ theme, saveTheme, themeStorageError, isDark }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('ThemeProvider is missing');
  return context;
}

export function ThemeSettings() {
  const settings = useContext(ThemeContext);
  if (!settings) throw new Error('ThemeSettings requires ThemeProvider');

  return (
    <Card as="section" padding="lg" className="grid gap-[0.85rem]" aria-label="Tùy chọn giao diện">
      <Field label="Giao diện">
        <select
          value={settings.theme}
          onChange={event => settings.saveTheme(parseTheme(event.target.value))}
          className="min-h-11 w-full rounded-control border-2 border-edge bg-surface px-[0.65rem] py-[0.45rem]"
        >
          <option value="system">Theo hệ thống</option>
          <option value="light">Sáng</option>
          <option value="dark">Tối</option>
        </select>
      </Field>
      {settings.themeStorageError && (
        <p className="m-0 rounded-control border border-danger bg-danger/10 px-[0.85rem] py-[0.7rem] text-danger" role="status">
          Trình duyệt đang chặn lưu tùy chọn. Giao diện đã chọn áp dụng cho tab này.
        </p>
      )}
    </Card>
  );
}
