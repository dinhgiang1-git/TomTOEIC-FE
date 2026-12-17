'use client';

import { ArrowLeftRight, BookOpen, ChevronDown, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../../lib/vocabulary-api';
import {
  lookupDictionary,
  translateDictionary,
  type DictionaryLookup,
  type DictionaryTranslation,
} from '../../lib/dictionary-api';
import {
  addRecent,
  allowedSelectionTerm,
  clampDictionaryPosition,
  dictionaryDirection,
  extractSelectionContext,
  recentDictionaryKey,
  recordDictionaryLookup,
  type SafeDictionarySelection,
} from '../../lib/dictionary-selection';
import type { SelectionLookup } from '../../lib/preferences';
import { usePreferences } from '../preferences-provider';
import { useProgress } from '../progress-provider';
import { SpeakButton } from '../speak-button';
import { Button } from '../ui/button';
import { DictionaryEntryCard } from './dictionary-entry-card';
import { DictionaryKeyword } from './dictionary-keyword';

type InlineMode = 'lookup' | 'translate';

export type SelectionLookupPopoverProps = {
  mode: SelectionLookup;
  disabled: boolean;
  onLookup?: (s: SafeDictionarySelection) => void;
  onTranslate?: (s: SafeDictionarySelection) => void;
};

export function SelectionLookupPopover({
  mode,
  disabled,
  onLookup,
  onTranslate,
}: SelectionLookupPopoverProps) {
  const { preferences } = usePreferences();
  const { user } = useProgress();
  const en = preferences.language === 'en';
  const owner = user?.id ?? 'guest';
  const t = (vi: string, english: string) => (en ? english : vi);

  const [selection, setSelection] = useState<SafeDictionarySelection | null>(null);
  const [panel, setPanel] = useState<InlineMode | null>(null);
  const [direction, setDirection] = useState<'en_to_vi' | 'vi_to_en'>('en_to_vi');
  const [lookupTerm, setLookupTerm] = useState('');

  const [lookupData, setLookupData] = useState<DictionaryLookup | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');

  const [translation, setTranslation] = useState<DictionaryTranslation | null>(null);
  const [fallbackLookup, setFallbackLookup] = useState<DictionaryLookup | null>(null);
  const [translating, setTranslating] = useState(false);
  const [translateError, setTranslateError] = useState('');

  const containerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<InlineMode | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const generationRef = useRef(0);

  panelRef.current = panel;

  const abortPending = useCallback(() => {
    generationRef.current++;
    requestRef.current?.abort();
    requestRef.current = null;
  }, []);

  const dismiss = useCallback(() => {
    abortPending();
    // SpeakButton stops its own audio on unmount. A delayed selection event
    // must not interrupt playback started elsewhere on the page.
    setSelection(null);
    setPanel(null);
    setLookupData(null);
    setLookupError('');
    setLookupLoading(false);
    setTranslation(null);
    setFallbackLookup(null);
    setTranslateError('');
    setTranslating(false);
  }, [abortPending]);

  const runLookup = useCallback(
    async (term: string, dir: 'en_to_vi' | 'vi_to_en') => {
      const trimmed = term.trim();
      setLookupTerm(trimmed);
      setLookupData(null);
      setLookupError('');
      setFallbackLookup(null);
      if (!trimmed || trimmed.length > 160) {
        setLookupLoading(false);
        return;
      }
      if (dir === 'vi_to_en' && trimmed.length < 2) {
        setLookupLoading(false);
        setLookupError(
          t(
            'Bôi đen ít nhất 2 ký tự để tra Việt → Anh.',
            'Select at least 2 characters for Vietnamese lookup.'
          )
        );
        return;
      }
      abortPending();
      const controller = new AbortController();
      requestRef.current = controller;
      const token = ++generationRef.current;
      setLookupLoading(true);
      try {
        const value = await lookupDictionary(trimmed, dir, Boolean(user), controller.signal);
        if (controller.signal.aborted || token !== generationRef.current) return;
        setLookupData(value);
        if (value.matches.length > 0) {
          recordDictionaryLookup(owner);
          try {
            const previous = JSON.parse(localStorage.getItem(recentDictionaryKey(owner)) ?? '[]');
            localStorage.setItem(
              recentDictionaryKey(owner),
              JSON.stringify(addRecent(previous, trimmed))
            );
          } catch {}
        }
      } catch {
        if (!controller.signal.aborted && token === generationRef.current) {
          setLookupError(t('Chưa tra được từ. Hãy thử lại.', 'Lookup unavailable. Please retry.'));
        }
      } finally {
        if (!controller.signal.aborted && token === generationRef.current) {
          setLookupLoading(false);
        }
      }
    },
    [abortPending, owner, user, en]
  );

  const runTranslate = useCallback(
    async (source: SafeDictionarySelection, dir: 'en_to_vi' | 'vi_to_en') => {
      const trimmed = source.term.trim();
      setTranslation(null);
      setFallbackLookup(null);
      setTranslateError('');
      if (!trimmed || trimmed.length > 500) {
        setTranslating(false);
        return;
      }
      abortPending();
      const controller = new AbortController();
      requestRef.current = controller;
      const token = ++generationRef.current;
      setTranslating(true);
      try {
        const value = await translateDictionary(
          trimmed,
          dir,
          source.context || undefined,
          Boolean(user),
          controller.signal
        );
        if (controller.signal.aborted || token !== generationRef.current) return;
        setTranslation(value);
        if (
          value.source === 'unavailable' &&
          trimmed.length <= 160 &&
          !(dir === 'vi_to_en' && trimmed.length < 2)
        ) {
          try {
            const dict = await lookupDictionary(trimmed, dir, Boolean(user), controller.signal);
            if (
              !controller.signal.aborted &&
              token === generationRef.current &&
              dict.matches.length > 0
            ) {
              setFallbackLookup(dict);
            }
          } catch {}
        }
      } catch (cause) {
        if (!controller.signal.aborted && token === generationRef.current) {
          setTranslateError(
            cause instanceof ApiError && cause.status === 429
              ? t(
                  'Đã chạm hạn mức dịch. Hãy thử lại sau.',
                  'Translation limit reached. Please retry later.'
                )
              : t(
                  'Chưa dịch được. Hãy thử lại sau.',
                  'Translation unavailable. Please retry later.'
                )
          );
        }
      } finally {
        if (!controller.signal.aborted && token === generationRef.current) {
          setTranslating(false);
        }
      }
    },
    [abortPending, user, en]
  );

  const openLookup = useCallback(
    (target: SafeDictionarySelection, forcedDir?: 'en_to_vi' | 'vi_to_en') => {
      const dir = forcedDir ?? target.direction ?? dictionaryDirection(target.term);
      setDirection(dir);
      setPanel('lookup');
      onLookup?.(target);
      void runLookup(target.term, dir);
    },
    [onLookup, runLookup]
  );

  const openTranslate = useCallback(
    (target: SafeDictionarySelection, forcedDir?: 'en_to_vi' | 'vi_to_en') => {
      const dir = forcedDir ?? target.direction ?? dictionaryDirection(target.term);
      setDirection(dir);
      setPanel('translate');
      onTranslate?.(target);
      void runTranslate(target, dir);
    },
    [onTranslate, runTranslate]
  );

  useEffect(() => {
    if (disabled || mode === 'off') {
      dismiss();
      return;
    }

    let timer: ReturnType<typeof setTimeout>;
    function isInsidePopover(target: EventTarget | null) {
      return target instanceof Element && Boolean(target.closest('[data-tomdict-popover]'));
    }

    function capture(event?: Event) {
      if (event && isInsidePopover(event.target)) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (document.querySelector('dialog[open],[data-utility-dock] [role="dialog"]')) {
          dismiss();
          return;
        }
        const s = extractSelectionContext(
          window.getSelection(),
          document.getElementById('noi-dung')
        );
        if (!s) {
          if (!panelRef.current) setSelection(null);
          return;
        }
        const dir = s.direction ?? dictionaryDirection(s.term);
        setSelection(s);
        setDirection(dir);
        setPanel(null);
        abortPending();
        if (mode === 'instant' && allowedSelectionTerm(s.term)) {
          setPanel('lookup');
          onLookup?.(s);
          void runLookup(s.term, dir);
        }
      }, 160);
    }

    function onScroll(event: Event) {
      if (isInsidePopover(event.target)) return;
      if (!panelRef.current) setSelection(null);
    }

    function onPointerDown(event: Event) {
      if (!isInsidePopover(event.target)) {
        if (panelRef.current) dismiss();
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && (panelRef.current || containerRef.current)) {
        event.preventDefault();
        dismiss();
      }
    }

    const onResize = () => dismiss();

    document.addEventListener('selectionchange', capture);
    document.addEventListener('mouseup', capture);
    document.addEventListener('touchend', capture);
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('selectionchange', capture);
      document.removeEventListener('mouseup', capture);
      document.removeEventListener('touchend', capture);
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [mode, disabled, dismiss, abortPending, onLookup, runLookup]);

  useEffect(() => () => abortPending(), [abortPending]);

  if (!selection || disabled) return null;

  const isCoarse = window.matchMedia('(pointer: coarse)').matches;
  const activeDirection = direction;
  const isViSource = activeDirection === 'vi_to_en';
  const dirLabel = isViSource ? 'VI → EN' : 'EN → VI';
  const isExpanded = panel !== null;

  const viewport = { width: window.innerWidth, height: window.innerHeight };
  const collapsedPoint = clampDictionaryPosition(
    selection.rect,
    viewport,
    260,
    isCoarse ? 56 : 48,
    isCoarse
  );
  const expandedWidth = Math.min(368, Math.max(0, viewport.width - 16));
  const expandedHeight = Math.min(360, Math.max(200, viewport.height - 24));
  const expandedLeft = Math.max(
    8,
    Math.min(
      (selection.rect.left + selection.rect.right - expandedWidth) / 2,
      viewport.width - expandedWidth - 8
    )
  );
  const expandedTop = Math.max(
    8,
    Math.min(collapsedPoint.top, viewport.height - expandedHeight - 8)
  );

  const style = isExpanded
    ? { left: expandedLeft, top: expandedTop, width: expandedWidth }
    : { left: collapsedPoint.left, top: collapsedPoint.top, maxWidth: collapsedPoint.width };

  function flipDirection() {
    if (!selection) return;
    const nextDir: 'en_to_vi' | 'vi_to_en' =
      activeDirection === 'en_to_vi' ? 'vi_to_en' : 'en_to_vi';
    setDirection(nextDir);
    if (panel === 'translate') {
      void runTranslate(selection, nextDir);
    } else if (panel === 'lookup') {
      void runLookup(lookupTerm || selection.term, nextDir);
    }
  }

  return (
    <div
      ref={containerRef}
      className={isExpanded ? 'dictionary-selection-pill is-open' : 'dictionary-selection-pill'}
      data-dict-ignore
      data-tomdict-popover=""
      style={style}
      role={isExpanded ? 'dialog' : 'group'}
      aria-label="TomDict"
    >
      <div className="dictionary-selection-bar">
        {selection.term.length <= 160 && (
          <button
            type="button"
            className={panel === 'lookup' ? 'is-active' : undefined}
            aria-expanded={panel === 'lookup'}
            onClick={() => openLookup(selection, activeDirection)}
          >
            <BookOpen size={14} aria-hidden="true" />
            <span>TomDict</span>
          </button>
        )}
        {!isViSource && (
          <SpeakButton
            text={selection.term}
            size="sm"
            iconOnly
            buttonClassName="dictionary-pill-speak"
          />
        )}
        <button
          type="button"
          className={panel === 'translate' ? 'is-active' : undefined}
          aria-expanded={panel === 'translate'}
          onClick={() => openTranslate(selection, activeDirection)}
        >
          <span>{dirLabel}</span>
          <ChevronDown
            size={13}
            aria-hidden="true"
            className={panel === 'translate' ? 'dictionary-caret is-open' : 'dictionary-caret'}
          />
        </button>
        {isExpanded && (
          <div className="dictionary-selection-tools">
            <button
              type="button"
              onClick={flipDirection}
              aria-label={t('Đổi chiều dịch', 'Switch direction')}
              title={t('Đổi chiều EN ⇄ VI', 'Switch EN ⇄ VI')}
            >
              <ArrowLeftRight size={13} aria-hidden="true" />
            </button>
            <button type="button" onClick={dismiss} aria-label={t('Đóng', 'Close')}>
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {isExpanded && (
        <div className="dictionary-inline-body">
          {panel === 'translate' ? (
            <div className="dictionary-inline-translate" role="status">
              <p className="dictionary-inline-source" lang={isViSource ? 'vi' : 'en'}>
                {selection.term}
              </p>
              {translating && <p className="dictionary-note">{t('Đang dịch…', 'Translating…')}</p>}
              {translateError && (
                <div className="dictionary-inline-error" role="alert">
                  <p>{translateError}</p>
                  <Button size="xs" onClick={() => void runTranslate(selection, activeDirection)}>
                    {t('Thử lại', 'Retry')}
                  </Button>
                </div>
              )}
              {translation && translation.source !== 'unavailable' && (
                <>
                  <div className="dictionary-inline-result-row">
                    <p className="dictionary-inline-result" lang={isViSource ? 'en' : 'vi'}>
                      {translation.translation}
                    </p>
                    {isViSource && translation.translation && (
                      <SpeakButton
                        text={translation.translation}
                        size="sm"
                        iconOnly
                        buttonClassName="dictionary-pill-speak"
                      />
                    )}
                  </div>
                  {translation.contextNote && (
                    <p className="dictionary-note">{translation.contextNote}</p>
                  )}
                  <small className="dictionary-inline-source-tag">
                    {translation.source === 'cache'
                      ? t('Bản dịch đã lưu', 'Cached translation')
                      : translation.source === 'ai'
                        ? t('Dịch ngữ cảnh AI', 'AI contextual translation')
                        : t('Từ điển TomTOEIC', 'TomTOEIC dictionary')}
                  </small>
                </>
              )}
              {translation && translation.source === 'unavailable' && (
                <>
                  {fallbackLookup && fallbackLookup.matches.length > 0 ? (
                    <div className="dictionary-inline-entries">
                      {fallbackLookup.matches.slice(0, 3).map(entry => (
                        <DictionaryEntryCard
                          key={owner + ':fb:' + entry.source + ':' + entry.id}
                          entry={entry}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="dictionary-note">
                      {t(
                        'Chưa có bản dịch câu cho đoạn này.',
                        'No sentence translation is available for this selection.'
                      )}{' '}
                      {translation.reason === 'quota'
                        ? t('Đã chạm hạn mức dịch.', 'Translation limit reached.')
                        : translation.reason === 'disabled'
                          ? t('Dịch AI chưa bật.', 'AI translation is off.')
                          : ''}
                    </p>
                  )}
                </>
              )}
              {translation &&
                translation.keywords.length > 0 &&
                !fallbackLookup?.matches.length && (
                  <div className="dictionary-keywords">
                    {translation.keywords.map((k, i) => (
                      <DictionaryKeyword
                        en={en}
                        key={owner + ':inline:' + i + ':' + k.term + ':' + (k.wordId ?? 'dict')}
                        keyword={k}
                        onLookup={() => {
                          setPanel('lookup');
                          setDirection('en_to_vi');
                          void runLookup(k.term, 'en_to_vi');
                        }}
                      />
                    ))}
                  </div>
                )}
            </div>
          ) : (
            <div className="dictionary-inline-lookup" role="status">
              {lookupLoading && (
                <p className="dictionary-note">{t('Đang tra từ…', 'Looking up…')}</p>
              )}
              {lookupError && (
                <div className="dictionary-inline-error" role="alert">
                  <p>{lookupError}</p>
                  <Button
                    size="xs"
                    onClick={() => void runLookup(lookupTerm || selection.term, activeDirection)}
                  >
                    {t('Thử lại', 'Retry')}
                  </Button>
                </div>
              )}
              {lookupData?.lemma &&
                lookupData.lemma.toLowerCase() !== (lookupTerm || selection.term).toLowerCase() && (
                  <p className="dictionary-note">
                    {t('Mục từ gốc: ', 'Headword: ')}
                    <strong>{lookupData.lemma}</strong>
                  </p>
                )}
              {lookupData && lookupData.matches.length > 0 && (
                <div className="dictionary-inline-entries">
                  {lookupData.matches.slice(0, 3).map(entry => (
                    <DictionaryEntryCard
                      key={owner + ':inline:' + entry.source + ':' + entry.id}
                      entry={entry}
                    />
                  ))}
                </div>
              )}
              {lookupData && lookupData.matches.length === 0 && !lookupLoading && (
                <div className="dictionary-inline-empty">
                  <p className="dictionary-note">
                    {t(
                      'Chưa có mục từ khớp trực tiếp trong từ điển.',
                      'No direct dictionary entry matched.'
                    )}
                  </p>
                  <Button
                    size="xs"
                    variant="primary"
                    onClick={() => openTranslate(selection, activeDirection)}
                  >
                    {t(`Dịch nhanh (${dirLabel})`, `Translate (${dirLabel})`)}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
