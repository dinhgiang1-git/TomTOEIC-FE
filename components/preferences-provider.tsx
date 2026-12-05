'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { defaultPreferences, parsePreferences, translations, type Preferences } from '../lib/preferences';
import { interfaceText, type InterfaceKey, type InterfaceValues } from '../lib/interface-copy';

const key = 'tomtoeic/preferences';
const PreferencesContext = createContext<{
  preferences: Preferences; savePreferences: (patch: Partial<Preferences>) => void; storageError: boolean;
} | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState(defaultPreferences);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    try { setPreferences(parsePreferences(localStorage.getItem(key))); } catch { setStorageError(true); }
    setReady(true);
    const update = (event: StorageEvent) => {
      if (event.key === key || event.key === null) setPreferences(parsePreferences(event.newValue));
    };
    window.addEventListener('storage', update);
    return () => window.removeEventListener('storage', update);
  }, []);
  useEffect(() => {
    if (!ready) return;
    document.documentElement.lang = preferences.language;
    document.documentElement.dataset.uiStyle = preferences.appearance;
  }, [preferences, ready]);
  function savePreferences(patch: Partial<Preferences>) {
    const next = { ...preferences, ...patch };
    setPreferences(next);
    try { localStorage.setItem(key, JSON.stringify(next)); setStorageError(false); }
    catch { setStorageError(true); }
  }
  return <PreferencesContext.Provider value={{ preferences, savePreferences, storageError }}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const context = useContext(PreferencesContext);
  if (!context) throw new Error('PreferencesProvider is missing');
  const { language } = context.preferences;
  return { ...context, t: translations[language], ui: (key: InterfaceKey, values?: InterfaceValues) => interfaceText(language, key, values) };
}
