import type { Entitlement } from './billing-api';
import { learningLevels } from './learning-levels';
import { computeVocabularyBookProgress } from './book-progress';
import { computeShelfGrammarBookProgress, type GrammarProgressV2 } from './grammar-progress';
import type { ApiCollection, ApiPage, ApiUnit, BookProgress, UnitProgress } from './vocabulary-api';
import type { GrammarBookDto, GrammarLessonDto } from './grammar-api';
import type { ListeningDetail, ListeningLesson, ListeningProgress } from './listening-api';
import type { ListeningVideo } from './listening-video-api';

export type Track = 'TOEIC' | 'IELTS';
type Level = (typeof learningLevels)[number]['slug'];

// Cutoffs match RoadmapService.scoreBand. The web library combines C1 and C2.
const stages: Record<Level, { from: number; name: [string, string]; goal: [string, string] }> = {
  a1: {
    from: 0,
    name: ['Khởi đầu', 'First steps'],
    goal: [
      'Giới thiệu bản thân và kể một ngày của bạn bằng thì hiện tại đơn.',
      'Introduce yourself and describe a typical day in the present simple.',
    ],
  },
  a2: {
    from: 350,
    name: ['Giao tiếp hằng ngày', 'Everyday conversations'],
    goal: [
      'Hỏi lịch họp, so sánh hai phương án và hẹn lại bằng tiếng Anh.',
      'Ask about a meeting, compare two options and reschedule.',
    ],
  },
  b1: {
    from: 550,
    name: ['Tiếng Anh công sở', 'English at work'],
    goal: [
      'Nghe một cuộc họp rồi dùng câu tường thuật để viết email tóm tắt.',
      'Listen to a meeting and use reported speech to write a recap email.',
    ],
  },
  b2: {
    from: 750,
    name: ['Trình bày quan điểm', 'Making a case'],
    goal: [
      'Phân tích một tình huống công việc và dùng câu điều kiện để đề xuất giải pháp.',
      'Analyse a workplace problem and propose a solution using conditionals.',
    ],
  },
  'c1-c2': {
    from: 900,
    name: ['Diễn đạt chuyên sâu', 'Advanced expression'],
    goal: [
      'Trình bày hai mặt của một vấn đề xã hội, dùng đảo ngữ để nhấn mạnh lập luận.',
      'Discuss both sides of a social issue and use inversion for emphasis.',
    ],
  },
};

export function buildCurriculum(
  track: Track,
  collections?: ApiCollection[],
  grammar?: GrammarBookDto[],
  audio?: ListeningLesson[],
  videos?: ListeningVideo[],
  progress?: BookProgress[],
  local?: GrammarProgressV2
) {
  const books = collections?.find(c => c.code === track)?.books;
  return learningLevels.map(level => {
    const code = level.slug === 'c1-c2' ? 'c1' : level.slug;
    const slug = track.toLowerCase() + '-' + code;
    const book = books?.find(b => b.slug === slug && b.wordCount > 0 && b.topicCount > 0);
    const rules = grammar?.find(b => b.slug === code && b.lessonCount > 0);
    const words =
      book &&
      computeVocabularyBookProgress(
        book,
        progress?.find(p => p.bookId === book.id)
      );
    const patterns =
      rules &&
      local &&
      computeShelfGrammarBookProgress(local, rules.slug, rules.patternCount, rules.progressLessons);
    return {
      ...level,
      ...stages[level.slug],
      book,
      rules,
      words,
      patterns,
      started: Boolean(words?.started || patterns?.started),
      booksDone: Boolean(words?.completed && patterns?.completed),
      audio: audio?.filter(a => a.bookSlug === slug && a.segmentCount > 0),
      videos: videos?.filter(v => v.level.toLowerCase() === code),
    };
  });
}
export type Stage = ReturnType<typeof buildCurriculum>[number];

export type SessionAccess = 'free' | 'checking' | 'error' | 'locked' | 'premium';

export function sessionAccess(
  stage: Pick<Stage, 'book' | 'rules'>,
  billing: { entitlement: Entitlement | null; loading: boolean; error: boolean },
  now = Date.now()
): SessionAccess {
  if (!stage.book?.premium && !stage.rules?.premium) return 'free';
  if (billing.loading) return 'checking';
  if (billing.error) return 'error';
  const plan = billing.entitlement;
  if (plan?.tier !== 'PRO' && plan?.tier !== 'INTENSIVE') return 'locked';
  return plan.activeUntil && !(Date.parse(plan.activeUntil) > now) ? 'locked' : 'premium';
}

export function suggestedStage(path: Stage[], score = 0) {
  const eligible = path.filter(stage => stage.from <= score || stage.from === 0);
  const start = eligible.at(-1);
  const available = path.filter(
    stage => stage.book || stage.rules || stage.audio?.length || stage.videos?.length
  );
  const forward = available.filter(stage => stage.from >= (start?.from ?? 0) && !stage.booksDone);
  return forward.find(stage => stage.started) ?? forward[0] ?? available.at(-1);
}

// Preserve both books' published order and distribute the lessons once across the topics.
export function sessionPercent(value: number, total: number) {
  if (
    !Number.isSafeInteger(value) ||
    !Number.isSafeInteger(total) ||
    total <= 0 ||
    value < 0 ||
    value > total
  )
    return;
  return value === total ? 100 : Math.min(99, Math.round((value * 100) / total));
}

// Listening stores a resume position, not a count of correct answers.
export function listeningPosition(
  lesson: Pick<ListeningLesson, 'id' | 'contentVersion' | 'segmentCount'>,
  saved: Pick<ListeningProgress, 'lessonId' | 'contentVersion' | 'segmentId' | 'completed'> | null,
  detail?: ListeningDetail
) {
  if (!saved) return { percent: 0, sentence: 0 };
  if (saved.lessonId !== lesson.id || saved.contentVersion !== lesson.contentVersion) return;
  if (saved.completed) return { percent: 100, sentence: lesson.segmentCount };
  if (
    detail?.id !== lesson.id ||
    detail.contentVersion !== lesson.contentVersion ||
    detail.segments.length !== lesson.segmentCount
  )
    return;
  const index = detail.segments.findIndex(segment => segment.id === saved.segmentId);
  if (index < 0) return;
  return { percent: sessionPercent(index, lesson.segmentCount)!, sentence: index + 1 };
}

export function studySessions(
  units: ApiUnit[],
  lessons: GrammarLessonDto[],
  audio: ListeningLesson[],
  progress?: UnitProgress[]
) {
  const ordered = [...units].filter(u => u.wordCount > 0).sort((a, b) => a.position - b.position);
  const available = lessons.filter(l => l.available).sort((a, b) => a.position - b.position);
  const boundary = (index: number) => Math.round((index * available.length) / ordered.length);
  return ordered.map((unit, index) => {
    const known = progress?.find(
      p => p.unitId === unit.id && p.wordCount === unit.wordCount
    )?.knownCount;
    return {
      unit,
      audio: audio.find(a => a.id === unit.id),
      lessons: available.slice(boundary(index), boundary(index + 1)),
      known:
        known !== undefined && Number.isSafeInteger(known) && known >= 0 && known <= unit.wordCount
          ? known
          : undefined,
    };
  });
}

// Audio and video are paginated independently. Never present a partial page as a full count.
export async function collectPages<T extends { id: string }>(
  read: (page: number) => Promise<ApiPage<T>>
) {
  const items = new Map<string, T>();
  for (let page = 0; ; page++) {
    const result = await read(page);
    const before = items.size;
    for (const item of result.items) items.set(item.id, item);
    if (items.size >= result.total) return [...items.values()];
    if (result.page !== page || items.size === before)
      throw new Error('Incomplete listening catalogue');
  }
}
