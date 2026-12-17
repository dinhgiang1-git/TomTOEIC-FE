import { PencilLine } from 'lucide-react';
export function InkGrading({ en = false }: { en?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span
        className="ink-grading-mark relative inline-flex h-7 w-10 items-center"
        aria-hidden="true"
      >
        <PencilLine className="ink-grading-pen absolute left-3 top-0" size={19} />
        <i className="ink-grading-wave absolute bottom-0 left-0 h-0.5 w-9 rounded-full bg-current" />
      </span>
      <span>{en ? 'Reading your translation…' : 'Đang đọc bản dịch của bạn…'}</span>
    </div>
  );
}
