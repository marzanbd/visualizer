import { useCallback, useEffect, useRef, useState } from "react";
import { GripHorizontal, GripVertical, SlidersHorizontal } from "lucide-react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Slider } from "@/components/ui/slider";
import { AudioEngine } from "@/lib/visualizer/audio-engine";
import { useAuraStore, type PlaylistItem } from "@/lib/visualizer/store";
import { MODES } from "@/lib/visualizer/types";
import { CanvasView } from "./canvas-view";
import { PlayerPanel } from "./player-panel";
import { SearchModal } from "./search-modal";
import { StartOverlay } from "./start-overlay";
import { PlaylistPanel } from "./playlist-panel";
import { cn } from "@/lib/utils";
import { THEMES, themeById } from "@/lib/visualizer/themes";
import {
  extractPlaylistId,
  extractVideoId,
  fetchVideoMetaById,
  getThumbnailForVideoId,
  isValidYouTubeUrl,
  resolveYouTubeClientMeta,
} from "@/lib/youtube";
import { initFirebaseAnalytics } from "@/lib/firebase";
import ReactPlayer from "react-player/youtube";

const Player = (ReactPlayer as any).default
  ? (ReactPlayer as any).default
  : (ReactPlayer as any);

const isLocalhostEnv = () =>
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1");

export function AuraApp() {
  const [engine] = useState(() => new AudioEngine());
  const [searchOpen, setSearchOpen] = useState(false);
  const [ytStreamFailed, setYtStreamFailed] = useState(() => !isLocalhostEnv());
  const [ytStreamReady, setYtStreamReady] = useState(false);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true
  );
  const [playlistDrawerOpen, setPlaylistDrawerOpen] = useState(false);
  const splitContainerRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const playerRef = useRef<any>(null);

  const source = useAuraStore((s) => s.source);
  const playing = useAuraStore((s) => s.playing);
  const volume = useAuraStore((s) => s.volume);
  const sensitivity = useAuraStore((s) => s.sensitivity);
  const setSensitivity = useAuraStore((s) => s.setSensitivity);
  const setSource = useAuraStore((s) => s.setSource);
  const setPlaying = useAuraStore((s) => s.setPlaying);
  const setMode = useAuraStore((s) => s.setMode);
  const mode = useAuraStore((s) => s.mode);
  const themeId = useAuraStore((s) => s.themeId);
  const setThemeId = useAuraStore((s) => s.setThemeId);
  const ytMode = useAuraStore((s) => s.ytMode);
  const ytUrl = useAuraStore((s) => s.ytUrl);
  const setYtState = useAuraStore((s) => s.setYtState);
  const setFileMeta = useAuraStore((s) => s.setFileMeta);
  const setCurrentTime = useAuraStore((s) => s.setCurrentTime);
  const setError = useAuraStore((s) => s.setError);
  const setBusy = useAuraStore((s) => s.setBusy);
  const setFullscreen = useAuraStore((s) => s.setFullscreen);
  const setPanel = useAuraStore((s) => s.setPanel);
  const setTabAudioActive = useAuraStore((s) => s.setTabAudioActive);
  const splitRatio = useAuraStore((s) => s.splitRatio);
  const setSplitRatio = useAuraStore((s) => s.setSplitRatio);
  const queue = useAuraStore((s) => s.queue);
  const queueIndex = useAuraStore((s) => s.queueIndex);
  const setQueueIndex = useAuraStore((s) => s.setQueueIndex);
  const resetPlayback = useAuraStore((s) => s.resetPlayback);

  const activeTheme = themeById(themeId);

  // Track responsive breakpoint for split orientation
  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 1024);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  /**
   * Strictly silence the YouTube IFrame whenever the Web Audio stream is active
   * so there is NEVER double sound when switching between Audio and Video mode!
   */
  const enforceSingleAudioSource = useCallback(
    (streamFailed: boolean, currentVol: number) => {
      try {
        const internal = playerRef.current?.getInternalPlayer?.();
        if (!internal) return;
        if (!streamFailed) {
          internal.mute?.();
          internal.setVolume?.(0);
        } else {
          if (currentVol <= 0.001) {
            internal.mute?.();
          } else {
            internal.unMute?.();
            internal.setVolume?.(Math.round(currentVol * 100));
          }
        }
      } catch {
        // Ignore transient iframe state
      }
    },
    []
  );

  useEffect(() => {
    engine.setHandlers({
      onMeta: (duration) => {
        const s = useAuraStore.getState();
        if (duration > 0) {
          setFileMeta(s.fileName, duration, s.thumbnail, s.artist);
        }
        setBusy(false);
      },
      onTime: (current) => setCurrentTime(current),
      onEnded: () => {
        const state = useAuraStore.getState();
        if (state.queue.length > 1) {
          window.dispatchEvent(new CustomEvent("play-next-track"));
        } else {
          setPlaying(false);
        }
      },
      onTabAudioChange: (active) => {
        setTabAudioActive(active);
      },
      onStreamStateChange: (active) => {
        const failed = !active;
        setYtStreamReady(active);
        setYtStreamFailed(failed);
        enforceSingleAudioSource(failed, useAuraStore.getState().volume);
        if (active) setBusy(false);
      },
    });
    return () => engine.destroy();
  }, [
    engine,
    enforceSingleAudioSource,
    setBusy,
    setCurrentTime,
    setFileMeta,
    setPlaying,
    setTabAudioActive,
  ]);

  useEffect(() => {
    engine.setVolume(volume);
    enforceSingleAudioSource(ytStreamFailed, volume);
  }, [engine, enforceSingleAudioSource, volume, ytStreamFailed]);

  useEffect(() => {
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, [setFullscreen]);

  // Pointer drag handler for the Resizable Split Bar
  useEffect(() => {
    if (!isDraggingSplit) return;

    const onPointerMove = (e: PointerEvent) => {
      const container = splitContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (window.innerWidth >= 1024) {
        const pct = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
        setSplitRatio(pct);
      } else {
        const pct = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
        setSplitRatio(pct);
      }
    };

    const onPointerUp = () => {
      setIsDraggingSplit(false);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [isDraggingSplit, setSplitRatio]);

  const startMic = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      await engine.startMic();
      resetPlayback();
      setFileMeta("Live Microphone", 0, null, "Microphone Input");
      setSource("mic");
      setPlaying(true);
      setPanel("none");
      useAuraStore.getState().setQueue([]);
      useAuraStore.getState().setQueueIndex(0);
    } catch (err) {
      const message =
        err instanceof DOMException && err.name === "NotAllowedError"
          ? "Microphone access was blocked by the browser. Please allow microphone permission or open a track."
          : err instanceof Error
            ? err.message
            : "Could not open the microphone.";
      setError(message);
    } finally {
      setBusy(false);
    }
  }, [engine, resetPlayback, setBusy, setError, setFileMeta, setPanel, setPlaying, setSource]);

  const startDemo = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      await engine.startDemo();
      engine.setVolume(useAuraStore.getState().volume);
      setFileMeta("Analog Synth Pulse", 0, null, "AURA Synthesizer");
      setSource("demo");
      setPlaying(true);
      setPanel("none");

      useAuraStore.getState().setQueue([
        {
          id: "demo",
          url: "demo",
          title: "Analog Synth Pulse",
          thumbnail: null,
          artist: "AURA Synthesizer",
          duration: 0,
        },
      ]);
      useAuraStore.getState().setQueueIndex(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start the demo.");
    } finally {
      setBusy(false);
    }
  }, [engine, setBusy, setError, setFileMeta, setPanel, setPlaying, setSource]);

  const loadFile = useCallback(
    async (file: File) => {
      setBusy(true);
      setError(null);
      try {
        await engine.loadFile(file);
        engine.setVolume(useAuraStore.getState().volume);
        const title = stripExt(file.name);
        setFileMeta(title, engine.audioElement?.duration || 0, null, "Local Media File");
        setSource("file");
        engine.play();
        setPlaying(true);
        setPanel("none");

        useAuraStore.getState().setQueue([
          {
            id: "file",
            url: "file",
            title,
            thumbnail: null,
            artist: "Local Media File",
            duration: 0,
          },
        ]);
        useAuraStore.getState().setQueueIndex(0);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "That file could not be read. Try an MP3, WAV, M4A, or MP4 file."
        );
      } finally {
        setBusy(false);
      }
    },
    [engine, setBusy, setError, setFileMeta, setPanel, setPlaying, setSource]
  );

  const loadYoutube = useCallback(
    async (url: string, linkMode: "auto" | "single" | "playlist" = "auto") => {
      if (!isValidYouTubeUrl(url)) {
        setError(
          "Invalid link. Please paste a valid YouTube or YouTube Music URL (e.g. youtube.com/watch?v=… or youtu.be/…)."
        );
        return;
      }

      setBusy(true);
      setError(null);
      setYtStreamReady(false);
      setYtStreamFailed(!isLocalhostEnv());
      // Always clear any previous playlist queue before loading a new link
      useAuraStore.getState().setQueue([]);
      useAuraStore.getState().setQueueIndex(0);

      try {
        const meta = await resolveYouTubeClientMeta(url, linkMode);
        let targetUrl = meta.canonicalUrl;
        let title = meta.title;
        let thumbnail = meta.thumbnail;
        let artist = meta.artist;
        let loadedPlaylist = false;

        if (
          isLocalhostEnv() &&
          meta.playlistId &&
          linkMode !== "single" &&
          !meta.playlistId.startsWith("RD")
        ) {
          try {
            const res = await fetch(`/api/youtube-meta?url=${encodeURIComponent(url)}`);
            if (res.ok) {
              const info = await res.json();
              if (info.isPlaylist && Array.isArray(info.entries) && info.entries.length > 1) {
                useAuraStore.getState().setQueue(info.entries);
                useAuraStore.getState().setQueueIndex(0);
                targetUrl = info.entries[0].url;
                title = info.entries[0].title || title;
                thumbnail = info.entries[0].thumbnail || thumbnail;
                artist = info.entries[0].artist || artist;
                loadedPlaylist = true;
              }
            }
          } catch {
            // Fall back to client playlist hydration
          }
        }

        if (!loadedPlaylist) {
          useAuraStore.getState().setQueue([
            {
              id: meta.videoId || targetUrl,
              url: targetUrl,
              title,
              thumbnail,
              artist,
              duration: 0,
            },
          ]);
          useAuraStore.getState().setQueueIndex(0);
        }

        await engine.loadYoutube(targetUrl);
        engine.setVolume(useAuraStore.getState().volume);

        const preferredMode = useAuraStore.getState().ytMode || "music";
        setYtState(preferredMode, targetUrl);
        setFileMeta(title, engine.audioElement?.duration || 0, thumbnail, artist);
        setSource("youtube");
        engine.play();
        setPlaying(true);
        setPanel("none");
        if (meta.playlistId) {
          setPlaylistDrawerOpen(true);
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not load the YouTube track. Please check the link and try again."
        );
      } finally {
        setBusy(false);
      }
    },
    [engine, setBusy, setError, setFileMeta, setPanel, setPlaying, setSource, setYtState]
  );

  const syncFromYouTubeIframe = useCallback(() => {
    try {
      const internal = playerRef.current?.getInternalPlayer?.();
      if (!internal) return;

      // Always enforce single audio source whenever iframe state changes
      enforceSingleAudioSource(ytStreamFailed, useAuraStore.getState().volume);

      const videoData = internal.getVideoData?.() as
        | { video_id?: string; title?: string; author?: string }
        | undefined;
      const dur = Number(internal.getDuration?.() || 0);

      if (videoData?.video_id) {
        const s = useAuraStore.getState();
        const nextTitle = videoData.title || s.fileName || "YouTube Track";
        const nextArtist = videoData.author || s.artist || "YouTube";
        const nextThumb = s.thumbnail || getThumbnailForVideoId(videoData.video_id, true);
        const bestDur =
          s.duration > 0
            ? s.duration
            : dur > 0
              ? dur
              : engine.audioElement?.duration || 0;
        setFileMeta(nextTitle, bestDur, nextThumb, nextArtist);
      }

      const currentYtUrl = useAuraStore.getState().ytUrl || "";
      const hasExplicitPlaylist = Boolean(extractPlaylistId(currentYtUrl));
      const playlistIds = internal.getPlaylist?.() as string[] | null | undefined;
      if (hasExplicitPlaylist && Array.isArray(playlistIds) && playlistIds.length > 1) {
        setPlaylistDrawerOpen(true);
        const currentQueue = useAuraStore.getState().queue;
        const currentPlaylistIdx = Number(internal.getPlaylistIndex?.() ?? 0);
        setQueueIndex(Math.max(0, currentPlaylistIdx));

        if (currentQueue.length !== playlistIds.length) {
          const initialItems: PlaylistItem[] = playlistIds.map((vid, idx) => ({
            id: vid,
            url: `https://www.youtube.com/watch?v=${vid}`,
            title:
              idx === currentPlaylistIdx && videoData?.title
                ? videoData.title
                : `Track ${idx + 1}`,
            thumbnail: getThumbnailForVideoId(vid, false),
            artist:
              idx === currentPlaylistIdx && videoData?.author
                ? videoData.author
                : "YouTube Playlist",
            duration: 0,
          }));
          useAuraStore.getState().setQueue(initialItems);

          playlistIds.slice(0, 25).forEach((vid, idx) => {
            void fetchVideoMetaById(vid).then((m) => {
              const latest = useAuraStore.getState().queue;
              if (!latest[idx] || latest[idx].id !== vid) return;
              const updated = [...latest];
              updated[idx] = {
                ...updated[idx],
                title: m.title,
                artist: m.artist,
              };
              useAuraStore.getState().setQueue(updated);
            });
          });
        }
      }
    } catch {
      // Ignore iframe inspection error
    }
  }, [engine, enforceSingleAudioSource, setFileMeta, setQueueIndex, ytStreamFailed]);

  const toggleYtMode = useCallback(() => {
    if (!ytUrl) return;
    const newMode = ytMode === "music" ? "video" : "music";
    setYtState(newMode, ytUrl);

    enforceSingleAudioSource(ytStreamFailed, useAuraStore.getState().volume);
    if (!ytStreamFailed && engine.audioElement && engine.audioElement.currentTime > 0) {
      playerRef.current?.seekTo?.(engine.audioElement.currentTime, "seconds");
    }
  }, [ytUrl, ytMode, setYtState, enforceSingleAudioSource, ytStreamFailed, engine]);

  const toggleTabAudio = useCallback(async () => {
    if (engine.hasTabAudio) {
      engine.stopTabAudio();
      return;
    }
    try {
      await engine.startTabAudioCapture();
    } catch (err) {
      if (err instanceof DOMException && err.name === "NotAllowedError") {
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Could not capture tab audio. Make sure "Share tab audio" is enabled.'
      );
    }
  }, [engine, setError]);

  const resetToHome = useCallback(() => {
    engine.stopToIdle();
    resetPlayback();
    setSource("idle");
  }, [engine, resetPlayback, setSource]);

  const onUpload = useCallback(() => {
    fileRef.current?.click();
  }, []);

  const playQueueTrack = useCallback(
    async (idx: number) => {
      const state = useAuraStore.getState();
      const item = state.queue[idx];
      if (!item) return;

      const internal = playerRef.current?.getInternalPlayer?.();
      const currentPlaylist = internal?.getPlaylist?.();
      if (Array.isArray(currentPlaylist) && currentPlaylist.length > 1 && typeof internal?.playVideoAt === "function") {
        try {
          internal.playVideoAt(idx);
          setQueueIndex(idx);
          setPlaying(true);
          return;
        } catch {
          // Fall through
        }
      }

      setBusy(true);
      setError(null);
      setYtStreamReady(false);
      setYtStreamFailed(!isLocalhostEnv());
      try {
        setQueueIndex(idx);
        await engine.loadYoutube(item.url);
        engine.setVolume(state.volume);
        const currentMode = state.ytMode || "music";
        setYtState(currentMode, item.url);
        setFileMeta(
          item.title,
          engine.audioElement?.duration || item.duration || 0,
          item.thumbnail,
          item.artist
        );
        setSource("youtube");
        engine.play();
        setPlaying(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
        setPlaying(false);
      } finally {
        setBusy(false);
      }
    },
    [engine, setBusy, setError, setFileMeta, setPlaying, setQueueIndex, setSource, setYtState]
  );

  const activePlaylistId = ytUrl ? extractPlaylistId(ytUrl) : null;
  const activeVideoId = ytUrl ? extractVideoId(ytUrl) : null;
  const isPlaylistMode = Boolean(activePlaylistId || queue.length > 1);

  // Proactively poll YouTube player until playlist queue is populated
  useEffect(() => {
    if (!activePlaylistId || queue.length > 1) return;
    const interval = setInterval(() => {
      syncFromYouTubeIframe();
    }, 450);
    return () => clearInterval(interval);
  }, [activePlaylistId, queue.length, syncFromYouTubeIframe]);

  const onNext = useCallback(() => {
    const internal = playerRef.current?.getInternalPlayer?.();
    const playlist = internal?.getPlaylist?.();
    if (Array.isArray(playlist) && playlist.length > 1) {
      try {
        internal.nextVideo?.();
        return;
      } catch {}
    }
    if (queue.length > 1) {
      const nextIdx = (queueIndex + 1) % queue.length;
      void playQueueTrack(nextIdx);
    } else if (source === "youtube" || source === "file") {
      playerRef.current?.seekTo?.(0, "fraction");
      engine.seek(0);
    }
  }, [queue.length, queueIndex, playQueueTrack, source, engine]);

  const onPrev = useCallback(() => {
    const internal = playerRef.current?.getInternalPlayer?.();
    const playlist = internal?.getPlaylist?.();
    if (Array.isArray(playlist) && playlist.length > 1) {
      try {
        internal.previousVideo?.();
        return;
      } catch {}
    }
    if (queue.length > 1) {
      const prevIdx = (queueIndex - 1 + queue.length) % queue.length;
      void playQueueTrack(prevIdx);
    } else if (source === "youtube" || source === "file") {
      playerRef.current?.seekTo?.(0, "fraction");
      engine.seek(0);
    }
  }, [queue.length, queueIndex, playQueueTrack, source, engine]);

  useEffect(() => {
    const handlePlayNext = () => {
      onNext();
    };
    window.addEventListener("play-next-track", handlePlayNext);
    return () => window.removeEventListener("play-next-track", handlePlayNext);
  }, [onNext]);

  const onPlayPause = useCallback(() => {
    if (source === "idle") return;

    const internal = playerRef.current?.getInternalPlayer?.();
    if (playing) {
      engine.pause();
      try {
        internal?.pauseVideo?.();
      } catch {}
      setPlaying(false);
    } else {
      engine.play();
      if (ytStreamFailed && internal) {
        try {
          internal.unMute?.();
          internal.setVolume?.(Math.round(useAuraStore.getState().volume * 100));
          internal.playVideo?.();
        } catch {}
      }
      setPlaying(true);
    }
  }, [engine, playing, setPlaying, source, ytStreamFailed]);

  const onSeek = useCallback(
    (ratio: number) => {
      const clamped = Math.max(0, Math.min(1, ratio));
      if (source === "youtube") {
        engine.seek(clamped);
        if (playerRef.current) {
          playerRef.current.seekTo(clamped, "fraction");
        }
        const dur = useAuraStore.getState().duration;
        if (dur > 0) setCurrentTime(clamped * dur);
        return;
      }
      engine.seek(clamped);
    },
    [engine, setCurrentTime, source]
  );

  const onFullscreen = useCallback(async () => {
    try {
      const root = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void> | void;
      };
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (root.requestFullscreen) {
        await root.requestFullscreen();
      } else {
        await root.webkitRequestFullscreen?.();
      }
    } catch {
      setError("Fullscreen is not available in this browser.");
    }
  }, [setError]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.code === "Space") {
        e.preventDefault();
        if (source === "idle") void startDemo();
        else onPlayPause();
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        void onFullscreen();
      } else if (e.key === "m" || e.key === "M") {
        e.preventDefault();
        void startMic();
      } else if (e.key >= "1" && e.key <= "6") {
        const picked = MODES[Number(e.key) - 1];
        if (picked) setMode(picked.id);
      } else if (e.key === "Escape") {
        setPanel("none");
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onFullscreen, onPlayPause, setMode, setPanel, source, startDemo, startMic]);

  const cleanIframeUrl = activeVideoId
    ? (activePlaylistId
        ? `https://www.youtube.com/watch?v=${activeVideoId}&list=${activePlaylistId}`
        : `https://www.youtube.com/watch?v=${activeVideoId}`)
    : (activePlaylistId
        ? `https://www.youtube.com/playlist?list=${activePlaylistId}`
        : ytUrl || "");

  const renderVisualizerNode = (isFooter: boolean) => (
    <div
      className={cn(
        "relative flex size-full flex-col items-center justify-center overflow-hidden",
        isFooter ? "" : "bg-bg-elevated/5"
      )}
    >
      {/* Top Status Pill */}
      {!isFooter && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between px-6 pt-5">
          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-black/35 px-3 py-1 backdrop-blur-md">
            <span
              className={cn("size-2 rounded-full", playing ? "animate-ping" : "")}
              style={{ backgroundColor: activeTheme.accentHex }}
            />
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-fg/80">
              {playing ? "Live Spectrum" : "Standby"}
            </span>
          </div>

          <div className="rounded-full border border-white/10 bg-black/35 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-muted backdrop-blur-md">
            {MODES.find((m) => m.id === mode)?.label ?? mode} · {activeTheme.name}
          </div>
        </div>
      )}

      {/* Main Visualizer Canvas */}
      <div className="absolute inset-0 z-10 flex items-center justify-center overflow-hidden">
        <div className="relative size-full z-20">
          <CanvasView engine={engine} />
        </div>
      </div>

      <div className="pointer-events-none absolute inset-0 z-20 viz-vignette" />

      {/* Studio Control Dock at Bottom of Visualizer */}
      {!isFooter && (
        <div
          className={cn(
            "absolute inset-x-4 sm:inset-x-8 z-30 flex flex-col items-center justify-center gap-3 rounded-3xl bg-black/55 px-4 py-3.5 shadow-[0_12px_50px_rgba(0,0,0,0.75)] backdrop-blur-2xl border border-white/10 transition-all",
            isPlaylistMode ? "bottom-[5.25rem]" : "bottom-6"
          )}
        >
          {/* Mode Tabs */}
          <div
            role="tablist"
            aria-label="Visualization mode"
            className="flex flex-wrap items-center justify-center gap-1.5"
          >
            {MODES.map((m) => {
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMode(m.id)}
                  className={cn(
                    "relative rounded-full px-3.5 py-1.5 text-xs font-semibold tracking-wide transition-all",
                    active
                      ? "text-black shadow-md scale-105"
                      : "text-white/65 hover:bg-white/10 hover:text-white"
                  )}
                  style={
                    active
                      ? {
                        backgroundColor: activeTheme.accentHex,
                        boxShadow: `0 0 16px rgba(${activeTheme.glow.join(",")}, 0.45)`,
                      }
                      : undefined
                  }
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          {/* Theme Swatches + Sensitivity Control */}
          <div className="flex flex-wrap items-center justify-center gap-4 pt-0.5">
            <div className="flex items-center gap-2.5" aria-label="Color theme">
              {THEMES.map((theme) => (
                <button
                  key={theme.id}
                  onClick={() => setThemeId(theme.id)}
                  title={theme.name}
                  aria-label={theme.name}
                  aria-pressed={themeId === theme.id}
                  className={cn(
                    "size-5 rounded-full border border-white/25 shadow-md transition-transform hover:scale-115",
                    themeId === theme.id
                      ? "scale-115 ring-2 ring-white ring-offset-2 ring-offset-black"
                      : "scale-100 opacity-80 hover:opacity-100"
                  )}
                  style={{
                    background: `linear-gradient(135deg, rgb(${theme.low.join()}), rgb(${theme.high.join()}))`,
                  }}
                />
              ))}
            </div>

            <span className="hidden sm:block h-4 w-px bg-white/15" />

            {/* Sensitivity Slider */}
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="size-3.5 text-muted" />
              <span className="text-[10px] font-mono uppercase tracking-wider text-muted">
                Gain
              </span>
              <div className="w-20 sm:w-24">
                <Slider
                  min={0.4}
                  max={2.4}
                  step={0.05}
                  value={[sensitivity]}
                  onValueChange={(v) => setSensitivity(v[0] ?? 1.2)}
                  aria-label="Visualizer Sensitivity"
                />
              </div>
              <span className="w-7 text-right font-mono text-[10px] text-fg/75 tabular-nums">
                {sensitivity.toFixed(1)}x
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <TooltipProvider>
      {source === "idle" ? (
        <div className="relative flex h-dvh w-full items-center justify-center overflow-hidden bg-bg text-fg">
          <div className="absolute inset-0 opacity-35">
            <CanvasView engine={engine} />
          </div>
          <div className="pointer-events-none absolute inset-0 viz-vignette" />
          <StartOverlay
            onMic={startMic}
            onUpload={onUpload}
            onDemo={startDemo}
            onYoutube={loadYoutube}
          />
        </div>
      ) : (
        <div
          ref={splitContainerRef}
          className={cn(
            "relative flex h-dvh w-full flex-col lg:flex-row bg-bg text-fg overflow-hidden",
            isDraggingSplit && "select-none"
          )}
        >
          {/* Fullscreen pointer shield while dragging so YouTube iframe never captures mouse events */}
          {isDraggingSplit && (
            <div
              className={cn(
                "fixed inset-0 z-50",
                isDesktop ? "cursor-col-resize" : "cursor-row-resize"
              )}
            />
          )}

          {/* Left / Top Resizable Panel: Player & Video Studio */}
          <div
            style={
              isDesktop
                ? { width: `${splitRatio}%` }
                : { height: `${splitRatio}%` }
            }
            className="relative z-10 flex min-h-0 min-w-0 shrink-0 flex-col overflow-hidden"
          >
            <PlayerPanel
              engine={engine}
              onPlayPause={onPlayPause}
              onSeek={onSeek}
              onSearch={() => setSearchOpen(true)}
              onUpload={onUpload}
              onMic={startMic}
              onDemo={startDemo}
              onFullscreen={onFullscreen}
              onNext={onNext}
              onPrev={onPrev}
              onToggleYtMode={toggleYtMode}
              onToggleTabAudio={toggleTabAudio}
              onResetHome={resetToHome}
              isPlaylistMode={isPlaylistMode}
              onTogglePlaylist={() => setPlaylistDrawerOpen((prev) => !prev)}
              renderPlayer={() => (
                <div className="relative size-full overflow-hidden rounded-2xl bg-black">
                  <Player
                    ref={playerRef}
                    url={cleanIframeUrl}
                    playing={playing && ((ytMode === "video" && ytStreamReady) || ytStreamFailed)}
                    muted={!ytStreamFailed}
                    volume={ytStreamFailed ? volume : 0}
                    progressInterval={200}
                    width="100%"
                    height="100%"
                    controls={false}
                    playsinline
                    config={{
                      youtube: {
                        playerVars: {
                          autoplay: 1,
                          mute: ytStreamFailed ? 0 : 1,
                          cc_load_policy: 0,
                          hl: "en",
                          iv_load_policy: 3,
                          rel: 0,
                          modestbranding: 1,
                          disablekb: 1,
                          ...(activePlaylistId
                            ? {
                              listType: "playlist",
                              list: activePlaylistId,
                            }
                            : {}),
                        },
                      },
                    }}
                    style={{ position: "absolute", top: 0, left: 0 }}
                    onReady={() => {
                      setBusy(false);
                      const internal = playerRef.current?.getInternalPlayer?.();
                      if (internal) {
                        if (activePlaylistId) {
                          try {
                            const cur = internal.getPlaylist?.();
                            if (!Array.isArray(cur) || cur.length === 0) {
                              internal.cuePlaylist?.({
                                list: activePlaylistId,
                                listType: "playlist",
                                index: 0,
                              });
                            }
                            if (useAuraStore.getState().playing) {
                              internal.playVideo?.();
                            }
                          } catch {}
                        }
                        if (ytStreamFailed) {
                          try {
                            internal.unMute?.();
                            internal.setVolume?.(Math.round(useAuraStore.getState().volume * 100));
                            if (useAuraStore.getState().playing) {
                              internal.playVideo?.();
                            }
                          } catch {}
                        } else {
                          internal.mute?.();
                          internal.setVolume?.(0);
                        }
                      }
                      syncFromYouTubeIframe();
                    }}
                    onStart={() => {
                      setBusy(false);
                      enforceSingleAudioSource(
                        ytStreamFailed,
                        useAuraStore.getState().volume
                      );
                      syncFromYouTubeIframe();
                    }}
                    onPlay={() => {
                      setBusy(false);
                      if (ytStreamFailed) {
                        setPlaying(true);
                      }
                      enforceSingleAudioSource(
                        ytStreamFailed,
                        useAuraStore.getState().volume
                      );
                      if (
                        !ytStreamFailed &&
                        engine.audioElement &&
                        engine.audioElement.currentTime > 0
                      ) {
                        const internal = playerRef.current?.getInternalPlayer?.();
                        const ytTime = Number(internal?.getCurrentTime?.() || 0);
                        if (Math.abs(engine.audioElement.currentTime - ytTime) > 0.6) {
                          playerRef.current?.seekTo?.(
                            engine.audioElement.currentTime,
                            "seconds"
                          );
                        }
                      }
                      syncFromYouTubeIframe();
                    }}
                    onPause={() => {
                      if (ytStreamFailed && !useAuraStore.getState().busy) {
                        setPlaying(false);
                      }
                    }}
                    onBufferEnd={() => {
                      if (ytStreamFailed) setBusy(false);
                    }}
                    onProgress={(p: { playedSeconds: number }) => {
                      enforceSingleAudioSource(
                        ytStreamFailed,
                        useAuraStore.getState().volume
                      );
                      if (ytStreamFailed) {
                        setCurrentTime(p.playedSeconds);
                        const s = useAuraStore.getState();
                        if (s.duration === 0) {
                          const internal = playerRef.current?.getInternalPlayer?.();
                          const dur = Number(internal?.getDuration?.() || 0);
                          if (dur > 0) {
                            setFileMeta(s.fileName, dur, s.thumbnail, s.artist);
                          }
                        }
                      } else if (engine.audioElement && ytMode === "video") {
                        const diff = Math.abs(
                          engine.audioElement.currentTime - p.playedSeconds
                        );
                        if (diff > 0.7 && engine.audioElement.duration > 0) {
                          playerRef.current?.seekTo?.(
                            engine.audioElement.currentTime,
                            "seconds"
                          );
                        }
                      }
                    }}
                    onDuration={(d: number) => {
                      const s = useAuraStore.getState();
                      if (d > 0 && Math.abs(s.duration - d) > 0.5) {
                        setFileMeta(s.fileName, d, s.thumbnail, s.artist);
                      }
                    }}
                    onError={() => {
                      setBusy(false);
                    }}
                    onEnded={() => {
                      if (ytStreamFailed) {
                        const internal = playerRef.current?.getInternalPlayer?.();
                        const playlist = internal?.getPlaylist?.();
                        if (Array.isArray(playlist) && playlist.length > 1) {
                          syncFromYouTubeIframe();
                          return;
                        }
                        const state = useAuraStore.getState();
                        if (state.queue.length > 1) {
                          window.dispatchEvent(new CustomEvent("play-next-track"));
                        } else {
                          setPlaying(false);
                        }
                      }
                    }}
                  />
                </div>
              )}
            />
          </div>

          {/* Interactive Draggable Splitter Bar */}
          <div
            role="separator"
            aria-orientation={isDesktop ? "vertical" : "horizontal"}
            aria-label="Drag to resize panels (Double-click to reset)"
            title="Drag to resize Video & Visualizer · Double-click to reset 50/50"
            onPointerDown={(e) => {
              e.preventDefault();
              setIsDraggingSplit(true);
            }}
            onDoubleClick={() => setSplitRatio(50)}
            className={cn(
              "group relative z-30 flex shrink-0 items-center justify-center transition-colors touch-none",
              isDesktop
                ? "h-full w-3 -mx-1.5 cursor-col-resize"
                : "w-full h-3 -my-1.5 cursor-row-resize"
            )}
          >
            {/* Divider Line */}
            <div
              className={cn(
                "transition-all duration-200",
                isDesktop ? "h-full w-[1.5px]" : "w-full h-[1.5px]",
                isDraggingSplit
                  ? "opacity-100"
                  : "bg-white/10 group-hover:bg-white/35"
              )}
              style={
                isDraggingSplit
                  ? {
                    backgroundColor: activeTheme.accentHex,
                    boxShadow: `0 0 14px ${activeTheme.accentHex}`,
                  }
                  : undefined
              }
            />

            {/* Center Grip Handle Pill */}
            <div
              className={cn(
                "absolute flex items-center justify-center rounded-full border bg-bg-elevated/95 shadow-xl backdrop-blur-md transition-all duration-200",
                isDesktop ? "h-12 w-4 flex-col" : "w-12 h-4 flex-row",
                isDraggingSplit
                  ? "scale-110 border-white/50 text-white"
                  : "border-white/15 text-muted group-hover:scale-105 group-hover:border-white/35 group-hover:text-fg"
              )}
              style={
                isDraggingSplit
                  ? {
                    borderColor: activeTheme.accentHex,
                    boxShadow: `0 0 18px rgba(${activeTheme.glow.join(",")}, 0.55)`,
                    color: activeTheme.accentHex,
                  }
                  : undefined
              }
            >
              {isDesktop ? (
                <GripVertical className="size-3.5" />
              ) : (
                <GripHorizontal className="size-3.5" />
              )}
            </div>
          </div>

          {/* Right / Bottom Resizable Panel: Visualizer + Playlist Drawer */}
          <div
            style={
              isDesktop
                ? { width: `${100 - splitRatio}%` }
                : { height: `${100 - splitRatio}%` }
            }
            className="relative flex min-h-0 min-w-0 flex-1 flex-col items-center justify-center overflow-hidden"
          >
            {renderVisualizerNode(false)}

            {isPlaylistMode && (
              <PlaylistPanel
                isOpen={playlistDrawerOpen}
                onToggleOpen={setPlaylistDrawerOpen}
                onPlayQueueItem={(idx) => {
                  void playQueueTrack(idx);
                }}
                onNext={onNext}
                onPrev={onPrev}
              />
            )}
          </div>
        </div>
      )}

      <SearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        onPlay={loadYoutube}
        onUpload={onUpload}
        onMic={startMic}
        onDemo={startDemo}
      />

      <input
        ref={fileRef}
        type="file"
        accept="audio/*,video/*,.mp3,.wav,.m4a,.aac,.ogg,.flac,.mp4,.webm"
        className="sr-only"
        aria-hidden
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void loadFile(file);
        }}
      />
    </TooltipProvider>
  );
}

function stripExt(name: string) {
  return name.replace(/\.[^/.]+$/, "");
}

export function AuraShell() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(true);
    void initFirebaseAnalytics();
  }, []);
  if (!ready) {
    return (
      <main className="flex h-dvh flex-col items-center justify-center bg-bg px-6 text-center text-fg">
        <p className="font-mono text-xs tracking-widest text-muted uppercase">
          Client-Side Audio Studio
        </p>
        <h1 className="mt-3 font-display text-5xl font-semibold tracking-display">
          AURA
        </h1>
        <p className="mt-4 text-muted">Sound, made visible.</p>
      </main>
    );
  }
  return <AuraApp />;
}
