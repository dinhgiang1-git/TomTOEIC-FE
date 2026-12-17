'use client';

import { ReviewIcon } from './ui/page-icons';
import { StableContent } from './ui/stable-content';

import { Lightbulb, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { loadExamReview, type ExamResult } from '../lib/exam-api';
import { explainExamQuestion, type ExamAiExplanation } from '../lib/workplace-api';
import { useAuthModal } from './auth-modal';
import { usePreferences } from './preferences-provider';
import { useProgress } from './progress-provider';
import { ExamResultSummary } from './exam-result';
import { ExamMaterial } from './study/exam-material';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { ExamRoomSkeleton, PanelSkeleton } from './ui/loading-skeleton';
import { Card } from './ui/card';
import { PageContainer } from './ui/page-container';

export function ExamReview() {
  const params = useSearchParams();
  const id = params.get('attempt');
  const { user, ready } = useProgress();
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const login = useAuthModal();
  return (
    <PageContainer className="grid gap-5 py-4">
      <h1 className="flex items-center gap-2.5 m-0 text-page font-bold">
        <ReviewIcon />
        <span className="min-w-0 [overflow-wrap:anywhere]">
          {en ? 'Review your test' : 'Xem lại bài làm'}
        </span>
      </h1>
      {!ready ? (
        <PanelSkeleton label={en ? 'Loading account…' : 'Đang tải tài khoản…'} />
      ) : !user ? (
        <Card>
          <p>{en ? 'Sign in to review your answers.' : 'Đăng nhập để xem lại đáp án của bạn.'}</p>
          <Button onClick={login}>{en ? 'Sign in' : 'Đăng nhập'}</Button>
        </Card>
      ) : !id ? (
        <Link href="/thi-thu/" className="text-ui text-link underline">
          {en ? 'Choose an attempt from your history.' : 'Chọn lượt làm bài từ lịch sử thi thử.'}
        </Link>
      ) : (
        <PrivateReview key={`${user.id}:${id}`} id={id} en={en} />
      )}
    </PageContainer>
  );
}

function PrivateReview({ id, en }: { id: string; en: boolean }) {
  const t = (vi: string, english: string) => (en ? english : vi);
  const [incorrectOnly, setIncorrectOnly] = useState(false);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<ExamResult | null>(null);
  const [error, setError] = useState(false);

  const [explanations, setExplanations] = useState<Record<string, ExamAiExplanation>>({});
  const [loadingExplainId, setLoadingExplainId] = useState<string | null>(null);
  const [explainErrors, setExplainErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const controller = new AbortController();
    setResult(null);
    setError(false);
    loadExamReview(id, incorrectOnly, controller.signal)
      .then(value => {
        if (!controller.signal.aborted) setResult(value);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [id, incorrectOnly, revision]);

  async function handleExplain(questionId: string) {
    if (loadingExplainId === questionId) return;
    setLoadingExplainId(questionId);
    setExplainErrors(prev => ({ ...prev, [questionId]: '' }));
    try {
      const data = await explainExamQuestion(id, questionId);
      setExplanations(prev => ({ ...prev, [questionId]: data }));
    } catch (cause) {
      setExplainErrors(prev => ({
        ...prev,
        [questionId]:
          cause instanceof Error
            ? cause.message
            : t('Chưa thể phân tích câu này bằng AI lúc này.', 'Could not load AI explanation.'),
      }));
    } finally {
      setLoadingExplainId(current => (current === questionId ? null : current));
    }
  }

  return (
    <>
      <label className="flex min-h-11 items-center gap-3 text-ui">
        <input
          type="checkbox"
          checked={incorrectOnly}
          onChange={event => setIncorrectOnly(event.target.checked)}
          className="h-5 w-5"
        />
        {t('Chỉ xem câu sai', 'Incorrect answers only')}
      </label>
      <StableContent pending={!result && !error} reserve="pending">
        {!result && !error ? (
          <ExamRoomSkeleton label={t('Đang tải bài đã nộp…', 'Loading submitted attempt…')} />
        ) : !result ? (
          <Card className="grid min-h-80 content-center justify-items-center gap-3">
            <p role={error ? 'alert' : 'status'}>
              {error
                ? t(
                    'Chưa tải được lời giải. Lượt chưa nộp cần được nộp trước khi xem đáp án.',
                    'Review could not load. Submit the attempt before viewing answers.'
                  )
                : t('Đang tải bài đã nộp…', 'Loading submitted attempt…')}
            </p>
            {error && (
              <>
                <Button onClick={() => setRevision(value => value + 1)}>
                  {t('Thử lại', 'Retry')}
                </Button>
                <Link
                  href={'/thi-thu/lam-bai/?attempt=' + encodeURIComponent(id)}
                  className="text-ui text-link underline"
                >
                  {t('Mở lượt làm bài', 'Open attempt')}
                </Link>
              </>
            )}
          </Card>
        ) : (
          <>
            <ExamResultSummary result={result} en={en} reviewLink={false} />
            {result.skills.length > 0 && (
              <Card>
                <h2 className="mb-3 mt-0 text-learning font-semibold">
                  {t('Theo nhóm kỹ năng', 'By skill group')}
                </h2>
                <ul className="m-0 grid list-none gap-2 p-0 text-ui">
                  {result.skills.map(item => (
                    <li key={item.skillTag} className="flex justify-between gap-3">
                      <span className="min-w-0 [overflow-wrap:anywhere]">
                        {item.skillTag.replaceAll('_', ' ')}
                      </span>
                      <span className="shrink-0 tabular-nums">
                        {item.correctCount}/{item.questionCount} · {item.accuracyPercent}%
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
            {!result.groups.length ? (
              <Card>
                <p className="m-0 text-ui text-ink-muted">
                  {incorrectOnly
                    ? t(
                        'Không có câu sai trong bộ lọc này.',
                        'There are no incorrect answers in this filter.'
                      )
                    : t('Chưa có nội dung lời giải.', 'No review content is available.')}
                </p>
              </Card>
            ) : (
              result.groups.map(group => (
                <Card key={group.id} padding="lg" className="grid gap-5">
                  <h2 className="m-0 text-learning font-semibold">Part {group.part}</h2>
                  {(group.passage ||
                    group.audioUrl ||
                    group.imageUrl ||
                    group.instructions ||
                    group.transcript) && (
                    <ExamMaterial
                      key={group.id}
                      group={group}
                      en={en}
                      transcript={group.transcript}
                    />
                  )}
                  <div className="grid gap-6">
                    {group.questions.map(question => {
                      const answer = result.review.find(item => item.questionId === question.id);
                      const aiExp = explanations[question.id];
                      const explaining = loadingExplainId === question.id;
                      const explainErr = explainErrors[question.id];

                      return (
                        <section key={question.id} className="grid gap-3 border-t border-line pt-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="m-0 text-learning font-semibold">
                              {t('Câu', 'Question')} {question.questionNumber}
                            </h3>
                            {answer && (
                              <Badge tone={answer.isCorrect ? 'success' : 'danger'} size="sm">
                                {answer.isCorrect
                                  ? t('Đúng', 'Correct')
                                  : t('Chưa đúng', 'Incorrect')}
                              </Badge>
                            )}
                          </div>
                          <p lang="en" className="m-0 whitespace-pre-wrap text-learning">
                            {question.prompt}
                          </p>
                          <ul className="m-0 grid list-none gap-2 p-0 text-ui">
                            {question.options.map(option => (
                              <li key={option.key} className="[overflow-wrap:anywhere]">
                                <strong>{option.key}.</strong> <span lang="en">{option.text}</span>
                                {option.key === question.correctKey && (
                                  <span className="ml-2 text-link">
                                    · {t('Đáp án đúng', 'Correct answer')}
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                          <p className="m-0 text-ui text-ink-muted">
                            {t('Bạn chọn', 'Your choice')}: {answer?.selectedKey ?? '—'}
                            {answer?.flagged &&
                              t(' · Đã đánh dấu xem lại', ' · Flagged for review')}
                          </p>
                          <p
                            lang="vi"
                            className="m-0 whitespace-pre-wrap border-l-2 border-warning pl-3 text-learning"
                          >
                            {question.explanationVi}
                          </p>

                          {/* Exam AI Error Tutor */}
                          <div className="grid gap-2.5 pt-1">
                            {(!aiExp || aiExp.mode !== 'ai') && (
                              <div>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  disabled={explaining}
                                  busy={explaining}
                                  onClick={() => void handleExplain(question.id)}
                                >
                                  <Sparkles size={16} aria-hidden="true" />
                                  {t('Tối đa 1 lượt · ', 'Up to 1 turn · ')}
                                  {explaining
                                    ? t(
                                        'AI đang phân tích bẫy câu hỏi…',
                                        'Analyzing mistake with AI…'
                                      )
                                    : answer?.isCorrect
                                      ? t('Phân tích sâu bằng AI Tutor', 'Deep-dive with AI Tutor')
                                      : t('Giải thích lỗi sai bằng AI', 'Explain mistake with AI')}
                                </Button>
                              </div>
                            )}

                            {explainErr && (
                              <p role="alert" className="m-0 text-caption text-danger">
                                {explainErr}
                              </p>
                            )}

                            {aiExp && (
                              <div className="grid gap-3 rounded-control border-2 border-link bg-accent/25 p-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-1.5 font-bold text-link">
                                    <Sparkles size={16} aria-hidden="true" />
                                    {t('TomTOEIC AI Error Tutor', 'TomTOEIC AI Error Tutor')}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <Badge
                                      tone={aiExp.mode === 'ai' ? 'success' : 'accent'}
                                      size="sm"
                                    >
                                      {aiExp.mode === 'ai' ? 'AI' : 'Heuristic'}
                                    </Badge>
                                    {aiExp.cached && (
                                      <Badge tone="neutral" size="sm">
                                        {t('Đã lưu', 'Cached')}
                                      </Badge>
                                    )}
                                  </div>
                                </div>
                                <div className="grid gap-2 text-ui">
                                  <p className="m-0">
                                    <strong>{t('Phân tích bẫy:', 'Trap analysis:')}</strong>{' '}
                                    {aiExp.trapAnalysisVi}
                                  </p>
                                  <p className="m-0">
                                    <strong>{t('Vì sao đáp án đúng:', 'Why correct:')}</strong>{' '}
                                    {aiExp.correctReasonVi}
                                  </p>
                                  <p className="m-0">
                                    <strong>
                                      {t('Mẹo ngữ pháp / kỹ năng:', 'Grammar & skill tip:')}
                                    </strong>{' '}
                                    {aiExp.grammarTipVi}
                                  </p>
                                  <p className="m-0 flex items-start gap-1.5 rounded-control border border-line bg-surface px-3 py-2 text-caption text-ink">
                                    <Lightbulb
                                      size={15}
                                      className="mt-0.5 shrink-0 text-link"
                                      aria-hidden="true"
                                    />
                                    <span>
                                      <strong>{t('Mẹo nhớ nhanh:', 'Memory hook:')}</strong>{' '}
                                      {aiExp.memoryHookVi}
                                    </span>
                                  </p>
                                </div>
                              </div>
                            )}
                          </div>
                        </section>
                      );
                    })}
                  </div>
                </Card>
              ))
            )}
          </>
        )}
      </StableContent>
    </>
  );
}
