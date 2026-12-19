'use client';
import { usePremiumPrompt } from './premium-prompt';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { auth } from '../lib/auth';
import type { BillingPlansResponse } from '../lib/billing-api';
import { useEntitlement } from './use-entitlement';
import { Button } from './ui/button';

const names: Record<string, [string, string]> = {
  grammar: ['bài ngữ pháp', 'grammar lessons'],
  vocabulary: ['chủ đề từ vựng', 'vocabulary topics'],
  video: ['video nghe', 'listening videos'],
  writing: ['đề viết', 'writing prompts'],
  speaking: ['đề nói', 'speaking prompts'],
  workplace: ['tình huống TomWork', 'TomWork scenarios'],
  exam: ['đề thi 200 câu', 'full-length tests'],
};
const areas: Record<string, string> = { LISTENING: 'video', DIAGNOSTIC: 'exam' };
type Offer = {
  variant: 'A' | 'B';
  target?: number;
  domain?: string;
  correct?: number;
  attempts?: number;
};
type Advice = {
  domain: string;
  skill: string;
  correct: number;
  attempts: number;
  target?: number;
  retest: number;
};

export function UpgradeReason({
  library,
  en,
}: {
  library: BillingPlansResponse['library'];
  en: boolean;
}) {
  const [visit, setVisit] = useState<{ source: string; offer: Offer }>();
  useEffect(() => {
    const from = new URLSearchParams(window.location.search).get('from') ?? '';
    const source = Object.hasOwn(names, from) || from === 'coach' ? from : 'direct';
    const controller = new AbortController();
    void auth
      .fetch('/api/billing/visit?source=' + source, { method: 'POST', signal: controller.signal })
      .then(async res => {
        if (!res.ok) return;
        const offer: Offer = await res.json();
        if (!controller.signal.aborted) setVisit({ source, offer });
      })
      .catch(() => {
        /* Checkout remains available independently. */
      });
    return () => controller.abort();
  }, []);
  if (!visit || visit.offer.variant !== 'B') return null;
  const { source, offer } = visit;
  const focus = offer.domain && (areas[offer.domain] ?? offer.domain.toLowerCase());
  const kind = Object.hasOwn(names, source) ? source : focus || 'exam';
  const row = library?.find(r => r.kind === kind);
  if (!row || !names[kind] || row.premium <= row.free) return null;
  const extra = row.premium - row.free;
  const label = names[kind][en ? 1 : 0];
  return (
    <aside className="rounded-control border border-edge bg-surface p-4" aria-live="polite">
      <strong>
        {offer.target && (en ? 'Target ' : 'Mục tiêu ')}
        {offer.target || ''}
        {offer.target ? ' · ' : ''}
        {en ? 'Unlock ' + extra + ' more ' + label : 'Mở thêm ' + extra + ' ' + label}
      </strong>
      <p className="mb-0 mt-1 text-ui text-ink-muted">
        {focus === kind && offer.attempts
          ? en
            ? 'You got ' +
              offer.correct +
              ' of ' +
              offer.attempts +
              ' attempts right in one skill here over 30 days. '
            : 'Trong 30 ngày qua, bạn làm đúng ' +
              offer.correct +
              '/' +
              offer.attempts +
              ' lượt ở một kỹ năng thuộc nhóm này. '
          : null}
        {en ? 'All plans include the full library.' : 'Mọi thời hạn Hội viên đều mở trọn kho bài.'}
      </p>
    </aside>
  );
}

const drills: Record<string, [string, string]> = {
  GRAMMAR: [
    'Gạch chân dấu hiệu ngữ pháp và giải thích vì sao từng đáp án sai.',
    'Underline grammar clues and explain why each distractor fails.',
  ],
  LISTENING: [
    'Chép lại câu nghe sai, so với bản chép lời rồi nghe lại ở tốc độ thường.',
    'Transcribe missed lines, compare with the transcript and replay at normal speed.',
  ],
  VOCABULARY: [
    'Viết một câu công việc cho mỗi từ khó rồi tự điền lại từ đã che.',
    'Write one workplace sentence per missed word, then hide and recall it.',
  ],
  SPEAKING: [
    'Ghi âm lại câu trả lời, nghe và sửa một lỗi phát âm mỗi lượt.',
    'Record each answer and fix one pronunciation issue per replay.',
  ],
  WRITING: [
    'Viết lại đoạn yếu, kiểm tra thì và mức độ đáp ứng đề.',
    'Rewrite a weak paragraph and check tense and task coverage.',
  ],
};
export function PracticeCoach({
  userId,
  en,
  skills,
}: {
  userId: string;
  en: boolean;
  skills: Record<string, [string, string]>;
}) {
  const promptPremium = usePremiumPrompt();
  const entitlement = useEntitlement(userId);
  const [result, setResult] = useState<Advice>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const t = (vi: string, english: string) => (en ? english : vi);
  if (!entitlement) return null;
  if (!entitlement.canAccessPremiumExams)
    return (
      <Link
        aria-haspopup="dialog"
        onClick={event => promptPremium('coach', undefined, event)}
        href="/nang-cap/?from=coach"
        className="mt-4 block text-link underline"
      >
        {t(
          'Premium · Lập kế hoạch 3 ngày từ các lỗi của bạn',
          'Premium · Build a three-day plan from your mistakes'
        )}
      </Link>
    );
  async function analyse() {
    setBusy(true);
    setError('');
    try {
      const response = await auth.fetch('/api/billing/coach');
      if (response.status === 422) {
        setError(
          t('Chưa đủ lượt chấm trong 30 ngày qua.', 'Too few graded attempts in the past 30 days.')
        );
        return;
      }
      if (!response.ok) throw new Error();
      setResult(await response.json());
    } catch {
      setError(
        t('Chưa tải được phân tích. Vui lòng thử lại.', 'Could not load analysis. Please retry.')
      );
    } finally {
      setBusy(false);
    }
  }
  const drill = result && drills[result.domain];
  return (
    <section className="mt-4 rounded-control border border-edge p-4">
      <h4 className="m-0 font-semibold">
        {t('Premium · Kế hoạch 3 ngày', 'Premium · Three-day plan')}
      </h4>
      {!result && (
        <Button className="mt-2" size="sm" disabled={busy} onClick={analyse}>
          {busy ? '…' : t('Phân tích 30 ngày gần nhất', 'Analyse the last 30 days')}
        </Button>
      )}
      {error && <p role="status">{error}</p>}
      {result && (
        <div className="text-ui" aria-live="polite">
          <p>
            {result.target ? t('Mục tiêu ', 'Target ') + result.target + ' · ' : ''}
            {skills[result.skill]?.[en ? 1 : 0] ?? result.skill.replaceAll('_', ' ')} ·{' '}
            {result.correct}/{result.attempts}{' '}
            {t('lượt đúng trong 30 ngày', 'correct over 30 days')}
          </p>
          <ol className="mb-0 list-decimal space-y-1 ps-5">
            <li>
              {t(
                'Xem lại tối đa 5 lỗi gần nhất của kỹ năng này. Ghi nguyên nhân mỗi lỗi.',
                'Review up to five recent mistakes in this skill and note each cause.'
              )}
            </li>
            <li>
              {drill?.[en ? 1 : 0] ??
                t(
                  'Làm lại câu sai và chỉ ra bằng chứng cho từng đáp án.',
                  'Revisit missed questions and identify evidence for each answer.'
                )}
            </li>
            <li>
              {t(
                'Thử 10 câu mới cùng dạng. Mục tiêu đúng ít nhất ',
                'Try 10 new items of the same type. Aim for at least '
              )}
              {result.retest}/10.
            </li>
          </ol>
        </div>
      )}
    </section>
  );
}
