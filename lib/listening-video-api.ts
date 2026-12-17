import type { ApiPage } from './vocabulary-api';

export type ListeningVideo = {
  id: string;
  slug: string;
  title: string;
  description: string;
  level: string;
  author?: string;
  channel: { code: string; title: string; url: string };
  media: { kind: 'youtube'; youtubeId: string; watchUrl: string; embedUrl: string };
  thumbnailUrl: string;
  sourceUrl: string;
  attribution: string;
  captions: { status: string; timingVerified: boolean };
  cueCount: number;
  durationMs?: number;
  capabilities: {
    timedTranscript: boolean;
    dictation: boolean;
    shadowing: boolean;
    recordingUpload: boolean;
  };
  contentVersion: string;
};
export type ListeningVideoDetail = ListeningVideo & {
  cues: { id: string; position: number; startMs: number; endMs: number }[];
};
export type ListeningVideoPage = ApiPage<ListeningVideo>;
export type VideoProgress = {
  videoId: string;
  contentVersion: string;
  revision: number;
  positionMs: number;
  cueId?: string;
  mode: 'listen' | 'shadow' | 'dictation';
  completed: boolean;
  contentChanged: boolean;
};
export const videoPath = (id: string) => '/videos/' + encodeURIComponent(id);
export const videoHref = (id: string) => '/luyen-nghe/?video=' + encodeURIComponent(id);
export function videoTime(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return String(Math.floor(seconds / 60)) + ':' + String(seconds % 60).padStart(2, '0');
}

export function videoPracticeLabel(
  video: Pick<ListeningVideo, 'cueCount' | 'capabilities'>,
  en: boolean
) {
  if (video.cueCount > 0 && video.capabilities.timedTranscript) {
    return `${video.cueCount} ${en ? 'cues' : 'câu'} · ${video.capabilities.dictation ? 'Shadowing & Dictation' : 'Shadowing'}`;
  }
  return en ? 'Listen · A–B loop' : 'Nghe · Lặp A–B';
}
