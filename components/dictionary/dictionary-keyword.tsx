'use client';
import { useState } from 'react';
import { lookupDictionary, type DictionaryTranslation } from '../../lib/dictionary-api';
import { useProgress } from '../progress-provider';
import { DictionarySaveControl } from './dictionary-save-control';
export function DictionaryKeyword({
  keyword,
  onLookup,
  en = false,
}: {
  en?: boolean;
  keyword: DictionaryTranslation['keywords'][number];
  onLookup: () => void;
}) {
  const { user } = useProgress();
  const [unavailable, setUnavailable] = useState(false);
  return (
    <div className="dictionary-keyword">
      <button type="button" onClick={onLookup}>
        {keyword.term} <span>· {keyword.meaningVi}</span>
      </button>
      <DictionarySaveControl
        compact
        resolverKey={keyword.term + ':' + (keyword.wordId ?? 'dict')}
        resolveEntry={async signal => {
          const result = await lookupDictionary(keyword.term, 'en_to_vi', !!user, signal);
          const normalized = (s: string) => s.normalize('NFKC').trim().toLowerCase();
          const match = result.matches.find(e =>
            keyword.wordId
              ? e.wordId === keyword.wordId
              : normalized(e.term) === normalized(keyword.term)
          );
          if (!match) {
            setUnavailable(true);
            throw Error('UNVERIFIED_ENTRY');
          }
          setUnavailable(false);
          return match;
        }}
      />
      {unavailable && (
        <a href="/so-tay-tu-vung/">
          {en ? 'Add manually in notebook' : 'Thêm thủ công trong Sổ tay'}
        </a>
      )}
    </div>
  );
}
