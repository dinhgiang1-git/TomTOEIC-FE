'use client';
import { Dialog } from '../ui/dialog';
export function ShortcutsDialog({ en, onClose }: { en: boolean; onClose: () => void }) {
  return (
    <Dialog
      open
      onClose={onClose}
      size="compact"
      ariaLabelledBy="studio-shortcuts"
      closeLabel={en ? 'Close' : 'Đóng'}
    >
      <h2 id="studio-shortcuts">{en ? 'Keyboard shortcuts' : 'Phím tắt'}</h2>
      <dl className="studio-shortcuts">
        {[
          ['Space', en ? 'Play / pause' : 'Phát / dừng'],
          ['R', en ? 'Replay sentence' : 'Nghe lại câu'],
          ['← / →', en ? 'Previous / next sentence' : 'Câu trước / tiếp'],
          ['L / P', en ? 'Loop / auto-pause' : 'Lặp / tự ngắt'],
          ['T / I', en ? 'Translation / IPA' : 'Bản dịch / IPA'],
          ['[ / ]', en ? 'Playback speed' : 'Tốc độ phát'],
          ['F', en ? 'Flag sentence' : 'Gắn cờ câu'],
          ['Ctrl+Space / Alt+R', en ? 'Replay while typing' : 'Nghe lại khi đang gõ'],
          ['Alt+← / Alt+→', en ? 'Navigate while typing' : 'Chuyển câu khi đang gõ'],
          ['Enter', en ? 'Check / next (Dictation)' : 'Kiểm tra / tiếp (Dictation)'],
          ['Tab', en ? 'Move keyboard focus' : 'Chuyển tiêu điểm'],
        ].map(([key, label]) => (
          <div key={key}>
            <dt>
              <kbd>{key}</kbd>
            </dt>
            <dd>{label}</dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}
