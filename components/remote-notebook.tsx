'use client';

import { StableContent } from './ui/stable-content';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  allWords,
  vocabularyRequest,
  toWord,
  type ApiNotebook,
  type ApiWord,
  type WordInput,
} from '../lib/vocabulary-api';
import type { Word } from '../lib/content';
import { useApiResource } from './use-api-resource';
import { ApiFeedback } from './api-feedback';
import { ListSkeleton } from './ui/loading-skeleton';
import { usePreferences } from './preferences-provider';
import { SpeakButton } from './speak-button';
import { VocabularyPractice } from './vocabulary-practice';
import { Button } from './ui/button';
import { DropdownSelect } from './ui/dropdown-select';
import { Card } from './ui/card';
import { EmptyState } from './ui/empty-state';

const fields = [
  ['term', 'Từ tiếng Anh', 'English word', 120, true],
  ['meaning', 'Nghĩa tiếng Việt', 'Vietnamese meaning', 250, true],
  ['ipa', 'Phiên âm IPA', 'IPA', 100, false],
  ['part', 'Từ loại', 'Part of speech', 70, false],
  ['example', 'Câu ví dụ', 'Example sentence', 500, false],
  ['translation', 'Bản dịch', 'Translation', 500, false],
] as const;
const control = 'ui-input ctrl-field-md';

export function RemoteNotebook() {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const label = (vi: string, english: string) => (en ? english : vi);
  const notebooks = useApiResource<ApiNotebook[]>('/me/notebooks', true);
  const [selected, setSelected] = useState('');
  const [content, setContent] = useState<{ id: string; words?: Word[]; error?: Error }>({ id: '' });
  const [version, setVersion] = useState(0);
  const [editor, setEditor] = useState<Word | 'new' | null>(null);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [remove, setRemove] = useState<string | null>(null);
  const [deck, setDeck] = useState<Word[] | null>(null);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const current = notebooks.data?.find(item => item.id === selected) ?? notebooks.data?.[0];
  const currentId = current?.id;
  useEffect(() => {
    if (!currentId) return;
    const controller = new AbortController();
    setContent({ id: currentId });
    setEditor(null);
    setDeck(null);
    setRemove(null);
    setSearch('');
    allWords(`/me/notebooks/${currentId}/words`, { private: true, signal: controller.signal })
      .then(words => {
        if (!controller.signal.aborted) setContent({ id: currentId, words });
      })
      .catch(error => {
        if (!controller.signal.aborted) setContent({ id: currentId, error });
      });
    return () => controller.abort();
  }, [currentId, version]);
  const words = content.id === currentId ? content.words : undefined;
  const filtered =
    words?.filter(word =>
      `${word.term} ${word.meaning}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())
    ) ?? [];

  async function mutate(operation: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await operation();
    } catch (error) {
      if (active.current)
        setError(
          error instanceof Error
            ? error.message
            : label('Không lưu được dữ liệu.', 'Unable to save changes.')
        );
    } finally {
      lock.current = false;
      if (active.current) setBusy(false);
    }
  }
  function refresh(message: string) {
    if (!active.current) return;
    setNotice(message);
    notebooks.retry();
  }
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const title = String(new FormData(form).get('title') ?? '').trim();
    await mutate(async () => {
      const notebook = await vocabularyRequest<ApiNotebook>('/me/notebooks', {
        private: true,
        method: 'POST',
        body: { title },
      });
      if (!active.current) return;
      setSelected(notebook.id);
      form.reset();
      refresh(label('Đã tạo thư mục.', 'Folder created.'));
    });
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!current || !editor) return;
    const data = new FormData(event.currentTarget);
    const body = Object.fromEntries(
      fields.map(([key]) => [key, String(data.get(key) ?? '').trim()])
    ) as WordInput;
    await mutate(async () => {
      const result = await vocabularyRequest<ApiWord>(
        `/me/notebooks/${current.id}/words${editor === 'new' ? '' : `/${editor.id}`}`,
        { private: true, method: editor === 'new' ? 'POST' : 'PUT', body }
      );
      if (!active.current) return;
      // Editing returns a new ID (copy-on-write); replace the old card with the response.
      setContent({
        id: current.id,
        words:
          editor === 'new'
            ? [...(words ?? []), toWord(result)]
            : words?.map(word => (word.id === editor.id ? toWord(result) : word)),
      });
      setEditor(null);
      refresh(label('Đã lưu từ.', 'Word saved.'));
    });
  }
  if (!notebooks.data)
    return (
      <ApiFeedback
        error={notebooks.error}
        retry={notebooks.retry}
        loading={<ListSkeleton kind="rows" count={4} />}
      />
    );
  return (
    <div className="grid gap-4">
      {error && (
        <p className="text-danger" role="alert">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      <Card padding="md" elevation="flat">
        <form className="flex flex-wrap items-end gap-3" onSubmit={create}>
          <label className="grid flex-1 gap-2">
            {label('Tạo thư mục', 'Create folder')}
            <input name="title" required maxLength={250} disabled={busy} className={control} />
          </label>
          <Button type="submit" disabled={busy} variant="primary">
            {label('Tạo', 'Create')}
          </Button>
        </form>
      </Card>
      {!current ? (
        <EmptyState
          title={label('Sổ tay đang trống', 'Your notebook is empty')}
          description={label(
            'Tạo thư mục rồi thêm từ, hoặc sao chép từ trong sách vào sổ tay.',
            'Create a folder and add words, or copy words from a book.'
          )}
        />
      ) : (
        <>
          <Card padding="md" elevation="flat" className="grid gap-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="grid min-w-0 flex-1 gap-2">
                <span className="text-sm font-medium text-ink">{label('Thư mục', 'Folder')}</span>
                <DropdownSelect
                  value={current.id}
                  disabled={busy}
                  ariaLabel={label('Thư mục', 'Folder')}
                  onChange={next => {
                    setSelected(next);
                    setError('');
                    setNotice('');
                  }}
                  options={notebooks.data.map(item => ({
                    value: item.id,
                    label: `${item.title} (${item.wordCount})`,
                  }))}
                />
              </div>
              <Button
                disabled={busy || !words}
                variant="primary"
                onClick={() => {
                  setEditor('new');
                  setRemove(null);
                }}
              >
                {label('Thêm từ', 'Add word')}
              </Button>
              <Button disabled={busy} onClick={() => setRemove('folder')}>
                {label('Xóa thư mục', 'Delete folder')}
              </Button>
            </div>
            <details>
              <summary>{label('Đổi tên thư mục', 'Rename folder')}</summary>
              <form
                key={current.id + current.title}
                className="mt-3 flex gap-3"
                onSubmit={event => {
                  event.preventDefault();
                  const title = String(new FormData(event.currentTarget).get('title') ?? '').trim();
                  void mutate(async () => {
                    await vocabularyRequest(`/me/notebooks/${current.id}`, {
                      private: true,
                      method: 'PUT',
                      body: { title, description: current.description },
                    });
                    refresh(label('Đã đổi tên.', 'Folder renamed.'));
                  });
                }}
              >
                <input
                  aria-label={label('Tên thư mục', 'Folder name')}
                  className={control}
                  name="title"
                  defaultValue={current.title}
                  maxLength={250}
                  required
                  disabled={busy}
                />
                <Button type="submit" disabled={busy}>
                  {label('Lưu', 'Save')}
                </Button>
              </form>
            </details>
            {remove === 'folder' && (
              <div role="group" className="flex flex-wrap items-center gap-3">
                <span>
                  {label(
                    'Xóa thư mục và các thẻ trong thư mục này?',
                    'Delete this folder and its cards?'
                  )}
                </span>
                <Button
                  disabled={busy}
                  onClick={() => {
                    void mutate(async () => {
                      await vocabularyRequest(`/me/notebooks/${current.id}`, {
                        private: true,
                        method: 'DELETE',
                      });
                      if (!active.current) return;
                      setSelected('');
                      setRemove(null);
                      setContent({ id: '' });
                      refresh(label('Đã xóa thư mục.', 'Folder deleted.'));
                    });
                  }}
                >
                  {label('Xác nhận xóa', 'Confirm deletion')}
                </Button>
                <Button disabled={busy} onClick={() => setRemove(null)}>
                  {label('Hủy', 'Cancel')}
                </Button>
              </div>
            )}
            {editor && (
              <form onSubmit={save} key={editor === 'new' ? 'new' : editor.id}>
                <fieldset disabled={busy} className="grid gap-4 border-0 p-0">
                  <legend className="mb-3 font-bold">
                    {label(
                      editor === 'new' ? 'Thêm từ' : 'Sửa từ',
                      editor === 'new' ? 'Add word' : 'Edit word'
                    )}
                  </legend>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {fields.map(([key, vi, english, max, required]) => (
                      <label key={key} className="grid gap-2">
                        {label(vi, english)}
                        <input
                          name={key}
                          required={required}
                          maxLength={max}
                          defaultValue={editor === 'new' ? '' : editor[key]}
                          className={control}
                        />
                      </label>
                    ))}
                  </div>
                  <div className="flex gap-3">
                    <Button type="submit" variant="primary">
                      {label('Lưu từ', 'Save word')}
                    </Button>
                    <Button onClick={() => setEditor(null)}>{label('Hủy', 'Cancel')}</Button>
                  </div>
                </fieldset>
              </form>
            )}
            <label className="grid gap-2">
              {label('Tìm từ hoặc nghĩa', 'Search words or meanings')}
              <input
                type="search"
                className={control}
                value={search}
                onChange={event => setSearch(event.target.value)}
              />
            </label>
            {filtered.length > 0 && (
              <Button
                className="justify-self-start"
                onClick={() => setDeck(deck ? null : filtered)}
              >
                {deck
                  ? label('Về sổ tay', 'Back to notebook')
                  : label(`Luyện ${filtered.length} từ`, `Practise ${filtered.length} words`)}
              </Button>
            )}
          </Card>
          <StableContent
            key={deck ? 'practice' : 'words'}
            pending={!deck && !words && !content.error}
          >
            {deck ? (
              <VocabularyPractice words={deck} />
            ) : !words ? (
              <ApiFeedback
                error={content.error}
                retry={() => setVersion(value => value + 1)}
                loading={<ListSkeleton kind="cards" count={4} />}
              />
            ) : !filtered.length ? (
              <p>
                {label('Chưa có từ phù hợp trong thư mục.', 'No matching words in this folder.')}
              </p>
            ) : (
              <ul className="m-0 grid list-none gap-3 p-0">
                {filtered.map(word => (
                  <li key={word.id}>
                    <Card padding="md" className="grid gap-3">
                      <div>
                        <strong lang="en" className="text-xl">
                          {word.term}
                        </strong>
                        <span className="ms-3 text-ink-muted">
                          {word.ipa} {word.part}
                        </span>
                      </div>
                      <p className="m-0">{word.meaning}</p>
                      {word.example && (
                        <p lang="en" className="m-0">
                          {word.example}
                        </p>
                      )}
                      {word.translation && <p className="m-0 text-ink-muted">{word.translation}</p>}
                      <div className="flex flex-wrap gap-3">
                        <SpeakButton text={word.term} audio={word.audio} />
                        <Button
                          disabled={busy}
                          onClick={() => {
                            setEditor(word);
                            setRemove(null);
                          }}
                        >
                          {label('Sửa từ', 'Edit word')}
                        </Button>
                        <Button size="xs" disabled={busy} onClick={() => setRemove(word.id!)}>
                          {label('Xóa từ', 'Delete word')}
                        </Button>
                      </div>
                      {remove === word.id && (
                        <div className="flex flex-wrap items-center gap-3">
                          <span>
                            {label('Xóa từ này khỏi thư mục?', 'Remove this word from the folder?')}
                          </span>
                          <Button
                            disabled={busy}
                            onClick={() => {
                              void mutate(async () => {
                                await vocabularyRequest(
                                  `/me/notebooks/${current.id}/words/${word.id}`,
                                  { private: true, method: 'DELETE' }
                                );
                                if (!active.current) return;
                                setContent({
                                  id: current.id,
                                  words: words.filter(item => item.id !== word.id),
                                });
                                setRemove(null);
                                if (editor !== 'new' && editor?.id === word.id) setEditor(null);
                                refresh(label('Đã xóa từ.', 'Word deleted.'));
                              });
                            }}
                          >
                            {label('Xác nhận xóa', 'Confirm deletion')}
                          </Button>
                          <Button disabled={busy} onClick={() => setRemove(null)}>
                            {label('Hủy', 'Cancel')}
                          </Button>
                        </div>
                      )}
                    </Card>
                  </li>
                ))}
              </ul>
            )}
          </StableContent>
        </>
      )}
    </div>
  );
}
