'use client';

import { AssessmentIcon } from './ui/page-icons';
import { StableContent } from './ui/stable-content';

import { ListSkeleton } from './ui/loading-skeleton';

import { FileUp, Plus, RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { archiveAdminQuestion, importAdminQuestions, loadAdminQuestion, loadAdminQuestions, loadDiagnosticAvailability, saveAdminQuestion, type AdminQuestion, type DiagnosticAvailability, type QuestionDraft } from '../lib/assessment-api';
import { editableQuestion, parseQuestionImport, QuestionDraftError, validateQuestionDraft } from '../lib/question-authoring';
import { ApiError, type ApiPage } from '../lib/vocabulary-api';
import { usePreferences } from './preferences-provider';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Dialog } from './ui/dialog';
import { Field } from './ui/field';

const control = 'min-h-11 w-full rounded-control border border-line bg-surface px-3 py-2 text-ui outline-link';
function errorText(error: unknown, en: boolean) {
  if (error instanceof QuestionDraftError) return `${error.index == null ? '' : (en ? 'Question index ' : 'Câu tại chỉ số ') + error.index + ' · '}${en ? 'Check field: ' : 'Kiểm tra trường: '}${error.field}`;
  return error instanceof ApiError ? error.message : en ? 'The operation was not confirmed. Refresh to check before retrying.' : 'Chưa xác nhận được thao tác. Làm mới để kiểm tra trước khi gửi lại.';
}
export function AdminQuestions() {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const t = (vi: string, english: string) => en ? english : vi;
  const [page, setPage] = useState(0);
  const [part, setPart] = useState(0);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<ApiPage<AdminQuestion> | null>(null);
  const [availability, setAvailability] = useState<DiagnosticAvailability | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editor, setEditor] = useState<AdminQuestion | 'new' | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [archive, setArchive] = useState<AdminQuestion | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [archiveError, setArchiveError] = useState('');
  const mutation = useRef<AbortController | null>(null);
  useEffect(() => { const timer = setTimeout(() => { setQuery(search); setPage(0); }, 300); return () => clearTimeout(timer); }, [search]);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    loadAdminQuestions(controller.signal, page, part || undefined, query).then(value => { if (!controller.signal.aborted) setData(value); }).catch(cause => { if (!controller.signal.aborted) setError(errorText(cause, en)); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    loadDiagnosticAvailability(controller.signal).then(value => { if (!controller.signal.aborted) setAvailability(value); }).catch(() => { if (!controller.signal.aborted) setAvailability(null); });
    return () => controller.abort();
  }, [page, part, query, revision, en]);
  useEffect(() => () => mutation.current?.abort(), []);
  async function confirmArchive() {
    if (!archive || archiving) return;
    const controller = new AbortController(); mutation.current = controller;
    setArchiving(true); setArchiveError('');
    try { await archiveAdminQuestion(archive.id, controller.signal); if (!controller.signal.aborted) { setArchive(null); setRevision(value => value + 1); } }
    catch (cause) { if (!controller.signal.aborted) setArchiveError(errorText(cause, en)); }
    finally { if (!controller.signal.aborted) setArchiving(false); }
  }
  return <div className="grid gap-5">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="flex items-center gap-2.5 m-0 text-page font-bold"><AssessmentIcon /><span className="min-w-0 [overflow-wrap:anywhere]">{t('Ngân hàng câu hỏi đầu vào', 'Diagnostic question bank')}</span></h1><p className="mb-0 mt-2 text-ui text-ink-muted">{t('Soạn nội dung thật, kiểm tra tư liệu và quyền sử dụng trước khi mở bài.', 'Author real content and review materials and usage rights before enabling it.')}</p></div><Button size="sm" disabled={loading} onClick={() => setRevision(value => value + 1)}><RefreshCw size={16} aria-hidden="true" />{t('Làm mới', 'Refresh')}</Button></header>
    <Card className="grid gap-3"><h2 className="m-0 text-learning font-semibold">{availability?.ready ? t('Đủ điều kiện mở kiểm tra', 'Ready to open assessment') : t('Tình trạng ngân hàng', 'Question bank readiness')}</h2>{availability ? <><p className="m-0 text-ui">{availability.activeQuestions}/{availability.requiredQuestions} {t('câu đang mở / tối thiểu', 'active / minimum questions')}</p><div className="flex flex-wrap gap-3 text-caption text-ink-muted">{availability.byPart.map(item => <span key={item.part}>Part {item.part}: {item.questionCount}</span>)}</div>{availability.reasons.length > 0 && <ul className="mb-0 mt-0 grid gap-1 pl-5 text-ui text-ink-muted">{availability.reasons.map((reason, index) => <li key={index}>{reason}</li>)}</ul>}</> : <p className="m-0 text-ui text-ink-muted">{t('Chưa tải được tình trạng mở bài.', 'Readiness status is unavailable.')}</p>}</Card>
    <div className="flex flex-wrap gap-3"><Button variant="primary" onClick={() => setEditor('new')}><Plus size={17} aria-hidden="true" />{t('Soạn câu hỏi', 'Create question')}</Button><Button onClick={() => setImportOpen(true)}><FileUp size={17} aria-hidden="true" />{t('Nhập JSON', 'Import JSON')}</Button></div>
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]"><label><span className="sr-only">{t('Tìm câu hỏi', 'Search questions')}</span><input value={search} onChange={event => setSearch(event.target.value)} maxLength={200} placeholder={t('Tìm theo nội dung hoặc mã nguồn…', 'Search content or source key…')} className={control} /></label><label><span className="sr-only">Part</span><select value={part} onChange={event => { setPart(Number(event.target.value)); setPage(0); }} className={control}><option value={0}>{t('Mọi Part', 'All Parts')}</option>{[1, 2, 3, 4, 5, 6, 7].map(value => <option key={value} value={value}>Part {value}</option>)}</select></label></div>
    <p className="m-0 min-h-6 text-ui text-ink-muted" role={error ? 'alert' : 'status'}>{error || (loading ? t('Đang tải câu hỏi…', 'Loading questions…') : '')}</p>
    <StableContent pending={loading && !error}>{!data ? loading && !error ? <ListSkeleton kind="rows" count={4} /> : <Card className="min-h-48"><p className="m-0 text-ui text-ink-muted">{loading ? t('Đang tải…', 'Loading…') : t('Chưa tải được danh sách.', 'Question list is unavailable.')}</p></Card> : data.items.length === 0 ? <Card><h2 className="m-0 text-section font-bold">{t('Chưa có câu hỏi ở bộ lọc này', 'No questions match this filter')}</h2><p className="mb-0 mt-2 text-ui text-ink-muted">{t('Tạo câu nháp hoặc nhập bộ câu hỏi đã được chuẩn bị. Không có dữ liệu mẫu tự sinh.', 'Create a draft or import your prepared questions. No demo questions are generated.')}</p></Card> : <div className="overflow-x-auto rounded-control border border-line bg-surface"><table className="w-full min-w-[40rem] border-collapse text-left text-ui"><caption className="sr-only">{t('Danh sách câu hỏi', 'Question list')}</caption><thead className="bg-surface-muted"><tr>{[t('Mã / Nội dung', 'Key / Prompt'), 'Part', t('Độ khó', 'Difficulty'), t('Trạng thái', 'State'), t('Thao tác', 'Actions')].map(label => <th key={label} scope="col" className="p-3">{label}</th>)}</tr></thead><tbody>{data.items.map(item => <tr key={item.id} className="border-t border-line"><th scope="row" className="max-w-md p-3 font-normal"><strong className="block text-caption text-link [overflow-wrap:anywhere]">{item.sourceKey}</strong><span className="mt-1 line-clamp-2" lang="en">{item.prompt}</span><span className="mt-1 block text-caption text-ink-muted">v{item.version}</span></th><td className="p-3">{item.part}</td><td className="p-3">{item.difficulty}</td><td className="p-3">{item.active ? t('Đang mở', 'Active') : t('Nháp / Ẩn', 'Draft / Hidden')}</td><td className="p-3"><div className="flex flex-wrap gap-2"><Button size="sm" disabled={loading} onClick={() => setEditor(item)}>{t('Sửa', 'Edit')}</Button><Button size="sm" variant="ghost" disabled={loading} onClick={() => { setArchiveError(''); setArchive(item); }}>{t('Lưu trữ', 'Archive')}</Button></div></td></tr>)}</tbody></table></div>}</StableContent>
    {data && <div className="flex flex-wrap items-center justify-between gap-3 text-ui"><span>{data.total} {t('câu hỏi', 'questions')} · {t('Trang', 'Page')} {page + 1}</span><div className="flex gap-2"><Button size="sm" disabled={loading || page === 0} onClick={() => setPage(value => value - 1)}>{t('Trước', 'Previous')}</Button><Button size="sm" disabled={loading || (page + 1) * data.size >= data.total} onClick={() => setPage(value => value + 1)}>{t('Sau', 'Next')}</Button></div></div>}
    {editor && <QuestionEditor key={editor === 'new' ? 'new' : editor.id} item={editor === 'new' ? undefined : editor} en={en} onClose={() => setEditor(null)} onSaved={() => { setEditor(null); setRevision(value => value + 1); }} />}
    {importOpen && <QuestionImport en={en} onClose={() => setImportOpen(false)} onImported={() => setRevision(value => value + 1)} />}
    <Dialog open={Boolean(archive)} onClose={() => { if (!archiving) setArchive(null); }} ariaLabelledBy="archive-question-title" closeLabel={t('Đóng', 'Close')}><div className="grid gap-4 p-6"><h2 id="archive-question-title" className="m-0 pr-8 text-section font-bold">{t('Lưu trữ câu hỏi này?', 'Archive this question?')}</h2><p className="m-0 text-ui [overflow-wrap:anywhere]">{archive?.sourceKey}</p><p className="m-0 text-ui text-ink-muted">{t('Câu sẽ ngừng được chọn cho bài mới. Các lượt đã làm giữ nguyên nội dung.', 'This question stops appearing in new attempts. Existing attempts retain their snapshots.')}</p><p className="m-0 min-h-6 text-ui text-ink-muted" role="alert">{archiveError}</p><Button disabled={archiving} onClick={() => void confirmArchive()}>{archiving ? t('Đang lưu…', 'Saving…') : t('Xác nhận lưu trữ', 'Confirm archive')}</Button></div></Dialog>
  </div>;
}
function blankQuestion(): QuestionDraft { return { sourceKey: '', part: 5, skillTag: '', difficulty: 0, prompt: '', options: ['A', 'B', 'C', 'D'].map(key => ({ key, text: '' })), correctKey: 'A', explanationVi: '', active: false, mediaReviewed: false }; }
function QuestionEditor({ item, en, onClose, onSaved }: { item?: AdminQuestion; en: boolean; onClose: () => void; onSaved: () => void }) {
  const t = (vi: string, english: string) => en ? english : vi;
  const [draft, setDraft] = useState<QuestionDraft>(() => item ? editableQuestion(item) : blankQuestion());
  const [version, setVersion] = useState(item?.version);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [stale, setStale] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  function set<K extends keyof QuestionDraft>(key: K, value: QuestionDraft[K]) { setDraft(current => ({ ...current, [key]: value })); }
  function setPart(part: number) { const keys = part === 2 ? ['A', 'B', 'C'] : ['A', 'B', 'C', 'D']; setDraft(current => ({ ...current, part, options: keys.map(key => ({ key, text: current.options.find(option => option.key === key)?.text ?? '' })), correctKey: keys.includes(current.correctKey) ? current.correctKey : 'A' })); }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy || stale) return;
    try {
      const value = validateQuestionDraft({ ...draft, ...(item ? { expectedVersion: version } : {}) });
      setBusy(true); setError(''); const controller = new AbortController(); request.current = controller;
      await saveAdminQuestion(value, controller.signal, item?.id);
      if (!controller.signal.aborted) onSaved();
    } catch (cause) { if (!request.current?.signal.aborted) { setError(errorText(cause, en)); if (cause instanceof ApiError && cause.status === 409 && item) setStale(true); } }
    finally { if (!request.current?.signal.aborted) setBusy(false); }
  }
  async function reload() {
    if (!item || busy) return;
    setBusy(true); const controller = new AbortController(); request.current = controller;
    try { const value = await loadAdminQuestion(item.id, controller.signal); if (!controller.signal.aborted) { setDraft(editableQuestion(value)); setVersion(value.version); setStale(false); setError(''); } }
    catch (cause) { if (!controller.signal.aborted) setError(errorText(cause, en)); }
    finally { if (!controller.signal.aborted) setBusy(false); }
  }
  return <Dialog open onClose={() => { if (!busy) onClose(); }} size="settings" className="[--modal-width-settings:64rem]" ariaLabelledBy="question-editor-title" closeLabel={t('Đóng', 'Close')}><form onSubmit={save} className="grid gap-5 p-5 sm:p-7"><h2 id="question-editor-title" className="m-0 pr-8 text-section font-bold">{item ? t('Sửa câu hỏi', 'Edit question') : t('Soạn câu hỏi', 'Create question')}</h2><fieldset disabled={busy} className="m-0 grid min-w-0 gap-4 border-0 p-0 disabled:opacity-65"><legend className="sr-only">{t('Nội dung câu hỏi', 'Question content')}</legend>
    <div className="grid gap-4 sm:grid-cols-3"><Field label={t('Mã nguồn ổn định', 'Stable source key')} inputId="question-source-key"><input id="question-source-key" value={draft.sourceKey} onChange={event => set('sourceKey', event.target.value)} required pattern="[a-zA-Z0-9_-]+" maxLength={120} readOnly={Boolean(item)} className={control} /></Field><Field label="Part" inputId="question-part"><select id="question-part" value={draft.part} onChange={event => setPart(Number(event.target.value))} className={control}>{[1, 2, 3, 4, 5, 6, 7].map(value => <option key={value} value={value}>Part {value}</option>)}</select></Field><Field label={t('Độ khó (-3 đến 3)', 'Difficulty (-3 to 3)')} inputId="question-difficulty"><input id="question-difficulty" type="number" min={-3} max={3} step="any" required value={draft.difficulty} onChange={event => set('difficulty', Number(event.target.value))} className={control} /></Field></div>
    <Field label={t('Mã kỹ năng', 'Skill tag')} inputId="question-skill"><input id="question-skill" value={draft.skillTag} onChange={event => set('skillTag', event.target.value)} required pattern="[a-z0-9_]+" maxLength={64} className={control} /></Field>
    <Field label={t('Đề bài', 'Prompt')} inputId="question-prompt"><textarea id="question-prompt" lang="en" rows={3} value={draft.prompt} onChange={event => set('prompt', event.target.value)} required maxLength={5000} className={control} /></Field>
    <Field label={t('Đoạn đọc (Part 6/7)', 'Passage (Parts 6/7)')} inputId="question-passage"><textarea id="question-passage" lang="en" rows={5} value={draft.passage ?? ''} onChange={event => set('passage', event.target.value)} required={draft.active && draft.part >= 6} maxLength={20000} className={control} /></Field>
    <fieldset className="m-0 grid gap-3 rounded-control border border-line p-4"><legend className="px-2 text-ui font-semibold">{t('Lựa chọn và đáp án đúng', 'Choices and correct answer')}</legend>{draft.options.map(option => <label key={option.key} className="flex items-start gap-3"><input type="radio" name="question-correct" value={option.key} checked={draft.correctKey === option.key} onChange={() => set('correctKey', option.key)} className="mt-3 h-5 w-5 shrink-0" aria-label={t(`Đáp án đúng ${option.key}`, `Correct answer ${option.key}`)} /><span className="mt-2 text-ui font-semibold">{option.key}</span><input value={option.text} onChange={event => set('options', draft.options.map(item => item.key === option.key ? { ...item, text: event.target.value } : item))} lang="en" required={draft.part > 2} maxLength={2000} className={control} aria-label={t(`Nội dung ${option.key}`, `Option ${option.key} text`)} /></label>)}<p className="m-0 text-caption text-ink-muted">{t('Part 1/2 có thể để trống chữ nếu các lựa chọn đã nằm trong audio.', 'Parts 1/2 may leave option text empty when choices are provided in audio.')}</p></fieldset>
    <Field label={t('Giải thích tiếng Việt', 'Vietnamese explanation')} inputId="question-explanation"><textarea id="question-explanation" lang="vi" rows={4} value={draft.explanationVi} onChange={event => set('explanationVi', event.target.value)} required maxLength={10000} className={control} /></Field>
    <div className="grid gap-4 sm:grid-cols-2"><Field label="Audio URL (HTTPS)" inputId="question-audio"><input id="question-audio" type="url" pattern="https://.*" value={draft.audioUrl ?? ''} onChange={event => set('audioUrl', event.target.value)} required={draft.active && draft.part <= 4} maxLength={500} className={control} /></Field><Field label={t('Ảnh URL (HTTPS)', 'Image URL (HTTPS)')} inputId="question-image"><input id="question-image" type="url" pattern="https://.*" value={draft.imageUrl ?? ''} onChange={event => set('imageUrl', event.target.value)} required={draft.active && draft.part === 1} maxLength={500} className={control} /></Field></div>
    <Field label={t('Nguồn nội dung (HTTPS)', 'Content source (HTTPS)')} inputId="question-source-url"><input id="question-source-url" type="url" pattern="https://.*" value={draft.sourceUrl ?? ''} onChange={event => set('sourceUrl', event.target.value)} required={draft.active} maxLength={1000} className={control} /></Field><Field label={t('Ghi chú quyền sử dụng', 'Usage rights note')} inputId="question-rights"><textarea id="question-rights" rows={2} value={draft.rightsNote ?? ''} onChange={event => set('rightsNote', event.target.value)} required={draft.active} maxLength={2000} className={control} /></Field>
    <label className="flex items-start gap-3 text-ui"><input type="checkbox" checked={draft.mediaReviewed} onChange={event => set('mediaReviewed', event.target.checked)} required={draft.active && draft.part <= 4} className="mt-1 h-5 w-5 shrink-0" /><span>{t('Tôi đã nghe/xem và kiểm tra tư liệu khớp với câu hỏi.', 'I have reviewed the media and confirmed it matches this question.')}</span></label><label className="flex items-start gap-3 text-ui"><input type="checkbox" checked={draft.active} onChange={event => set('active', event.target.checked)} className="mt-1 h-5 w-5 shrink-0" /><span>{t('Mở sử dụng câu hỏi này (cần đủ nguồn, quyền và tư liệu).', 'Enable this question (requires reviewed sources, rights and materials).')}</span></label>
    <details className="text-caption text-ink-muted"><summary className="cursor-pointer">{t('JSON của bản đang sửa', 'Current draft JSON')}</summary><textarea readOnly rows={6} value={JSON.stringify({ ...draft, ...(item ? { expectedVersion: version } : {}) }, null, 2)} className={`${control} mt-2 font-mono text-caption`} aria-label={t('JSON bản nháp', 'Draft JSON')} /></details>
  </fieldset><p className="m-0 min-h-6 text-ui text-ink-muted" role="alert">{error}</p><div className="flex flex-wrap gap-3"><Button type="submit" variant="primary" disabled={busy || stale}>{busy ? t('Đang lưu…', 'Saving…') : draft.active ? t('Lưu và mở sử dụng', 'Save and enable') : t('Lưu nháp', 'Save draft')}</Button><Button disabled={busy} onClick={onClose}>{t('Hủy', 'Cancel')}</Button>{stale && <Button disabled={busy} onClick={() => void reload()}>{t('Tải bản máy chủ (bỏ sửa)', 'Reload server version (discard edits)')}</Button>}</div></form></Dialog>;
}
function QuestionImport({ en, onClose, onImported }: { en: boolean; onClose: () => void; onImported: () => void }) {
  const t = (vi: string, english: string) => en ? english : vi;
  const [raw, setRaw] = useState('');
  const [staged, setStaged] = useState<QuestionDraft[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const request = useRef<AbortController | null>(null);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; request.current?.abort(); }; }, []);
  function update(value: string) { setRaw(value); setStaged(null); setError(''); setSuccess(''); }
  function inspect() { try { setStaged(parseQuestionImport(raw)); setError(''); } catch (cause) { setStaged(null); setError(cause instanceof SyntaxError ? t('JSON chưa đúng cú pháp.', 'Invalid JSON syntax.') : errorText(cause, en)); } }
  async function commit() {
    if (!staged || busy) return;
    setBusy(true); setError(''); const controller = new AbortController(); request.current = controller;
    try { const result = await importAdminQuestions(staged, controller.signal); if (!controller.signal.aborted) { setSuccess(t(`Đã nhập: ${result.inserted} mới, ${result.updated} cập nhật, ${result.unchanged} giữ nguyên.`, `Imported: ${result.inserted} new, ${result.updated} updated, ${result.unchanged} unchanged.`)); setStaged(null); onImported(); } }
    catch (cause) { if (!controller.signal.aborted) setError(errorText(cause, en)); }
    finally { if (!controller.signal.aborted) setBusy(false); }
  }
  return <Dialog open size="settings" className="[--modal-width-settings:60rem]" onClose={() => { if (!busy) onClose(); }} ariaLabelledBy="question-import-title" closeLabel={t('Đóng', 'Close')}><div className="grid gap-4 p-5 sm:p-7"><h2 id="question-import-title" className="m-0 pr-8 text-section font-bold">{t('Nhập bộ câu hỏi JSON', 'Import question JSON')}</h2><p className="m-0 text-ui text-ink-muted">{t('Tối đa 500 câu, dạng mảng hoặc {"questions": [...]}. Mã sourceKey phải ổn định; sửa câu đã có cần expectedVersion hiện tại. Nếu một câu lỗi, cả lô không được ghi.', 'Up to 500 questions as an array or {"questions": [...]}. Keep sourceKey stable; changed existing questions need their current expectedVersion. Any failure rejects the whole batch.')}</p><label className="grid gap-2 text-ui"><span>{t('Chọn file JSON (tối đa 10 MiB)', 'Choose JSON file (up to 10 MiB)')}</span><input type="file" accept=".json,application/json" disabled={busy} onChange={async event => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; if (!file) return; if (file.size > 10 * 1024 * 1024) { setError(t('File vượt 10 MiB.', 'File exceeds 10 MiB.')); return; } try { const value = await file.text(); if (alive.current) update(value); } catch { if (alive.current) setError(t('Chưa đọc được file.', 'Could not read this file.')); } }} /></label><label className="grid gap-2 text-ui"><span>JSON</span><textarea rows={12} value={raw} onChange={event => update(event.target.value)} maxLength={10 * 1024 * 1024} disabled={busy} placeholder={'{"questions": []}'} className={`${control} font-mono text-caption`} /></label><Button className="justify-self-start" disabled={busy || !raw.trim()} onClick={inspect}>{t('Kiểm tra JSON', 'Validate JSON')}</Button>
    {staged && <Card><h3 className="mb-3 mt-0 text-learning font-semibold">{staged.length} {t('câu sẵn sàng gửi', 'questions ready to submit')}</h3><ul className="m-0 grid max-h-48 list-none gap-2 overflow-y-auto p-0 text-ui">{staged.map((item, index) => <li key={item.sourceKey} className="[overflow-wrap:anywhere]">{index} · {item.sourceKey} · Part {item.part} · {item.active ? t('Mở sử dụng', 'Enabled') : t('Nháp', 'Draft')}</li>)}</ul><Button variant="primary" className="mt-4" disabled={busy} onClick={() => void commit()}>{busy ? t('Đang nhập…', 'Importing…') : t(`Xác nhận nhập ${staged.length} câu`, `Confirm import of ${staged.length} questions`)}</Button></Card>}
    <p className="m-0 min-h-6 text-ui text-ink-muted" role={error ? 'alert' : 'status'}>{error || success}</p><Button className="justify-self-start" disabled={busy} onClick={onClose}>{t('Đóng', 'Close')}</Button></div></Dialog>;
}
