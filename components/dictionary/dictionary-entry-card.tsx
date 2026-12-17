'use client';
import type { DictionaryEntry } from '../../lib/dictionary-api';
import { usePreferences } from '../preferences-provider';
import { SpeakButton } from '../speak-button';
import { DictionarySaveControl } from './dictionary-save-control';
export function DictionaryEntryCard({ entry }: { entry: DictionaryEntry }) {
  const { preferences } = usePreferences(),
    en = preferences.language === 'en';
  const audio = entry.audio ?? [];
  const us = audio.filter(a => /en[-_]US/i.test(a.locale ?? '')),
    uk = audio.filter(a => /en[-_]GB/i.test(a.locale ?? ''));
  return (
    <article className="dictionary-entry" data-dict-ignore>
      <header>
        <h3 lang="en">{entry.term}</h3>
        {entry.cefrLevel && (
          <span className="dictionary-tag">
            {entry.collection} {entry.cefrLevel}
          </span>
        )}
      </header>
      <div className="dictionary-pronunciation">
        <span>
          {entry.ipaUs && <small>US {entry.ipaUs}</small>}
          <SpeakButton text={entry.term} dialect="en-US" audio={us} label="US" size="sm" />
        </span>
        <span>
          {entry.ipaUk && <small>UK {entry.ipaUk}</small>}
          <SpeakButton text={entry.term} dialect="en-GB" audio={uk} label="UK" size="sm" />
        </span>
      </div>
      {entry.partOfSpeech && <p className="dictionary-part">{entry.partOfSpeech}</p>}
      <p className="dictionary-meaning" lang="vi">
        {entry.meaningVi}
      </p>
      {(entry.additionalMeanings ?? []).map((m, i) => (
        <p key={i} className="dictionary-additional">
          {m.part} · {m.meaning}
        </p>
      ))}
      {entry.exampleEn && (
        <blockquote>
          <p lang="en">{entry.exampleEn}</p>
          {entry.exampleVi && <p lang="vi">{entry.exampleVi}</p>}
        </blockquote>
      )}
      <div className="dictionary-status">
        {entry.known === true ? (
          <span>{en ? '✓ Learned' : '✓ Đã thuộc'}</span>
        ) : entry.known === false ? (
          <span>{en ? 'Not marked learned' : 'Chưa đánh dấu thuộc'}</span>
        ) : null}
        {entry.source === 'dict' && (
          <small>
            {entry.sourceName ?? (en ? 'Dictionary' : 'Từ điển')}
            {entry.license ? ' · ' + entry.license : ''}
            {entry.sourceUrl && /^https?:\/\//.test(entry.sourceUrl) && (
              <>
                {' '}
                ·{' '}
                <a href={entry.sourceUrl} target="_blank" rel="noreferrer">
                  {en ? 'Source' : 'Nguồn'}
                </a>
              </>
            )}
          </small>
        )}
      </div>
      <DictionarySaveControl entry={entry} />
    </article>
  );
}
