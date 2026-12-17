'use client';
import { useEffect, useRef, useState } from 'react';
import { X, Maximize2 } from 'lucide-react';
import { ApiError } from '../../lib/vocabulary-api';
import {
  lookupDictionary,
  translateDictionary,
  type DictionaryLookup,
  type DictionaryTranslation,
} from '../../lib/dictionary-api';
import {
  dictionaryDirection,
  recordDictionaryLookup,
  addRecent,
  normalizeRecent,
  recentDictionaryKey,
} from '../../lib/dictionary-selection';
import { usePreferences } from '../preferences-provider';
import { useProgress } from '../progress-provider';
import { stopPronunciation } from '../speak-button';
import { Button } from '../ui/button';
import { DictionaryKeyword } from './dictionary-keyword';
import { DictionaryEntryCard } from './dictionary-entry-card';
export type DictionaryIntent = {
  id: number;
  term: string;
  context?: string;
  action: 'lookup' | 'translate' | 'focus';
};
export function DictionaryBubble({
  open,
  intent,
  onClose,
}: {
  open: boolean;
  intent: DictionaryIntent | null;
  onClose: () => void;
}) {
  const { preferences, savePreferences } = usePreferences(),
    { user } = useProgress(),
    owner = user?.id ?? 'guest',
    en = preferences.language === 'en';
  const [tab, setTab] = useState<'lookup' | 'translate'>('lookup'),
    [query, setQuery] = useState(''),
    [direction, setDirection] = useState('auto'),
    [matches, setMatches] = useState<DictionaryLookup | null>(null),
    [lookupError, setLookupError] = useState(''),
    [loading, setLoading] = useState(false),
    [recent, setRecent] = useState<string[]>([]),
    [retry, setRetry] = useState(0);
  const [text, setText] = useState(''),
    [translateDirection, setTranslateDirection] = useState<'en_to_vi' | 'vi_to_en'>('en_to_vi'),
    [context, setContext] = useState(''),
    [result, setResult] = useState<DictionaryTranslation | null>(null),
    [translateError, setTranslateError] = useState(''),
    [translating, setTranslating] = useState(false),
    [expanded, setExpanded] = useState(false);
  const reverseTooShort =
    query.trim().length === 1 &&
    (direction === 'vi_to_en' ||
      (direction === 'auto' && dictionaryDirection(query) === 'vi_to_en'));
  const input = useRef<HTMLInputElement>(null),
    panel = useRef<HTMLElement>(null),
    lookupRequest = useRef<AbortController | null>(null),
    translateRequest = useRef<AbortController | null>(null),
    generation = useRef(0),
    intentSeen = useRef(0);
  useEffect(() => {
    try {
      setRecent(
        normalizeRecent(JSON.parse(localStorage.getItem(recentDictionaryKey(owner)) ?? '[]'))
      );
    } catch {
      setRecent([]);
    }
    return () => {
      lookupRequest.current?.abort();
      translateRequest.current?.abort();
      stopPronunciation();
    };
  }, [owner]);
  useEffect(() => {
    if (!open) {
      generation.current++;
      lookupRequest.current?.abort();
      translateRequest.current?.abort();
      setLoading(false);
      setTranslating(false);
      stopPronunciation();
    } else if (tab === 'lookup') input.current?.focus({ preventScroll: true });
    else panel.current?.querySelector('textarea')?.focus({ preventScroll: true });
  }, [open, tab]);
  useEffect(() => {
    if (!intent || intentSeen.current === intent.id) return;
    intentSeen.current = intent.id;
    if (intent.action === 'focus') {
      setTab('lookup');
      return;
    }
    setContext(intent.context ?? '');
    setQuery(intent.term);
    setText(intent.term);
    setMatches(null);
    setResult(null);
    if (intent.action === 'translate') {
      const dir = dictionaryDirection(intent.term);
      setTranslateDirection(dir);
      setTab('translate');
      void translate(intent.term, dir, intent.context ?? '');
    } else setTab('lookup');
  }, [intent]);
  useEffect(() => {
    lookupRequest.current?.abort();
    setMatches(null);
    setLookupError('');
    if (!open || tab !== 'lookup' || !query.trim() || reverseTooShort) {
      setLoading(false);
      return;
    }
    const c = new AbortController();
    lookupRequest.current = c;
    setLoading(true);
    const timer = setTimeout(() => {
      lookupDictionary(query, direction, !!user, c.signal)
        .then(value => {
          if (c.signal.aborted) return;
          setMatches(value);
          recordDictionaryLookup(owner);
          setRecent(old => {
            const next = addRecent(old, query);
            try {
              localStorage.setItem(recentDictionaryKey(owner), JSON.stringify(next));
            } catch {}
            return next;
          });
        })
        .catch(() => {
          if (!c.signal.aborted)
            setLookupError(
              en ? 'Lookup unavailable. Please retry.' : 'Chưa tra được từ. Hãy thử lại.'
            );
        })
        .finally(() => {
          if (!c.signal.aborted) setLoading(false);
        });
    }, 180);
    return () => {
      clearTimeout(timer);
      c.abort();
    };
  }, [query, direction, open, tab, owner, retry]);
  async function translate(source = text, dir = translateDirection, sentence = context) {
    if (!source.trim() || source.length > 500) return;
    translateRequest.current?.abort();
    const c = new AbortController();
    translateRequest.current = c;
    const token = ++generation.current;
    setTranslating(true);
    setTranslateError('');
    setResult(null);
    try {
      const value = await translateDictionary(source, dir, sentence || undefined, !!user, c.signal);
      if (!c.signal.aborted && token === generation.current) setResult(value);
    } catch (cause) {
      if (!c.signal.aborted)
        setTranslateError(
          cause instanceof ApiError && cause.status === 429
            ? en
              ? 'Translation limit reached. Please retry later.'
              : 'Đã chạm hạn mức dịch. Hãy thử lại sau.'
            : en
              ? 'Translation unavailable. Your text is preserved; retry later.'
              : 'Chưa dịch được. Nội dung vẫn được giữ; hãy thử lại sau.'
        );
    } finally {
      if (!c.signal.aborted && token === generation.current) setTranslating(false);
    }
  }
  function editText(value: string) {
    translateRequest.current?.abort();
    generation.current++;
    setTranslating(false);
    setText(value);
    setResult(null);
    setTranslateError('');
    setContext('');
  }
  const t = (vi: string, english: string) => (en ? english : vi);
  if (!open) return null;
  return (
    <section
      ref={panel}
      tabIndex={-1}
      role="dialog"
      aria-modal="false"
      aria-labelledby="tomdict-title"
      id="tomdict-panel"
      className={'dictionary-panel ' + (expanded ? 'is-expanded' : '')}
      data-dict-ignore
      onKeyDown={e => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <header className="dictionary-header">
        <h2 id="tomdict-title">TomDict</h2>
        <select
          aria-label={t('Tra từ khi bôi đen', 'Selection lookup')}
          value={preferences.selectionLookup}
          onChange={e =>
            savePreferences({ selectionLookup: e.target.value as 'pill' | 'instant' | 'off' })
          }
        >
          <option value="pill">Pill</option>
          <option value="instant">Instant</option>
          <option value="off">{t('Tắt', 'Off')}</option>
        </select>
        <button
          type="button"
          aria-label={t('Mở rộng', 'Expand')}
          onClick={() => setExpanded(v => !v)}
        >
          <Maximize2 size={17} />
        </button>
        <button type="button" aria-label={t('Đóng từ điển', 'Close dictionary')} onClick={onClose}>
          <X size={20} />
        </button>
      </header>
      <div className="dictionary-tabs" role="group" aria-label={t('Công cụ', 'Tool')}>
        <Button
          size="sm"
          pressed={tab === 'lookup'}
          onClick={() => {
            translateRequest.current?.abort();
            setTranslating(false);
            setTab('lookup');
          }}
        >
          {t('Từ điển', 'Dictionary')}
        </Button>
        <Button size="sm" pressed={tab === 'translate'} onClick={() => setTab('translate')}>
          {t('Dịch nhanh', 'Translate')}
        </Button>
      </div>
      <div className="dictionary-scroll">
        {tab === 'lookup' ? (
          <>
            <form
              onSubmit={e => {
                e.preventDefault();
                setRetry(v => v + 1);
              }}
              className="dictionary-search"
            >
              <label>
                <span className="sr-only">{t('Từ hoặc cụm từ', 'Word or phrase')}</span>
                <input
                  ref={input}
                  type="search"
                  maxLength={160}
                  value={query}
                  onChange={e => {
                    setQuery(e.target.value);
                    setContext('');
                  }}
                  placeholder={t('Tra từ Anh hoặc Việt…', 'English or Vietnamese…')}
                />
              </label>
              <select
                value={direction}
                aria-label={t('Chiều tra từ', 'Lookup direction')}
                onChange={e => setDirection(e.target.value)}
              >
                <option value="auto">Auto</option>
                <option value="en_to_vi">EN → VI</option>
                <option value="vi_to_en">VI → EN</option>
              </select>
            </form>
            {context && (
              <Button
                size="xs"
                onClick={() => {
                  const dir = dictionaryDirection(query);
                  setTranslateDirection(dir);
                  setText(query);
                  setTab('translate');
                  void translate(query, dir, context);
                }}
              >
                {t('Giải thích theo ngữ cảnh đã chọn', 'Explain in selected context')}
              </Button>
            )}
            {reverseTooShort && (
              <p className="dictionary-note">
                {t(
                  'Gõ ít nhất 2 ký tự để tra nghĩa tiếng Việt.',
                  'Enter at least 2 characters for Vietnamese lookup.'
                )}
              </p>
            )}
            {loading && <p role="status">{t('Đang tra…', 'Looking up…')}</p>}
            {lookupError && (
              <p role="alert">
                {lookupError}{' '}
                <Button size="xs" onClick={() => setRetry(v => v + 1)}>
                  {t('Thử lại', 'Retry')}
                </Button>
              </p>
            )}
            {matches?.lemma && matches.lemma.toLowerCase() !== query.toLowerCase() && (
              <p className="dictionary-note">
                {t('Mục từ: ', 'Headword: ')}
                {matches.lemma}
              </p>
            )}
            {matches?.matches.map(entry => (
              <DictionaryEntryCard
                key={owner + ':' + entry.source + ':' + entry.id}
                entry={entry}
              />
            ))}
            {matches && !matches.matches.length && !loading && (
              <p>
                {t(
                  'Chưa có mục từ phù hợp. Có thể thử Dịch nhanh.',
                  'No matching entry. You can try Translate.'
                )}
              </p>
            )}
            {recent.length > 0 && (
              <section className="dictionary-recent">
                <h3>{t('Vừa tra gần đây', 'Recent lookups')}</h3>
                <div>
                  {recent.map(term => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => {
                        setQuery(term);
                        setContext('');
                      }}
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </section>
            )}
          </>
        ) : (
          <>
            <label className="dictionary-translate-input">
              <span>{t('Dịch cụm hoặc câu ngắn', 'Translate a phrase or short sentence')}</span>
              <textarea
                value={text}
                maxLength={500}
                rows={4}
                onChange={e => editText(e.target.value)}
              />
            </label>
            <div className="dictionary-translate-actions">
              <select
                value={translateDirection}
                aria-label={t('Chiều dịch', 'Translation direction')}
                onChange={e => {
                  translateRequest.current?.abort();
                  generation.current++;
                  setTranslating(false);
                  setResult(null);
                  setTranslateDirection(e.target.value as 'en_to_vi' | 'vi_to_en');
                  setContext('');
                }}
              >
                <option value="en_to_vi">EN → VI</option>
                <option value="vi_to_en">VI → EN</option>
              </select>
              <small>{text.length}/500</small>
              <Button
                size="sm"
                variant="primary"
                disabled={translating || !text.trim()}
                onClick={() => void translate()}
              >
                {translating ? t('Đang dịch…', 'Translating…') : t('Dịch', 'Translate')}
              </Button>
            </div>
            {context && (
              <p className="dictionary-note">
                {t('Ngữ cảnh hiển thị được bạn chọn: ', 'Your selected visible context: ')}
                {context}
              </p>
            )}
            {translateError && <p role="alert">{translateError}</p>}
            {result && (
              <section className="dictionary-translation" role="status">
                {result.source === 'unavailable' ? (
                  <p>
                    {t(
                      'Chưa có bản dịch cho nội dung này. Bạn vẫn có thể tra từng từ bên dưới.',
                      'No translation is available. You can still look up the keywords below.'
                    )}{' '}
                    {result.reason === 'quota'
                      ? t('Đã chạm hạn mức dịch.', 'Translation limit reached.')
                      : result.reason === 'disabled'
                        ? t('Dịch AI chưa bật.', 'AI translation is off.')
                        : ''}
                  </p>
                ) : (
                  <>
                    <p lang={translateDirection === 'en_to_vi' ? 'vi' : 'en'}>
                      {result.translation}
                    </p>
                    {result.contextNote && <p>{result.contextNote}</p>}
                    <small>
                      {result.source === 'cache'
                        ? t('Bản dịch đã lưu', 'Cached translation')
                        : result.source === 'ai'
                          ? t('Bản dịch AI', 'AI translation')
                          : t('Từ điển', 'Dictionary')}
                    </small>
                  </>
                )}
                {result.keywords.length > 0 && (
                  <div className="dictionary-keywords">
                    {result.keywords.map((k, i) => (
                      <DictionaryKeyword
                        en={en}
                        key={owner + ':' + i + ':' + k.term + ':' + (k.wordId ?? 'dict')}
                        keyword={k}
                        onLookup={() => {
                          setQuery(k.term);
                          setContext('');
                          setTab('lookup');
                        }}
                      />
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </section>
  );
}
