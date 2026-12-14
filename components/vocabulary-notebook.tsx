'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type { Word } from '../lib/content';
import { formatPartOfSpeech, normalizeAnswer, readSharedWords, sharedMaxWords, sharedPrefix, shareWords, type NotebookWord } from '../lib/vocabulary';
import { SpeakButton } from './speak-button';
import { Button } from './ui/button';
import { DropdownSelect } from './ui/dropdown-select';
import { Card } from './ui/card';
import { ListSkeleton } from './ui/loading-skeleton';
import { Field } from './ui/field';
import { SectionHeading } from './ui/section-heading';
import { VocabularyPractice } from './vocabulary-practice';
import { DictionaryLookupSummary } from './dictionary/dictionary-lookup-summary';
import { RemoteNotebook } from './remote-notebook';
import { useProgress } from './progress-provider';
import { usePreferences } from './preferences-provider';
import { useAuthModal } from './auth-modal';

const storageKey = 'hello-toeic/notebook/v1';
const defaultFolder = 'Từ riêng';
const fields = [
  { key: 'term', label: 'Từ tiếng Anh', required: true, lang: 'en', max: 120 },
  { key: 'meaning', label: 'Nghĩa tiếng Việt', required: true, lang: 'vi', max: 250 },
  { key: 'ipa', label: 'Phiên âm IPA', max: 100 },
  { key: 'part', label: 'Từ loại', max: 70 },
  { key: 'example', label: 'Câu ví dụ', lang: 'en', max: 500 },
  { key: 'translation', label: 'Bản dịch câu ví dụ', max: 500 },
] as const;
const importLimit = 100;
const same = (a: string, b: string) => normalizeAnswer(a) === normalizeAnswer(b);

function readWords(): NotebookWord[] {
  const raw = JSON.parse(localStorage.getItem(storageKey) ?? '[]') as unknown;
  if (!Array.isArray(raw)) throw Error('Invalid notebook');
  return raw.filter(
    (word): word is NotebookWord =>
      word && [word.id, word.folder, ...fields.map(field => word[field.key])].every(value => typeof value === 'string'),
  );
}

const fieldControlClass =
  'ui-input ctrl-field-md';

export function VocabularyNotebook({ sample }: { sample: Word[] }) {
  const { user, ready } = useProgress();
  const { preferences } = usePreferences();
  const login = useAuthModal();
  if (!ready) return <ListSkeleton kind="rows" count={4} label={preferences.language === 'en' ? 'Loading notebook…' : 'Đang tải sổ tay…'} />;
  if (user) return <><DictionaryLookupSummary/><RemoteNotebook key={user.id} /></>;
  return <><DictionaryLookupSummary/><p className="text-ink-muted">{preferences.language === 'en' ? 'Guest notebook is saved on this device. Sign in to use your account notebook.' : 'Sổ tay khách lưu trên thiết bị này. Đăng nhập để dùng sổ tay tài khoản.'} <Button size="sm" onClick={login}>{preferences.language === 'en' ? 'Sign in' : 'Đăng nhập'}</Button></p><LocalVocabularyNotebook sample={sample} /></>;
}

function LocalVocabularyNotebook({ sample }: { sample: Word[] }) {
  const [words, setWords] = useState<NotebookWord[]>([]);
  const [ready, setReady] = useState(false);
  const [editor, setEditor] = useState<NotebookWord | 'new' | null>(null);
  const [remove, setRemove] = useState<string | null>(null);
  const [folder, setFolder] = useState('');
  const [search, setSearch] = useState('');
  const [deck, setDeck] = useState<Word[] | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [shareLink, setShareLink] = useState('');
  const [shared, setShared] = useState<Word[] | null>(null);

  useEffect(() => {
    function refresh(event?: StorageEvent) {
      if (event && event.key !== null && event.key !== storageKey) return;
      try {
        setWords(readWords());
        setReady(true);
      } catch {
        setError('Không mở được sổ tay trong trình duyệt này.');
        setReady(false);
      }
    }
    refresh();
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, []);

  useEffect(() => {
    function getShared() {
      const { hash } = window.location;
      if (!hash.startsWith(sharedPrefix)) {
        setShared(null);
        return;
      }
      const incoming = readSharedWords(hash);
      setShared(incoming);
      if (!incoming) setError('Liên kết bộ từ không hợp lệ hoặc vượt quá giới hạn.');
    }
    getShared();
    window.addEventListener('hashchange', getShared);
    return () => window.removeEventListener('hashchange', getShared);
  }, []);

  const folders = [...new Set(words.map(word => word.folder))].sort((a, b) => a.localeCompare(b, 'vi'));
  const visible = words.filter(
    word =>
      (!folder || word.folder === folder) &&
      normalizeAnswer(`${word.term} ${word.meaning}`).includes(normalizeAnswer(search)),
  );

  function persist(next: NotebookWord[], message: string) {
    setError('');
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setWords(next);
      setShareLink('');
      if (folder && !next.some(word => word.folder === folder)) setFolder('');
      setNotice(message);
      return true;
    } catch {
      setError('Không lưu được. Hãy kiểm tra dung lượng và quyền lưu dữ liệu của trình duyệt.');
      return false;
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? '').trim();
    const draft = { term: value('term'), meaning: value('meaning'), ipa: value('ipa'), part: value('part'), example: value('example'), translation: value('translation') };
    if (!draft.term || !draft.meaning) {
      setError('Hãy nhập từ tiếng Anh và nghĩa tiếng Việt.');
      return;
    }
    const entry = {
      ...draft,
      folder: value('folder') || defaultFolder,
      id: editor && editor !== 'new' ? editor.id : crypto.randomUUID(),
    };
    if (words.some(word => word.id !== entry.id && same(word.folder, entry.folder) && same(word.term, entry.term))) {
      setError('Thư mục này đã có từ đó. Hãy sửa thẻ hiện có hoặc chọn thư mục khác.');
      return;
    }
    const next = words.some(word => word.id === entry.id)
      ? words.map(word => (word.id === entry.id ? entry : word))
      : [...words, entry];
    if (persist(next, 'Đã lưu từ.')) {
      setFolder(entry.folder);
      setSearch('');
      setEditor(null);
    }
  }

  function addMany(newWords: Word[], destination: string) {
    const existing = new Set(words.filter(word => same(word.folder, destination)).map(word => normalizeAnswer(word.term)));
    const added: NotebookWord[] = [];
    for (const word of newWords) {
      const key = normalizeAnswer(word.term);
      if (existing.has(key)) continue;
      existing.add(key);
      added.push({ ...word, folder: destination, id: crypto.randomUUID() });
    }
    if (persist([...words, ...added], added.length ? `Đã thêm ${added.length} từ.` : 'Các từ này đã có trong thư mục.')) {
      setFolder(destination);
      setSearch('');
      return true;
    }
    return false;
  }

  function importWords(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const lines = String(form.get('rows') ?? '')
      .split(/\r?\n/)
      .filter(line => line.trim());
    const incoming = lines.map(line => {
      const [term = '', meaning = '', example = ''] = line.split('\t').map(value => value.trim());
      return { term, meaning, example, ipa: '', part: '', translation: '' };
    });
    if (
      !incoming.length ||
      incoming.length > importLimit ||
      incoming.some(
        (word, index) =>
          !word.term ||
          !word.meaning ||
          word.term.length > 120 ||
          word.meaning.length > 250 ||
          word.example.length > 500 ||
          lines[index].split('\t').length > 3,
      )
    ) {
      setError('Dùng từ 1 đến 100 dòng. Mỗi dòng gồm từ, nghĩa và câu ví dụ nếu có, ngăn bằng phím Tab.');
      return;
    }
    if (addMany(incoming, String(form.get('folder') ?? '').trim() || defaultFolder)) formElement.reset();
  }

  function prepareShare() {
    const hash = shareWords(visible);
    if (!hash) {
      setError(`Lọc còn tối đa ${sharedMaxWords} từ và rút ngắn ví dụ nếu liên kết quá dài.`);
      return;
    }
    setError('');
    setShareLink(window.location.origin + window.location.pathname + hash);
  }

  return (
    <div className="grid gap-[0.85rem]">
      {error && (
        <p className="m-0 rounded-control border border-danger bg-danger/10 px-[0.85rem] py-[0.7rem] text-danger" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="m-0 text-ink-muted" role="status">
          {notice}
        </p>
      )}
      {ready && (
        <>
          {shared && (
            <Card as="section" padding="lg" className="grid gap-[0.85rem]" aria-labelledby="shared-title">
              <h2 id="shared-title" className="m-0 font-ui text-[clamp(1.45rem,2.4vw,1.75rem)] leading-[1.2]">
                Bộ từ được chia sẻ
              </h2>
              <ol className="m-0 grid list-disc gap-[0.45rem] pl-[1.15rem]">
                {shared.map((word, index) => (
                  <li key={index}>
                    <strong lang="en">{word.term}</strong> · {word.meaning}
                  </li>
                ))}
              </ol>
              <Button
                variant="primary"
                className="justify-self-start"
                onClick={() => {
                  if (addMany(shared, 'Bộ từ chia sẻ')) {
                    window.history.replaceState(null, '', window.location.pathname + window.location.search);
                    setShared(null);
                  }
                }}
              >
                Thêm bộ từ vào sổ tay
              </Button>
            </Card>
          )}
          {deck ? (
            <>
              <button
                className="inline-flex items-center gap-[0.4rem] justify-self-start border-0 bg-transparent p-0 text-ui text-link underline underline-offset-[0.2em]"
                type="button"
                onClick={() => setDeck(null)}
              >
                Về sổ tay
              </button>
              <VocabularyPractice words={deck} />
            </>
          ) : (
            <>
              <Card as="section" padding="lg" className="grid gap-[0.85rem]" aria-labelledby="notebook-title">
                <SectionHeading
                  id="notebook-title"
                  action={
                    <Button
                      variant="primary"
                      onClick={() => {
                        setError('');
                        setEditor('new');
                      }}
                    >
                      Thêm từ
                    </Button>
                  }
                >
                  Từ của tôi
                </SectionHeading>
                {editor && (
                  <form className="grid gap-[0.85rem]" onSubmit={save} key={editor === 'new' ? 'new' : editor.id}>
                    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-[0.8rem]">
                      {fields.map(field => (
                        <Field label={field.label} key={field.key}>
                          <input
                            name={field.key}
                            lang={'lang' in field ? field.lang : undefined}
                            required={'required' in field}
                            maxLength={field.max}
                            defaultValue={editor === 'new' ? '' : editor[field.key]}
                            className={fieldControlClass}
                          />
                        </Field>
                      ))}
                      <Field label="Thư mục">
                        <input
                          name="folder"
                          list="notebook-folders"
                          maxLength={60}
                          defaultValue={editor === 'new' ? folder : editor.folder}
                          placeholder={defaultFolder}
                          className={fieldControlClass}
                        />
                      </Field>
                      <datalist id="notebook-folders">
                        {folders.map(name => (
                          <option key={name} value={name} />
                        ))}
                      </datalist>
                    </div>
                    <div className="flex flex-wrap items-center gap-[0.65rem]">
                      <Button type="submit" variant="primary">
                        Lưu từ
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setEditor(null);
                          setError('');
                        }}
                      >
                        Hủy
                      </Button>
                    </div>
                  </form>
                )}
                <details className="rounded-control border border-edge p-[0.65rem]">
                  <summary className="cursor-pointer font-semibold">Nhập nhiều từ</summary>
                  <form className="mt-[0.65rem] grid gap-[0.85rem]" onSubmit={importWords}>
                    <Field label="Dán hai hoặc ba cột từ bảng tính gồm từ, nghĩa và câu ví dụ tùy chọn">
                      <textarea name="rows" rows={4} maxLength={50000} required className={fieldControlClass} />
                    </Field>
                    <Field label="Thư mục nhập">
                      <input name="folder" maxLength={60} placeholder={defaultFolder} className={fieldControlClass} />
                    </Field>
                    <Button type="submit" variant="secondary" className="justify-self-start">
                      Nhập từ
                    </Button>
                  </form>
                </details>
                {!words.length ? (
                  <div className="grid gap-[0.85rem]">
                    <p className="m-0">
                      Sổ tay đang trống. Bạn có thể thêm từ của mình hoặc dùng bộ Văn phòng gồm {sample.length} từ mẫu.
                    </p>
                    <Button variant="secondary" className="justify-self-start" onClick={() => addMany(sample, 'Văn phòng')}>
                      Thêm bộ Văn phòng
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-[0.8rem]">
                      <Field label="Tìm từ hoặc nghĩa">
                        <input
                          type="search"
                          value={search}
                          onChange={event => {
                            setSearch(event.target.value);
                            setShareLink('');
                          }}
                          className={fieldControlClass}
                        />
                      </Field>
                      <Field label="Lọc theo thư mục">
                        <DropdownSelect
                          value={folder}
                          ariaLabel="Lọc theo thư mục"
                          onChange={next => {
                            setFolder(next);
                            setShareLink('');
                          }}
                          options={[
                            { value: '', label: 'Tất cả thư mục' },
                            ...folders.map(name => ({ value: name, label: name })),
                          ]}
                        />
                      </Field>
                    </div>
                    {visible.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-[0.65rem]">
                        <Button variant="primary" onClick={() => setDeck(visible)}>
                          Luyện {visible.length} từ
                        </Button>
                        <Button variant="secondary" onClick={prepareShare}>
                          Tạo liên kết chia sẻ
                        </Button>
                      </div>
                    ) : (
                      <p className="m-0">Không tìm thấy từ phù hợp. Thử đổi từ khóa hoặc thư mục.</p>
                    )}
                    {shareLink && (
                      <Field label={`Liên kết chứa ${visible.length} từ. Chọn và sao chép để gửi.`}>
                        <input
                          type="url"
                          readOnly
                          value={shareLink}
                          onFocus={event => event.target.select()}
                          className={fieldControlClass}
                        />
                      </Field>
                    )}
                  </>
                )}
              </Card>
              <ul className="m-0 grid list-none gap-3 p-0">
                {visible.map(word => (
                  <li key={word.id}>
                    <details className="sketch-surface rounded-control border-2 border-edge bg-surface shadow-card">
                      <summary className="min-h-11 cursor-pointer px-[0.95rem] py-[0.8rem] hover:bg-surface-muted">
                        <strong lang="en">{word.term}</strong>
                        <span className="ms-[0.68rem] text-caption text-ink-muted">{word.folder}</span>
                      </summary>
                      <div className="grid gap-[0.85rem] px-[0.95rem] pb-4">
                        <p className="m-0">
                          <strong>{word.meaning}</strong> {word.ipa} {formatPartOfSpeech(word.part)}
                        </p>
                        {word.example && (
                          <p className="m-0" lang="en">
                            {word.example}
                          </p>
                        )}
                        {word.translation && <p className="m-0">{word.translation}</p>}
                        <div className="flex flex-wrap items-center gap-[0.65rem]">
                          <SpeakButton text={word.term} dialect="en-GB" label="Anh–Anh" />
                          <SpeakButton text={word.term} label="Anh–Mỹ" />
                          <Button
                            variant="secondary"
                            onClick={() => {
                              setEditor(word);
                              setError('');
                              window.scrollTo({ top: 0 });
                            }}
                          >
                            Sửa từ
                          </Button>
                          <button
                            className="inline-flex items-center gap-[0.4rem] border-0 bg-transparent p-0 text-ui text-link underline underline-offset-[0.2em]"
                            type="button"
                            onClick={() => setRemove(word.id)}
                          >
                            Xóa từ
                          </button>
                        </div>
                        {remove === word.id && (
                          <div className="flex flex-wrap items-center gap-[0.65rem]">
                            <span>Xóa “{word.term}” khỏi sổ tay?</span>
                            <Button
                              variant="secondary"
                              onClick={() => {
                                if (persist(words.filter(item => item.id !== word.id), 'Đã xóa từ.')) {
                                  setRemove(null);
                                  if (editor && editor !== 'new' && editor.id === word.id) setEditor(null);
                                }
                              }}
                            >
                              Xác nhận xóa
                            </Button>
                            <button
                              className="inline-flex items-center gap-[0.4rem] border-0 bg-transparent p-0 text-ui text-link underline underline-offset-[0.2em]"
                              type="button"
                              onClick={() => setRemove(null)}
                            >
                              Hủy xóa
                            </button>
                          </div>
                        )}
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  );
}
