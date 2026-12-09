import type { ApiPage } from './vocabulary-api';

export type ListeningVideo = {
  id: string; slug: string; title: string; description: string; level: string;
  channel: { code: string; title: string; url: string };
  media: { kind: 'youtube'; youtubeId: string; watchUrl: string; embedUrl: string };
  thumbnailUrl: string; sourceUrl: string; attribution: string;
  captions: { status: string; timingVerified: boolean };
  cueCount: number;
  capabilities: { timedTranscript: boolean; dictation: boolean; shadowing: boolean; recordingUpload: boolean };
  contentVersion: string;
};
export type ListeningVideoDetail = ListeningVideo & { cues: { id: string; position: number; startMs: number; endMs: number }[] };
export type ListeningVideoPage = ApiPage<ListeningVideo>;
export type VideoProgress = { videoId: string; contentVersion: string; revision: number; positionMs: number; cueId?: string; mode: 'listen' | 'shadow' | 'dictation'; completed: boolean; contentChanged: boolean };
export const videoPath = (id: string) => '/videos/' + encodeURIComponent(id);
export const videoHref = (id: string) => '/luyen-nghe/?video=' + encodeURIComponent(id);
export function videoTime(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return String(Math.floor(seconds / 60)) + ':' + String(seconds % 60).padStart(2, '0');
}
