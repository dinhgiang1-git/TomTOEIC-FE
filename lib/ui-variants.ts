export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark';
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

export const buttonBaseClass =
  'press-effect sketch-surface inline-flex items-center justify-center gap-2 rounded-control border-2 border-edge font-semibold leading-[1.3] text-center no-underline shadow-card disabled:cursor-default disabled:bg-surface-muted disabled:text-ink-muted disabled:opacity-75 disabled:shadow-none';

export const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'bg-action text-action-ink',
  secondary:
    'bg-surface text-ink hover:not-disabled:bg-accent hover:not-disabled:text-accent-ink aria-pressed:bg-action aria-pressed:text-action-ink',
  ghost:
    'border-transparent bg-transparent text-ink-muted shadow-none hover:not-disabled:bg-surface-muted hover:not-disabled:text-ink',
  danger: 'bg-danger text-danger-ink',
  dark: 'bg-[#182942] text-[#fff5df] hover:not-disabled:bg-[#223859] aria-[current]:border-action',
};

export const buttonSizes: Record<ButtonSize, string> = {
  xs: 'min-h-[2.75rem] gap-1.5 px-2.5 py-[0.3rem] text-ui',
  sm: 'min-h-[2.75rem] px-3 py-[0.45rem] text-ui',
  md: 'min-h-[2.75rem] px-[0.95rem] py-[0.55rem] text-ui',
  lg: 'min-h-[3.35rem] px-4 py-[0.7rem] text-ui',
};

export type CardTone = 'surface' | 'muted' | 'tint';
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

export const cardTones: Record<CardTone, string> = {
  surface: 'bg-surface text-ink border-edge',
  muted: 'bg-surface-muted text-ink border-edge',
  tint: 'bg-accent/35 text-ink border-edge',
};

export const cardPaddings: Record<CardPadding, string> = {
  none: 'p-0',
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-[clamp(1.15rem,3vw,1.85rem)]',
};

export type BadgeTone = 'neutral' | 'accent' | 'success' | 'danger' | 'outline';
export type BadgeSize = 'sm' | 'md';

export const badgeTones: Record<BadgeTone, string> = {
  neutral: 'bg-surface-muted text-ink-muted border-line',
  accent: 'bg-accent text-link border-line',
  success: 'bg-success/15 text-success border-success/40',
  danger: 'bg-danger/10 text-danger border-danger/40',
  outline: 'bg-transparent text-ink border-line',
};

export const badgeSizes: Record<BadgeSize, string> = {
  sm: 'px-1.5 py-0 text-caption',
  md: 'px-2 py-0.5 text-caption',
};

export type DialogSize = 'xs' | 'compact' | 'settings';
export type DialogTone = 'surface' | 'paper';

export const dialogSizes: Record<DialogSize, string> = {
  xs: 'w-[min(23.5rem,calc(100vw-var(--modal-viewport-gap)))]',
  compact: 'w-[min(var(--modal-width-compact),calc(100vw-var(--modal-viewport-gap)))]',
  settings: 'w-[min(var(--modal-width-settings),calc(100vw-var(--modal-viewport-gap)))]',
};

export const dialogTones: Record<DialogTone, string> = {
  surface:
    'border-[3px] border-edge rounded-modal bg-surface text-ink shadow-modal backdrop:bg-[rgb(20_43_61/.69)]',
  paper:
    'border-4 border-[#19354a] rounded-[7px] bg-[#fcf8e9] text-[#19354a] shadow-[3px_4px_0_#19354a] [color-scheme:light] backdrop:bg-[rgb(20_43_61/.69)]',
};

export type LevelCode = 'a1' | 'a2' | 'b1' | 'b2' | 'c1-c2';

export const levelBookVars: Record<LevelCode, string> = {
  a1: '[--cover-paper:#d8e6ff] [--cover-ink:#233c69]',
  a2: '[--cover-paper:#d4eee4] [--cover-ink:#244b43]',
  b1: '[--cover-paper:#f6e4b8] [--cover-ink:#60441e]',
  b2: '[--cover-paper:#f4dce4] [--cover-ink:#71394c]',
  'c1-c2': '[--cover-paper:#e7dff4] [--cover-ink:#4c3a68]',
};

export type AnswerOptionState = 'correct' | 'missed' | 'incorrect';

export const answerOptionStates: Record<AnswerOptionState, string> = {
  correct:
    'border-dashed bg-[var(--app-answer-correct-bg)] text-[var(--app-answer-correct-ink)] border-[var(--app-answer-correct-edge)] shadow-none disabled:bg-[var(--app-answer-correct-bg)] disabled:text-[var(--app-answer-correct-ink)] disabled:border-[var(--app-answer-correct-edge)]',
  missed:
    'border-dashed bg-[var(--app-answer-correct-bg)] text-[var(--app-answer-correct-ink)] border-[var(--app-answer-correct-edge)] shadow-none disabled:bg-[var(--app-answer-correct-bg)] disabled:text-[var(--app-answer-correct-ink)] disabled:border-[var(--app-answer-correct-edge)]',
  incorrect:
    'bg-[var(--app-answer-incorrect-bg)] text-[var(--app-answer-incorrect-ink)] border-[var(--app-answer-incorrect-edge)] shadow-none disabled:bg-[var(--app-answer-incorrect-bg)] disabled:text-[var(--app-answer-incorrect-ink)] disabled:border-[var(--app-answer-incorrect-edge)]',
};
