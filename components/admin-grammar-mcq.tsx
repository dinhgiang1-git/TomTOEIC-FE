'use client';
import { useEffect, useRef, useState } from 'react';
import { grammarBookPath, grammarLessonPath, grammarPatternPath, type GrammarBookDto, type GrammarLessonDto, type GrammarPatternDto, type GrammarExampleDto } from '../lib/grammar-api';
import { type ApiPage } from '../lib/vocabulary-api';
import { grammarTraps, loadAdminGrammarMcq, suggestGrammarMcq, validateAdminGrammarMcq, saveAdminGrammarMcq, type GrammarMcqDraft, type StoredGrammarMcq } from '../lib/grammar-mcq-api';
import { useGrammarResource } from './use-grammar-resource';
import { Card } from './ui/card';
import { Button } from './ui/button';
const control = 'w-full min-h-10 rounded-control border border-edge bg-surface px-3 py-2';
function emptyDraft(patternId = '', exampleId = ''): GrammarMcqDraft {return {id:null,revision:0,patternId,exampleId,blankStart:0,blankEnd:0,options:['','','',''],correctIndex:0,explanations:['','','',''],trap:'SV_AGREEMENT',published:false,reviewed:false};}
export function AdminGrammarMcq() {
  const [book, setBook] = useState(''), [lesson, setLesson] = useState(''), [pattern, setPattern] = useState('');
  const books = useGrammarResource<GrammarBookDto[]>('/books');
  const lessons = useGrammarResource<GrammarLessonDto[]>(book ? `${grammarBookPath(book)}/lessons` : null);
  const patterns = useGrammarResource<GrammarPatternDto[]>(book && lesson ? `${grammarLessonPath(book,lesson)}/patterns` : null);
  const selectedPattern = patterns.data?.find(p=>p.id===pattern);
  const examples = useGrammarResource<ApiPage<GrammarExampleDto>>(selectedPattern ? `${grammarPatternPath(book,lesson,selectedPattern.slug)}/examples?size=200` : null);
  const [draft, setDraft] = useState<GrammarMcqDraft>(()=>emptyDraft());
  const [stored, setStored] = useState<StoredGrammarMcq[]>([]), [suggestions, setSuggestions] = useState<GrammarMcqDraft[]>([]);
  const [message, setMessage] = useState(''), [busy, setBusy] = useState(false), [reload, setReload] = useState(0);
  const request = useRef<AbortController|null>(null);
  const scope = `${book}:${lesson}:${pattern}`; const currentScope = useRef(scope); currentScope.current=scope;
  const source = examples.data?.items.find(e=>e.id===draft.exampleId)?.exampleEn;
  useEffect(()=>{setDraft(emptyDraft(pattern));setStored([]);setSuggestions([]);setMessage('');request.current?.abort();setBusy(false);
    if(!pattern)return;const controller=new AbortController();void loadAdminGrammarMcq(pattern,controller.signal).then(data=>{if(!controller.signal.aborted)setStored(data);}).catch(error=>{if(!controller.signal.aborted)setMessage(error.message);});return()=>controller.abort();
  },[pattern,reload]);
  useEffect(()=>()=>request.current?.abort(),[]);
  async function run(action: 'suggest'|'validate'|'save') {
    if(request.current)return;const controller=new AbortController();request.current=controller;setBusy(true);setMessage('');const operation=scope;
    try {
      if(action==='suggest'){const data=await suggestGrammarMcq(pattern,controller.signal);if(currentScope.current===operation&&!controller.signal.aborted){setSuggestions(data);setMessage(data.length ? 'Gợi ý là bản nháp, cần bạn kiểm tra đáp án duy nhất.' : 'Chưa có gợi ý phù hợp cho mẫu này.');}}
      else if(action==='validate'){const result=await validateAdminGrammarMcq(draft,controller.signal);if(currentScope.current===operation&&!controller.signal.aborted)setMessage(result.valid ? 'Cấu trúc hợp lệ. Vẫn cần biên tập viên duyệt ngôn ngữ trước khi xuất bản.' : 'Chưa hợp lệ.');}
      else {const row=await saveAdminGrammarMcq(draft,controller.signal);if(currentScope.current===operation&&!controller.signal.aborted){setStored(rows=>[...rows.filter(x=>x.id!==row.id),row]);setDraft(value=>({...value,id:row.id,revision:row.revision}));setMessage(row.published?'Đã xuất bản câu đã duyệt.':'Đã lưu bản nháp.');}}
    }catch(error){if(currentScope.current===operation&&!controller.signal.aborted)setMessage(error instanceof Error?error.message:'Chưa thực hiện được.');}
    finally{if(request.current===controller){request.current=null;setBusy(false);}}
  }
  function edit(row:StoredGrammarMcq){try{const input=JSON.parse(row.document) as GrammarMcqDraft;setDraft({...input,id:row.id,revision:row.revision,reviewed:false});setMessage('Hãy duyệt lại nội dung trước khi lưu bản xuất bản.');}catch{setMessage('Chưa đọc được nội dung câu hỏi.');}}
  return <Card padding="lg" className="grid gap-4">
    <h2 className="m-0 text-2xl">Trắc nghiệm ngữ pháp</h2>
    <p className="m-0 text-ink-muted">Chọn ví dụ thật, soạn bốn lựa chọn và giải thích. Chỉ xuất bản sau khi duyệt tính duy nhất của đáp án.</p>
    <div className="grid gap-3 sm:grid-cols-3">
      <label>Sách<select className={control} value={book} onChange={e=>{setBook(e.target.value);setLesson('');setPattern('');}}><option value="">Chọn sách</option>{books.data?.map(b=><option key={b.id} value={b.slug}>{b.title} ({b.level})</option>)}</select></label>
      <label>Bài<select className={control} value={lesson} onChange={e=>{setLesson(e.target.value);setPattern('');}}><option value="">Chọn bài</option>{lessons.data?.map(l=><option key={l.id} value={l.slug}>{l.titleVi??l.titleEn}</option>)}</select></label>
      <label>Mẫu<select className={control} value={pattern} onChange={e=>setPattern(e.target.value)}><option value="">Chọn mẫu</option>{patterns.data?.map(p=><option key={p.id} value={p.id}>{p.structure}</option>)}</select></label>
    </div>
    {(books.error||lessons.error||patterns.error||examples.error)&&<div role="alert"><p>Chưa tải được nội dung nguồn.</p><Button size="sm" onClick={()=>{books.retry();lessons.retry();patterns.retry();examples.retry();setReload(v=>v+1);}}>Tải lại</Button></div>}
    {pattern&&<>
      <div className="flex flex-wrap gap-2"><Button size="sm" disabled={busy} onClick={()=>setDraft(emptyDraft(pattern))}>Câu mới</Button><Button size="sm" disabled={busy} onClick={()=>void run('suggest')}>Lấy gợi ý từ ví dụ</Button></div>
      {stored.length>0&&<div className="flex flex-wrap gap-2">{stored.map((row,i)=><Button size="sm" key={row.id} disabled={busy} onClick={()=>edit(row)}>Câu {i+1} · {row.published?'Đã xuất bản':'Nháp'}</Button>)}</div>}
      {suggestions.length>0&&<div className="flex flex-wrap gap-2">{suggestions.map((item,i)=><Button key={`${item.exampleId}:${i}`} size="sm" disabled={busy} onClick={()=>setDraft({...item,published:false,reviewed:false})}>Gợi ý {i+1}: {item.options[item.correctIndex]}</Button>)}</div>}
      <fieldset disabled={busy} className="m-0 grid min-w-0 gap-4 border-0 p-0">
        <label>Ví dụ nguồn<select className={control} value={draft.exampleId} onChange={e=>setDraft(emptyDraft(pattern,e.target.value))}><option value="">Chọn ví dụ</option>{examples.data?.items.map(e=><option key={e.id} value={e.id}>{e.exampleEn}</option>)}</select></label>
        {source&&<label>Bôi đen từ/cụm cần thay bằng chỗ trống<textarea readOnly value={source} className={control} onSelect={e=>{const node=e.currentTarget;if(node.selectionEnd>node.selectionStart)setDraft(d=>({...d,blankStart:node.selectionStart,blankEnd:node.selectionEnd,options:d.options.map((x,i)=>i===d.correctIndex?source.slice(node.selectionStart,node.selectionEnd):x),reviewed:false}));}} />
          <span className="block py-2" lang="en">{source.slice(0,draft.blankStart)}<strong className="px-2 text-link">______</strong>{source.slice(draft.blankEnd)}</span></label>}
        <label>Nhóm bẫy<select className={control} value={draft.trap} onChange={e=>setDraft(d=>({...d,trap:e.target.value as GrammarMcqDraft['trap'],reviewed:false}))}>{grammarTraps.map(t=><option key={t}>{t}</option>)}</select></label>
        <div className="grid gap-3 sm:grid-cols-2">{draft.options.map((option,i)=><div key={i} className="grid gap-2 rounded-control border border-edge p-3">
          <label className="flex items-center gap-2"><input type="radio" name="correct-mcq" checked={draft.correctIndex===i} onChange={()=>setDraft(d=>({...d,correctIndex:i,reviewed:false}))}/>Đáp án {i+1}</label>
          <input aria-label={`Lựa chọn ${i+1}`} className={control} value={option} onChange={e=>setDraft(d=>({...d,options:d.options.map((x,j)=>j===i?e.target.value:x),reviewed:false}))}/>
          <textarea aria-label={`Giải thích ${i+1}`} placeholder="Vì sao đúng/sai?" className={control} value={draft.explanations[i]} onChange={e=>setDraft(d=>({...d,explanations:d.explanations.map((x,j)=>j===i?e.target.value:x),reviewed:false}))}/>
        </div>)}</div>
        <label className="flex gap-2"><input type="checkbox" checked={draft.reviewed} onChange={e=>setDraft(d=>({...d,reviewed:e.target.checked}))}/>Tôi đã kiểm tra: chỉ có một đáp án đúng, ngữ cảnh và cả bốn giải thích đều chính xác.</label>
        <label className="flex gap-2"><input type="checkbox" checked={draft.published} onChange={e=>setDraft(d=>({...d,published:e.target.checked}))}/>Xuất bản</label>
      </fieldset>
      <div className="flex gap-2"><Button disabled={busy} onClick={()=>void run('validate')}>Kiểm tra cấu trúc</Button><Button variant="primary" disabled={busy} onClick={()=>void run('save')}>{busy?'Đang xử lý…':'Lưu câu hỏi'}</Button></div>
    </>}
    {message&&<p role="status" className="m-0 rounded-control border border-edge p-3">{message}</p>}
  </Card>;
}
