import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { isExtensionEnv } from "@/lib/youtube";

export interface YouTubeVideoData {
  video_id?: string;
  title?: string;
  author?: string;
}

export interface YouTubeEmbedHandle {
  play: () => void;
  pause: () => void;
  seekTo: (seconds: number) => void;
  setVolume: (vol: number) => void;
  loadVideoById: (videoId: string) => void;
  loadPlaylist: (playlistId: string, index?: number) => void;
  playVideoAt: (index: number) => void;
  nextVideo: () => void;
  previousVideo: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  getPlaylist: () => string[] | null;
  getVideoData: () => YouTubeVideoData | null;
  isReady: () => boolean;
  unlockAudio: () => void;
}

export interface YouTubeEmbedPlayerProps {
  videoId: string | null;
  playlistId: string | null;
  playing: boolean;
  volume: number;
  controls: boolean;
  onReady?: () => void;
  onPlay?: (currentTime: number) => void;
  onPause?: () => void;
  onBuffer?: () => void;
  onEnded?: () => void;
  onProgress?: (currentTime: number, duration: number) => void;
  onDuration?: (duration: number) => void;
  onVideoData?: (data: YouTubeVideoData) => void;
  onPlaylist?: (videoIds: string[], index: number) => void;
  onFftFrame?: (
    freq: Uint8Array | null,
    time: Uint8Array | null,
    sampleRate: number,
    playing: boolean,
    meta?: { tapMode?: string; ctxState?: string }
  ) => void;
  onError?: (code: number) => void;
}

let nextWidgetId = 1;

function buildEmbedUrl(opts: {
  videoId: string | null;
  playlistId: string | null;
  controls: boolean;
  muted: boolean;
  widgetId: number;
}): string {
  const params = new URLSearchParams({
    enablejsapi: "1",
    autoplay: "1",
    playsinline: "1",
    rel: "0",
    iv_load_policy: "3",
    cc_load_policy: "0",
    hl: "en",
    controls: opts.controls ? "1" : "0",
    mute: opts.muted ? "1" : "0",
    disablekb: opts.controls ? "0" : "1",
    widgetid: String(opts.widgetId),
  });

  // Only pass `origin` on standard http(s) origins.
  // Inside chrome-extension:// pages, omitting `origin` lets YouTube postMessage back
  // while declarativeNetRequest sets Referer: https://www.youtube.com/ to prevent Error 153.
  if (typeof window !== "undefined") {
    if (isExtensionEnv()) {
      params.set("aura_ext", "1");
    } else {
      const proto = window.location.protocol;
      if (proto === "http:" || proto === "https:") {
        params.set("origin", window.location.origin);
      }
    }
  }

  if (opts.videoId) {
    if (opts.playlistId && !opts.playlistId.startsWith("RD")) {
      params.set("list", opts.playlistId);
      params.set("listType", "playlist");
    }
    return `https://www.youtube.com/embed/${encodeURIComponent(opts.videoId)}?${params.toString()}`;
  }

  if (opts.playlistId) {
    params.set("listType", "playlist");
    params.set("list", opts.playlistId);
    return `https://www.youtube.com/embed/videoseries?${params.toString()}`;
  }

  return "";
}

/**
 * MV3-compliant YouTube IFrame Embed Player.
 * Communicates directly with YouTube's embed iframe via `window.postMessage`
 * without injecting remote `<script src="https://www.youtube.com/iframe_api">`,
 * guaranteeing zero CSP violations inside Chrome Extensions.
 */
export const YouTubeEmbedPlayer = forwardRef<YouTubeEmbedHandle, YouTubeEmbedPlayerProps>(
  function YouTubeEmbedPlayer(
    {
      videoId,
      playlistId,
      playing,
      volume,
      controls,
      onReady,
      onPlay,
      onPause,
      onBuffer,
      onEnded,
      onProgress,
      onDuration,
      onVideoData,
      onPlaylist,
      onFftFrame,
      onError,
    },
    ref
  ) {
    const widgetIdRef = useRef<number>(nextWidgetId++);
    const iframeRef = useRef<HTMLIFrameElement | null>(null);
    const readyRef = useRef(false);
    const currentVideoIdRef = useRef<string | null>(videoId);
    const currentPlaylistIdRef = useRef<string | null>(playlistId);
    const playerStateRef = useRef<number>(-1);
    const currentTimeRef = useRef<number>(0);
    const durationRef = useRef<number>(0);
    const videoDataRef = useRef<YouTubeVideoData | null>(null);
    const playlistRef = useRef<string[] | null>(null);
    const endedGuardRef = useRef<string>("");
    const handshakeTimerRef = useRef<number | null>(null);
    const pendingCommandsRef = useRef<Array<{ func: string; args: unknown[] }>>([]);

    // Keep latest callbacks in refs so our message listener never rebinds
    const cbRef = useRef({
      onReady,
      onPlay,
      onPause,
      onBuffer,
      onEnded,
      onProgress,
      onDuration,
      onVideoData,
      onPlaylist,
      onFftFrame,
      onError,
    });
    cbRef.current = {
      onReady,
      onPlay,
      onPause,
      onBuffer,
      onEnded,
      onProgress,
      onDuration,
      onVideoData,
      onPlaylist,
      onFftFrame,
      onError,
    };

    const [iframeSrc, setIframeSrc] = useState<string>(() =>
      buildEmbedUrl({
        videoId,
        playlistId,
        controls,
        muted: volume <= 0.001,
        widgetId: widgetIdRef.current,
      })
    );

    const postRaw = useCallback((payload: Record<string, unknown>) => {
      const win = iframeRef.current?.contentWindow;
      if (!win) return;
      try {
        win.postMessage(JSON.stringify(payload), "*");
      } catch {
        // Ignore cross-origin transient state during iframe reload
      }
    }, []);

    const postCommand = useCallback(
      (func: string, args: unknown[] = []) => {
        if (!readyRef.current) {
          // Queue critical commands until handshake finishes
          if (pendingCommandsRef.current.length < 16) {
            pendingCommandsRef.current.push({ func, args });
          }
          return;
        }
        postRaw({
          event: "command",
          func,
          args,
          id: widgetIdRef.current,
          channel: "widget",
        });
      },
      [postRaw]
    );

    const flushPending = useCallback(() => {
      const queued = pendingCommandsRef.current.splice(0);
      for (const cmd of queued) {
        postRaw({
          event: "command",
          func: cmd.func,
          args: cmd.args,
          id: widgetIdRef.current,
          channel: "widget",
        });
      }
    }, [postRaw]);

    const startHandshake = useCallback(() => {
      if (handshakeTimerRef.current !== null) {
        window.clearInterval(handshakeTimerRef.current);
      }
      let attempts = 0;
      const sendListening = () => {
        if (readyRef.current || attempts > 80) {
          if (handshakeTimerRef.current !== null) {
            window.clearInterval(handshakeTimerRef.current);
            handshakeTimerRef.current = null;
          }
          return;
        }
        attempts++;
        postRaw({
          event: "listening",
          id: widgetIdRef.current,
          channel: "widget",
        });
      };
      sendListening();
      handshakeTimerRef.current = window.setInterval(sendListening, 250);
    }, [postRaw]);

    useEffect(() => {
      return () => {
        if (handshakeTimerRef.current !== null) {
          window.clearInterval(handshakeTimerRef.current);
          handshakeTimerRef.current = null;
        }
      };
    }, []);

    // Listen for postMessage events from YouTube embed iframe
    useEffect(() => {
      const onMessage = (event: MessageEvent) => {
        if (
          event.origin !== "https://www.youtube.com" &&
          event.origin !== "https://www.youtube-nocookie.com"
        ) {
          return;
        }
        if (iframeRef.current && event.source !== iframeRef.current.contentWindow) {
          return;
        }

        let data: any;
        try {
          data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        } catch {
          return;
        }
        if (!data || typeof data !== "object") return;

        // Real-time hardware FFT frame streamed from yt-audio-tap.js inside the YouTube embed iframe
        if (data.type === "AURA_YT_FFT") {
          const freq =
            data.freq instanceof Uint8Array
              ? data.freq
              : ArrayBuffer.isView(data.freq)
                ? new Uint8Array(data.freq.buffer, data.freq.byteOffset, data.freq.byteLength)
                : null;
          const time =
            data.time instanceof Uint8Array
              ? data.time
              : ArrayBuffer.isView(data.time)
                ? new Uint8Array(data.time.buffer, data.time.byteOffset, data.time.byteLength)
                : null;
          const sr = typeof data.sampleRate === "number" ? data.sampleRate : 48000;
          cbRef.current.onFftFrame?.(freq, time, sr, Boolean(data.playing), {
            tapMode: typeof data.tapMode === "string" ? data.tapMode : undefined,
            ctxState: typeof data.ctxState === "string" ? data.ctxState : undefined,
          });
          return;
        }

        const markReady = () => {
          if (!readyRef.current) {
            readyRef.current = true;
            if (handshakeTimerRef.current !== null) {
              window.clearInterval(handshakeTimerRef.current);
              handshakeTimerRef.current = null;
            }
            postRaw({
              event: "command",
              func: "addEventListener",
              args: ["onStateChange"],
              id: widgetIdRef.current,
              channel: "widget",
            });
            postRaw({
              event: "command",
              func: "addEventListener",
              args: ["onError"],
              id: widgetIdRef.current,
              channel: "widget",
            });
            flushPending();
            cbRef.current.onReady?.();
          }
        };

        const handleState = (nextState: number) => {
          const prevState = playerStateRef.current;
          if (nextState === prevState) return;
          playerStateRef.current = nextState;

          if (nextState === 1) {
            endedGuardRef.current = "";
            cbRef.current.onPlay?.(currentTimeRef.current);
          } else if (nextState === 2) {
            cbRef.current.onPause?.();
          } else if (nextState === 3) {
            cbRef.current.onBuffer?.();
          } else if (nextState === 0) {
            const vidKey = `${videoDataRef.current?.video_id || currentVideoIdRef.current || "v"}:${Math.floor(durationRef.current)}`;
            if (endedGuardRef.current !== vidKey) {
              endedGuardRef.current = vidKey;
              cbRef.current.onEnded?.();
            }
          }
        };

        if (data.event === "onReady") {
          markReady();
          return;
        }

        if (data.event === "onStateChange" && typeof data.info === "number") {
          markReady();
          handleState(data.info);
          return;
        }

        if (data.event === "onError" && typeof data.info === "number") {
          markReady();
          cbRef.current.onError?.(data.info);
          return;
        }

        if (
          (data.event === "initialDelivery" || data.event === "infoDelivery") &&
          data.info &&
          typeof data.info === "object"
        ) {
          markReady();
          const info = data.info;

          if (typeof info.duration === "number" && Number.isFinite(info.duration) && info.duration > 0) {
            if (Math.abs(durationRef.current - info.duration) > 0.4) {
              durationRef.current = info.duration;
              cbRef.current.onDuration?.(info.duration);
            }
          }

          if (typeof info.currentTime === "number" && Number.isFinite(info.currentTime)) {
            currentTimeRef.current = info.currentTime;
            cbRef.current.onProgress?.(info.currentTime, durationRef.current);
          }

          if (info.videoData && typeof info.videoData === "object") {
            const vd: YouTubeVideoData = {
              video_id: info.videoData.video_id,
              title: info.videoData.title,
              author: info.videoData.author,
            };
            const prevVd = videoDataRef.current;
            videoDataRef.current = vd;
            if (
              vd.video_id &&
              (vd.video_id !== prevVd?.video_id ||
                (vd.title && vd.title !== prevVd?.title) ||
                (vd.author && vd.author !== prevVd?.author))
            ) {
              currentVideoIdRef.current = vd.video_id;
              cbRef.current.onVideoData?.(vd);
            }
          }

          if (Array.isArray(info.playlist) && info.playlist.length > 0) {
            const list = info.playlist as string[];
            const prevLen = playlistRef.current?.length ?? 0;
            playlistRef.current = list;
            if (list.length !== prevLen) {
              cbRef.current.onPlaylist?.(
                list,
                typeof info.playlistIndex === "number" ? info.playlistIndex : 0
              );
            }
          }

          if (typeof info.playerState === "number") {
            handleState(info.playerState);
          }
        }
      };

      window.addEventListener("message", onMessage);
      return () => window.removeEventListener("message", onMessage);
    }, [flushPending, postRaw]);

    // Sync volume changes smoothly
    useEffect(() => {
      if (!readyRef.current) return;
      if (volume <= 0.001) {
        postCommand("mute", []);
      } else {
        postCommand("unMute", []);
        postCommand("setVolume", [Math.round(volume * 100)]);
      }
    }, [volume, postCommand]);

    // Handle external videoId changes (prefer fast in-place loadVideoById when ready)
    useEffect(() => {
      if (!videoId && !playlistId) return;

      const sameVideo = videoId && videoId === currentVideoIdRef.current;
      const sameList = playlistId === currentPlaylistIdRef.current;
      if (sameVideo && sameList) return;

      const listChangedToPlaylist = Boolean(playlistId && !sameList);
      currentVideoIdRef.current = videoId;
      currentPlaylistIdRef.current = playlistId;
      endedGuardRef.current = "";

      if (readyRef.current && videoId && !listChangedToPlaylist) {
        postCommand("loadVideoById", [{ videoId, startSeconds: 0 }]);
        if (volume <= 0.001) {
          postCommand("mute", []);
        } else {
          postCommand("unMute", []);
          postCommand("setVolume", [Math.round(volume * 100)]);
        }
        return;
      }

      // Otherwise mount/reload iframe directly with the clean embed URL
      readyRef.current = false;
      playerStateRef.current = -1;
      currentTimeRef.current = 0;
      durationRef.current = 0;
      setIframeSrc(
        buildEmbedUrl({
          videoId,
          playlistId,
          controls,
          muted: volume <= 0.001,
          widgetId: widgetIdRef.current,
        })
      );
    }, [videoId, playlistId, controls, volume, postCommand]);

    useImperativeHandle(
      ref,
      () => ({
        play: () => {
          postCommand("playVideo", []);
        },
        pause: () => {
          postCommand("pauseVideo", []);
        },
        seekTo: (seconds: number) => {
          currentTimeRef.current = seconds;
          postCommand("seekTo", [seconds, true]);
        },
        setVolume: (vol: number) => {
          if (vol <= 0.001) {
            postCommand("mute", []);
          } else {
            postCommand("unMute", []);
            postCommand("setVolume", [Math.round(vol * 100)]);
          }
        },
        loadVideoById: (vid: string) => {
          currentVideoIdRef.current = vid;
          endedGuardRef.current = "";
          if (readyRef.current) {
            postCommand("loadVideoById", [{ videoId: vid, startSeconds: 0 }]);
          } else {
            setIframeSrc(
              buildEmbedUrl({
                videoId: vid,
                playlistId: null,
                controls,
                muted: volume <= 0.001,
                widgetId: widgetIdRef.current,
              })
            );
          }
        },
        loadPlaylist: (listId: string, index = 0) => {
          currentPlaylistIdRef.current = listId;
          endedGuardRef.current = "";
          postCommand("loadPlaylist", [
            { list: listId, listType: "playlist", index: Math.max(0, index) },
          ]);
        },
        playVideoAt: (index: number) => {
          endedGuardRef.current = "";
          postCommand("playVideoAt", [index]);
        },
        nextVideo: () => {
          endedGuardRef.current = "";
          postCommand("nextVideo", []);
        },
        previousVideo: () => {
          endedGuardRef.current = "";
          postCommand("previousVideo", []);
        },
        getCurrentTime: () => currentTimeRef.current,
        getDuration: () => durationRef.current,
        getPlayerState: () => playerStateRef.current,
        getPlaylist: () => playlistRef.current,
        getVideoData: () => videoDataRef.current,
        isReady: () => readyRef.current,
        unlockAudio: () => {
          postRaw({ type: "AURA_UNLOCK_AUDIO" });
        },
      }),
      [controls, postCommand, postRaw, volume]
    );

    if (!iframeSrc) return null;

    return (
      <iframe
        ref={iframeRef}
        src={iframeSrc}
        title="YouTube Media Player"
        referrerPolicy="strict-origin-when-cross-origin"
        className="absolute inset-0 size-full border-0"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        onLoad={() => {
          readyRef.current = false;
          startHandshake();
          if (playing) {
            // Queue initial volume sync once ready fires
            if (volume <= 0.001) {
              pendingCommandsRef.current.push({ func: "mute", args: [] });
            } else {
              pendingCommandsRef.current.push({
                func: "setVolume",
                args: [Math.round(volume * 100)],
              });
            }
          }
        }}
      />
    );
  }
);
