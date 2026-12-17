export type YouTubeInstance = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  getVolume(): number;
  setVolume(value: number): void;
  mute(): void;
  unMute(): void;
  setPlaybackRate(rate: number): void;
  getAvailablePlaybackRates(): number[];
  unloadModule?(moduleName: string): void;
  setOption?(moduleName: string, option: string, value: unknown): void;
  getIframe(): HTMLIFrameElement;
  destroy(): void;
};
type PlayerEvent = { target: YouTubeInstance };
type YouTubeApi = {
  Player: new (
    element: HTMLElement,
    options: {
      host: string;
      videoId: string;
      width: string;
      height: string;
      playerVars: Record<string, string | number>;
      events: {
        onReady(event: PlayerEvent): void;
        onError(event: { data: number }): void;
        onStateChange(event: { data: number }): void;
        onApiChange?(event: PlayerEvent): void;
        onAutoplayBlocked(): void;
      };
    }
  ) => YouTubeInstance;
};
declare global {
  interface Window {
    YT?: YouTubeApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}
let loading: Promise<YouTubeApi> | null = null;

export function loadYouTubeApi(): Promise<YouTubeApi> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (loading) return loading;
  loading = new Promise<YouTubeApi>((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    const script = document.createElement('script');
    const timer = window.setTimeout(() => failed(), 15000);
    function failed() {
      window.clearTimeout(timer);
      script.remove();
      if (window.onYouTubeIframeAPIReady === ready) window.onYouTubeIframeAPIReady = previous;
      loading = null;
      reject(new Error('YouTube player is unavailable'));
    }
    function ready() {
      window.clearTimeout(timer);
      if (window.onYouTubeIframeAPIReady === ready) window.onYouTubeIframeAPIReady = previous;
      try {
        previous?.();
      } finally {
        if (window.YT?.Player) resolve(window.YT);
        else failed();
      }
    }
    window.onYouTubeIframeAPIReady = ready;
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = failed;
    document.head.appendChild(script);
  });
  return loading;
}
