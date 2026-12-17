'use client';

import { SettingsIcon } from './ui/page-icons';
import { Check, Languages, Mars, Moon, Palette, Sun, Venus } from 'lucide-react';
import { createContext, useCallback, useContext, useId, useState, type ReactNode } from 'react';
import { languages, type SoundProfile, type SoundVolume } from '../lib/preferences';
import { playStudySound } from '../lib/study-audio';
import { cx } from '../lib/ui-variants';
import { usePreferences } from './preferences-provider';
import { useTheme } from './theme-provider';
import { Button } from './ui/button';
import { Dialog } from './ui/dialog';
import { DropdownSelect } from './ui/dropdown-select';
import { EmptyState } from './ui/empty-state';

const SettingsModalContext = createContext<(() => void) | null>(null);

function Flag({ country }: { country: string }) {
  return (
    <svg
      className="h-[17px] w-[25px] flex-none rounded-[1px]"
      viewBox="0 0 30 20"
      aria-hidden="true"
    >
      {country === 'VN' && (
        <>
          <path fill="#da251d" d="M0 0h30v20H0z" />
          <path
            fill="#ffdc35"
            d="m15 3 1.6 4.9h5.1l-4.1 3 1.6 4.9-4.2-3-4.2 3 1.6-4.9-4.1-3h5.1z"
          />
        </>
      )}
      {country === 'US' && (
        <>
          <path fill="#fff" d="M0 0h30v20H0z" />
          {Array.from({ length: 7 }, (_, i) => (
            <path key={i} fill="#b22234" d={`M0 ${i * 3.08}h30v1.54H0z`} />
          ))}
          <path fill="#3c3b6e" d="M0 0h13v11H0z" />
          {Array.from({ length: 12 }, (_, i) => (
            <circle
              key={i}
              cx={2 + (i % 4) * 3}
              cy={2 + Math.floor(i / 4) * 3.4}
              r=".6"
              fill="#fff"
            />
          ))}
        </>
      )}
    </svg>
  );
}

function Choice({
  group,
  value,
  selected,
  onChange,
  children,
  compact = false,
}: {
  group: string;
  value: string;
  selected: boolean;
  onChange: () => void;
  children: ReactNode;
  compact?: boolean;
}) {
  return (
    <label
      className={cx(
        'press-effect sketch-surface flex min-w-0 cursor-pointer items-center justify-center rounded-control border-2 border-edge bg-surface font-bold text-ink shadow-[2px_2px_0_var(--nh-shadow-color)] has-[input:checked]:bg-action has-[input:checked]:text-action-ink has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-focus has-[input:focus-visible]:outline-offset-[3px]',
        compact
          ? 'min-h-12 flex-row justify-start gap-[0.7rem] px-3 py-[0.65rem] text-left'
          : 'min-h-[4.75rem] flex-col gap-1 px-[0.6rem] py-[0.55rem] text-center'
      )}
    >
      <input
        className="sr-only"
        type="radio"
        name={group}
        value={value}
        checked={selected}
        onChange={onChange}
        onClick={() => {
          if (selected) onChange();
        }}
      />
      {children}
      <Check
        className={cx(
          'invisible flex-none [[checked]~&]:visible',
          compact && 'ml-auto',
          selected && '!visible'
        )}
        size={15}
        aria-hidden="true"
      />
    </label>
  );
}

function SettingsContent() {
  const { preferences, savePreferences, storageError, t } = usePreferences();
  const { theme, saveTheme, isDark, themeStorageError } = useTheme();
  const id = useId();
  return (
    <>
      <header>
        <h2
          id="settings-modal-title"
          className="m-0 flex items-center gap-[0.65rem] pr-[1.6rem] text-2xl font-bold leading-[1.2]"
        >
          <SettingsIcon />
          {t.settings}
        </h2>
        <p id="settings-modal-description" className="mt-[0.6rem] mb-5 text-ink-muted">
          {t.settingsIntro}
        </p>
      </header>
      <fieldset className="m-0 mb-4 min-w-0 border-0 p-0">
        <legend className="mb-[0.65rem] flex items-center gap-[0.45rem] p-0 text-[1.05rem] font-bold">
          <Languages size={18} aria-hidden="true" />
          {t.language}
        </legend>
        <div className="grid grid-cols-2 gap-[0.65rem]">
          {languages.map(language => (
            <Choice
              key={language.value}
              compact
              group={`${id}-language`}
              value={language.value}
              selected={preferences.language === language.value}
              onChange={() => savePreferences({ language: language.value })}
            >
              <Flag country={language.flag} />
              <span lang={language.value}>{language.name}</span>
            </Choice>
          ))}
        </div>
        <p className="mt-[0.6rem] mb-0 text-caption italic leading-[1.5] text-ink-muted">
          {t.languageNote}
        </p>
      </fieldset>
      <fieldset className="m-0 mb-4 min-w-0 border-0 p-0">
        <legend className="mb-[0.65rem] flex items-center gap-[0.45rem] p-0 text-[1.05rem] font-bold">
          {t.voice}
        </legend>
        <div className="grid grid-cols-2 gap-[0.65rem]">
          <Choice
            group={`${id}-voice`}
            value="male"
            selected={preferences.voice === 'male'}
            onChange={() => savePreferences({ voice: 'male' })}
          >
            <Mars size={25} aria-hidden="true" />
            <span>{t.male}</span>
          </Choice>
          <Choice
            group={`${id}-voice`}
            value="female"
            selected={preferences.voice === 'female'}
            onChange={() => savePreferences({ voice: 'female' })}
          >
            <Venus size={25} aria-hidden="true" />
            <span>{t.female}</span>
          </Choice>
        </div>
        <p className="mt-[0.6rem] mb-0 text-caption italic leading-[1.5] text-ink-muted">
          {t.voiceNote}
        </p>
      </fieldset>
      <fieldset className="m-0 mb-4 min-w-0 border-0 p-0">
        <legend className="mb-[0.65rem] flex items-center gap-[0.45rem] p-0 text-[1.05rem] font-bold">
          <span className="tom-speaker" aria-hidden="true" />
          {t.soundEffects}
        </legend>
        <div className="grid grid-cols-2 gap-[0.65rem]">
          <Choice
            compact
            group={`${id}-sfx`}
            value="on"
            selected={preferences.soundEffects}
            onChange={() => savePreferences({ soundEffects: true })}
          >
            {t.soundOn}
          </Choice>
          <Choice
            compact
            group={`${id}-sfx`}
            value="off"
            selected={!preferences.soundEffects}
            onChange={() => savePreferences({ soundEffects: false })}
          >
            {t.soundOff}
          </Choice>
        </div>
        {preferences.soundEffects && (
          <div className="mt-3 grid gap-2.5 rounded-control border border-line bg-surface-muted p-3">
            <div>
              <span className="mb-1.5 block text-caption font-bold text-ink">{t.soundProfile}</span>
              <div
                className="grid grid-cols-3 gap-1.5"
                role="radiogroup"
                aria-label={t.soundProfile}
              >
                {(
                  [
                    { value: 'warm', label: t.soundWarm },
                    { value: 'crisp', label: t.soundCrisp },
                    { value: 'soft', label: t.soundSoft },
                  ] as { value: SoundProfile; label: string }[]
                ).map(item => {
                  const active = preferences.soundProfile === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        savePreferences({ soundProfile: item.value });
                        void playStudySound('correct', 1, {
                          profile: item.value,
                          volume: preferences.soundVolume,
                        });
                      }}
                      className={cx(
                        'press-effect min-h-9 rounded-control border-2 border-edge px-2 py-1 text-caption font-bold transition-colors',
                        active ? 'bg-action text-action-ink' : 'bg-surface text-ink'
                      )}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <span className="mb-1.5 block text-caption font-bold text-ink">{t.soundVolume}</span>
              <div
                className="grid grid-cols-3 gap-1.5"
                role="radiogroup"
                aria-label={t.soundVolume}
              >
                {(
                  [
                    { value: 'low', label: t.volumeLow },
                    { value: 'medium', label: t.volumeMedium },
                    { value: 'high', label: t.volumeHigh },
                  ] as { value: SoundVolume; label: string }[]
                ).map(item => {
                  const active = preferences.soundVolume === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        savePreferences({ soundVolume: item.value });
                        void playStudySound('correct', 1, {
                          profile: preferences.soundProfile,
                          volume: item.value,
                        });
                      }}
                      className={cx(
                        'press-effect min-h-9 rounded-control border-2 border-edge px-2 py-1 text-caption font-bold transition-colors',
                        active ? 'bg-action text-action-ink' : 'bg-surface text-ink'
                      )}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="mr-1 text-caption font-semibold text-ink-muted">
                {t.soundPreview}:
              </span>
              <button
                type="button"
                onClick={() =>
                  void playStudySound('correct', 1, {
                    profile: preferences.soundProfile,
                    volume: preferences.soundVolume,
                  })
                }
                className="press-effect inline-flex min-h-8 items-center gap-1 rounded-full border border-edge/40 bg-surface px-2.5 py-0.5 text-caption font-bold text-ink"
              >
                <span className="tom-speaker tom-speaker-small" aria-hidden="true" />
                {t.previewCorrect}
              </button>
              <button
                type="button"
                onClick={() =>
                  void playStudySound('correct', 5, {
                    profile: preferences.soundProfile,
                    volume: preferences.soundVolume,
                  })
                }
                className="press-effect inline-flex min-h-8 items-center gap-1 rounded-full border border-edge/40 bg-surface px-2.5 py-0.5 text-caption font-bold text-ink"
              >
                <span className="tom-speaker tom-speaker-small" aria-hidden="true" />
                {t.previewCombo}
              </button>
              <button
                type="button"
                onClick={() =>
                  void playStudySound('incorrect', 1, {
                    profile: preferences.soundProfile,
                    volume: preferences.soundVolume,
                  })
                }
                className="press-effect inline-flex min-h-8 items-center gap-1 rounded-full border border-edge/40 bg-surface px-2.5 py-0.5 text-caption font-bold text-ink"
              >
                <span className="tom-speaker tom-speaker-small" aria-hidden="true" />
                {t.previewIncorrect}
              </button>
            </div>
          </div>
        )}
        <p className="mt-[0.6rem] mb-0 text-caption italic leading-[1.5] text-ink-muted">
          {t.soundEffectsNote}
        </p>
      </fieldset>
      <fieldset className="m-0 mb-4 min-w-0 border-0 p-0">
        <legend className="mb-[0.65rem] flex items-center gap-[0.45rem] p-0 text-[1.05rem] font-bold">
          {t.mode}
        </legend>
        <div className="grid grid-cols-2 gap-[0.65rem]">
          <Choice
            group={`${id}-mode`}
            value="light"
            selected={!isDark}
            onChange={() => saveTheme('light')}
          >
            <Sun size={25} aria-hidden="true" />
            <span>{t.light}</span>
          </Choice>
          <Choice
            group={`${id}-mode`}
            value="dark"
            selected={isDark}
            onChange={() => saveTheme('dark')}
          >
            <Moon size={25} aria-hidden="true" />
            <span>{t.dark}</span>
          </Choice>
        </div>
        <button
          type="button"
          className="press-effect mt-[0.6rem] inline-flex items-center gap-[0.3rem] border-0 bg-transparent p-0 font-inherit text-caption text-ink-muted underline underline-offset-[0.2em]"
          aria-pressed={theme === 'system'}
          onClick={() => saveTheme('system')}
        >
          {theme === 'system' && <Check size={14} aria-hidden="true" />}
          {t.system}
        </button>
      </fieldset>

      <fieldset className="my-4 border-0 p-0">
        <legend className="mb-2 p-0 text-[1.05rem] font-bold">TomDict</legend>
        <div className="grid gap-2 text-sm">
          <span>
            {preferences.language === 'en' ? 'Text-selection lookup' : 'Tra từ khi bôi đen'}
          </span>
          <DropdownSelect
            ariaLabel={
              preferences.language === 'en' ? 'Text-selection lookup' : 'Tra từ khi bôi đen'
            }
            value={preferences.selectionLookup}
            onChange={next =>
              savePreferences({ selectionLookup: next as 'pill' | 'instant' | 'off' })
            }
            options={[
              {
                value: 'pill',
                label:
                  preferences.language === 'en'
                    ? 'Show action pill (default)'
                    : 'Hiện nút Tra từ (mặc định)',
              },
              {
                value: 'instant',
                label: preferences.language === 'en' ? 'Instant lookup' : 'Tra ngay',
              },
              { value: 'off', label: preferences.language === 'en' ? 'Off' : 'Tắt' },
            ]}
          />
        </div>
      </fieldset>
      <p
        className="m-0 border-t border-line pt-[0.7rem] text-center text-caption text-ink-muted"
        role="status"
      >
        {storageError || themeStorageError ? t.storageError : t.saved}
      </p>
    </>
  );
}

export function SettingsModalProvider({ children }: { children: ReactNode }) {
  const { t } = usePreferences();
  const [open, setOpen] = useState(false);
  const show = useCallback(() => setOpen(true), []);
  const close = useCallback(() => setOpen(false), []);

  return (
    <SettingsModalContext.Provider value={show}>
      {children}
      <Dialog
        open={open}
        onClose={close}
        size="settings"
        tone="surface"
        closeLabel={t.closeSettings}
        ariaLabelledBy="settings-modal-title"
        ariaDescribedBy="settings-modal-description"
        className="notebook-scroll px-[1.2rem] pt-5 pb-4 text-ui leading-[1.45] max-[480px]:px-4 max-[480px]:py-[1.2rem]"
      >
        <SettingsContent />
      </Dialog>
    </SettingsModalContext.Provider>
  );
}

export function useSettingsModal() {
  const open = useContext(SettingsModalContext);
  if (!open) throw new Error('SettingsModalProvider is missing');
  return open;
}

export function SettingsLauncher() {
  const open = useSettingsModal();
  const { t } = usePreferences();
  return (
    <EmptyState
      title={t.settings}
      description={t.settingsIntro}
      action={
        <Button variant="dark" onClick={open}>
          <Palette size={19} aria-hidden="true" />
          {t.openSettings}
        </Button>
      }
    />
  );
}
