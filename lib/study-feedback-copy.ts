import type { ComboState } from './study-feedback';
export function studyFeedbackCopy(
  correct: boolean,
  combo: ComboState,
  remaining: number,
  en = false
) {
  if (!correct)
    return combo.brokenStreak >= 4
      ? en
        ? `A run of ${combo.brokenStreak}! Start a fresh one — you've got this.`
        : `Bạn vừa có chuỗi ${combo.brokenStreak} câu — mình bắt đầu chuỗi mới nhé!`
      : en
        ? 'A useful practice moment. Check the answer below.'
        : 'Thêm một lần để nhớ chắc hơn. Cùng xem đáp án nhé.';
  if (combo.milestone)
    return en
      ? `${combo.streak} in a row — keep that rhythm!`
      : `${combo.streak} câu liên tiếp — ${combo.streak >= 10 ? 'không trượt nhịp nào!' : combo.streak >= 5 ? 'quá mượt!' : 'đang vào guồng!'}`;
  if (remaining > 0 && remaining <= 2)
    return en
      ? `Just ${remaining} more to close this page!`
      : `Còn ${remaining} câu nữa là chốt sổ rồi!`;
  return en ? 'Nicely done — another word made yours.' : 'Chuẩn rồi, thêm một từ nhớ chắc!';
}

export const grammarTrapLabels = {
  WORD_FAMILY: ['Họ từ loại', 'Word family'],
  SV_AGREEMENT: ['Hòa hợp chủ – vị', 'Subject–verb agreement'],
  TENSE_VOICE: ['Thì và thể', 'Tense and voice'],
  PRONOUN_CASE: ['Dạng đại từ', 'Pronoun form'],
  DETERMINER: ['Từ hạn định', 'Determiners'],
  PREPOSITION: ['Giới từ', 'Prepositions'],
  CONJ_VS_PREP: ['Liên từ hay giới từ', 'Conjunction or preposition'],
  RELATIVE_CLAUSE: ['Mệnh đề quan hệ', 'Relative clauses'],
} as const;
export function grammarTrapLabel(trap: keyof typeof grammarTrapLabels, en = false) {
  return grammarTrapLabels[trap]?.[en ? 1 : 0] ?? (en ? 'Grammar structure' : 'Cấu trúc ngữ pháp');
}
