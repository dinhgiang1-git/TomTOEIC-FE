import type { ListeningSegment } from './listening-api';

export function sentenceAudioUrl(segment: ListeningSegment | undefined, voice: string) {
  const tracks = segment?.audio ?? [];
  const track =
    tracks.find(item => item.gender?.toLowerCase() === voice) ??
    tracks.find(item => item.gender === 'UNKNOWN') ??
    tracks[0];
  return track?.url;
}

export type StudioMode = 'shadow' | 'dictation';
export type StudioWord = {
  text: string;
  lemma?: string;
  ipa?: string;
  startMs?: number;
  endMs?: number;
};
export type StudioCue = {
  id: string;
  position: number;
  startMs?: number;
  endMs?: number;
  textEn: string;
  textVi?: string;
  words: StudioWord[];
};
export type StudioReference = {
  contentVersion: string;
  referenceText: string;
  translation?: string;
  words?: StudioWord[];
  correct?: boolean;
  tokens?: {
    operation: 'equal' | 'replace' | 'insert' | 'delete';
    expected?: string;
    actual?: string;
  }[];
};
export type StudioTranscript = {
  id: string;
  contentVersion: string;
  durationMs?: number;
  media: { kind: 'youtube' | 'audio_sentence' };
  cues: StudioCue[];
};
export type CueMeta = Pick<StudioCue, 'id' | 'position' | 'startMs' | 'endMs'>;
export function canExposeCue(mode: StudioMode, cueId: string, opened: ReadonlySet<string>) {
  return mode === 'shadow' || opened.has(cueId);
}
export function safeFlags(raw: unknown, cueIds: readonly string[]): string[] {
  return Array.isArray(raw)
    ? [...new Set(raw.filter((id): id is string => typeof id === 'string' && cueIds.includes(id)))]
    : [];
}
export const studioFlagsKey = (kind: string, id: string, version: string, owner: string) =>
  `tomtoeic:studio:flags:${kind}:${id}:${version}:${owner}`;
export function nextCueIndex(
  cues: readonly CueMeta[],
  index: number,
  delta: number,
  flags?: ReadonlySet<string>
) {
  const eligible = cues.map((c, i) => (!flags || flags.has(c.id) ? i : -1)).filter(i => i >= 0);
  return delta > 0
    ? (eligible.find(i => i > index) ?? -1)
    : (eligible
        .slice()
        .reverse()
        .find(i => i < index) ?? -1);
}
export function cueAtTime(cues: readonly CueMeta[], time: number) {
  return cues.findIndex(
    c => c.startMs !== undefined && c.endMs !== undefined && time >= c.startMs && time < c.endMs
  );
}
export function boundaryAction(
  time: number,
  previous: number,
  cue: CueMeta,
  loop: boolean,
  autoPause: boolean,
  flaggedOnly = false
): 'loop' | 'pause' | 'advance' | null {
  if (cue.endMs === undefined || previous >= cue.endMs || time < cue.endMs) return null;
  return loop ? 'loop' : autoPause ? 'pause' : flaggedOnly ? 'advance' : null;
}
// Estimated intervals are transient visual guides; never persisted as measured alignment.
export function karaokeIntervals(words: readonly StudioWord[], startMs: number, endMs: number) {
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs || !words.length)
    return [];
  const exact = words.every(
    (w, i) =>
      Number.isInteger(w.startMs) &&
      Number.isInteger(w.endMs) &&
      w.startMs! >= startMs &&
      w.endMs! <= endMs &&
      w.endMs! > w.startMs! &&
      (!i || w.startMs! >= words[i - 1].endMs!)
  );
  if (exact) return words.map(w => ({ startMs: w.startMs!, endMs: w.endMs!, measured: true }));
  const weights = words.map(w =>
    Math.max(1, Array.from(w.text.replace(/[^\p{L}\p{N}]/gu, '')).length)
  );
  const total = weights.reduce((a, b) => a + b, 0);
  let cursor = startMs;
  return weights.map((weight, i) => {
    const start = cursor;
    cursor = i === weights.length - 1 ? endMs : cursor + ((endMs - startMs) * weight) / total;
    return { startMs: start, endMs: cursor, measured: false };
  });
}
export function activeWord(words: readonly StudioWord[], time: number, start: number, end: number) {
  return karaokeIntervals(words, start, end).findIndex(w => time >= w.startMs && time < w.endMs);
}
export function referenceCue(meta: CueMeta, value: StudioReference): StudioCue {
  return {
    ...meta,
    textEn: value.referenceText,
    textVi: value.translation,
    words: value.words?.length
      ? value.words
      : value.referenceText
          .trim()
          .split(/\s+/)
          .filter(Boolean)
          .map(text => ({ text })),
  };
}
export function validateTranscript(
  value: StudioTranscript,
  id: string,
  version: string,
  cues: readonly CueMeta[]
): StudioTranscript {
  if (
    !value ||
    value.id !== id ||
    value.contentVersion !== version ||
    !Array.isArray(value.cues) ||
    value.cues.length !== cues.length
  )
    throw Error('Transcript version or coverage mismatch');
  const ids = new Set<string>();
  for (const c of value.cues) {
    const meta = cues.find(m => m.id === c.id);
    if (
      !meta ||
      ids.has(c.id) ||
      typeof c.textEn !== 'string' ||
      !Array.isArray(c.words) ||
      c.words.some(w => typeof w.text !== 'string') ||
      c.startMs !== meta.startMs ||
      c.endMs !== meta.endMs
    )
      throw Error('Invalid transcript');
    ids.add(c.id);
  }
  return value;
}

export type StudioVideoResume = {
  videoId: string;
  positionMs: number;
  completed: boolean;
  contentVersion: string;
  contentChanged?: boolean;
};
export function currentVideoResume(
  value: unknown,
  id: string,
  version: string
): StudioVideoResume | undefined {
  if (!value || typeof value !== 'object') return;
  const v = value as Partial<StudioVideoResume>;
  if (
    v.contentVersion !== version ||
    v.contentChanged ||
    !Number.isInteger(v.positionMs) ||
    v.positionMs! < 0 ||
    v.positionMs! > 86400000 ||
    typeof v.completed !== 'boolean'
  )
    return;
  return {
    videoId: id,
    positionMs: v.positionMs!,
    completed: v.completed,
    contentVersion: version,
  };
}

export function validManualRange(start: number | null, end: number | null) {
  return (
    start !== null &&
    end !== null &&
    Number.isFinite(start) &&
    Number.isFinite(end) &&
    start >= 0 &&
    end <= 86400000 &&
    end - start >= 1000
  );
}
