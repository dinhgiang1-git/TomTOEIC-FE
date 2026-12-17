import { Button } from '../ui/button';
export function ChoiceUnavailable({
  loading = false,
  en = false,
  hasNext = true,
  onSkip,
  onSwitch,
  switchLabel,
}: {
  loading?: boolean;
  en?: boolean;
  hasNext?: boolean;
  onSkip: () => void;
  onSwitch: () => void;
  switchLabel?: string;
}) {
  return (
    <div
      className="grid min-h-[16rem] content-center justify-items-center gap-4 px-4 py-8 text-center"
      aria-busy={loading}
    >
      <p className="m-0 max-w-prose text-ui text-ink-muted" role="status">
        {loading
          ? en
            ? 'Preparing answer choices…'
            : 'Đang chuẩn bị các lựa chọn…'
          : en
            ? 'There are not enough distinct, suitable choices for this question yet.'
            : 'Câu này hiện chưa đủ lựa chọn phù hợp, khác nghĩa để làm trắc nghiệm.'}
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button variant="primary" disabled={loading} onClick={onSkip}>
          {hasNext ? (en ? 'Another question' : 'Câu khác') : en ? 'End round' : 'Kết thúc lượt'}
        </Button>
        <Button onClick={onSwitch}>
          {switchLabel ?? (en ? 'Switch to typing' : 'Đổi sang gõ từ')}
        </Button>
      </div>
    </div>
  );
}
