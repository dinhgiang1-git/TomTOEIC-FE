'use client';
import { useId } from 'react';
import type { StudioReference } from '../../lib/listening-studio';
import { Button } from '../ui/button';

export function DictationCueStage({
  answer,
  setAnswer,
  result,
  hint,
  requestHint,
  busy,
  error,
  submit,
  next,
  en,
}: {
  answer: string;
  setAnswer: (v: string) => void;
  result?: StudioReference;
  hint: string;
  requestHint: () => void;
  busy: boolean;
  error: string;
  submit: (reveal?: boolean) => void;
  next: () => void;
  en: boolean;
}) {
  const id = useId();
  return (
    <section className="studio-dictation">
      <form
        onSubmit={e => {
          e.preventDefault();
          if (result) next();
          else submit();
        }}
      >
        <div className="studio-dictation-head">
          <label htmlFor={id}>{en ? 'What did you hear?' : 'Bạn nghe được gì?'}</label>
          <span className="studio-dictation-keys">
            <kbd>Alt+R</kbd> {en ? 'replay' : 'nghe lại'} · <kbd>Enter</kbd>{' '}
            {en ? 'check' : 'kiểm tra'}
          </span>
        </div>
        <textarea
          data-learning-input
          id={id}
          lang="en"
          rows={3}
          maxLength={2000}
          autoComplete="off"
          spellCheck={false}
          value={answer}
          readOnly={busy || !!result}
          onChange={e => setAnswer(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (result) next();
              else submit();
            }
          }}
          placeholder={en ? 'Write the sentence in English…' : 'Gõ câu tiếng Anh bạn nghe được…'}
        />
        {hint && (
          <p role="status" className="studio-hint">
            {hint}
          </p>
        )}
        <div className="studio-dictation-actions">
          <div className="studio-dictation-helpers">
            <Button size="sm" variant="ghost" disabled={busy || !!result} onClick={requestHint}>
              {en ? 'Hint next word' : 'Gợi ý từ tiếp theo'}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy || !!result}
              onClick={() => submit(true)}
            >
              {en ? 'Reveal answer' : 'Xem đáp án'}
            </Button>
          </div>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={busy || (!result && !answer.trim())}
          >
            {busy
              ? en
                ? 'Checking…'
                : 'Đang kiểm tra…'
              : result
                ? en
                  ? 'Next sentence'
                  : 'Câu tiếp'
                : en
                  ? 'Check'
                  : 'Kiểm tra'}
          </Button>
        </div>
      </form>
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      {result && (
        <div className="studio-result" data-correct={result.correct} role="status">
          <strong>
            {result.correct === true
              ? en
                ? 'Well heard!'
                : 'Nghe chuẩn xác!'
              : result.correct === false
                ? en
                  ? 'Listen and compare'
                  : 'Cùng nghe và đối chiếu'
                : en
                  ? 'Reference sentence'
                  : 'Câu tham khảo'}
          </strong>
          <p lang="en">
            {result.tokens?.length
              ? result.tokens.map((token, i) => (
                  <span key={i}>
                    {token.operation !== 'equal' && token.actual && <del>{token.actual} </del>}
                    {token.expected && (
                      <span className={token.operation === 'equal' ? '' : 'studio-insert'}>
                        {token.expected}{' '}
                      </span>
                    )}
                  </span>
                ))
              : result.referenceText}
          </p>
          {result.translation && (
            <p className="studio-result-vi" lang="vi">
              {result.translation}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
