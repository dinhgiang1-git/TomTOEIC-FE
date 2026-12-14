'use client';

import { useRef, useState } from 'react';
import type { Word } from '../lib/content';
import { vocabularyRequest, type ApiNotebook } from '../lib/vocabulary-api';
import { useApiResource } from './use-api-resource';
import { useProgress } from './progress-provider';
import { usePreferences } from './preferences-provider';
import { useAuthModal } from './auth-modal';
import { ApiFeedback } from './api-feedback';
import { Dialog } from './ui/dialog';
import { Button } from './ui/button';
import { DropdownSelect } from './ui/dropdown-select';

export function NotebookCopy({ word, onClose }: { word: Word; onClose: () => void }) {
  const { user } = useProgress();
  const { preferences } = usePreferences();
  const login = useAuthModal();
  const en = preferences.language === 'en';
  const folders = useApiResource<ApiNotebook[]>(user ? '/me/notebooks' : null, true, user?.id);
  const [selected, setSelected] = useState('');
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const lock = useRef(false);
  return <Dialog open onClose={() => { if (!busy) onClose(); }} size="compact" ariaLabelledBy="copy-word-title" closeLabel={en ? 'Close' : 'Đóng'}>
    <h2 id="copy-word-title" className="mt-0 text-xl">{en ? 'Copy to notebook' : 'Thêm vào sổ tay'} · {word.term}</h2>
    {!user ? <Button onClick={() => { onClose(); login(); }}>{en ? 'Sign in' : 'Đăng nhập'}</Button> : !folders.data ? <ApiFeedback error={folders.error} retry={folders.retry} /> :
      <form className="grid gap-4" onSubmit={async event => {
        event.preventDefault(); if (lock.current || !user) return; lock.current = true; setBusy(true); setError('');
        try {
          let id = selected || folders.data?.[0]?.id;
          if (title.trim()) {
            id = (await vocabularyRequest<ApiNotebook>('/me/notebooks', { private: true, method: 'POST', body: { title: title.trim() } })).id;
            setSelected(id); setTitle(''); folders.retry();
          }
          if (!id) throw new Error(en ? 'Choose or create a folder.' : 'Chọn hoặc tạo thư mục.');
          await vocabularyRequest(`/me/notebooks/${id}/words/${word.id}/copy`, { private: true, method: 'POST' });
          setNotice(en ? 'Word copied to your notebook.' : 'Đã thêm từ vào sổ tay.');
        } catch (error) { setError(error instanceof Error ? error.message : 'Save failed'); }
        finally { lock.current = false; setBusy(false); }
      }}>
        {notice ? <><p role="status">{notice}</p><Button onClick={onClose}>{en ? 'Done' : 'Xong'}</Button></> : <>
          {folders.data.length > 0 && (
            <div className="grid gap-2">
              <span className="text-sm font-medium text-ink">{en ? 'Folder' : 'Thư mục'}</span>
              <DropdownSelect
                disabled={busy}
                ariaLabel={en ? 'Folder' : 'Thư mục'}
                value={selected || folders.data[0].id}
                onChange={setSelected}
                options={folders.data.map(folder => ({ value: folder.id, label: folder.title }))}
              />
            </div>
          )}
          <label className="grid gap-2">{en ? 'Or create a new folder' : 'Hoặc tạo thư mục mới'}<input className="rounded-control border border-edge bg-surface p-3" disabled={busy} maxLength={250} required={!folders.data.length} value={title} onChange={event => setTitle(event.target.value)} /></label>
          {error && <p role="alert" className="text-danger">{error}</p>}
          <Button type="submit" variant="primary" disabled={busy}>{en ? 'Copy word' : 'Thêm từ'}</Button>
        </>}
      </form>}
  </Dialog>;
}
