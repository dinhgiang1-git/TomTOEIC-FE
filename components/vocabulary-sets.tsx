'use client';

import { NotebookIcon } from './ui/page-icons';
import { ArrowLeft, BookOpen, ChevronLeft, Plus, Sparkles, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import type { Word } from '../lib/content';
import { usePreferences } from './preferences-provider';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Dialog } from './ui/dialog';
import { Field } from './ui/field';
import { PageContainer } from './ui/page-container';
import { VocabularyPractice } from './vocabulary-practice';

export type CustomVocabSet = {
  id: string;
  title: string;
  description: string;
  words: Word[];
  createdAt: number;
};

const setsStorageKey = 'tomtoeic/vocab-sets/v1';

const fieldControlClass =
  'min-h-10 w-full rounded-control border-2 border-edge bg-surface px-3 py-2 font-ui text-ink placeholder:text-ink-muted';

function readSets(): CustomVocabSet[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(setsStorageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as CustomVocabSet[]) : [];
  } catch {
    return [];
  }
}

function writeSets(sets: CustomVocabSet[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(setsStorageKey, JSON.stringify(sets));
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

function parseSetLines(raw: string): Word[] {
  return raw
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      const parts = line.includes('\t')
        ? line.split('\t')
        : line.includes('|')
          ? line.split('|')
          : line.split(/\s+[-–—:]\s+/);
      const term = (parts[0] ?? '').trim();
      const meaning = (parts[1] ?? '').trim();
      const example = (parts[2] ?? '').trim();
      return {
        term,
        meaning: meaning || term,
        ipa: '',
        part: 'từ vựng',
        example,
        translation: '',
      };
    })
    .filter(item => item.term.length > 0);
}

export function VocabularySetsView() {
  const { preferences } = usePreferences();
  const en = preferences.language === 'en';
  const label = (vi: string, english: string) => (en ? english : vi);

  const [sets, setSets] = useState<CustomVocabSet[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [activeSetId, setActiveSetId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [rawWords, setRawWords] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setSets(readSets());
  }, []);

  const activeSet = sets.find(item => item.id === activeSetId) ?? null;

  function openCreateModal() {
    setTitle('');
    setDescription('');
    setRawWords('');
    setError('');
    setModalOpen(true);
  }

  function createSet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError(label('Hãy nhập tên bộ từ vựng.', 'Enter a set title.'));
      return;
    }
    const nextSet: CustomVocabSet = {
      id: `${Date.now()}`,
      title: cleanTitle,
      description: description.trim(),
      words: [],
      createdAt: Date.now(),
    };
    const updated = [nextSet, ...sets];
    setSets(updated);
    writeSets(updated);
    setModalOpen(false);
  }

  function importWords(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const words = parseSetLines(rawWords);
    if (!activeSet || !words.length) {
      setError(label('Hãy nhập ít nhất một từ vựng.', 'Enter at least one word.'));
      return;
    }
    const updated = sets.map(item =>
      item.id === activeSet.id
        ? { ...item, description: description.trim(), words: [...item.words, ...words] }
        : item
    );
    setSets(updated);
    writeSets(updated);
    setImportOpen(false);
  }

  function openImport() {
    setRawWords('');
    setDescription(activeSet?.description ?? '');
    setError('');
    setImportOpen(true);
  }

  function removeSet(id: string) {
    const updated = sets.filter(item => item.id !== id);
    setSets(updated);
    writeSets(updated);
    if (activeSetId === id) setActiveSetId(null);
  }

  return (
    <PageContainer
      as="section"
      data-page="catalog"
      className="@container grow py-[clamp(0.8rem,3vw,2.25rem)]"
    >
      {activeSet ? (
        <div className="grid gap-4">
          <div>
            <Button variant="secondary" size="sm" onClick={() => setActiveSetId(null)}>
              <ArrowLeft size={16} aria-hidden="true" />
              {label('Về danh sách bộ từ', 'Back to word sets')}
            </Button>
          </div>
          <header className="mb-1">
            <h1 className="flex items-center gap-2.5 m-0 text-[clamp(1.6rem,3vw,2.2rem)] font-bold leading-tight">
              <NotebookIcon />
              <span className="min-w-0 [overflow-wrap:anywhere]">{activeSet.title}</span>
            </h1>
            {activeSet.description && (
              <p className="m-0 mt-1 text-sm text-ink-muted">{activeSet.description}</p>
            )}
          </header>
          <div>
            <Button variant="dark" size="sm" onClick={openImport}>
              <Plus size={16} aria-hidden="true" />
              {label('Nhập từ vựng', 'Import words')}
            </Button>
          </div>
          {activeSet.words.length ? (
            <VocabularyPractice key={activeSet.words.length} words={activeSet.words} />
          ) : (
            <Card padding="lg" className="grid justify-items-start gap-3">
              <h2 className="text-lg font-bold">
                {label('Bộ từ chưa có từ vựng', 'This set has no words yet')}
              </h2>
              <p className="m-0 text-sm text-ink-muted">
                {label(
                  'Nhập từ tài liệu của bạn để bắt đầu học.',
                  'Import words from your documents to start learning.'
                )}
              </p>
              <Button size="sm" onClick={openImport}>
                {label('Nhập từ đầu tiên', 'Import your first words')}
              </Button>
            </Card>
          )}
        </div>
      ) : (
        <>
          <header className="mb-6">
            <Link
              className="mb-3 inline-flex items-center gap-1 text-sm text-link underline underline-offset-4"
              href="/"
            >
              <ChevronLeft size={16} aria-hidden="true" />
              {label('Trang chủ', 'Home')}
            </Link>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="m-0 flex items-center gap-2.5 text-[clamp(1.65rem,3.2vw,2.35rem)] font-bold leading-tight">
                  <NotebookIcon />
                  <span>{label('Sổ tay từ vựng', 'Vocabulary notebook')}</span>
                </h1>
                <p className="mb-0 mt-2 text-sm text-ink-muted">
                  {label(
                    'Tự tạo bộ từ vựng tiếng Anh để học chủ động — nhập từ tài liệu của bạn.',
                    'Create your own English vocabulary sets for active study — import from your documents.'
                  )}
                </p>
              </div>
              <Button variant="dark" size="sm" onClick={openCreateModal}>
                <Plus size={16} aria-hidden="true" />
                {label('Tạo bộ mới', 'Create new set')}
              </Button>
            </div>
          </header>

          {sets.length === 0 ? (
            <Card padding="lg" className="grid min-h-[16rem] place-items-center text-center">
              <div className="grid max-w-[28rem] justify-items-center gap-3 py-4">
                <Sparkles size={34} className="text-ink-muted/70" aria-hidden="true" />
                <h2 className="m-0 text-[1.15rem] font-bold">
                  {label('Chưa có bộ từ vựng nào', 'No vocabulary sets yet')}
                </h2>
                <p className="m-0 text-sm text-ink-muted">
                  {label(
                    'Tạo bộ đầu tiên để nhập từ vựng từ tài liệu của bạn.',
                    'Create your first set to import vocabulary from your documents.'
                  )}
                </p>
                <Button variant="dark" size="sm" onClick={openCreateModal} className="mt-1">
                  <Plus size={16} aria-hidden="true" />
                  {label('Tạo bộ đầu tiên', 'Create first set')}
                </Button>
              </div>
            </Card>
          ) : (
            <div className="grid gap-4 @[42rem]:grid-cols-2">
              {sets.map(item => (
                <Card key={item.id} padding="lg" className="grid gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="m-0 text-[1.1rem] font-bold leading-snug">{item.title}</h2>
                      {item.description && (
                        <p className="m-0 mt-1 text-sm text-ink-muted">{item.description}</p>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={label(`Xóa bộ ${item.title}`, `Delete set ${item.title}`)}
                      onClick={() => removeSet(item.id)}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-edge pt-3">
                    <span className="flex items-center gap-1.5 text-sm text-ink-muted">
                      <BookOpen size={15} aria-hidden="true" />
                      {item.words.length} {label('từ', 'words')}
                    </span>
                    <Button variant="primary" size="sm" onClick={() => setActiveSetId(item.id)}>
                      {label('Học bộ này', 'Study set')}
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        size="compact"
        tone="surface"
        ariaLabelledBy="create-vocab-set-title"
        className="p-6"
      >
        <form className="grid gap-4" onSubmit={createSet}>
          <h2 id="create-vocab-set-title" className="m-0 text-lg font-bold">
            {label('Tạo bộ từ vựng mới', 'Create a new vocabulary set')}
          </h2>
          <input
            aria-label={label('Tên bộ từ', 'Set title')}
            required
            maxLength={80}
            autoFocus
            value={title}
            onChange={event => {
              setTitle(event.target.value);
              setError('');
            }}
            placeholder={label(
              'Tên bộ vd: TOEIC Part 5 - Unit 3',
              'Set name, e.g. TOEIC Part 5 - Unit 3'
            )}
            className={`${fieldControlClass} min-h-12 bg-surface-muted`}
          />
          {error && (
            <p className="m-0 text-sm text-danger" role="alert">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button size="sm" onClick={() => setModalOpen(false)}>
              {label('Huỷ', 'Cancel')}
            </Button>
            <Button type="submit" variant="dark" size="sm" disabled={!title.trim()}>
              {label('Tạo', 'Create')}
            </Button>
          </div>
        </form>
      </Dialog>
      <Dialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        size="settings"
        tone="surface"
        closeLabel={label('Đóng', 'Close')}
        ariaLabelledBy="import-vocab-set-title"
        className="px-6 py-5"
      >
        <form className="grid gap-3.5" onSubmit={importWords}>
          <h2 id="import-vocab-set-title" className="m-0 pr-8 text-lg font-bold">
            {label('Nhập từ vựng', 'Import words')}
          </h2>
          <Field label={label('Mô tả ngắn (tùy chọn)', 'Short description (optional)')}>
            <input
              maxLength={140}
              value={description}
              onChange={event => setDescription(event.target.value)}
              placeholder={label(
                'Ví dụ: Trích từ tài liệu đọc hiểu tuần 1',
                'e.g. Imported from week 1 reading'
              )}
              className={fieldControlClass}
            />
          </Field>
          <Field
            label={label(
              'Danh sách từ (mỗi dòng: từ - nghĩa - câu ví dụ tùy chọn)',
              'Word list (each line: word - meaning - optional example)'
            )}
          >
            <textarea
              rows={5}
              value={rawWords}
              onChange={event => setRawWords(event.target.value)}
              placeholder={
                'agenda - chương trình nghị sự - Please check the agenda.\ncolleague - đồng nghiệp'
              }
              className={fieldControlClass}
            />
          </Field>
          {error && (
            <p className="m-0 text-sm text-danger" role="alert">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="secondary" size="sm" onClick={() => setImportOpen(false)}>
              {label('Hủy', 'Cancel')}
            </Button>
            <Button type="submit" variant="dark" size="sm">
              <Plus size={16} aria-hidden="true" />
              {label('Nhập từ', 'Import words')}
            </Button>
          </div>
        </form>
      </Dialog>
    </PageContainer>
  );
}
