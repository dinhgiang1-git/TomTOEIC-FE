'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Card } from './ui/card';
import { DropdownSelect } from './ui/dropdown-select';
import { Field } from './ui/field';

// Start the dark-default rollout with a fresh preference; subsequent choices persist.
const themeKey = 'tomtoeic/theme';
type Theme = 'system' | 'light' | 'dark';

const ThemeContext = createContext<{
  theme: Theme;
  saveTheme: (theme: Theme) => void;
  themeStorageError: boolean;
  isDark: boolean;
} | null>(null);

function parseTheme(value: string | null): Theme {
  return value === 'light' || value === 'system' ? value : 'dark';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>('dark');
  const [themeStorageError, setThemeStorageError] = useState(false);
  const [isDark, setIsDark] = useState(true);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      setTheme(parseTheme(localStorage.getItem(themeKey)));
    } catch {
      // Keep the default dark theme when storage is blocked.
    }
    setReady(true);
    function onStorage(event: StorageEvent) {
      if (event.key === themeKey || event.key === null) setTheme(parseTheme(event.newValue));
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    function applyTheme() {
      const dark = theme === 'dark' || (theme === 'system' && system.matches);
      document.documentElement.classList.toggle('dark', dark);
      setIsDark(dark);
    }
    applyTheme();
    system.addEventListener('change', applyTheme);
    return () => system.removeEventListener('change', applyTheme);
  }, [theme, ready]);

  const saveTheme = useCallback((choice: Theme) => {
    setTheme(choice);
    try {
      localStorage.setItem(themeKey, choice);
      setThemeStorageError(false);
    } catch {
      setThemeStorageError(true);
    }
  }, []);

  const value = useMemo(
    () => ({ theme, saveTheme, themeStorageError, isDark }),
    [theme, saveTheme, themeStorageError, isDark]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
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
        <DropdownSelect
          value={settings.theme}
          ariaLabel="Giao diện"
          onChange={next => settings.saveTheme(parseTheme(next))}
          options={[
            { value: 'system', label: 'Theo hệ thống' },
            { value: 'light', label: 'Sáng' },
            { value: 'dark', label: 'Tối' },
          ]}
        />
      </Field>
      {settings.themeStorageError && (
        <p
          className="m-0 rounded-control border border-danger bg-danger/10 px-[0.85rem] py-[0.7rem] text-danger"
          role="status"
        >
          Trình duyệt đang chặn lưu tùy chọn. Giao diện đã chọn áp dụng cho tab này.
        </p>
      )}
    </Card>
  );
}
