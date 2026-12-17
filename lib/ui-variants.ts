export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark';
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

export const buttonBaseClass =
  'ui-button press-effect sketch-surface inline-flex items-center justify-center rounded-control border-edge font-semibold leading-[1.35] text-center no-underline disabled:cursor-default disabled:bg-surface-muted disabled:text-ink-muted disabled:opacity-75 disabled:shadow-none';

export const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'bg-action text-action-ink',
  secondary:
    'ui-button-secondary bg-surface text-ink hover:not-disabled:bg-accent hover:not-disabled:text-accent-ink aria-pressed:bg-action aria-pressed:text-action-ink',
  ghost:
    'border-transparent bg-transparent text-ink-muted shadow-none hover:not-disabled:bg-surface-muted hover:not-disabled:text-ink',
  danger: 'bg-danger text-danger-ink',
  dark: 'bg-[#182942] text-[#fff5df] hover:not-disabled:bg-[#223859] aria-[current]:border-action',
};

export const buttonSizes: Record<ButtonSize, string> = {
  xs: 'ctrl-size-xs',
  sm: 'ctrl-size-sm',
  md: 'ctrl-size-md',
  lg: 'ctrl-size-lg',
};

export type CardTone = 'surface' | 'muted' | 'tint';
export type CardPadding = 'none' | 'sm' | 'md' | 'lg' | 'xl';
export type CardElevation = 'flat' | 'default' | 'signature';
export const cardElevations: Record<CardElevation, string> = {
  flat: 'ui-card-flat',
  default: 'ui-card-default',
  signature: 'ui-card-signature',
};

export const cardTones: Record<CardTone, string> = {
  surface: 'bg-surface text-ink',
  muted: 'bg-surface-muted text-ink',
  tint: 'bg-accent/35 text-ink',
};

export const cardPaddings: Record<CardPadding, string> = {
  none: 'p-0',
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-[clamp(1rem,2vw,1.35rem)]',
  xl: 'p-[clamp(1.25rem,2.5vw,1.75rem)]',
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
  sm: 'min-h-[1.375rem] px-1.5 py-0 text-[0.71875rem] leading-[1.35]',
  md: 'min-h-[1.625rem] px-2.5 py-0 text-[0.78125rem] leading-[1.35]',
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
    'border-2 border-edge rounded-modal bg-surface text-ink shadow-modal backdrop:bg-[rgb(20_43_61/.69)]',
  paper:
    'border-2 border-[#19354a] rounded-[7px] bg-[#fcf8e9] text-[#19354a] shadow-[3px_4px_0_#19354a] [color-scheme:light] backdrop:bg-[rgb(20_43_61/.69)]',
};

export type LevelCode = 'a1' | 'a2' | 'b1' | 'b2' | 'c1-c2';

export const levelBookVars: Record<LevelCode, string> = {
  a1: '[--cover-paper:#87baff] [--cover-ink:#224987]',
  a2: '[--cover-paper:#73dabc] [--cover-ink:#17534c]',
  b1: '[--cover-paper:#ffca54] [--cover-ink:#754313]',
  b2: '[--cover-paper:#ff9fa8] [--cover-ink:#8a334c]',
  'c1-c2': '[--cover-paper:#ba9cf6] [--cover-ink:#503781]',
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
