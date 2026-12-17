import { Flame, Sparkles } from 'lucide-react';
import type { ComboState } from '../../lib/study-feedback';

export function ComboPill({
  combo,
  en = false,
  variant = 'compact',
  animate = true,
}: {
  combo: ComboState;
  en?: boolean;
  variant?: 'compact' | 'spotlight' | 'corner';
  animate?: boolean;
}) {
  const active = combo.streak >= 2,
    broken = !active && combo.brokenStreak >= 3;
  const tier = combo.streak >= 10 ? 3 : combo.streak >= 5 ? 2 : combo.streak >= 3 ? 1 : 0;
  const caption = broken
    ? en
      ? 'Find your rhythm again'
      : 'Lấy lại nhịp nhé'
    : en
      ? 'in a row'
      : 'câu liên tiếp';
  const encouragement =
    tier >= 3
      ? en
        ? 'Unstoppable!'
        : 'Phong độ đỉnh!'
      : tier >= 2
        ? en
          ? 'On fire!'
          : 'Đang bứt phá!'
        : tier >= 1
          ? en
            ? 'Keep it going!'
            : 'Giữ nhịp nhé!'
          : en
            ? 'Finding your rhythm!'
            : 'Vào nhịp rồi!';
  return (
    <span
      className="combo-slot"
      data-variant={variant}
      aria-live={animate ? 'polite' : 'off'}
      aria-atomic="true"
    >
      <span className="sr-only">
        {active
          ? en
            ? `${combo.streak} correct in a row. ${encouragement}`
            : `${combo.streak} câu đúng liên tiếp. ${encouragement}`
          : broken
            ? en
              ? `Your run of ${combo.brokenStreak} ended. Find your rhythm again.`
              : `Chuỗi ${combo.brokenStreak} vừa dừng. Lấy lại nhịp nhé.`
            : ''}
      </span>
      <span
        key={`${combo.streak}:${combo.brokenStreak}`}
        className="combo-pill"
        data-active={active || undefined}
        data-broken={broken || undefined}
        data-tier={tier}
        data-animate={animate || undefined}
        data-milestone={(active && combo.milestone > 0) || undefined}
        aria-hidden="true"
      >
        <span className="combo-emblem">
          {tier >= 2 ? (
            <Sparkles size={22} strokeWidth={2.4} />
          ) : (
            <Flame size={22} strokeWidth={2.4} />
          )}
        </span>
        <span className="combo-copy">
          <span className="combo-caption">
            {variant !== 'compact' ? 'COMBO' : en ? 'IN A ROW' : 'LIÊN TIẾP'}
          </span>
          <span className="combo-value">
            <strong className="combo-count">
              {active ? combo.streak : broken ? combo.brokenStreak : '—'}
            </strong>
            <span className="combo-multiplier">×</span>
          </span>
        </span>
        {variant === 'spotlight' && (
          <span className="combo-message">
            <strong>{broken ? caption : encouragement}</strong>
            <span>{broken ? '' : caption}</span>
          </span>
        )}
        {variant === 'spotlight' && animate && active && combo.milestone > 0 && (
          <span className="combo-sparks">
            {[0, 1, 2, 3].map(i => (
              <i key={i} />
            ))}
          </span>
        )}
      </span>
    </span>
  );
}
