'use client';
import { useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '../ui/button';
export type PatternMasteryProps = {
  learned: boolean;
  onLearned: () => boolean | void;
  onMastered?: () => boolean | void;
  hasNextPattern?: boolean;
};
export function PatternMasteryAction({
  eligible,
  en = false,
  learned,
  onLearned,
  onMastered,
  hasNextPattern,
}: PatternMasteryProps & { eligible: boolean; en?: boolean }) {
  const lock = useRef(false);
  const [error, setError] = useState(false);
  if (!eligible) return null;
  function mark() {
    if (lock.current) return;
    lock.current = true;
    setError(false);
    try {
      const saved = onMastered ? onMastered() : learned ? true : onLearned();
      if (saved === false) setError(true);
    } catch {
      setError(true);
    } finally {
      lock.current = false;
    }
  }
  return (
    <div className="grid gap-2 sm:col-span-2">
      <Button variant="primary" onClick={mark}>
        <Check size={17} />
        {hasNextPattern
          ? en
            ? 'Mark learned & next pattern →'
            : 'Đánh dấu đã nắm mẫu & sang mẫu tiếp →'
          : en
            ? 'Mark this pattern learned'
            : 'Đánh dấu đã nắm mẫu này'}
      </Button>
      {error && (
        <p role="alert" className="m-0 text-caption text-danger">
          {en
            ? 'Could not save mastery. Please try again.'
            : 'Chưa lưu được tiến độ. Bạn thử lại nhé.'}
        </p>
      )}
    </div>
  );
}
