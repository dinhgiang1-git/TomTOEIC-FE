import type { WordAudio } from './content';
import type { GrammarPattern } from './grammar-patterns';
import { normalizeAnswer } from './vocabulary';

export type GrammarExample = {
  exerciseId?: string;
  audio?: WordAudio[];
  hint?: string;
  english: string;
  vietnamese: string;
  acceptedEnglish?: string[];
  acceptedVietnamese?: string[];
};
export type GrammarLearningContent = {
  exampleKeys?: string[];
  exerciseCount?: number;
  exercisesByDirection?: Partial<Record<'en-vi' | 'vi-en', GrammarExample[]>>;
  explanation?: string;
  detailsLoaded?: boolean;
  title: string;
  goal: string;
  takeaway?: string;
  usage?: string;
  tip?: string;
  formulaRows?: { subject: string; verb: string; meaning: string }[];
  mistake?: { wrong: string; right: string; reason: string };
  examples: GrammarExample[];
  exercises: GrammarExample[];
  gapChoices?: string[];
};

const pronounBe: GrammarLearningContent = {
  title: 'Dùng am, is, are với đại từ',
  goal: 'Chọn đúng dạng của be để nói ai đó là ai, thế nào hoặc đang ở đâu.',
  takeaway: 'Nhìn chủ ngữ trước, rồi chọn am, is hoặc are.',
  usage:
    'Dùng khi giới thiệu bản thân, mô tả người/vật hoặc nói về vị trí. It cũng dùng để nói về thời tiết.',
  tip: 'Trong tiếng Việt có thể không cần “là”, nhưng câu tiếng Anh vẫn cần be: Tôi sẵn sàng → I am ready.',
  formulaRows: [
    { subject: 'I', verb: 'am', meaning: 'Tôi' },
    { subject: 'He / She / It', verb: 'is', meaning: 'Anh ấy / cô ấy / nó' },
    { subject: 'You / We / They', verb: 'are', meaning: 'Bạn / chúng tôi / họ' },
  ],
  mistake: {
    wrong: 'You is ready.',
    right: 'You are ready.',
    reason: 'You luôn đi với are, kể cả khi chỉ nói với một người.',
  },
  examples: [
    { english: 'I am a student.', vietnamese: 'Tôi là học sinh.' },
    { english: 'He is in the office.', vietnamese: 'Anh ấy đang ở văn phòng.' },
    { english: 'It is hot today.', vietnamese: 'Hôm nay trời nóng.' },
    { english: 'We are ready.', vietnamese: 'Chúng tôi đã sẵn sàng.' },
    { english: 'You are early.', vietnamese: 'Bạn đến sớm đấy.' },
    { english: 'She is a teacher.', vietnamese: 'Cô ấy là giáo viên.' },
  ],
  exercises: [
    {
      english: 'She is at the bank.',
      vietnamese: 'Cô ấy đang ở ngân hàng.',
      acceptedEnglish: ["She's at the bank."],
      acceptedVietnamese: ['Cô ấy ở ngân hàng.'],
    },
    {
      english: 'They are busy.',
      vietnamese: 'Họ đang bận.',
      acceptedEnglish: ["They're busy."],
      acceptedVietnamese: ['Họ bận.'],
    },
    {
      english: 'I am thirty.',
      vietnamese: 'Tôi ba mươi tuổi.',
      acceptedEnglish: ["I'm thirty.", 'I am 30.', "I'm 30."],
      acceptedVietnamese: ['Tôi 30 tuổi.', 'Tôi ba mươi.'],
    },
    {
      english: 'I am at home.',
      vietnamese: 'Tôi đang ở nhà.',
      acceptedEnglish: ["I'm at home."],
      acceptedVietnamese: ['Tôi ở nhà.'],
    },
    {
      english: 'He is very tall.',
      vietnamese: 'Anh ấy rất cao.',
      acceptedEnglish: ["He's very tall."],
    },
    {
      english: 'It is cold this morning.',
      vietnamese: 'Sáng nay trời lạnh.',
      acceptedEnglish: ["It's cold this morning."],
      acceptedVietnamese: ['Trời lạnh vào sáng nay.'],
    },
    {
      english: 'We are from Da Nang.',
      vietnamese: 'Chúng tôi đến từ Đà Nẵng.',
      acceptedEnglish: ["We're from Da Nang."],
      acceptedVietnamese: ['Chúng tôi quê ở Đà Nẵng.'],
    },
    {
      english: 'You are in room 305.',
      vietnamese: 'Bạn đang ở phòng 305.',
      acceptedEnglish: ["You're in room 305."],
      acceptedVietnamese: ['Bạn ở phòng 305.'],
    },
    {
      english: 'They are in the car park.',
      vietnamese: 'Họ đang ở bãi đỗ xe.',
      acceptedEnglish: ["They're in the car park."],
      acceptedVietnamese: ['Họ ở bãi đỗ xe.'],
    },
    {
      english: 'It is a small hotel.',
      vietnamese: 'Đó là một khách sạn nhỏ.',
      acceptedEnglish: ["It's a small hotel."],
    },
  ],
  gapChoices: ['am', 'is', 'are'],
};

export function grammarLearningContent(
  lesson: string,
  index: number,
  pattern: GrammarPattern
): GrammarLearningContent {
  if (lesson === 'to-be' && index === 0) return pronounBe;
  const example = { english: pattern.example, vietnamese: pattern.translation };
  return {
    title: pattern.formula,
    goal: 'Hiểu cấu trúc qua ví dụ, rồi thử diễn đạt lại bằng câu của bạn.',
    examples: [example],
    exercises: [example],
  };
}

export function normalizeGrammarAnswer(value: string) {
  return normalizeAnswer(value)
    .replace(/[.!?,;:]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
export function matchesGrammarAnswer(value: string, expected: string, alternatives: string[] = []) {
  return [expected, ...alternatives].some(
    answer => normalizeGrammarAnswer(answer) === normalizeGrammarAnswer(value)
  );
}
export function grammarGap(example: GrammarExample) {
  const match = /\b(am|is|are)\b/i.exec(example.english);
  return match
    ? {
        before: example.english.slice(0, match.index),
        answer: match[0].toLowerCase(),
        after: example.english.slice(match.index + match[0].length),
      }
    : null;
}
