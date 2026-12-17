'use client';

import { PhoneticsIcon } from './ui/page-icons';
import { useId, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { pronunciationGroups, groupSounds, type PronunciationSound } from '../lib/pronunciation';
import { usePreferences } from './preferences-provider';
import { ReturnHighlight } from './return-highlight';
import { SpeakButton, stopPronunciation } from './speak-button';
import { Button } from './ui/button';
import { Dialog } from './ui/dialog';
import { PageContainer } from './ui/page-container';

export function PronunciationChart() {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const label = (vi: string, english: string) => (en ? english : vi);
  const [group, setGroup] = useState(0);
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<PronunciationSound | null>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId();
  function selectGroup(index: number) {
    stopPronunciation();
    setGroup(index);
    setPage(0);
  }
  const sounds = groupSounds(group);
  const pages = Math.ceil(sounds.length / 12);
  function closeDetail() {
    stopPronunciation();
    setSelected(null);
  }
  return (
    <PageContainer className="@container grid gap-6 py-5">
      <header className="grid gap-2 rounded-card border-2 border-edge bg-surface p-5 shadow-card sm:p-7">
        <h1 className="m-0 flex items-center gap-3 text-page font-bold">
          <PhoneticsIcon />
          {label('Bảng phát âm IPA', 'IPA pronunciation chart')}
        </h1>
        <p className="m-0 max-w-[65ch] text-learning text-ink-muted">
          {label(
            '44 âm tiếng Anh theo bảng Anh–Anh. Chọn một âm để xem cách phát âm, hoặc bấm loa để nghe từ ví dụ.',
            '44 sounds in the British English chart. Select a sound for guidance, or play its example word.'
          )}
        </p>
      </header>
      <div
        className="flex flex-wrap gap-2"
        role="tablist"
        aria-label={label('Nhóm âm', 'Sound groups')}
      >
        {pronunciationGroups.map((item, i) => (
          <button
            key={item.id}
            ref={el => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={id + '-tab-' + i}
            aria-controls={id + '-panel'}
            aria-selected={group === i}
            tabIndex={group === i ? 0 : -1}
            className={
              'min-h-11 rounded-control border-2 border-edge px-4 py-2 text-ui font-semibold shadow-card ' +
              (group === i ? 'bg-action text-action-ink' : 'bg-surface text-ink')
            }
            onClick={() => selectGroup(i)}
            onKeyDown={event => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
              event.preventDefault();
              const next =
                event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? 2
                    : (group + (event.key === 'ArrowRight' ? 1 : 2)) % 3;
              selectGroup(next);
              tabs.current[next]?.focus({ preventScroll: true });
            }}
          >
            {en ? item.english : item.title}
          </button>
        ))}
      </div>
      <section
        id={id + '-panel'}
        role="tabpanel"
        aria-labelledby={id + '-tab-' + group}
        className="grid gap-4"
      >
        <h2 className="m-0 text-section font-bold">
          {en ? pronunciationGroups[group].english : pronunciationGroups[group].title}{' '}
          <span className="text-caption font-normal text-ink-muted">
            ({sounds.length} {label('âm', 'sounds')})
          </span>
        </h2>
        <ReturnHighlight
          scope={`pronunciation:${group}:${page}`}
          detailOpen={Boolean(selected)}
          className="grid grid-cols-2 auto-rows-[13rem] gap-3 @[36rem]:grid-cols-4 @[60rem]:grid-cols-6"
        >
          {Array.from({ length: 12 }, (_, i) => {
            const sound = sounds[page * 12 + i];
            return sound ? (
              <div key={sound.symbol} className="notebook-card-hit">
                <div
                  data-return-card={sound.symbol}
                  className="return-highlight-card notebook-card sketch-surface relative h-full rounded-control border-2 border-edge bg-surface shadow-card dark:border-edge/85"
                >
                  <div className="absolute right-2 top-2">
                    <SpeakButton
                      text={sound.word}
                      dialect="en-GB"
                      iconOnly
                      size="sm"
                      label={label('Nghe từ ', 'Listen to ') + sound.word}
                    />
                  </div>
                  <button
                    type="button"
                    data-return-open
                    className="flex h-full w-full cursor-pointer flex-col items-center justify-end gap-1 rounded-control border-0 bg-transparent px-3 pb-5 pt-14 text-ink focus-visible:outline-2 focus-visible:outline-link"
                    onClick={() => setSelected(sound)}
                    aria-label={
                      label('Cách phát âm ', 'How to pronounce ') + '/' + sound.symbol + '/'
                    }
                  >
                    <span className="notebook-sound-symbol font-sans text-[2.5rem] leading-tight">
                      {sound.symbol}
                    </span>
                    <strong
                      lang="en"
                      className="notebook-card-mark mt-2 text-lg font-semibold text-link"
                    >
                      {sound.word}
                    </strong>
                    <span className="font-sans text-ui text-ink-muted">/{sound.ipa}/</span>
                  </button>
                </div>
              </div>
            ) : (
              <div key={i} aria-hidden="true" />
            );
          })}
        </ReturnHighlight>
        <nav
          aria-label={label('Trang phụ âm', 'Consonant pages')}
          className={
            'flex min-h-11 items-center justify-between gap-3 ' + (pages === 1 ? 'invisible' : '')
          }
          inert={pages === 1}
        >
          <Button
            size="sm"
            disabled={page === 0}
            onClick={() => {
              stopPronunciation();
              setPage(page - 1);
            }}
          >
            <ChevronLeft size={16} />
            {label('Trước', 'Previous')}
          </Button>
          <span className="text-ui">
            {page + 1}/{pages}
          </span>
          <Button
            size="sm"
            disabled={page === pages - 1}
            onClick={() => {
              stopPronunciation();
              setPage(page + 1);
            }}
          >
            {label('Tiếp', 'Next')}
            <ChevronRight size={16} />
          </Button>
        </nav>
      </section>
      <p className="m-0 max-w-[70ch] text-caption leading-relaxed text-ink-muted">
        {label(
          'Âm mẫu được nghe qua từ ví dụ bằng giọng đọc trên thiết bị; cách đọc có thể khác theo giọng. Ký hiệu ː chỉ âm dài. ',
          'Example words use your device’s speech voice; pronunciation can vary by accent. ː marks a long vowel. '
        )}
        <a
          className="text-link underline underline-offset-4"
          href="https://www.teachingenglish.org.uk/teaching-resources/teaching-secondary/teaching-tools/phonemic-chart-english-teachers"
          target="_blank"
          rel="noreferrer"
        >
          {label('Tham khảo bảng âm British Council', 'British Council phonemic chart')}
        </a>
      </p>
      <Dialog
        open={!!selected}
        onClose={closeDetail}
        size="compact"
        ariaLabelledBy={id + '-detail-title'}
        closeLabel={label('Đóng', 'Close')}
      >
        {selected && (
          <div className="grid gap-4 p-5 sm:p-6">
            <h2 id={id + '-detail-title'} className="m-0 text-section">
              {label('Phát âm ', 'Pronounce ')}
              <span className="font-sans">/{selected.symbol}/</span>
            </h2>
            <p className="m-0 text-learning">{selected.guide}</p>
            <ul
              className="m-0 grid list-none gap-2 p-0"
              aria-label={label('Ba từ ví dụ', 'Three example words')}
            >
              {selected.examples.map(example => (
                <li
                  key={example.word}
                  className="flex items-center justify-between gap-3 rounded-control bg-accent/30 p-3"
                >
                  <div className="min-w-0">
                    <strong lang="en" className="break-words text-prompt">
                      {example.word}
                    </strong>
                    <p className="m-0 font-sans text-ui text-ink-muted">/{example.ipa}/</p>
                  </div>
                  <SpeakButton
                    text={example.word}
                    dialect="en-GB"
                    iconOnly
                    label={label('Nghe từ ', 'Listen to ') + example.word}
                  />
                </li>
              ))}
            </ul>
          </div>
        )}
      </Dialog>
    </PageContainer>
  );
}
