'use client';
import { useEffect, useRef, useState } from 'react';
import {
  dictionaryNotebookKey,
  defaultDictionaryNotebook,
  safeNotebookId,
  saveDictionaryEntry,
  type DictionaryEntry,
  type DictionarySaveInput,
} from '../../lib/dictionary-api';
import { ApiError, vocabularyRequest, type ApiNotebook } from '../../lib/vocabulary-api';
import { useProgress } from '../progress-provider';
import { usePreferences } from '../preferences-provider';
import { useAuthModal } from '../auth-modal';
import { Button } from '../ui/button';
export function DictionarySaveControl({
  entry,
  resolveEntry,
  resolverKey = '',
  compact = false,
}: {
  entry?: DictionaryEntry;
  resolveEntry?: (signal: AbortSignal) => Promise<DictionaryEntry>;
  resolverKey?: string;
  compact?: boolean;
}) {
  const { user } = useProgress(),
    { preferences } = usePreferences(),
    login = useAuthModal(),
    en = preferences.language === 'en';
  const [conflict, setConflict] = useState(false),
    [saved, setSaved] = useState(entry?.inNotebook === true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [folders, setFolders] = useState<ApiNotebook[] | null>(null),
    [selected, setSelected] = useState('');
  const pending = useRef<DictionarySaveInput | null>(null),
    request = useRef<AbortController | null>(null),
    lock = useRef(false);
  useEffect(() => {
    request.current?.abort();
    pending.current = null;
    lock.current = false;
    setBusy(false);
    setConflict(false);
    setSaved(entry?.inNotebook === true);
    setError('');
    setFolders(null);
    setSelected('');
    return () => request.current?.abort();
  }, [user?.id, entry?.id, entry?.source, resolverKey]);
  async function chooseFolder() {
    if (!user) {
      login();
      return;
    }
    if (lock.current) return;
    const c = new AbortController();
    request.current = c;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const values = await vocabularyRequest<ApiNotebook[]>('/me/notebooks', {
        private: true,
        signal: c.signal,
      });
      if (!c.signal.aborted) {
        setFolders(values);
        let last = '';
        try {
          last = localStorage.getItem(dictionaryNotebookKey(user.id)) ?? '';
        } catch {}
        setSelected(
          values.some(v => v.id === last)
            ? last
            : (defaultDictionaryNotebook(values)?.id ?? values[0]?.id ?? '')
        );
      }
    } catch {
      if (!c.signal.aborted) setError(en ? 'Folders could not load.' : 'Chưa tải được Sổ tay.');
    } finally {
      if (!c.signal.aborted) {
        lock.current = false;
        setBusy(false);
      }
    }
  }
  async function save() {
    if (!user) {
      login();
      return;
    }
    if (lock.current || saved) return;
    lock.current = true;
    setBusy(true);
    setError('');
    const c = new AbortController();
    request.current = c;
    try {
      if (!pending.current) {
        const resolved = entry ?? (await resolveEntry?.(c.signal));
        if (!resolved) throw Error('No verified entry');
        if (c.signal.aborted) return;
        let notebook = selected;
        if (!notebook)
          try {
            const last = localStorage.getItem(dictionaryNotebookKey(user.id));
            if (safeNotebookId(last)) notebook = last;
          } catch {}
        if (!notebook) {
          const values = await vocabularyRequest<ApiNotebook[]>('/me/notebooks', {
            private: true,
            signal: c.signal,
          });
          if (c.signal.aborted) return;
          notebook = defaultDictionaryNotebook(values)?.id ?? '';
          if (!notebook) {
            notebook = (
              await vocabularyRequest<ApiNotebook>('/me/notebooks', {
                private: true,
                method: 'POST',
                body: { title: 'Từ vừa tra' },
                signal: c.signal,
              })
            ).id;
          }
        }
        if (c.signal.aborted) return;
        pending.current = {
          source: resolved.source,
          entryId: resolved.id,
          notebookId: notebook,
          requestId: crypto.randomUUID(),
        };
      }
      const receipt = await saveDictionaryEntry(pending.current, c.signal);
      if (c.signal.aborted) return;
      setSaved(true);
      setSelected(receipt.notebookId);
      try {
        localStorage.setItem(dictionaryNotebookKey(user.id), receipt.notebookId);
      } catch {}
      window.dispatchEvent(new Event('tomtoeic:dictionary-saved'));
    } catch (cause) {
      if (!c.signal.aborted) {
        if (cause instanceof ApiError && (cause.status === 404 || cause.status === 410)) {
          pending.current = null;
          setSaved(false);
          setSelected('');
          setFolders(null);
          try {
            localStorage.removeItem(dictionaryNotebookKey(user.id));
          } catch {}
          setError(
            en
              ? 'Entry or notebook is no longer available. Choose a notebook and retry.'
              : 'Mục từ hoặc Sổ tay không còn khả dụng. Chọn lại Sổ tay rồi thử lại.'
          );
        } else if (cause instanceof ApiError && cause.status === 409) {
          setConflict(true);
          setError(
            en
              ? 'This request conflicts with a previous operation. Start a new save request if you still want to save this entry.'
              : 'Yêu cầu xung đột với thao tác trước. Bạn có thể bắt đầu yêu cầu mới nếu vẫn muốn lưu mục từ này.'
          );
        } else if (cause instanceof Error && cause.message === 'UNVERIFIED_ENTRY')
          setError(
            en
              ? 'No verified dictionary entry. Add the word with a real meaning manually in your notebook.'
              : 'Chưa có mục từ được xác nhận. Hãy tự thêm từ với nghĩa thật trong Sổ tay.'
          );
        else
          setError(
            en
              ? 'Save is not confirmed. Retry with the same request.'
              : 'Chưa xác nhận lưu được. Bấm lại để thử cùng yêu cầu.'
          );
      }
    } finally {
      if (!c.signal.aborted) {
        lock.current = false;
        setBusy(false);
      }
    }
  }
  return (
    <div className="dictionary-save-control">
      <div className="dictionary-save">
        <Button
          size="sm"
          variant={saved ? 'secondary' : 'primary'}
          disabled={busy || saved || conflict}
          onClick={() => void save()}
        >
          {saved
            ? en
              ? '✓ Saved'
              : '✓ Đã lưu'
            : busy
              ? en
                ? 'Saving…'
                : 'Đang lưu…'
              : compact
                ? en
                  ? '+ Save'
                  : '+ Lưu'
                : en
                  ? '+ Save to notebook'
                  : '+ Lưu Sổ tay'}
        </Button>
        <Button
          size="sm"
          disabled={busy || saved || !!pending.current}
          onClick={() => void chooseFolder()}
          aria-label={en ? 'Choose notebook' : 'Chọn Sổ tay'}
        >
          ▾
        </Button>
      </div>
      {folders && (
        <label className="dictionary-folder">
          {en ? 'Target notebook' : 'Sổ tay đích'}
          <select
            value={selected}
            disabled={busy || !!pending.current}
            onChange={e => {
              setSelected(e.target.value);
              if (user)
                try {
                  localStorage.setItem(dictionaryNotebookKey(user.id), e.target.value);
                } catch {}
            }}
          >
            {!folders.length && (
              <option value="">{en ? 'Create “Từ vừa tra”' : 'Tạo “Từ vừa tra”'}</option>
            )}
            {folders.map(f => (
              <option value={f.id} key={f.id}>
                {f.title}
              </option>
            ))}
          </select>
        </label>
      )}
      {conflict && (
        <Button
          size="sm"
          disabled={busy}
          onClick={() => {
            pending.current = null;
            setConflict(false);
            setError('');
          }}
        >
          {en ? 'Start a new save request' : 'Bắt đầu yêu cầu lưu mới'}
        </Button>
      )}
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
