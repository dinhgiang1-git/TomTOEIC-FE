'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type { Word } from '../lib/content';
import { normalizeAnswer, readSharedWords, sharedMaxWords, sharedPrefix, shareWords, type NotebookWord } from '../lib/vocabulary';
import { SpeakButton } from './speak-button';
import { VocabularyPractice } from './vocabulary-practice';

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
  return raw.filter((word): word is NotebookWord => word && [word.id, word.folder, ...fields.map(field => word[field.key])].every(value => typeof value === 'string'));
}

export function VocabularyNotebook({ sample }: { sample: Word[] }) {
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
      if (!hash.startsWith(sharedPrefix)) { setShared(null); return; }
      const incoming = readSharedWords(hash);
      setShared(incoming);
      if (!incoming) setError('Liên kết bộ từ không hợp lệ hoặc vượt quá giới hạn.');
    }
    getShared();
    window.addEventListener('hashchange', getShared);
    return () => window.removeEventListener('hashchange', getShared);
  }, []);

  const folders = [...new Set(words.map(word => word.folder))].sort((a, b) => a.localeCompare(b, 'vi'));
  const visible = words.filter(word => (!folder || word.folder === folder) &&
    normalizeAnswer(`${word.term} ${word.meaning}`).includes(normalizeAnswer(search)));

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
    const draft = Object.fromEntries(fields.map(field => [field.key, value(field.key)])) as Word;
    if (!draft.term || !draft.meaning) {
      setError('Hãy nhập từ tiếng Anh và nghĩa tiếng Việt.');
      return;
    }
    const entry = { ...draft, folder: value('folder') || defaultFolder, id: editor && editor !== 'new' ? editor.id : crypto.randomUUID() };
    if (words.some(word => word.id !== entry.id && same(word.folder, entry.folder) && same(word.term, entry.term))) {
      setError('Thư mục này đã có từ đó. Hãy sửa thẻ hiện có hoặc chọn thư mục khác.');
      return;
    }
    const next = words.some(word => word.id === entry.id)
      ? words.map(word => word.id === entry.id ? entry : word) : [...words, entry];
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
    const lines = String(form.get('rows') ?? '').split(/\r?\n/).filter(line => line.trim());
    const incoming = lines.map(line => {
      const [term = '', meaning = '', example = ''] = line.split('\t').map(value => value.trim());
      return { term, meaning, example, ipa: '', part: '', translation: '' };
    });
    if (!incoming.length || incoming.length > importLimit || incoming.some((word, index) => !word.term || !word.meaning ||
      word.term.length > 120 || word.meaning.length > 250 || word.example.length > 500 || lines[index].split('\t').length > 3)) {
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

  return <div className="study-stack">
    {error && <p className="notice" role="alert">{error}</p>}
    {notice && <p className="muted" role="status">{notice}</p>}
    {ready && <>
      {shared && <section className="study-panel study-stack" aria-labelledby="shared-title">
        <h2 id="shared-title">Bộ từ được chia sẻ</h2>
        <ol className="grammar-examples">{shared.map((word, index) => <li key={index}><strong lang="en">{word.term}</strong> · {word.meaning}</li>)}</ol>
        <button className="button primary" type="button" onClick={() => {
          if (addMany(shared, 'Bộ từ chia sẻ')) {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
            setShared(null);
          }
        }}>Thêm bộ từ vào sổ tay</button>
      </section>}
      {deck ? <>
        <button className="text-link" type="button" onClick={() => setDeck(null)}>Về sổ tay</button>
        <VocabularyPractice words={deck} />
      </> : <>
        <section className="study-panel study-stack" aria-labelledby="notebook-title">
          <div className="section-head">
            <h2 id="notebook-title">Từ của tôi</h2>
            <button className="button primary" type="button" onClick={() => { setError(''); setEditor('new'); }}>Thêm từ</button>
          </div>
          {editor && <form className="study-stack" onSubmit={save} key={editor === 'new' ? 'new' : editor.id}>
            <div className="study-fields">
              {fields.map(field => <label className="study-field" key={field.key}>
                <span>{field.label}</span>
                <input name={field.key} lang={'lang' in field ? field.lang : undefined} required={'required' in field}
                  maxLength={field.max} defaultValue={editor === 'new' ? '' : editor[field.key]} />
              </label>)}
              <label className="study-field"><span>Thư mục</span>
                <input name="folder" list="notebook-folders" maxLength={60} defaultValue={editor === 'new' ? folder : editor.folder} placeholder={defaultFolder} />
              </label>
              <datalist id="notebook-folders">{folders.map(name => <option key={name} value={name} />)}</datalist>
            </div>
            <div className="actions">
              <button type="submit" className="button primary">Lưu từ</button>
              <button type="button" className="button secondary" onClick={() => { setEditor(null); setError(''); }}>Hủy</button>
            </div>
          </form>}
          <details className="notebook-import">
            <summary>Nhập nhiều từ</summary>
            <form className="study-stack" onSubmit={importWords}>
              <label className="study-field"><span>Dán hai hoặc ba cột từ bảng tính gồm từ, nghĩa và câu ví dụ tùy chọn</span>
                <textarea name="rows" rows={4} maxLength={50000} required />
              </label>
              <label className="study-field"><span>Thư mục nhập</span><input name="folder" maxLength={60} placeholder={defaultFolder} /></label>
              <button type="submit" className="button secondary">Nhập từ</button>
            </form>
          </details>
          {!words.length ? <div className="study-stack">
            <p>Sổ tay đang trống. Bạn có thể thêm từ của mình hoặc dùng bộ Văn phòng gồm {sample.length} từ mẫu.</p>
            <button className="button secondary" type="button" onClick={() => addMany(sample, 'Văn phòng')}>Thêm bộ Văn phòng</button>
          </div> : <>
            <div className="study-fields">
              <label className="study-field"><span>Tìm từ hoặc nghĩa</span>
                <input type="search" value={search} onChange={event => { setSearch(event.target.value); setShareLink(''); }} />
              </label>
              <label className="study-field"><span>Lọc theo thư mục</span>
                <select value={folder} onChange={event => { setFolder(event.target.value); setShareLink(''); }}>
                  <option value="">Tất cả thư mục</option>
                  {folders.map(name => <option key={name}>{name}</option>)}
                </select>
              </label>
            </div>
            {visible.length > 0 ? <div className="actions">
              <button className="button primary" type="button" onClick={() => setDeck(visible)}>Luyện {visible.length} từ</button>
              <button type="button" className="button secondary" onClick={prepareShare}>Tạo liên kết chia sẻ</button>
            </div> : <p>Không tìm thấy từ phù hợp. Thử đổi từ khóa hoặc thư mục.</p>}
            {shareLink && <label className="study-field">
              <span>Liên kết chứa {visible.length} từ. Chọn và sao chép để gửi.</span>
              <input type="url" readOnly value={shareLink} onFocus={event => event.target.select()} />
            </label>}
          </>}
        </section>
        <ul className="review-list">
          {visible.map(word => <li key={word.id}>
            <details className="review-word">
              <summary><strong lang="en">{word.term}</strong><span className="muted">{word.folder}</span></summary>
              <div className="review-definition study-stack">
                <p><strong>{word.meaning}</strong> {word.ipa} {word.part}</p>
                {word.example && <p lang="en">{word.example}</p>}
                {word.translation && <p>{word.translation}</p>}
                <div className="actions">
                  <SpeakButton text={word.term} dialect="en-GB" label="Anh–Anh" />
                  <SpeakButton text={word.term} label="Anh–Mỹ" />
                  <button className="button secondary" type="button" onClick={() => { setEditor(word); setError(''); window.scrollTo({ top: 0 }); }}>Sửa từ</button>
                  <button className="text-link" type="button" onClick={() => setRemove(word.id)}>Xóa từ</button>
                </div>
                {remove === word.id && <div className="actions">
                  <span>Xóa “{word.term}” khỏi sổ tay?</span>
                  <button className="button secondary" type="button" onClick={() => {
                    if (persist(words.filter(item => item.id !== word.id), 'Đã xóa từ.')) {
                      setRemove(null);
                      if (editor && editor !== 'new' && editor.id === word.id) setEditor(null);
                    }
                  }}>Xác nhận xóa</button>
                  <button className="text-link" type="button" onClick={() => setRemove(null)}>Hủy xóa</button>
                </div>}
              </div>
            </details>
          </li>)}
        </ul>
      </>}
    </>}
  </div>;
}
