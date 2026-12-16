const labels: Record<string, [string, string]> = {
  SENTENCE_ORDER: ['Trật tự từ', 'Word order'],
  SV_AGREEMENT: ['Hòa hợp chủ ngữ và động từ', 'Subject–verb agreement'],
  TENSE_VOICE: ['Thì và thể', 'Tense and voice'],
  WORD_FAMILY: ['Từ loại', 'Word forms'],
  PRONOUN_CASE: ['Đại từ', 'Pronoun case'],
  DETERMINER: ['Từ hạn định', 'Determiners'],
  PREPOSITION: ['Giới từ', 'Prepositions'],
  CONJ_VS_PREP: ['Liên từ và giới từ', 'Conjunctions and prepositions'],
  RELATIVE_CLAUSE: ['Mệnh đề quan hệ', 'Relative clauses'],
};
export const trapLabel = (key: string, en: boolean) => labels[key]?.[en ? 1 : 0] ?? key;
