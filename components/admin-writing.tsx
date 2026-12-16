'use client';

import { WritingIcon } from './ui/page-icons';
import { StableContent } from './ui/stable-content';
import { CheckCircle2, FileUp } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { archiveAdminWriting, importAdminWriting, loadAdminWriting, saveAdminWriting, writingTypeLabel, type AdminWritingPrompt, type WritingPromptDraft } from '../lib/writing-api';
import { editableWritingPrompt, parseWritingPrompt, WritingDraftError } from '../lib/writing-authoring';
import { ApiError } from '../lib/vocabulary-api';
import { usePreferences } from './preferences-provider';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { ListSkeleton } from './ui/loading-skeleton';
import { Card } from './ui/card';
import { Dialog } from './ui/dialog';

const defaultRubric = [
  { key: 'task_completion', label: 'Task completion', weight: 30, description: 'Addresses all prompt requirements accurately and thoroughly.' },
  { key: 'grammar', label: 'Grammar', weight: 25, description: 'Uses accurate sentence structure, tense, and punctuation.' },
  { key: 'vocabulary', label: 'Vocabulary', weight: 25, description: 'Uses appropriate workplace and TOEIC vocabulary.' },
  { key: 'organization', label: 'Organization', weight: 20, description: 'Presents ideas coherently with clear flow and transitions.' },
];
const blank: WritingPromptDraft = {
  slug: '',
  title: '',
  taskType: 'EMAIL_REPLY',
  instructions: '',
  minWords: 50,
  maxWords: 150,
  timeLimitSeconds: 600,
  rubric: defaultRubric,
  published: false,
  sourceUrl: '',
  rightsNote: '',
};
export function AdminWriting() {
  const { preferences } = usePreferences(); const en = preferences.language === 'en'; const t = (vi: string, english: string) => en ? english : vi;
  const [items, setItems] = useState<AdminWritingPrompt[] | null>(null); const [error, setError] = useState(false); const [loading, setLoading] = useState(true); const [revision, setRevision] = useState(0);
  const [editor, setEditor] = useState<{ item?: AdminWritingPrompt; importing: boolean } | null>(null); const [archive, setArchive] = useState<AdminWritingPrompt | null>(null);
  const [busy, setBusy] = useState(false); const [removeError, setRemoveError] = useState(false); const request = useRef<AbortController | null>(null);
  useEffect(() => { const controller = new AbortController(); setLoading(true); setError(false); loadAdminWriting(controller.signal).then(data => { if (!controller.signal.aborted) setItems(data.items); }).catch(() => { if (!controller.signal.aborted) setError(true); }).finally(() => { if (!controller.signal.aborted) setLoading(false); }); return () => controller.abort(); }, [revision]);
  useEffect(() => () => request.current?.abort(), []);
  async function remove() {
    if (!archive || busy) return; const controller = new AbortController(); request.current = controller; setBusy(true); setRemoveError(false);
    try { await archiveAdminWriting(archive.id, controller.signal); if (!controller.signal.aborted) { setArchive(null); setRevision(value => value + 1); } }
    catch { if (!controller.signal.aborted) setRemoveError(true); } finally { if (!controller.signal.aborted) setBusy(false); }
  }
  return <section className="grid gap-4"><header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="flex items-center gap-2.5 m-0 text-section font-bold"><WritingIcon /><span className="min-w-0 [overflow-wrap:anywhere]">{t('Bài luyện viết', 'Writing tasks')}</span></h1><p className="mb-0 mt-2 text-ui text-ink-muted">{t('Soạn đề, nhập JSON và kiểm tra tiêu chí chấm điểm TOEIC Writing (AI & Heuristic).', 'Draft prompts, import JSON, and validate TOEIC Writing grading rubrics (AI & Heuristic).')}</p></div><div className="flex flex-wrap gap-2"><Button disabled={loading} onClick={() => setRevision(value => value + 1)}>{t('Làm mới', 'Refresh')}</Button><Button onClick={() => setEditor({ importing: true })}><FileUp size={16} aria-hidden="true" />{t('Nhập JSON', 'Import JSON')}</Button><Button variant="primary" onClick={() => setEditor({ importing: false })}>{t('Tạo bài viết', 'Create task')}</Button></div></header>
    {error && <p role="alert">{t('Chưa tải được danh sách mới nhất. Hãy làm mới.', 'The latest list could not load. Please refresh.')}</p>}
    <StableContent pending={loading && !error}>{!items && loading ? <ListSkeleton kind="rows" count={4} /> : !items ? <p role="status">{t('Danh sách chưa khả dụng.', 'The list is unavailable.')}</p> : !items.length ? <Card><p className="m-0">{t('Chưa có bài viết. Tạo bản nháp hoặc nhập nội dung có quyền sử dụng.', 'No writing tasks yet. Create a draft or import content you have permission to use.')}</p></Card> : <div className="grid gap-3">{items.map(item => <Card key={item.id} className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="m-0 text-ui font-bold">{item.title}</h2><p className="mb-0 mt-1 text-caption text-ink-muted">{item.slug} · v{item.version} · {writingTypeLabel(item.taskType, en)} · {item.published ? t('Đã xuất bản', 'Published') : t('Bản nháp', 'Draft')}</p></div><div className="flex gap-2"><Button size="sm" onClick={() => setEditor({ item, importing: false })}>{t('Chỉnh sửa', 'Edit')}</Button><Button size="sm" onClick={() => { setArchive(item); setRemoveError(false); }}>{t('Lưu trữ', 'Archive')}</Button></div></Card>)}</div>}</StableContent>
    <p className="m-0 text-caption text-ink-muted">{t('Hiển thị tối đa 100 bài cập nhật gần nhất. Sửa hoặc lưu trữ đề không thay đổi bản đề trong bài học viên đã bắt đầu.', 'Shows up to 100 recently updated tasks. Editing or archiving does not change snapshots in existing learner attempts.')}</p>
    {editor && <WritingPromptEditor key={editor.item?.id ?? String(editor.importing)} {...editor} en={en} close={() => setEditor(null)} saved={() => { setEditor(null); setRevision(value => value + 1); }} />}
    <Dialog open={Boolean(archive)} onClose={() => { if (!busy) setArchive(null); }} ariaLabelledBy="archive-writing-title" closeLabel={t('Đóng', 'Close')}><div className="grid gap-4 p-6"><h2 id="archive-writing-title" className="m-0 pr-8 text-section font-bold">{t('Lưu trữ bài viết này?', 'Archive this task?')}</h2><p className="m-0 text-ui">{archive?.title}</p><p className="m-0 text-ui text-ink-muted">{t('Ngừng mở lượt mới. Bài đã viết và bản đề cũ vẫn được giữ lại.', 'Stops new attempts. Existing responses and prompt snapshots are retained.')}</p><p role="alert" className="m-0 min-h-7 text-ui">{removeError && t('Chưa xác nhận lưu trữ. Hãy thử lại.', 'Archive could not be confirmed. Please retry.')}</p><Button disabled={busy} onClick={() => void remove()}>{busy ? t('Đang lưu…', 'Saving…') : t('Xác nhận lưu trữ', 'Confirm archive')}</Button></div></Dialog>
  </section>;
}
function WritingPromptEditor({ item, importing, en, close, saved }: { item?: AdminWritingPrompt; importing: boolean; en: boolean; close: () => void; saved: () => void }) {
  const t = (vi: string, english: string) => en ? english : vi;
  const [source, setSource] = useState(() => JSON.stringify(item ? editableWritingPrompt(item) : blank, null, 2));
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [fileError, setFileError] = useState('');
  const request = useRef<AbortController | null>(null); const lock = useRef(false); const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; request.current?.abort(); }; }, []);

  const validation = useMemo(() => {
    try {
      const parsed = parseWritingPrompt(source);
      return { ok: true as const, draft: parsed };
    } catch (cause) {
      const msg = cause instanceof WritingDraftError ? cause.message : 'JSON';
      return { ok: false as const, field: msg };
    }
  }, [source]);

  async function save() {
    if (lock.current) return; setError('');
    if (!validation.ok) {
      setError(t('Kiểm tra trường: ', 'Check field: ') + validation.field);
      return;
    }
    const draft: WritingPromptDraft = { ...validation.draft, ...(item ? { expectedVersion: item.version } : {}) };
    lock.current = true; setBusy(true); const controller = new AbortController(); request.current = controller;
    try { if (importing) await importAdminWriting(draft, controller.signal); else await saveAdminWriting(draft, controller.signal, item?.id); if (!controller.signal.aborted) saved(); }
    catch (cause) { if (!controller.signal.aborted) setError(cause instanceof ApiError && cause.status === 409 ? t('Dữ liệu hoặc phiên bản đã thay đổi. Giữ JSON này và tải lại danh sách trước khi sửa tiếp.', 'Content or version changed. Keep this JSON and reload the list before editing again.') : t('Chưa xác nhận lưu. JSON vẫn được giữ ở đây; hãy thử lại hoặc kiểm tra danh sách.', 'Saving is unconfirmed. Your JSON is kept here; retry or check the list.')); }
    finally { if (!controller.signal.aborted) { lock.current = false; setBusy(false); } }
  }
  return <Dialog open size="settings" className="[--modal-width-settings:65rem]" onClose={() => { if (!busy) close(); }} ariaLabelledBy="writing-editor-title" closeLabel={t('Đóng', 'Close')}><form onSubmit={event => { event.preventDefault(); void save(); }} className="grid gap-4 p-5 sm:p-7"><h2 id="writing-editor-title" className="m-0 pr-8 text-section font-bold">{importing ? t('Nhập bài viết từ JSON', 'Import writing JSON') : item ? t('Chỉnh sửa bài viết', 'Edit writing task') : t('Tạo bài viết nháp', 'Create writing draft')}</h2>
    <label className="grid gap-1.5 text-ui">
      <span className="font-semibold">{t('Tải file .json (tối đa 5 MiB)', 'Upload .json file (up to 5 MiB)')}</span>
      <input type="file" accept=".json,application/json" disabled={busy} onChange={async event => {
        const file = event.currentTarget.files?.[0]; event.currentTarget.value = '';
        setFileError(''); setError('');
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) { setFileError(t('File vượt quá 5 MiB.', 'File exceeds 5 MiB.')); return; }
        try { const text = await file.text(); if (alive.current) setSource(text); }
        catch { if (alive.current) setFileError(t('Chưa đọc được file.', 'Could not read file.')); }
      }} className="text-caption" />
    </label>
    {fileError && <p role="alert" className="m-0 text-caption text-danger">{fileError}</p>}
    <label htmlFor="writing-prompt-json" className="text-ui font-semibold">{t('Nội dung và tiêu chí', 'Content and rubric')} (JSON)</label>
    <textarea id="writing-prompt-json" value={source} disabled={busy} onChange={event => { setSource(event.target.value); setError(''); }} spellCheck={false} className="h-[22rem] w-full resize-y rounded-control border border-edge bg-surface p-4 font-mono text-ui text-ink outline-link" />
    <div className={`grid gap-2 rounded-control border p-3.5 text-ui ${validation.ok ? 'border-success/50 bg-success/10' : 'border-warning bg-warning/15'}`} aria-live="polite">
      {validation.ok ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="success" size="sm"><CheckCircle2 size={13} aria-hidden="true" />{t('Hợp lệ · Sẵn sàng lưu', 'Valid · Ready to save')}</Badge>
            <Badge tone="accent" size="sm">{writingTypeLabel(validation.draft.taskType, en)}</Badge>
            <Badge tone="neutral" size="sm">{validation.draft.published ? t('Sẽ xuất bản', 'Will publish') : t('Bản nháp', 'Draft')}</Badge>
          </div>
          <p className="m-0 font-semibold text-ink">{validation.draft.title} <span className="font-normal text-ink-muted">({validation.draft.slug})</span></p>
          <p className="m-0 text-caption text-ink-muted">{validation.draft.minWords}–{validation.draft.maxWords} {t('từ', 'words')} · {Math.ceil(validation.draft.timeLimitSeconds / 60)} {t('phút', 'min')} · {validation.draft.rubric.length} {t('tiêu chí', 'criteria')} ({validation.draft.rubric.reduce((sum, r) => sum + r.weight, 0)}%)</p>
        </>
      ) : (
        <p className="m-0 text-ui text-ink">{t('Cần kiểm tra trường: ', 'Needs attention: ')}<code className="font-mono font-semibold">{validation.field}</code></p>
      )}
    </div>
    <details className="rounded-control border border-line p-3 text-caption text-ink-muted"><summary className="cursor-pointer font-semibold">{t('Cấu trúc và điều kiện xuất bản', 'Schema and publication requirements')}</summary><p>{t('taskType: PHOTO_SENTENCE, EMAIL_REPLY hoặc OPINION. minWords/maxWords: 0–1000 và 1–1000; timeLimitSeconds: 30–3600. rubric có 1–8 tiêu chí, key không trùng, tổng weight = 100. Mỗi tiêu chí gồm key, label, weight, description.', 'taskType: PHOTO_SENTENCE, EMAIL_REPLY or OPINION. minWords/maxWords: 0–1000 and 1–1000; timeLimitSeconds: 30–3600. rubric has 1–8 criteria with unique keys and total weight = 100. Each criterion has key, label, weight, description.')}</p><p>{t('published=true cần sourceUrl HTTPS, rightsNote; bài theo ảnh cần imageUrl HTTPS. Để published=false khi đang soạn. Nhập lại slug đã có với nội dung khác cần expectedVersion hiện tại.', 'published=true requires an HTTPS sourceUrl and rightsNote; photo tasks require an HTTPS imageUrl. Keep published=false while drafting. Changing an existing slug through import requires its current expectedVersion.')}</p></details>
    {error && <p role="alert" className="m-0 text-ui text-danger">{error}</p>}
    <Button type="submit" variant="primary" disabled={busy || !validation.ok}>{busy ? t('Đang lưu…', 'Saving…') : importing ? t('Nhập nội dung', 'Import content') : t('Lưu bài viết', 'Save task')}</Button>
  </form></Dialog>;
}
