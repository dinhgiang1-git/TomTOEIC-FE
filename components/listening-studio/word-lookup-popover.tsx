'use client';
import { useEffect, useState } from 'react';
import { lookupDictionary, type DictionaryLookup } from '../../lib/dictionary-api';
import type { StudioWord } from '../../lib/listening-studio';
import { DictionaryEntryCard } from '../dictionary/dictionary-entry-card';
import { useProgress } from '../progress-provider';
import { SpeakButton } from '../speak-button';
import { Button } from '../ui/button';
import { Dialog } from '../ui/dialog';
export function WordLookupPopover({
  word,
  en,
  onClose,
}: {
  word: StudioWord;
  en: boolean;
  onClose: () => void;
}) {
  const { user } = useProgress();
  const [value, setValue] = useState<DictionaryLookup | null>(null),
    [error, setError] = useState(false),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    setValue(null);
    setError(false);
    const term = (word.lemma || word.text).replace(/^[^\p{L}]+|[^\p{L}’'-]+$/gu, '');
    lookupDictionary(term, 'en_to_vi', !!user, c.signal)
      .then(v => {
        if (!c.signal.aborted) setValue(v);
      })
      .catch(() => {
        if (!c.signal.aborted) setError(true);
      });
    return () => c.abort();
  }, [word, retry, user?.id]);
  return (
    <Dialog
      open
      onClose={onClose}
      size="compact"
      ariaLabelledBy="studio-word-title"
      closeLabel={en ? 'Close' : 'Đóng'}
    >
      <div data-dict-ignore>
        <h2 id="studio-word-title">TomDict · {word.text}</h2>
        {word.ipa && <p className="mb-3 mt-0 text-sm text-ink-muted">/{word.ipa}/</p>}
        {error ? (
          <p role="alert">
            {en ? 'Lookup unavailable.' : 'Chưa tra được từ.'}{' '}
            <Button onClick={() => setRetry(v => v + 1)}>{en ? 'Retry' : 'Thử lại'}</Button>
          </p>
        ) : value === null ? (
          <p role="status">{en ? 'Looking up…' : 'Đang tra từ…'}</p>
        ) : value.matches.length ? (
          value.matches.map(entry => (
            <DictionaryEntryCard
              key={(user?.id ?? 'guest') + entry.source + entry.id}
              entry={entry}
            />
          ))
        ) : (
          <>
            <SpeakButton text={word.text} />
            <p>
              {en ? 'No matching dictionary entry.' : 'Chưa có mục từ phù hợp.'}{' '}
              <a href="/so-tay-tu-vung/">{en ? 'Open notebook' : 'Mở Sổ tay'}</a>
            </p>
          </>
        )}
      </div>
    </Dialog>
  );
}
