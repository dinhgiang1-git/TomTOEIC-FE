export type GrammarRole = 'keyword' | 'noun' | 'aux' | 'subject' | 'verb' | 'complement';
export type FormulaToken = { text: string; role: GrammarRole; hintVi?: string; hintEn?: string };
export type HighlightSpan = { start: number; end: number; role?: GrammarRole };
const roles = new Set<GrammarRole>(['keyword', 'noun', 'aux', 'subject', 'verb', 'complement']);
/** Only exact lexical clues are inferred; syntax slots require reviewed spans. */
export function formulaTokens(formula: string): FormulaToken[] {
  return formula
    .split(/\s*\+\s*/)
    .filter(Boolean)
    .map(text => ({
      text,
      role: /^N(?:\b|$)/.test(text)
        ? 'noun'
        : /^(S|O|C|Adj|Adv)(?:\b|$)/.test(text)
          ? 'subject'
          : /^(V|be|do|does|did|have|has|had|can|could|will|would|shall|should|must|may|might)(?:\b|$)/i.test(
                text
              )
            ? 'aux'
            : 'keyword',
    }));
}
export function validHighlightSpans(text: string, spans: HighlightSpan[]): HighlightSpan[] {
  let end = 0;
  return [...spans]
    .sort((a, b) => a.start - b.start)
    .filter(s => {
      const good =
        Number.isInteger(s.start) &&
        Number.isInteger(s.end) &&
        s.start >= end &&
        s.end > s.start &&
        s.end <= text.length &&
        (!s.role || roles.has(s.role)) &&
        !/[\uD800-\uDBFF]$/.test(text.slice(0, s.start)) &&
        !/[\uD800-\uDBFF]$/.test(text.slice(0, s.end));
      if (good) end = s.end;
      return good;
    });
}
export function fallbackHighlights(text: string, formula: string): HighlightSpan[] {
  const placeholders = new Set([
    'S',
    'N',
    'V',
    'O',
    'C',
    'Adj',
    'Adv',
    'Ving',
    'Vpp',
    'V3',
    'ed',
    'ing',
    'past',
    'present',
    'simple',
    'perfect',
    'continuous',
    'participle',
    'gerund',
    'infinitive',
    'clause',
    'tense',
    'verb',
    'noun',
    'subject',
    'object',
  ]);
  const clueRoles = new Map<string, GrammarRole>();
  for (const token of formulaTokens(formula)) {
    for (const word of token.text.match(/[A-Za-z]+(?:['’][A-Za-z]+)?/g) ?? []) {
      if (placeholders.has(word) || word.length <= 1) continue;
      const key = word.toLowerCase();
      if (!clueRoles.has(key)) clueRoles.set(key, token.role);
    }
  }
  if (clueRoles.has('be')) {
    const beRole = clueRoles.get('be')!;
    for (const word of ['am', 'is', 'are', 'was', 'were', 'been', 'being'])
      if (!clueRoles.has(word)) clueRoles.set(word, beRole);
  }
  const spans: HighlightSpan[] = [];
  for (const m of text.matchAll(/[A-Za-z]+(?:['’][A-Za-z]+)?/g)) {
    const role = clueRoles.get(m[0].toLowerCase());
    if (role) spans.push({ start: m.index!, end: m.index! + m[0].length, role });
  }
  return spans;
}
export function splitReadablePoints(text?: string): string[] {
  if (!text) return [];
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  const paragraphs = normalized
    .split(/\n+/)
    .map(s => s.trim())
    .filter(Boolean);
  if (paragraphs.length > 1) return paragraphs;
  if (normalized.length < 130) return [normalized];
  const sentences: string[] = [];
  let start = 0,
    depth = 0;
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (ch === '(' || ch === '[') depth++;
    else if ((ch === ')' || ch === ']') && depth > 0) depth--;
    else if (depth === 0 && (ch === '.' || ch === '!' || ch === '?')) {
      const prev = normalized.slice(Math.max(0, i - 4), i).toLowerCase();
      const next = normalized[i + 1];
      const isEllipsis = normalized[i - 1] === '.' || next === '.';
      const isAbbrev = /\b(vd|e\.g|i\.e|vs|mr|ms|dr)$/.test(prev);
      if (!isEllipsis && !isAbbrev && (next === undefined || /\s/.test(next))) {
        const part = normalized.slice(start, i + 1).trim();
        if (part) sentences.push(part);
        start = i + 1;
      }
    }
  }
  const tail = normalized.slice(start).trim();
  if (tail) sentences.push(tail);
  return sentences.length > 1 ? sentences : [normalized];
}
export function sentenceTokens(text: string): string[] {
  return text.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*|[^\s]/gu) ?? [];
}
export function sentenceDistractors(tokens: string[]): string[] {
  const bank: Record<string, string[]> = {
    do: ['does'],
    does: ['do'],
    did: ['does'],
    is: ['are'],
    are: ['is'],
    was: ['were'],
    were: ['was'],
    which: ['whose'],
    whose: ['which'],
  };
  const existing = new Set(tokens.map(t => t.toLowerCase()));
  return [...new Set(tokens.flatMap(t => bank[t.toLowerCase()] ?? []))]
    .filter(t => !existing.has(t))
    .slice(0, 2);
}
export function matchesTileSequence(actual: string[], expected: string[]) {
  return actual.length === expected.length && actual.every((t, i) => t === expected[i]);
}
