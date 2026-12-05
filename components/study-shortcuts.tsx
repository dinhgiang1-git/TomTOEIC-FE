'use client';

import { Keyboard } from 'lucide-react';
import { useRef } from 'react';
import { usePreferences } from './preferences-provider';

export function StudyShortcuts({ onOpen }: { onOpen: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const label = (vi: string, english: string) => en ? english : vi;
  const groups: { title: string; rows: [string, string[]][] }[] = [
    { title: label('Mọi chế độ', 'All modes'), rows: [
      [label('Phát âm mục đang học (từ hoặc câu)', 'Pronounce the current word or sentence'), ['Ctrl']],
    ] },
    { title: 'Flashcard', rows: [
      [label('Lật thẻ (khi thẻ đang được chọn)', 'Flip the focused card'), ['Space', 'Enter']],
    ] },
    { title: label('Trắc nghiệm · Điền câu', 'Quiz · Gap fill'), rows: [
      [label('Chọn đáp án thứ 1 – 4', 'Choose answer 1–4'), ['1', '…', '4']],
      [label('Sang câu tiếp sau khi trả lời', 'Next question after answering'), ['Space', 'Enter']],
    ] },
    { title: label('Gõ từ · Nghe chép', 'Typing · Dictation'), rows: [
      [label('Kiểm tra đáp án đã gõ', 'Check the typed answer'), ['Enter']],
      [label('Sang câu tiếp sau khi chấm', 'Next question after checking'), ['Enter']],
    ] },
    { title: label('Điều hướng', 'Navigation'), rows: [
      [label('Chuyển đến nút hoặc ô nhập tiếp theo', 'Focus the next control'), ['Tab']],
      [label('Đóng bảng phím tắt', 'Close shortcuts'), ['Esc']],
    ] },
  ];

  return <>
    <button type="button" className="button secondary" aria-haspopup="dialog" onClick={() => {
      onOpen();
      dialog.current?.showModal();
      heading.current?.focus({ preventScroll: true });
      if (dialog.current) dialog.current.scrollTop = 0;
    }}><Keyboard size={16} />{label('Phím tắt', 'Shortcuts')}</button>
    <dialog ref={dialog} className="study-shortcuts" aria-labelledby="study-shortcuts-title" onClick={event => {
      if (event.target === event.currentTarget) {
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.current?.close();
      }
    }}>
      <h2 ref={heading} tabIndex={-1} id="study-shortcuts-title"><Keyboard size={22} aria-hidden="true" />{label('Phím tắt', 'Shortcuts')}</h2>
      {groups.map(group => <section key={group.title}>
        <h3>{group.title}</h3>
        <dl>{group.rows.map(([description, keys]) => <div key={description}>
          <dt>{description}</dt>
          <dd>{keys.map((key, index) => key === '…' ? <span key={index}>…</span> : <kbd key={index}>{key}</kbd>)}</dd>
        </div>)}</dl>
      </section>)}
      <button type="button" className="button primary study-shortcuts-close" onClick={() => dialog.current?.close()}>{label('Đã hiểu', 'Got it')}</button>
    </dialog>
  </>;
}
