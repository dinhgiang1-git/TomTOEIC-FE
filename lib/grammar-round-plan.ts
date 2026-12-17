import type { GrammarRoundItem } from '../components/grammar-mixed-round';

export type PracticeBanks = Record<GrammarRoundItem['kind'], GrammarRoundItem[]>;

function rotate<T>(list: T[], offset: number) {
  if (!list.length) return [];
  const start = offset % list.length;
  return [...list.slice(start), ...list.slice(0, start)];
}

// Keep at most two paid translations. Rotate a whole group on each new round.
export function buildPracticeRound(banks: PracticeBanks, round: number) {
  const seen = new Set<string>();
  function take(list: GrammarRoundItem[], count: number) {
    const picked: GrammarRoundItem[] = [];
    for (const item of list) {
      const key =
        'english' in item.question
          ? item.question.english.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase()
          : item.id;
      if (seen.has(key)) continue;
      seen.add(key);
      picked.push(item);
      if (picked.length === count) break;
    }
    return picked;
  }
  const multiple = take(rotate(banks.mcq, round * 2), 2);
  const cloze = rotate(banks.cloze, round * (banks.error_spot.length ? 1 : 2));
  const errors = rotate(banks.error_spot, round * (banks.cloze.length ? 1 : 2));
  const blanks = take(cloze, errors.length ? 1 : 2);
  const traps = take(errors, blanks.length ? 1 : 2);
  const tiles = take(rotate(banks.tiles, round * (banks.en_vi.length ? 3 : 4)), 2);
  const forward = rotate(banks.en_vi, round * (banks.vi_en.length ? 1 : 2));
  const reverse = rotate(banks.vi_en, round * (banks.en_vi.length ? 3 : 4));
  const read = take(forward, reverse.length ? 1 : 2);
  const write = take(reverse, read.length ? 1 : 2);
  if (!write.length && read.length === 1) read.push(...take(forward, 1));
  return [...multiple, ...blanks, ...tiles, ...traps, ...read, ...write];
}

// Punctuation stays with its clause. Group short spans only for long answers.
export function chunkSentence(tokens: string[]) {
  const groups: string[] = [];
  let span: string[] = [];
  function flush() {
    if (span.length) groups.push(span.join(' '));
    span = [];
  }
  for (const [i, token] of tokens.entries()) {
    if (/^[.,!?;:]$/.test(token)) {
      flush();
      if (groups.length) groups[groups.length - 1] += token;
      else groups.push(token);
    } else {
      const startsClause = /^(if|when|because|although|but|unless|while|and)$/i.test(token);
      const det = /^(a|an|the|my|his|her|their|our|your)$/i.test(token);
      const keepTogether = /^(of|to|a|an|the|my|his|her|their|our|your)$/i.test(span.at(-1) ?? '');
      const endsClause = i + 1 === tokens.length || /^[.,!?;:]$/.test(tokens[i + 1]);
      if (
        startsClause ||
        span.length >= 5 ||
        (span.length >= 2 && det) ||
        (span.length >= 3 && !keepTogether && !endsClause)
      )
        flush();
      span.push(token);
    }
  }
  flush();
  return groups;
}

export function tileCoach(actual: string[], expected: string[], en: boolean) {
  const index = expected.findIndex((token, i) => actual[i] !== token);
  if (index < 0)
    return actual.length === expected.length
      ? ''
      : en
        ? 'The sentence is complete. Remove the extra words at the end.'
        : 'Câu đã đủ ý. Hãy bỏ phần thừa ở cuối.';
  const word = expected[index];
  if (!actual[index]) return en ? `Continue with “${word}”.` : `Ghép tiếp bằng “${word}”.`;
  const possessive = actual.findIndex(t => /^(mine|yours|hers|ours|theirs)$/i.test(t));
  if (
    possessive >= 0 &&
    /^[a-z]+$/i.test(actual[possessive + 1] ?? '') &&
    expected.indexOf(actual[possessive + 1]) >= 0 &&
    expected.indexOf(actual[possessive + 1]) < expected.indexOf(actual[possessive])
  )
    return en
      ? 'The possessive pronoun replaces a noun phrase. Put the noun before the verb here.'
      : 'Đại từ sở hữu thay cho cả cụm danh từ. Trong câu này, hãy đặt danh từ trước động từ.';
  if (
    /^(never|hardly|scarcely|rarely|seldom)$/i.test(expected[0]) &&
    index === 1 &&
    /^(had|have|has|did|do|does|can|will|is|are)$/i.test(word)
  )
    return en
      ? 'After this negative opener, the auxiliary comes before the subject.'
      : 'Khi đưa trạng từ phủ định lên đầu câu, hãy đảo trợ động từ lên trước chủ ngữ.';
  if (
    /^(is|are|was|were|do|does|did)$/i.test(word) &&
    /^(is|are|was|were|do|does|did)$/i.test(actual[index])
  )
    return en
      ? `Check the subject and tense. Here the expected verb is “${word}”.`
      : `Kiểm tra chủ ngữ và thì. Câu này cần “${word}”.`;
  return en
    ? `At position ${index + 1}, try “${word}” instead of “${actual[index]}”.`
    : `Ở vị trí ${index + 1}, thử đặt “${word}” thay cho “${actual[index]}”.`;
}
