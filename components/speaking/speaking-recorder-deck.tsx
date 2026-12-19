'use client';

import { Mic, MicOff, RotateCcw, Send, Square, Timer } from 'lucide-react';
import type { SpeakingAttempt, SpeakingPromptSummary } from '../../lib/speaking-api';
import { cx } from '../../lib/ui-variants';
import { TurnHint } from '../turn-hint';
import { Button } from '../ui/button';
import { ProgressBar } from '../ui/progress-bar';
import { FixedDigits, formatClock, type StudioPhase } from './speaking-shared';

type Props = {
  prompt: SpeakingPromptSummary;
  phase: StudioPhase;
  phaseLabel: string;
  countdown: number;
  elapsedSeconds: number;
  wordCount: number;
  liveWpm: number | null;
  transcript: string;
  combinedText: string;
  audioUrl: string;
  micError: string;
  speechNotice: string;
  speechSupported: boolean;
  submitError: string;
  submitting: boolean;
  useAi: boolean;
  aiAvailable: boolean;
  ready: boolean;
  signedIn: boolean;
  activeAttempt: SpeakingAttempt | null;
  en: boolean;
  onStartRecording: () => void;
  onStartPrep: () => void;
  onStop: () => void;
  onReset: () => void;
  onTranscriptChange: (value: string) => void;
  onUseAiChange: (value: boolean) => void;
  onSubmit: () => void;
  onShowLogin: () => void;
};

export function SpeakingRecorderDeck({
  prompt,
  phase,
  phaseLabel,
  countdown,
  elapsedSeconds,
  wordCount,
  liveWpm,
  transcript,
  combinedText,
  audioUrl,
  micError,
  speechNotice,
  speechSupported,
  submitError,
  submitting,
  useAi,
  aiAvailable,
  ready,
  signedIn,
  activeAttempt,
  en,
  onStartRecording,
  onStartPrep,
  onStop,
  onReset,
  onTranscriptChange,
  onUseAiChange,
  onSubmit,
  onShowLogin,
}: Props) {
  const t = (vi: string, english: string) => (en ? english : vi);

  return (
    <aside className="min-w-0">
      <section className="overflow-hidden rounded-[16px] border-2 border-edge bg-surface shadow-[2px_3px_0_color-mix(in_srgb,var(--nh-shadow-color)_16%,transparent)]">
        {/* Deck Header */}
        <div className="flex items-center justify-between gap-2 border-b border-line bg-surface-muted/45 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold uppercase tracking-[0.07em] text-ink-muted">
              {t('Phòng thu', 'Recorder')}
            </span>
            <span
              className={cx(
                'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-bold',
                phase === 'recording'
                  ? 'border-danger/40 bg-danger/12 text-danger'
                  : phase === 'prep'
                    ? 'border-link/35 bg-accent/55 text-link'
                    : 'border-line bg-surface text-ink-muted'
              )}
            >
              {phase === 'recording' && (
                <span
                  className="h-1.5 w-1.5 animate-pulse rounded-full bg-danger"
                  aria-hidden="true"
                />
              )}
              {phaseLabel}
            </span>
          </div>
          <span className="text-xs font-semibold tabular-nums text-ink-muted">
            {wordCount} {t('từ', 'words')}
            {liveWpm != null && ` · ${liveWpm} WPM`}
          </span>
        </div>

        {/* Deck Body */}
        <div className="grid gap-4 p-4">
          {(phase === 'prep' || phase === 'recording') && (
            <div
              role="status"
              className={cx(
                'grid gap-2 rounded-xl border p-3',
                phase === 'recording'
                  ? 'border-danger/35 bg-danger/8'
                  : 'border-link/30 bg-accent/35'
              )}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-bold">
                <span className={phase === 'recording' ? 'text-danger' : 'text-link'}>
                  {phase === 'prep'
                    ? t('Thời gian chuẩn bị', 'Prep countdown')
                    : t('Đang thu âm giọng của bạn', 'Recording your voice')}
                </span>
                <span className="tabular-nums text-ink">
                  <FixedDigits value={formatClock(countdown)} />
                </span>
              </div>
              <ProgressBar
                value={phase === 'prep' ? prompt.prepSeconds - countdown : elapsedSeconds}
                max={
                  phase === 'prep'
                    ? Math.max(1, prompt.prepSeconds)
                    : Math.max(1, prompt.speakSeconds)
                }
                aria-label={
                  phase === 'prep'
                    ? t('Tiến độ chuẩn bị', 'Prep progress')
                    : t('Tiến độ ghi âm', 'Recording progress')
                }
              />
            </div>
          )}

          {/* Primary Recorder Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {phase === 'prep' ? (
              <>
                <Button variant="primary" className="flex-1" onClick={onStartRecording}>
                  <Mic size={16} aria-hidden="true" />
                  {t('Bắt đầu nói ngay', 'Start speaking now')}
                </Button>
                <Button variant="secondary" onClick={onStop}>
                  <Square size={15} aria-hidden="true" />
                  {t('Hủy', 'Cancel')}
                </Button>
              </>
            ) : phase === 'recording' ? (
              <Button variant="danger" className="w-full" onClick={onStop}>
                <Square size={15} aria-hidden="true" />
                <span>{t('Dừng ghi âm', 'Stop recording')}</span>
                <span className="tabular-nums opacity-85">
                  · <FixedDigits value={formatClock(elapsedSeconds)} />
                </span>
              </Button>
            ) : (
              <>
                <Button
                  variant="primary"
                  className="flex-1"
                  disabled={phase === 'requesting'}
                  onClick={onStartRecording}
                >
                  <Mic size={16} aria-hidden="true" />
                  {phase === 'requesting'
                    ? t('Đang mở micro…', 'Opening mic…')
                    : phase === 'ready' || audioUrl
                      ? t('Ghi âm lại', 'Record again')
                      : t('Ghi âm ngay', 'Record now')}
                </Button>
                <Button variant="secondary" disabled={phase === 'requesting'} onClick={onStartPrep}>
                  <Timer size={15} aria-hidden="true" />
                  {t(`Chuẩn bị ${prompt.prepSeconds}s`, `Prep ${prompt.prepSeconds}s`)}
                </Button>
                {(transcript || audioUrl) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t('Xóa bản ghi hiện tại', 'Clear current take')}
                    title={t('Làm mới', 'Clear')}
                    onClick={onReset}
                  >
                    <RotateCcw size={15} aria-hidden="true" />
                  </Button>
                )}
              </>
            )}
          </div>

          {micError && (
            <p
              role="alert"
              className="m-0 flex items-start gap-2 rounded-xl border border-danger/40 bg-danger/8 px-3 py-2.5 text-xs leading-relaxed text-danger"
            >
              <MicOff size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{micError}</span>
            </p>
          )}

          {speechNotice && (
            <p
              role="status"
              className="m-0 rounded-xl border border-line bg-surface-muted/60 px-3 py-2 text-xs leading-relaxed text-ink-muted"
            >
              {speechNotice}
            </p>
          )}

          {audioUrl && (
            <div className="grid gap-1.5 rounded-xl border border-line bg-surface-muted/45 p-3">
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-ink-muted">
                <span className="tom-speaker tom-speaker-small" aria-hidden="true" />
                {t('Nghe lại bản ghi âm', 'Play back your recording')}
              </span>
              <audio
                controls
                src={audioUrl}
                className="h-9 w-full"
                aria-label={t('Bản ghi âm của bạn', 'Your recording')}
              />
            </div>
          )}

          {/* Clean Editable Transcript Box */}
          <div className="grid gap-1.5 border-t border-line/70 pt-3">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="speaking-transcript-input" className="text-xs font-bold text-ink">
                {t('Bản ghi lời nói', 'Spoken transcript')}
              </label>
              <span className="text-[11px] text-ink-muted">
                {speechSupported
                  ? t('Tự nhận diện · Chỉnh sửa được', 'Auto-captured · Editable')
                  : t('Nhập nội dung đã nói', 'Type what you spoke')}
              </span>
            </div>
            <textarea
              id="speaking-transcript-input"
              rows={5}
              maxLength={6000}
              value={combinedText}
              onChange={event => onTranscriptChange(event.target.value)}
              placeholder={t(
                'Bấm "Ghi âm ngay" rồi đọc/nói tiếng Anh, hoặc nhập câu trả lời của bạn tại đây…',
                'Click "Record now" and speak in English, or type your response here…'
              )}
              className="w-full resize-y rounded-xl border border-line bg-surface-muted/25 p-3 font-inherit text-[0.9rem] leading-relaxed text-ink transition-[border-color,background-color,box-shadow] duration-150 placeholder:font-inherit placeholder:text-ink-muted/75 focus:border-edge focus:bg-surface focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--app-edge)_10%,transparent)] focus:outline-none focus-visible:outline-none"
            />
          </div>

          {submitError && (
            <p role="alert" className="m-0 text-xs font-medium text-danger">
              {submitError}
            </p>
          )}
        </div>

        {signedIn && aiAvailable && (
          <div className="px-4 pb-3">
            <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
              <span className="grid min-w-0 gap-0.5">
                <span className="text-ui font-bold">{t('Chấm bằng AI', 'AI grading')}</span>
                <span id="speaking-ai-cost" className="text-caption text-ink-muted">
                  {t(
                    'AI chấm bài dùng 1 lượt. Tắt để chấm cơ bản miễn phí.',
                    'AI grading uses 1 turn. Turn off for free basic grading.'
                  )}
                </span>
              </span>
              <input
                type="checkbox"
                role="switch"
                aria-label={t('Chấm bằng AI', 'AI grading')}
                aria-describedby="speaking-ai-cost"
                className="peer sr-only"
                checked={useAi}
                onChange={e => onUseAiChange(e.target.checked)}
              />
              <span
                aria-hidden="true"
                className="relative h-6 w-11 shrink-0 rounded-full border-2 border-edge bg-surface-muted transition-colors peer-checked:bg-action peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus motion-reduce:transition-none"
              >
                <span
                  className={cx(
                    'absolute top-0.5 left-0.5 size-4 rounded-full border border-edge bg-surface transition-transform motion-reduce:transition-none',
                    useAi && 'translate-x-5'
                  )}
                />
              </span>
            </label>
            <TurnHint en={en} revision={activeAttempt?.id} />
          </div>
        )}
        <div className="grid gap-2 border-t border-line bg-surface-muted/35 px-4 py-3">
          {!ready ? (
            <span className="text-center text-xs text-ink-muted">
              {t('Đang kiểm tra tài khoản…', 'Checking account…')}
            </span>
          ) : signedIn ? (
            <Button
              variant="primary"
              className="w-full"
              disabled={submitting || wordCount === 0}
              busy={submitting}
              onClick={onSubmit}
            >
              <Send size={15} aria-hidden="true" />
              {submitting
                ? t('AI đang chấm điểm & phân tích…', 'Grading your speech…')
                : t('Chấm điểm TOEIC Speaking (0–200)', 'Grade TOEIC Speaking (0–200)')}
            </Button>
          ) : (
            <Button variant="primary" className="w-full" onClick={onShowLogin}>
              {t('Đăng nhập để chấm điểm AI', 'Sign in to get AI score')}
            </Button>
          )}
          <span className="text-center text-[11px] text-ink-muted">
            {t(
              'Bản ghi âm chỉ lưu cục bộ trên thiết bị của bạn.',
              'Audio stays locally on your device.'
            )}
          </span>
        </div>
      </section>
    </aside>
  );
}
