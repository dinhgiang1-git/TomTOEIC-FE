'use client';

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { notifyBillingChanged, unlockWithDailyPass } from '../lib/billing-api';
import { useAuthModal } from './auth-modal';
import { useProgress } from './progress-provider';
import { PremiumDialog } from './roadmap-premium';
import { useContentAccess } from './use-content-access';

const labels = {
  vocabulary: ['chủ đề từ vựng', 'vocabulary topic'],
  grammar: ['bài ngữ pháp', 'grammar lesson'],
  video: ['video luyện nghe', 'listening video'],
  writing: ['đề luyện viết', 'writing prompt'],
  speaking: ['đề luyện nói', 'speaking prompt'],
  workplace: ['tình huống TomWork', 'TomWork scenario'],
  exam: ['đề thi', 'test'],
  coach: ['kế hoạch luyện tập 3 ngày', 'three-day practice plan'],
} as const;

type Source = keyof typeof labels;
export type PremiumPromptOptions = {
  contentId?: string;
  freeAlternativeHref?: string;
  onUnlocked?: () => void;
};
type Request = {
  source: Source;
  title?: string;
  contentId?: string;
  freeAlternativeHref?: string;
  onUnlocked?: () => void;
  returnTo?: string;
};
type Prompt = (
  source: Source,
  title?: string,
  event?: { preventDefault(): void },
  options?: PremiumPromptOptions
) => void;

const Context = createContext<Prompt | null>(null);

function freeHrefFor(source: Source, slug?: string): string | undefined {
  if (!slug) return undefined;
  switch (source) {
    case 'grammar': {
      const [book, lesson] = slug.split('/');
      return book && lesson ? `/ngu-phap/${book}/${lesson}/` : '/ngu-phap/';
    }
    case 'vocabulary': {
      const [book, unit] = slug.split('/');
      return book && unit ? `/tu-vung/${book}/${unit}/` : '/tu-vung/';
    }
    case 'video':
      return `/nghe/${slug}/`;
    case 'exam':
      return '/thi-thu/';
    case 'writing':
      return '/viet/';
    case 'speaking':
      return '/noi/';
    case 'workplace':
      return '/tomwork/';
    default:
      return undefined;
  }
}

export function usePremiumPrompt() {
  const show = useContext(Context);
  if (!show) throw new Error('Missing PremiumPromptProvider');
  return show;
}

export function PremiumPromptProvider({ children, en }: { children: ReactNode; en: boolean }) {
  const { user } = useProgress();
  const showLogin = useAuthModal();
  const access = useContentAccess(user?.id);

  const [request, setRequest] = useState<Request | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState('');

  const show = useCallback<Prompt>((source, title, event, options) => {
    event?.preventDefault();
    setUnlockError('');
    const returnTo =
      typeof window !== 'undefined'
        ? `${window.location.pathname}${window.location.search}`
        : undefined;
    setRequest({
      source,
      title,
      contentId: options?.contentId,
      freeAlternativeHref: options?.freeAlternativeHref,
      onUnlocked: options?.onUnlocked,
      returnTo,
    });
  }, []);

  const source = request?.source ?? 'grammar';
  const label = labels[source][en ? 1 : 0];
  const title = request?.title ? ' “' + request.title + '”' : '';
  const rule = request?.contentId ? access.ruleFor(request.contentId) : undefined;
  const freeAltHref = request?.freeAlternativeHref ?? freeHrefFor(source, rule?.freeAlternative);
  const canPassUnlock = Boolean(request?.contentId && source !== 'coach' && user);
  const remainingPasses = access.passes?.remainingToday ?? 0;

  const params = new URLSearchParams({ from: source });
  if (
    request?.returnTo &&
    request.returnTo.startsWith('/') &&
    !request.returnTo.startsWith('//') &&
    !request.returnTo.startsWith('/nang-cap')
  ) {
    params.set('returnTo', request.returnTo);
  }
  const upgradeHref = `/nang-cap/?${params.toString()}`;

  async function handleUnlockWithPass() {
    if (!request?.contentId || unlocking) return;
    setUnlocking(true);
    setUnlockError('');
    try {
      await unlockWithDailyPass(request.source, request.contentId);
      notifyBillingChanged();
      const callback = request.onUnlocked;
      setRequest(null);
      callback?.();
    } catch (cause) {
      setUnlockError(
        cause instanceof Error
          ? cause.message
          : en
            ? 'Could not redeem your Daily Pass right now.'
            : 'Chưa thể dùng Chìa khóa ngày lúc này.'
      );
    } finally {
      setUnlocking(false);
    }
  }

  return (
    <Context.Provider value={show}>
      {children}
      <PremiumDialog
        open={Boolean(request)}
        close={() => {
          setRequest(null);
          setUnlockError('');
        }}
        en={en}
        href={upgradeHref}
        description={
          en
            ? 'Unlock the ' +
              label +
              title +
              ' — or try all Premium content from 19,000₫ for 7 days.'
            : 'Mở khóa ' +
              label +
              title +
              ' — hoặc trải nghiệm trọn bộ Premium chỉ từ 19.000₫ cho 7 ngày.'
        }
        remainingPasses={canPassUnlock ? remainingPasses : 0}
        unlocking={unlocking}
        unlockError={unlockError}
        onUnlockWithPass={
          canPassUnlock && remainingPasses > 0 ? () => void handleUnlockWithPass() : undefined
        }
        onSignInForPass={!user && request?.contentId && source !== 'coach' ? showLogin : undefined}
        freeAlternativeHref={freeAltHref}
      />
    </Context.Provider>
  );
}
