'use client';

import { Keyboard } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ignoreStudyShortcut, isStudyTextInput } from '../lib/study-keyboard';
import { usePreferences } from './preferences-provider';
import { Button } from './ui/button';
import { Dialog } from './ui/dialog';

type ShortcutGroup = { modes?: string[]; title: string; rows: [string, string[]][] };
export function StudyShortcuts({ onOpen, mode = 'flash' }: { onOpen: () => void; mode?: string }) {
  const [open, setOpen] = useState(false);
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const label = (vi: string, english: string) => (en ? english : vi);
  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (event.key !== '?' || ignoreStudyShortcut(event) || isStudyTextInput(event.target)) return;
      event.preventDefault();
      onOpen();
      setOpen(true);
    }
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [onOpen]);
  const groups: ShortcutGroup[] = [
    {
      title: label('Dùng chung', 'General'),
      rows: [
        [
          label(
            'Nghe từ hoặc câu hiện tại (nhấn rồi thả Ctrl)',
            'Listen to the current word or sentence (press and release Ctrl)'
          ),
          ['Ctrl'],
        ],
        [label('Mở bảng phím tắt', 'Open keyboard shortcuts'), ['?']],
        [
          label('Đóng menu/modal hoặc dừng tự động', 'Close menus/dialogs or stop auto play'),
          ['Esc'],
        ],
      ],
    },
    {
      modes: ['flash'],
      title: 'Flashcard',
      rows: [
        [
          label('Lật thẻ khi không chọn nút khác', 'Flip card when no other control is focused'),
          ['Space', 'Enter'],
        ],
        [label('Thẻ trước / thẻ tiếp', 'Previous / next card'), ['←', '→']],
        [label('Chưa thuộc và sang thẻ tiếp', 'Still learning; next card'), ['1']],
        [label('Đã thuộc và sang thẻ tiếp', 'Mark known; next card'), ['2']],
        [label('Đổi giữa Từ vựng và Ví dụ', 'Switch vocabulary / examples'), ['V']],
        [label('Mở cài đặt / dừng tự động', 'Open settings / stop auto play'), ['A']],
      ],
    },
    {
      modes: ['choice', 'fill'],
      title: label('Trắc nghiệm · Điền câu', 'Quiz · Gap fill'),
      rows: [
        [label('Chọn đáp án thứ 1–4', 'Choose answer 1–4'), ['1', '…', '4']],
        [label('Câu tiếp sau khi chấm', 'Next question after grading'), ['Space', 'Enter']],
      ],
    },
    {
      modes: ['typing'],
      title: label('Gõ từ', 'Typing'),
      rows: [
        [label('Kiểm tra từ đang nhập', 'Check the typed word'), ['Enter']],
        [label('Câu tiếp sau khi chấm', 'Next question after grading'), ['Space', 'Enter']],
      ],
    },
    {
      modes: ['listening'],
      title: label('Nghe chép', 'Dictation'),
      rows: [
        [label('Nghe lại câu hiện tại', 'Replay the current sentence'), ['R']],
        [
          label(
            'Dễ · Ghép: chọn mảnh chưa xếp thứ 1–9',
            'Easy · Arrange: choose remaining piece 1–9'
          ),
          ['1', '…', '9'],
        ],
        [
          label('Dễ · Ghép: bỏ mảnh vừa xếp', 'Easy · Arrange: remove the last piece'),
          ['Backspace'],
        ],
        [
          label('Khó · Gõ: kiểm tra câu đang nhập', 'Hard · Type: check the typed sentence'),
          ['Enter'],
        ],
        [label('Khó · Gõ: xuống dòng', 'Hard · Type: new line'), ['Shift', '+', 'Enter']],
        [label('Câu tiếp sau khi chấm', 'Next sentence after grading'), ['Space', 'Enter']],
      ],
    },
  ];
  function renderGroup(group: ShortcutGroup) {
    return (
      <section key={group.title}>
        <h3 className="m-0 mb-1.5 text-caption font-bold uppercase tracking-wide text-ink-muted">
          {group.title}
        </h3>
        <dl className="m-0 overflow-hidden rounded-control border-2 border-edge bg-surface/40">
          {group.rows.map(([description, keys]) => (
            <div
              key={description}
              className="flex items-center justify-between gap-3 border-t border-edge px-3 py-2 first:border-t-0"
            >
              <dt className="min-w-0">{description}</dt>
              <dd className="m-0 flex shrink-0 items-center gap-1">
                {keys.map((key, index) =>
                  key === '…' || key === '+' ? (
                    <span key={index} className="text-xs text-ink-muted">
                      {key}
                    </span>
                  ) : (
                    <kbd
                      key={index}
                      className="rounded-[0.3rem] border border-edge bg-surface px-2 py-0.5 font-mono text-xs font-bold shadow-[1px_2px_0_var(--app-edge)]"
                    >
                      {key}
                    </kbd>
                  )
                )}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    );
  }
  return (
    <>
      <Button
        variant="secondary"
        size="xs"
        className="whitespace-nowrap"
        aria-haspopup="dialog"
        aria-keyshortcuts="Shift+/"
        onClick={() => {
          onOpen();
          setOpen(true);
        }}
      >
        <Keyboard size={16} aria-hidden="true" />
        {label('Phím tắt', 'Shortcuts')}
        <kbd className="text-xs text-ink-muted">?</kbd>
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        size="settings"
        ariaLabelledBy="study-shortcuts-title"
        className="notebook-scroll px-5 py-5 text-sm leading-[1.4] sm:px-6"
        closeLabel={label('Đóng', 'Close')}
      >
        <h2
          id="study-shortcuts-title"
          className="m-0 mb-4 flex items-center gap-2 text-lg font-bold"
        >
          <Keyboard size={20} />
          {label('Phím tắt', 'Keyboard shortcuts')}
        </h2>
        <div className="grid gap-4">
          {groups.filter(group => !group.modes || group.modes.includes(mode)).map(renderGroup)}
          <details>
            <summary className="cursor-pointer font-semibold text-link">
              {label('Phím tắt các chế độ khác', 'Shortcuts for other modes')}
            </summary>
            <div className="mt-3 grid gap-4">
              {groups.filter(group => group.modes && !group.modes.includes(mode)).map(renderGroup)}
            </div>
          </details>
        </div>
        <p className="mb-0 mt-4 text-xs text-ink-muted">
          {label(
            'Tab / Shift + Tab để di chuyển giữa các nút. Khi đang nhập chữ hoặc mở menu/modal, phím học không chạy. Enter/Space trên nút vẫn kích hoạt nút đang chọn.',
            'Use Tab / Shift + Tab to move between controls. Study shortcuts pause while typing or while a menu/dialog is open. Enter/Space still activates the focused button.'
          )}
        </p>
        <Button variant="dark" className="mt-4 w-full shadow-none" onClick={() => setOpen(false)}>
          {label('Đã hiểu', 'Got it')}
        </Button>
      </Dialog>
    </>
  );
}
