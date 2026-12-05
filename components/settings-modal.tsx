'use client';

import { Check, Languages, LayoutPanelTop, Mars, Moon, Palette, Pencil, Sun, Venus, X } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { languages } from '../lib/preferences';
import { usePreferences } from './preferences-provider';
import { useTheme } from './theme-provider';

const SettingsModalContext = createContext<(() => void) | null>(null);

function Flag({ country }: { country: string }) {
  return <svg className="settings-flag" viewBox="0 0 30 20" aria-hidden="true">
    {country === 'VN' && <><path fill="#da251d" d="M0 0h30v20H0z"/><path fill="#ffdc35" d="m15 3 1.6 4.9h5.1l-4.1 3 1.6 4.9-4.2-3-4.2 3 1.6-4.9-4.1-3h5.1z"/></>}
    {country === 'US' && <><path fill="#fff" d="M0 0h30v20H0z"/>{Array.from({length:7},(_,i)=><path key={i} fill="#b22234" d={`M0 ${i*3.08}h30v1.54H0z`}/>)}<path fill="#3c3b6e" d="M0 0h13v11H0z"/>{Array.from({length:12},(_,i)=><circle key={i} cx={2+(i%4)*3} cy={2+Math.floor(i/4)*3.4} r=".6" fill="#fff"/>)}</>}
  </svg>;
}

function Choice({ group, value, selected, onChange, children, compact = false }: {
  group: string; value: string; selected: boolean; onChange: () => void; children: ReactNode; compact?: boolean;
}) {
  return <label className={`settings-choice auth-press${compact ? ' settings-choice-compact' : ''}`}>
    <input className="sr-only" type="radio" name={group} value={value} checked={selected} onChange={onChange} onClick={() => { if (selected) onChange(); }} />
    {children}
    <Check className="settings-choice-check" size={15} aria-hidden="true" />
  </label>;
}

function SettingsContent() {
  const { preferences, savePreferences, storageError, t } = usePreferences();
  const { theme, saveTheme, isDark, themeStorageError } = useTheme();
  const id = useId();
  return <>
    <header className="settings-heading">
      <h2 id="settings-modal-title"><Palette size={24} aria-hidden="true" />{t.settings}</h2>
      <p id="settings-modal-description">{t.settingsIntro}</p>
    </header>
    <fieldset className="settings-group">
      <legend><Languages size={18} aria-hidden="true" />{t.language}</legend>
      <div className="settings-grid">
        {languages.map(language => <Choice key={language.value} compact group={`${id}-language`} value={language.value} selected={preferences.language === language.value} onChange={() => savePreferences({ language: language.value })}>
          <Flag country={language.flag} /><span lang={language.value}>{language.name}</span>
        </Choice>)}
      </div>
      <p className="settings-note">{t.languageNote}</p>
    </fieldset>
    <fieldset className="settings-group">
      <legend>{t.voice}</legend>
      <div className="settings-grid">
        <Choice group={`${id}-voice`} value="male" selected={preferences.voice === 'male'} onChange={() => savePreferences({ voice: 'male' })}><Mars size={25} aria-hidden="true"/><span>{t.male}</span></Choice>
        <Choice group={`${id}-voice`} value="female" selected={preferences.voice === 'female'} onChange={() => savePreferences({ voice: 'female' })}><Venus size={25} aria-hidden="true"/><span>{t.female}</span></Choice>
      </div>
      <p className="settings-note">{t.voiceNote}</p>
    </fieldset>
    <fieldset className="settings-group">
      <legend>{t.mode}</legend>
      <div className="settings-grid">
        <Choice group={`${id}-mode`} value="light" selected={!isDark} onChange={() => saveTheme('light')}><Sun size={25} aria-hidden="true"/><span>{t.light}</span></Choice>
        <Choice group={`${id}-mode`} value="dark" selected={isDark} onChange={() => saveTheme('dark')}><Moon size={25} aria-hidden="true"/><span>{t.dark}</span></Choice>
      </div>
      <button type="button" className="settings-system auth-press" aria-pressed={theme === 'system'} onClick={() => saveTheme('system')}>{theme === 'system' && <Check size={14} aria-hidden="true"/>}{t.system}</button>
    </fieldset>
    <fieldset className="settings-group">
      <legend>{t.appearance}</legend>
      <div className="settings-grid">
        <Choice group={`${id}-appearance`} value="neo" selected={preferences.appearance === 'neo'} onChange={() => savePreferences({ appearance: 'neo' })}><LayoutPanelTop size={25} aria-hidden="true"/><span>{t.neo}</span></Choice>
        <Choice group={`${id}-appearance`} value="sketch" selected={preferences.appearance === 'sketch'} onChange={() => savePreferences({ appearance: 'sketch' })}><Pencil size={25} aria-hidden="true"/><span>{t.sketch}</span></Choice>
      </div>
      <p className="settings-note">{t.styleNote}</p>
    </fieldset>
    <p className="settings-saved" role="status">{storageError || themeStorageError ? t.storageError : t.saved}</p>
  </>;
}

export function SettingsModalProvider({ children }: { children: ReactNode }) {
  const { t } = usePreferences();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const show = useCallback(() => setOpen(true), []);
  const close = useCallback(() => setOpen(false), []);
  useEffect(() => {
    if (!open) { dialog.current?.close(); return; }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (!dialog.current?.open) dialog.current?.showModal();
    return () => { document.body.style.overflow = previousOverflow; };
  }, [open]);
  return <SettingsModalContext.Provider value={show}>
    {children}
    <dialog ref={dialog} className="auth-modal settings-modal" aria-labelledby="settings-modal-title" aria-describedby="settings-modal-description"
      onCancel={close} onClose={close} onClick={event => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
      }}>
      {open && <><button className="auth-close auth-press" type="button" aria-label={t.closeSettings} onClick={close}><X size={23} aria-hidden="true"/></button><SettingsContent /></>}
    </dialog>
  </SettingsModalContext.Provider>;
}

export function useSettingsModal() {
  const open = useContext(SettingsModalContext);
  if (!open) throw new Error('SettingsModalProvider is missing');
  return open;
}

export function SettingsLauncher() {
  const open = useSettingsModal();
  const { t } = usePreferences();
  return <section className="empty-state account-panel"><h2>{t.settings}</h2><p>{t.settingsIntro}</p><button type="button" className="button nav-account" onClick={open}><Palette size={19} aria-hidden="true"/>{t.openSettings}</button></section>;
}
