'use client';
import { useEffect, useState } from 'react';
import { readDictionaryDaily } from '../../lib/dictionary-selection';
import { useProgress } from '../progress-provider';
import { usePreferences } from '../preferences-provider';
export function DictionaryLookupSummary() {
  const { user } = useProgress(),
    { preferences } = usePreferences(),
    owner = user?.id ?? 'guest';
  const [value, setValue] = useState({ owner: '', count: 0 });
  useEffect(() => {
    const update = () => setValue({ owner, count: readDictionaryDaily(owner) });
    update();
    window.addEventListener('tomtoeic:dictionary-looked-up', update);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener('tomtoeic:dictionary-looked-up', update);
      window.removeEventListener('storage', update);
    };
  }, [owner]);
  if (value.owner !== owner || !value.count) return null;
  return (
    <p className="dictionary-daily" role="status">
      {preferences.language === 'en'
        ? `${value.count} successful lookups today on this device. `
        : `${value.count} lượt tra thành công hôm nay trên thiết bị này. `}
    </p>
  );
}
