/** Pure, seeded question preparation. No network, React, or answer authority. */
export type CanonicalPos =
  | 'NOUN'
  | 'VERB'
  | 'ADJ'
  | 'ADV'
  | 'PREP'
  | 'CONJ'
  | 'PRON'
  | 'DET'
  | 'PHRASAL_VERB'
  | 'IDIOM'
  | 'INTERJ'
  | 'OTHER';
export type DistractorWord = {
  id?: string;
  term: string;
  meaning: string;
  part?: string;
  ipa?: string;
  additionalMeanings?: { part?: string; meaning: string }[];
};
export type Confusion = { wordId: string; confusedWordId: string; count: number };
export type Option = { text: string; word: DistractorWord };
export type Question = {
  options: Option[];
  correctIndex: number;
  fallback: boolean;
  neutralizeArticle: boolean;
};
const norm = (s: string) =>
  s.normalize('NFKC').toLowerCase().replaceAll('’', "'").trim().replace(/\s+/g, ' ');
const stop = new Set(
  'sự việc cái một của có bị được rất quá những các là để và với người tính trạng thái cuộc buổi'.split(
    ' '
  )
);
export function parsePos(part = ''): CanonicalPos[] {
  const value = norm(typeof part === 'string' ? part : '');
  const aliases: [RegExp, CanonicalPos][] = [
    [/cụm động từ|phrasal verb|phr\.?\s*v\.?/g, 'PHRASAL_VERB'],
    [/thành ngữ|idiom/g, 'IDIOM'],
    [/trạng từ|adverb|\badv\.?/g, 'ADV'],
    [/tính từ|adjective|\badj\.?/g, 'ADJ'],
    [/đại từ|pronoun|\bpron\.?/g, 'PRON'],
    [/giới từ|preposition|\bprep\.?/g, 'PREP'],
    [/liên từ|conjunction|\bconj\.?/g, 'CONJ'],
    [/thán từ|interjection|\binterj\.?/g, 'INTERJ'],
    [/từ hạn định|determiner|article|mạo từ|\bdet\.?/g, 'DET'],
    [/danh từ|noun|\bn\b\.?/g, 'NOUN'],
    [/động từ|verb|\bv\b\.?/g, 'VERB'],
  ];
  // Consume long aliases first, then restore source order ("n, v" primary = noun).
  let rest = value;
  const found: { at: number; pos: CanonicalPos }[] = [];
  for (const [regex, pos] of aliases) {
    rest = rest.replace(regex, (match, offset: number) => {
      found.push({ at: offset, pos });
      return ' '.repeat(match.length);
    });
  }
  return [...new Set(found.sort((a, b) => a.at - b.at).map(x => x.pos))].length
    ? [...new Set(found.sort((a, b) => a.at - b.at).map(x => x.pos))]
    : ['OTHER'];
}
export function hashSeed(value: string) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619);
  return h >>> 0;
}
export function mulberry32(seed: number) {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffled<T>(values: T[], random: () => number) {
  const out = [...values];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
export function balancedPositions(length: number, seed: string): number[] {
  const random = mulberry32(hashSeed(seed));
  const counts = Array(4).fill(Math.floor(length / 4)) as number[];
  for (const i of shuffled([0, 1, 2, 3], random).slice(0, length % 4)) counts[i]++;
  const out: number[] = [];
  while (out.length < length) {
    const choices = shuffled([0, 1, 2, 3], random).filter(
      i => counts[i] > 0 && !(out.at(-1) === i && out.at(-2) === i)
    );
    const chosen = choices.find(i => {
      counts[i]--;
      const total = counts.reduce((a, b) => a + b, 0);
      const run = out.at(-1) === i ? 2 : 1;
      const possible = counts.every(
        (count, j) => count <= 2 * (total - count) + (j === i ? 2 - run : 2)
      );
      counts[i]++;
      return possible;
    });
    if (chosen === undefined) throw new Error('Cannot balance answer positions');
    counts[chosen]--;
    out.push(chosen);
  }
  return out;
}
function tokens(s: string) {
  return new Set(
    norm(s)
      .replace(/[^\p{L}\p{N} ]/gu, ' ')
      .split(/\s+/)
      .filter(x => x && !stop.has(x))
  );
}
function jaccard(a: Set<string>, b: Set<string>) {
  const union = new Set([...a, ...b]).size;
  return union ? [...a].filter(x => b.has(x)).length / union : 0;
}
const display = (s: string) =>
  s
    .trim()
    .replace(/[.!?;]+$/, '')
    .replace(/^./, c => c.toLowerCase());
export function shuffledWithSeed<T>(values: T[], seed: string) {
  return shuffled(values, mulberry32(hashSeed(seed)));
}
function forms(w: DistractorWord) {
  return [w.meaning, ...(w.additionalMeanings ?? []).map(x => x.meaning)]
    .filter(Boolean)
    .map(s => ({ exact: norm(s), tokens: tokens(s) }));
}
type Prepared = {
  word: DistractorWord;
  pos: CanonicalPos[];
  meanings: ReturnType<typeof forms>;
  term: string;
  choice: string;
  vowel: boolean | null;
  morph: string;
};
export function vowelOnset(word: DistractorWord): boolean | null {
  const ipa = word.ipa?.replace(/[\/\[\]ˈˌ .-]/g, '');
  if (ipa) return /^[aeiouæɑɒɔəɜɛɪʊʌɐɚœø]/i.test(ipa);
  const term = norm(word.term);
  if (/^(hour|honest|honou?r|heir)/.test(term)) return true;
  if (/^(uni([^nmd]|$)|use|user|usual|euro|one|once)/.test(term)) return false;
  // Unknown pronunciation is not guessed from a spelling vowel.
  return null;
}
function morphology(w: DistractorWord, pos: CanonicalPos) {
  const t = norm(w.term);
  if (pos === 'VERB' || pos === 'PHRASAL_VERB') {
    const first = t.split(' ')[0];
    return /ing$/.test(first) ? 'ING' : /ed$/.test(first) ? 'ED' : /s$/.test(first) ? 'S' : 'BASE';
  }
  if (pos === 'NOUN') return /s$/.test(t) && !/(ss|us|is)$/.test(t) ? 'PLURAL' : 'BASE';
  return 'BASE';
}
export function analyzeTarget(word: DistractorWord, before = '', after = '') {
  const pos = parsePos(word.part);
  return {
    primaryPos: pos[0],
    allPos: [
      ...new Set([
        ...pos,
        ...(word.additionalMeanings ?? []).flatMap(sense => parsePos(sense.part)),
      ]),
    ],
    leftToken: before.trim().split(/\s+/).at(-1)?.toLowerCase() ?? '',
    rightToken: after.trim().split(/\s+/)[0]?.toLowerCase() ?? '',
    sentenceInitial: !before.trim(),
    surface: word.term,
    morph: morphology(word, pos[0]),
    vowel: vowelOnset(word),
  };
}
function prepare(w: DistractorWord): Prepared {
  const pos = parsePos(w.part);
  return {
    word: w,
    pos,
    meanings: forms(w),
    term: norm(w.term),
    choice: display(w.meaning),
    vowel: vowelOnset(w),
    morph: morphology(w, pos[0]),
  };
}
function collision(a: Prepared, b: Prepared) {
  return a.meanings.some(x =>
    b.meanings.some(y => x.exact === y.exact || jaccard(x.tokens, y.tokens) >= 0.5)
  );
}
function shape(s: string) {
  return { count: s.split(/\s+/).length, punctuation: (s.match(/[,;:()]/g) ?? []).join('') };
}
function similar(a: string, b: string) {
  const aa = new Set(a.match(/../g) ?? [a]),
    bb = new Set(b.match(/../g) ?? [b]);
  return jaccard(aa, bb);
}
export type EngineContext = {
  pool?: DistractorWord[];
  confusions?: Confusion[];
  seed: string;
  review?: boolean;
  reviewIds?: ReadonlySet<string>;
};
export function createDistractorSession(words: DistractorWord[], context: EngineContext) {
  const local = new Set(words.map(w => w.id ?? norm(w.term)));
  const indexed = new Map<string, Prepared>();
  for (const w of [...words, ...(context.pool ?? [])]) {
    const k = w.id ?? norm(w.term);
    if (!indexed.has(k)) indexed.set(k, prepare(w));
  }
  const pool = [...indexed.values()];
  const exposure = new Map<string, number>();
  const lengthRankCounts = [0, 0, 0, 0];
  const confusions = new Map(
    (context.confusions ?? []).map(c => [`${c.wordId}:${c.confusedWordId}`, c.count])
  );
  const slots = balancedPositions(words.length, context.seed);
  const cache = new Map<string, Question>();
  function question(index: number, mode: 'choice' | 'fill', before = '', after = ''): Question {
    const key = `${index}:${mode}:${before}:${after}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const target = prepare(words[index]);
    const review = Boolean(context.review || context.reviewIds?.has(target.word.id ?? target.term));
    const targetText = mode === 'fill' ? target.term : target.choice;
    const targetShape = shape(targetText);
    const article = /(?:^|\s)(a|an)\s+$/i.exec(before)?.[1]?.toLowerCase();
    const random = mulberry32(hashSeed(`${context.seed}:${key}:${target.word.id ?? target.term}`));
    const countConfusion = (p: Prepared) => confusions.get(`${target.word.id}:${p.word.id}`) ?? 0;
    function candidates(enforceArticle: boolean) {
      return pool.filter(p => {
        if (
          target.pos[0] === 'OTHER' ||
          p.pos[0] !== target.pos[0] ||
          p.term === target.term ||
          (p.word.id && p.word.id === target.word.id)
        )
          return false;
        if (p.term.includes(target.term) || target.term.includes(p.term) || collision(target, p))
          return false;
        const text = mode === 'fill' ? p.term : p.choice;
        if (norm(text) === norm(targetText)) return false;
        if (mode === 'fill') {
          const s = shape(text);
          if (
            s.count !== targetShape.count ||
            s.punctuation !== targetShape.punctuation ||
            p.morph !== target.morph
          )
            return false;
          const escaped = p.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          if (new RegExp(`(?<![a-z])${escaped}(?![a-z])`, 'i').test(`${before} ${after}`))
            return false;
          if (enforceArticle && article && (p.vowel === null || p.vowel !== (article === 'an')))
            return false;
        }
        return true;
      });
    }
    let neutralizeArticle = Boolean(
      mode === 'fill' && article && (target.vowel === null || target.vowel !== (article === 'an'))
    );
    let available = candidates(!neutralizeArticle);
    if (mode === 'fill' && article && available.length < 3) {
      available = candidates(false);
      neutralizeArticle = true;
    }
    // Length and Vietnamese explanation punctuation are preferences, not safety
    // exclusions. A long/parenthetical meaning must not silently change the mode.
    const ranked = available
      .map(p => {
        const text = mode === 'fill' ? p.term : p.choice,
          ratio =
            Math.min(text.length, targetText.length) / Math.max(text.length, targetText.length, 1);
        const confusion = countConfusion(p),
          domain = local.has(p.word.id ?? p.term) ? 1 : 0.65;
        const ortho = Math.max(
            similar(p.term, target.term),
            p.word.ipa && target.word.ipa ? similar(p.word.ipa, target.word.ipa) : 0
          ),
          novelty = exposure.get(p.word.id ?? p.term) ?? 0;
        const confusionScore = Math.min(1, Math.log1p(confusion) / Math.log(5));
        const score =
          mode === 'fill'
            ? 0.3 + 0.25 + 0.2 + 0.15 * ratio + 0.1 * ortho
            : review
              ? 0.25 + 0.2 * ratio + 0.15 * domain + 0.15 * ortho + 0.25 * confusionScore
              : 0.35 + 0.32 * ratio + 0.2 * domain + 0.08 * ortho + 0.05 * confusionScore;
        return {
          p,
          score:
            score -
            0.18 * novelty -
            (mode === 'choice' && shape(text).punctuation !== targetShape.punctuation ? 0.12 : 0),
          tier: confusion ? 0 : local.has(p.word.id ?? p.term) ? 1 : 2,
        };
      })
      .sort((a, b) => a.tier - b.tier || b.score - a.score);
    const targetLengthKey = hashSeed(`${context.seed}:length:${target.word.id ?? target.term}`);
    const shorter = (p: Prepared) => {
      const text = mode === 'fill' ? p.term : p.choice;
      return (
        text.length < targetText.length ||
        (text.length === targetText.length &&
          hashSeed(`${context.seed}:length:${p.word.id ?? p.term}`) < targetLengthKey)
      );
    };
    const shortCount = ranked.filter(x => shorter(x.p)).length,
      longCount = ranked.length - shortCount;
    const feasibleRanks = shuffled([0, 1, 2, 3], random)
      .filter(r => shortCount >= r && longCount >= 3 - r)
      .sort((a, b) => lengthRankCounts[a] - lengthRankCounts[b]);
    const desiredRank = feasibleRanks[0];
    function sample(respectLengthRank: boolean) {
      const selected: Prepared[] = [],
        used = new Set([norm(targetText)]);
      while (selected.length < 3) {
        const selectedShort = selected.filter(shorter).length,
          selectedLong = selected.length - selectedShort;
        const top = ranked
          .filter(
            x =>
              !selected.includes(x.p) &&
              !used.has(norm(mode === 'fill' ? x.p.term : x.p.choice)) &&
              !selected.some(s => collision(s, x.p)) &&
              (!respectLengthRank ||
                (shorter(x.p) ? selectedShort < desiredRank : selectedLong < 3 - desiredRank))
          )
          .slice(0, 12);
        if (!top.length) break;
        const tau = review ? 0.15 : 0.35;
        const scores = top.map(
          x => x.score - 0.25 * Math.max(0, ...selected.map(s => similar(s.term, x.p.term)))
        );
        const max = Math.max(...scores),
          weights = scores.map(s => Math.exp((s - max) / tau));
        let draw = random() * weights.reduce((a, b) => a + b, 0),
          picked = top.at(-1)!;
        for (let i = 0; i < top.length; i++) {
          draw -= weights[i];
          if (draw <= 0) {
            picked = top[i];
            break;
          }
        }
        selected.push(picked.p);
        used.add(norm(mode === 'fill' ? picked.p.term : picked.p.choice));
      }
      return selected;
    }
    // Balance the correct option's length rank too: matching length alone otherwise
    // teaches a solver to choose one of the middle options. Never relax safety.
    let selected = sample(desiredRank !== undefined);
    if (selected.length < 3) selected = sample(false);
    if (selected.length < 3) {
      // Greedy MMR can paint itself into a corner. Search the full safe pool for
      // a compatible triple before declaring this question unavailable.
      outer: for (let i = 0; i < ranked.length - 2; i++)
        for (let j = i + 1; j < ranked.length - 1; j++) {
          const a = ranked[i].p,
            b = ranked[j].p;
          const text = (p: Prepared) => norm(mode === 'fill' ? p.term : p.choice);
          if (text(a) === text(b) || collision(a, b)) continue;
          for (let k = j + 1; k < ranked.length; k++) {
            const c = ranked[k].p;
            if (
              text(a) !== text(c) &&
              text(b) !== text(c) &&
              !collision(a, c) &&
              !collision(b, c)
            ) {
              selected = [a, b, c];
              break outer;
            }
          }
        }
    }
    if (selected.length === 3) lengthRankCounts[selected.filter(shorter).length]++;
    if (selected.length < 3) {
      const q = { options: [], correctIndex: -1, fallback: true, neutralizeArticle };
      cache.set(key, q);
      return q;
    }
    const initial = mode === 'fill' && !before.trim();
    const option = (p: Prepared): Option => ({
      word: p.word,
      text: initial
        ? p.term[0].toUpperCase() + p.term.slice(1)
        : mode === 'fill'
          ? p.term
          : p.choice,
    });
    const options = shuffled(selected, random).map(option),
      correctIndex = slots[index];
    options.splice(correctIndex, 0, option(target));
    for (const p of selected) {
      const id = p.word.id ?? p.term;
      exposure.set(id, (exposure.get(id) ?? 0) + 1);
    }
    const q = { options, correctIndex, fallback: false, neutralizeArticle };
    cache.set(key, q);
    return q;
  }
  // Call in deck order once, outside rendering, for deterministic exposure accounting.
  return { question, slots };
}

/** Generate in fixed deck order; balance only questions that can safely show four choices. */
export function buildDistractorRound(
  words: DistractorWord[],
  context: EngineContext,
  mode: 'choice' | 'fill',
  gaps: { before: string; after: string }[] = []
) {
  const session = createDistractorSession(words, context);
  const questions = words.map((_, i) => session.question(i, mode, gaps[i]?.before, gaps[i]?.after));
  const slots = balancedPositions(
    questions.filter(q => !q.fallback).length,
    `${context.seed}:visible`
  );
  let slot = 0;
  for (const q of questions) {
    if (q.fallback) continue;
    const correct = q.options.splice(q.correctIndex, 1)[0];
    q.correctIndex = slots[slot++];
    q.options.splice(q.correctIndex, 0, correct);
  }
  return questions;
}

export function parseDistractorPool(value: unknown): DistractorWord[] {
  if (
    !Array.isArray(value) ||
    value.length > 120 ||
    value.some(
      w =>
        !w ||
        typeof w.id !== 'string' ||
        !w.id ||
        typeof w.term !== 'string' ||
        !w.term.trim() ||
        typeof w.meaning !== 'string' ||
        !w.meaning.trim() ||
        (w.part != null && typeof w.part !== 'string') ||
        (w.ipa != null && typeof w.ipa !== 'string') ||
        (w.additionalMeanings != null &&
          (!Array.isArray(w.additionalMeanings) ||
            w.additionalMeanings.some(
              (m: { meaning?: unknown; part?: unknown }) =>
                !m ||
                typeof m.meaning !== 'string' ||
                (m.part != null && typeof m.part !== 'string')
            )))
    )
  )
    throw new Error('Invalid distractor pool');
  return value;
}
export function parseConfusions(value: unknown): Confusion[] {
  if (
    !Array.isArray(value) ||
    value.length > 240 ||
    value.some(
      c =>
        !c ||
        typeof c.wordId !== 'string' ||
        typeof c.confusedWordId !== 'string' ||
        !Number.isInteger(c.count) ||
        c.count < 1
    )
  )
    throw new Error('Invalid confusion history');
  return value;
}
