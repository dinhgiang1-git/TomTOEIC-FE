'use client';

import { Minus, Play, Plus } from 'lucide-react';
import { useState } from 'react';
import { usePreferences } from '../preferences-provider';
import { Button } from '../ui/button';
import { Dialog } from '../ui/dialog';

export type AutoplayOptions = {
  flipSeconds: number;
  nextSeconds: number;
  listenWord: boolean;
  listenExample: boolean;
  repeats: number;
};
export const defaultAutoplayOptions: AutoplayOptions = {
  flipSeconds: 3,
  nextSeconds: 2,
  listenWord: true,
  listenExample: false,
  repeats: 1,
};

export function AutoplaySettings({
  initial,
  onStart,
  onClose,
}: {
  initial: AutoplayOptions;
  onStart: (options: AutoplayOptions) => void;
  onClose: () => void;
}) {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const label = (vi: string, english: string) => (en ? english : vi);
  const [options, setOptions] = useState(initial);
  function step(
    key: 'flipSeconds' | 'nextSeconds' | 'repeats',
    title: string,
    description: string,
    max: number,
    unit: string
  ) {
    return (
      <div className="grid items-center gap-3 sm:grid-cols-[1fr_auto]">
        <div>
          <label htmlFor={`autoplay-${key}`} className="font-bold">
            {title}
          </label>
          <p className="m-0 mt-1 text-sm text-ink-muted">{description}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            className="min-w-9 px-2"
            aria-label={`${label('Giảm', 'Decrease')} ${title}`}
            disabled={options[key] <= 1}
            onClick={() => setOptions(current => ({ ...current, [key]: current[key] - 1 }))}
          >
            <Minus size={16} />
          </Button>
          <input
            id={`autoplay-${key}`}
            type="number"
            min={1}
            max={max}
            step={1}
            required
            value={options[key]}
            onChange={event => {
              const value = event.target.valueAsNumber;
              if (Number.isFinite(value))
                setOptions(current => ({
                  ...current,
                  [key]: Math.min(max, Math.max(1, Math.round(value))),
                }));
            }}
            className="h-10 w-14 rounded-control border border-edge bg-surface text-center font-bold tabular-nums"
          />
          <Button
            size="sm"
            className="min-w-9 px-2"
            aria-label={`${label('Tăng', 'Increase')} ${title}`}
            disabled={options[key] >= max}
            onClick={() => setOptions(current => ({ ...current, [key]: current[key] + 1 }))}
          >
            <Plus size={16} />
          </Button>
          <span className="ms-1 min-w-7 text-sm text-ink-muted">{unit}</span>
        </div>
      </div>
    );
  }
  function toggle(key: 'listenWord' | 'listenExample', title: string, description: string) {
    return (
      <div className="flex items-center justify-between gap-4">
        <div>
          <span id={`autoplay-${key}-label`} className="font-bold">
            {title}
          </span>
          <p className="m-0 mt-1 text-sm text-ink-muted">{description}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={options[key]}
          aria-labelledby={`autoplay-${key}-label`}
          onClick={() => setOptions(current => ({ ...current, [key]: !current[key] }))}
          className={`relative h-7 w-12 shrink-0 rounded-full border-2 border-edge transition-colors motion-reduce:transition-none ${options[key] ? 'bg-action' : 'bg-surface'}`}
        >
          <span
            className={`absolute top-0.5 left-0.5 size-5 rounded-full border border-edge bg-surface transition-transform motion-reduce:transition-none ${options[key] ? 'translate-x-5' : 'translate-x-0'}`}
          />
        </button>
      </div>
    );
  }
  return (
    <Dialog
      open
      onClose={onClose}
      size="settings"
      ariaLabelledBy="autoplay-settings-title"
      closeLabel={label('Đóng', 'Close')}
      className="p-5 sm:p-6"
    >
      <h2 id="autoplay-settings-title" className="mt-0 mb-6 text-xl font-bold">
        {label('Tự động phát thẻ', 'Auto-play flashcards')}
      </h2>
      <form
        className="grid gap-5"
        onSubmit={event => {
          event.preventDefault();
          onStart(options);
        }}
      >
        {step(
          'flipSeconds',
          label('Thời gian để lật thẻ', 'Time before flipping'),
          label(
            'Hiện mặt trước bao lâu rồi lật sang mặt sau',
            'How long to show the front before revealing the back'
          ),
          60,
          label('giây', 'sec')
        )}
        {step(
          'nextSeconds',
          label('Thời gian để sang thẻ mới', 'Time before next card'),
          label(
            'Xem mặt sau bao lâu rồi chuyển thẻ kế tiếp',
            'How long to show the back before the next card'
          ),
          60,
          label('giây', 'sec')
        )}
        <div className="grid gap-5 border-t border-edge pt-5">
          {toggle(
            'listenWord',
            label('Nghe từ vựng', 'Listen to vocabulary'),
            label(
              'Đọc xong từ mới bắt đầu đếm thời gian',
              'The timer starts after the word finishes playing'
            )
          )}
          {toggle(
            'listenExample',
            label('Nghe câu ví dụ', 'Listen to examples'),
            label(
              'Đọc xong câu ví dụ mới bắt đầu đếm thời gian',
              'The timer starts after the example finishes playing'
            )
          )}
          {step(
            'repeats',
            label('Số lần nghe lại', 'Audio repetitions'),
            label(
              'Đọc đủ số lần rồi mới lật hoặc sang thẻ',
              'Finish all repetitions before flipping or advancing'
            ),
            5,
            label('lần', 'times')
          )}
        </div>
        <div className="mt-1 flex justify-end gap-2">
          <Button onClick={onClose}>{label('Hủy', 'Cancel')}</Button>
          <Button type="submit" variant="primary">
            <Play size={16} />
            {label('Bắt đầu', 'Start')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
