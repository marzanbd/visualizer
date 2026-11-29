import { useCallback, useEffect, useRef, useState } from "react";
import { GripHorizontal, GripVertical, SlidersHorizontal } from "lucide-react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Slider } from "@/components/ui/slider";
import { AudioEngine } from "@/lib/visualizer/audio-engine";
import { applyStudioGrain } from "@/lib/visualizer/grain";
import { useAuraStore, type PlaylistItem } from "@/lib/visualizer/store";
import { MODES } from "@/lib/visualizer/types";
import { CanvasView } from "./canvas-view";
import { PlayerPanel } from "./player-panel";
import { SearchModal } from "./search-modal";
import { StartOverlay } from "./start-overlay";
import { PlaylistPanel } from "./playlist-panel";
import { PermissionModal } from "./permission-modal";
import {
  YouTubeEmbedPlayer,
  type YouTubeEmbedHandle,
  type YouTubeVideoData,
} from "./youtube-embed-player";
import { cn } from "@/lib/utils";
import { THEMES, themeById } from "@/lib/visualizer/themes";
import {
  extractPlaylistId,
  extractVideoId,
  fetchVideoMetaById,
  getThumbnailForVideoId,
  isValidYouTubeUrl,
  prewarmYouTubeStream,
  resolveYouTubeClientMeta,
} from "@/lib/youtube";
import { initFirebaseAnalytics } from "@/lib/firebase";

export function AuraApp() {
  const [engine] = useState(() => new AudioEngine());

  useEffect(() => {
    applyStudioGrain();
    (window as any).__aura_engine = engine;
    (window as any).__aura_store = useAuraStore;
  }, [engine]);

  // Listen for zero-prompt MV3 tabCapture streamId pushed by the extension background worker
  useEffect(() => {
    if (typeof chrome === "undefined" || !(chrome as any)?.runtime?.onMessage) return;
    const listener = (message: any) => {
      if (message?.type === "AURA_TAB_CAPTURE_STREAM_ID" && typeof message.streamId === "string") {
        void engine.attachTabCaptureStreamId(message.streamId);
      }
    };
    (chrome as any).runtime.onMessage.addListener(listener);
    return () => {
      try {
        (chrome as any).runtime.onMessage.removeListener(listener);
      } catch { }
    };
  }, [engine]);

  const [searchOpen, setSearchOpen] = useState(false);
  const [permissionModalOpen, setPermissionModalOpen] = useState(false);
  const pendingUrlRef = useRef<{ url: string; linkMode: "auto" | "single" | "playlist" } | null>(
    null
  );
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true
  );
  const [playlistDrawerOpen, setPlaylistDrawerOpen] = useState(false);
  const splitContainerRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const ytPlayerRef = useRef<YouTubeEmbedHandle | null>(null);
  const isTransitioningRef = useRef(false);
  const transitionTimerRef = useRef<number | null>(null);
  const busySafetyTimerRef = useRef<number | null>(null);
  const lastSyncedVideoIdRef = useRef<string | null>(null);
  const consecutiveErrorsRef = useRef(0);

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
  const ytPlaylistId = useAuraStore((s) => s.ytPlaylistId);
  const tabAudioActive = useAuraStore((s) => s.tabAudioActive);
  const realAudioActive = useAuraStore((s) => s.realAudioActive);
  const setYtState = useAuraStore((s) => s.setYtState);
  const setYtPlaylistId = useAuraStore((s) => s.setYtPlaylistId);
  const setPlaylistLoading = useAuraStore((s) => s.setPlaylistLoading);
  const setPlaylistTitle = useAuraStore((s) => s.setPlaylistTitle);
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
  const setQueueIndex = useAuraStore((s) => s.setQueueIndex);
  const resetPlayback = useAuraStore((s) => s.resetPlayback);

  const activeTheme = themeById(themeId);

  // Sync the active studio palette across the entire UI chrome (:root[data-palette=...])
  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.dataset.palette = themeId;
    }
  }, [themeId]);

  const markTransitioning = useCallback((durationMs = 2400) => {
    isTransitioningRef.current = true;
    if (transitionTimerRef.current) window.clearTimeout(transitionTimerRef.current);
    transitionTimerRef.current = window.setTimeout(() => {
      isTransitioningRef.current = false;
      transitionTimerRef.current = null;
    }, durationMs);
  }, []);

  const clearTransitioning = useCallback(() => {
    isTransitioningRef.current = false;
    if (transitionTimerRef.current) {
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
    if (busySafetyTimerRef.current) {
      window.clearTimeout(busySafetyTimerRef.current);
      busySafetyTimerRef.current = null;
    }
  }, []);

  const scheduleBusySafetyClear = useCallback(
    (ms = 4200) => {
      if (busySafetyTimerRef.current) window.clearTimeout(busySafetyTimerRef.current);
      busySafetyTimerRef.current = window.setTimeout(() => {
        setBusy(false);
        busySafetyTimerRef.current = null;
      }, ms);
    },
    [setBusy]
  );

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 1024);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    engine.setHandlers({
      onMeta: (duration) => {
        const s = useAuraStore.getState();
        if (s.source === "file" && duration > 0) {
          setFileMeta(s.fileName, duration, s.thumbnail, s.artist);
        }
        setBusy(false);
      },
      onTime: (current) => {
        if (useAuraStore.getState().source === "file") {
          setCurrentTime(current);
        }
      },
      onEnded: () => {
        const state = useAuraStore.getState();
        if (state.source === "file") {
          if (state.repeat === "one" || state.repeat === "all") {
            engine.seek(0);
            engine.play();
          } else {
            setPlaying(false);
          }
        }
      },
      onTabAudioChange: (active) => {
        setTabAudioActive(active);
        useAuraStore.getState().setRealAudioActive(active || Boolean(engine.ytStreamActive));
      },
      onStreamStateChange: (active) => {
        useAuraStore
          .getState()
          .setRealAudioActive(active || Boolean(useAuraStore.getState().tabAudioActive));
      },
    });
    return () => {
      clearTransitioning();
      engine.destroy();
    };
  }, [
    clearTransitioning,
    engine,
    setBusy,
    setCurrentTime,
    setFileMeta,
    setPlaying,
    setTabAudioActive,
  ]);

  useEffect(() => {
    engine.setVolume(volume);
    ytPlayerRef.current?.setVolume(volume);
  }, [engine, volume]);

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

    const onPointerUp = () => setIsDraggingSplit(false);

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
      setFileMeta("Live microphone", 0, null, "Microphone input");
      setSource("mic");
      setPlaying(true);
      setPanel("none");
      useAuraStore.getState().setQueue([]);
      useAuraStore.getState().setQueueIndex(0);
    } catch (err) {
      const message =
        err instanceof DOMException && err.name === "NotAllowedError"
          ? "Microphone access was blocked by the browser. Allow microphone permission or load a track."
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
      setFileMeta("Analog synth pulse", 0, null, "AURA Synthesizer");
      setSource("demo");
      setPlaying(true);
      setPanel("none");
      setYtPlaylistId(null);
      setPlaylistTitle(null);
      useAuraStore.getState().setQueue([
        {
          id: "demo",
          url: "demo",
          title: "Analog synth pulse",
          thumbnail: null,
          artist: "AURA Synthesizer",
          duration: 0,
        },
      ]);
      useAuraStore.getState().setQueueIndex(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start the synthesizer.");
    } finally {
      setBusy(false);
    }
  }, [engine, setBusy, setError, setFileMeta, setPanel, setPlaying, setPlaylistTitle, setSource, setYtPlaylistId]);

  const loadFile = useCallback(
    async (file: File) => {
      setBusy(true);
      setError(null);
      try {
        await engine.loadFile(file);
        engine.setVolume(useAuraStore.getState().volume);
        const title = stripExt(file.name);
        setFileMeta(title, engine.audioElement?.duration || 0, null, "Local media file");
        setSource("file");
        setYtPlaylistId(null);
        setPlaylistTitle(null);
        engine.play();
        setPlaying(true);
        setPanel("none");
        useAuraStore.getState().setQueue([
          {
            id: "file",
            url: "file",
            title,
            thumbnail: null,
            artist: "Local media file",
            duration: 0,
          },
        ]);
        useAuraStore.getState().setQueueIndex(0);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "That file could not be read. Try an MP3, WAV, FLAC, M4A, or MP4 file."
        );
      } finally {
        setBusy(false);
      }
    },
    [engine, setBusy, setError, setFileMeta, setPanel, setPlaying, setPlaylistTitle, setSource, setYtPlaylistId]
  );

  const hydratePlaylistQueueMeta = useCallback((videoIds: string[]) => {
    let cursor = 0;
    const concurrency = 2;

    const worker = async () => {
      while (cursor < videoIds.length) {
        const idx = cursor++;
        const vid = videoIds[idx];
        if (!vid) continue;
        try {
          const m = await fetchVideoMetaById(vid);
          const latest = useAuraStore.getState().queue;
          const itemIdx = latest.findIndex((it) => it.id === vid);
          if (itemIdx === -1) continue;

          if (
            latest[itemIdx].title === m.title &&
            latest[itemIdx].artist === m.artist &&
            latest[itemIdx].thumbnail === m.thumbnail
          ) {
            continue;
          }
          const updated = [...useAuraStore.getState().queue];
          if (updated[itemIdx]) {
            updated[itemIdx] = {
              ...updated[itemIdx],
              title: m.title && m.title !== "YouTube Audio" ? m.title : updated[itemIdx].title,
              artist: m.artist && m.artist !== "YouTube" ? m.artist : updated[itemIdx].artist,
              thumbnail: m.thumbnail || updated[itemIdx].thumbnail,
            };
            useAuraStore.getState().setQueue(updated);
          }
          await new Promise((r) => setTimeout(r, 40));
        } catch {
          // Continue hydrating remaining items
        }
      }
    };

    for (let w = 0; w < concurrency; w++) {
      void worker();
    }
  }, []);

  const loadYoutube = useCallback(
    async (url: string, linkMode: "auto" | "single" | "playlist" = "auto") => {
      if (!isValidYouTubeUrl(url)) {
        setError("Paste a valid YouTube or YouTube Music video or playlist URL.");
        return;
      }

      engine.unlock();
      setBusy(true);
      setError(null);
      consecutiveErrorsRef.current = 0;
      markTransitioning(3200);
      scheduleBusySafetyClear(5000);
      engine.setYoutubeIframePlaying(false);

      const immediateVid = extractVideoId(url);
      const rawImmediateList = extractPlaylistId(url);
      const isRadioMixOnVideo = Boolean(
        immediateVid && rawImmediateList && rawImmediateList.startsWith("RD")
      );
      const immediateList =
        linkMode === "single" || (linkMode === "auto" && isRadioMixOnVideo)
          ? null
          : rawImmediateList;
      const targetImmediateVid = linkMode === "playlist" && !immediateVid ? null : immediateVid;

      lastSyncedVideoIdRef.current = targetImmediateVid;
      useAuraStore.getState().setQueue([]);
      useAuraStore.getState().setQueueIndex(0);
      setCurrentTime(0);
      setPlaylistTitle(null);
      setPlaylistLoading(Boolean(immediateList));

      const isMusicLink = url.includes("music.youtube.com");
      const preferredMode = useAuraStore.getState().ytMode || (isMusicLink ? "music" : "video");
      const immediateUrl = targetImmediateVid
        ? immediateList
          ? `https://www.youtube.com/watch?v=${targetImmediateVid}&list=${immediateList}`
          : `https://www.youtube.com/watch?v=${targetImmediateVid}`
        : immediateList
          ? `https://www.youtube.com/playlist?list=${immediateList}`
          : url.trim();
      const immediateThumb = targetImmediateVid ? getThumbnailForVideoId(targetImmediateVid) : null;

      setYtPlaylistId(immediateList);
      setYtState(preferredMode, immediateUrl);
      setFileMeta(
        immediateList && !targetImmediateVid ? "Loading playlist…" : "Loading track…",
        0,
        immediateThumb,
        "YouTube"
      );
      setSource("youtube");
      setPlaying(true);
      setPanel("none");
      setPlaylistDrawerOpen(false);

      if (targetImmediateVid) {
        engine.loadYoutube(`https://www.youtube.com/watch?v=${targetImmediateVid}`);
      } else {
        engine.loadYoutube(url);
      }
      engine.setVolume(useAuraStore.getState().volume);
      engine.play();

      try {
        const meta = await resolveYouTubeClientMeta(url, linkMode);
        let targetUrl = meta.canonicalUrl;
        let title = meta.title;
        let thumbnail =
          meta.thumbnail || (meta.videoId ? getThumbnailForVideoId(meta.videoId) : immediateThumb);
        let artist = meta.artist;
        let duration = meta.duration || 0;
        let loadedPlaylist = false;

        setYtPlaylistId(meta.playlistId);
        if (meta.playlistTitle) {
          setPlaylistTitle(meta.playlistTitle);
        }

        if (meta.playlistEntries && meta.playlistEntries.length > 0) {
          const startIdx = Math.max(
            0,
            Math.min(meta.playlistEntries.length - 1, meta.startIndex ?? 0)
          );
          const activeEntry = meta.playlistEntries[startIdx] || meta.playlistEntries[0];
          useAuraStore.getState().setQueue(meta.playlistEntries);
          useAuraStore.getState().setQueueIndex(startIdx);
          targetUrl = activeEntry.url;
          title = activeEntry.title || title;
          thumbnail = activeEntry.thumbnail || thumbnail;
          artist = activeEntry.artist || artist;
          duration = activeEntry.duration || duration;
          loadedPlaylist = true;
          for (let i = 1; i < Math.min(3, meta.playlistEntries.length); i++) {
            prewarmYouTubeStream(meta.playlistEntries[i].url);
          }
        }

        const resolvedVid = extractVideoId(targetUrl) || meta.videoId || targetImmediateVid;
        if (resolvedVid) {
          lastSyncedVideoIdRef.current = resolvedVid;
          if (!thumbnail) thumbnail = getThumbnailForVideoId(resolvedVid);
        }

        if (!loadedPlaylist) {
          useAuraStore.getState().setQueue([
            {
              id: resolvedVid || targetUrl,
              url: resolvedVid ? `https://www.youtube.com/watch?v=${resolvedVid}` : targetUrl,
              title,
              thumbnail,
              artist,
              duration,
            },
          ]);
          useAuraStore.getState().setQueueIndex(0);
        }

        const finalUrl = resolvedVid
          ? meta.playlistId
            ? `https://www.youtube.com/watch?v=${resolvedVid}&list=${meta.playlistId}`
            : `https://www.youtube.com/watch?v=${resolvedVid}`
          : targetUrl;

        setYtState(preferredMode, finalUrl);
        const currentDur = useAuraStore.getState().duration;
        setFileMeta(title, duration > 0 ? duration : currentDur, thumbnail, artist);
        setSource("youtube");
        setPlaying(true);
        setPlaylistLoading(false);

        if (loadedPlaylist && meta.playlistEntries && meta.playlistEntries.length > 1) {
          setPlaylistDrawerOpen(true);
        }

        const sameVideo = Boolean(resolvedVid && targetImmediateVid && resolvedVid === targetImmediateVid);
        if (!sameVideo && resolvedVid) {
          engine.loadYoutube(`https://www.youtube.com/watch?v=${resolvedVid}`);
          engine.setVolume(useAuraStore.getState().volume);
          engine.play();
        }
      } catch (err) {
        clearTransitioning();
        setBusy(false);
        setPlaylistLoading(false);
        setError(
          err instanceof Error
            ? err.message
            : "Could not load that YouTube link. Check the URL and try again."
        );
      }
    },
    [
      clearTransitioning,
      engine,
      markTransitioning,
      scheduleBusySafetyClear,
      setBusy,
      setCurrentTime,
      setError,
      setFileMeta,
      setPanel,
      setPlaying,
      setPlaylistLoading,
      setPlaylistTitle,
      setSource,
      setYtPlaylistId,
      setYtState,
    ]
  );

  const handleRequestYoutube = useCallback(
    (url: string, linkMode: "auto" | "single" | "playlist" = "auto") => {
      if (!isValidYouTubeUrl(url)) {
        setError("Paste a valid YouTube or YouTube Music video or playlist URL.");
        return;
      }
      setPermissionModalOpen(false);
      void loadYoutube(url, linkMode);
    },
    [loadYoutube, setError]
  );

  const handleAcceptAudioPermission = useCallback(async () => {
    engine.unlock();
    try {
      await engine.startTabAudioCapture();
    } catch {
      // Fall back quietly to reactive mode if user cancels picker
    }
    if (pendingUrlRef.current) {
      const { url, linkMode } = pendingUrlRef.current;
      pendingUrlRef.current = null;
      void loadYoutube(url, linkMode);
    }
  }, [engine, loadYoutube]);

  const handleDirectPlay = useCallback(() => {
    engine.unlock();
    if (pendingUrlRef.current) {
      const { url, linkMode } = pendingUrlRef.current;
      pendingUrlRef.current = null;
      void loadYoutube(url, linkMode);
    }
  }, [engine, loadYoutube]);

  const playQueueTrack = useCallback(
    async (idx: number) => {
      engine.unlock();
      const state = useAuraStore.getState();
      const item = state.queue[idx];
      if (!item) return;

      const nextItem = state.queue[idx + 1];
      if (nextItem) prewarmYouTubeStream(nextItem.url);

      const vid =
        extractVideoId(item.url) || (item.id && item.id.length === 11 ? item.id : null);
      if (vid) lastSyncedVideoIdRef.current = vid;

      markTransitioning(1200);
      setBusy(true);
      scheduleBusySafetyClear(3000);
      setError(null);
      consecutiveErrorsRef.current = 0;
      setQueueIndex(idx);
      setCurrentTime(0);
      setFileMeta(item.title, item.duration || 0, item.thumbnail, item.artist);
      setSource("youtube");
      setPlaying(true);

      const activeList = state.ytPlaylistId;
      const targetUrl = vid
        ? activeList
          ? `https://www.youtube.com/watch?v=${vid}&list=${activeList}`
          : `https://www.youtube.com/watch?v=${vid}`
        : item.url;
      const currentMode = state.ytMode || "music";
      setYtState(currentMode, targetUrl);

      engine.setYoutubeIframePlaying(false);
      engine.loadYoutube(vid ? `https://www.youtube.com/watch?v=${vid}` : item.url);
      engine.setVolume(state.volume);
      engine.play();

      if (vid && ytPlayerRef.current) {
        ytPlayerRef.current.loadVideoById(vid);
        ytPlayerRef.current.setVolume(state.volume);
        ytPlayerRef.current.unlockAudio();
      }
    },
    [
      engine,
      markTransitioning,
      scheduleBusySafetyClear,
      setBusy,
      setCurrentTime,
      setError,
      setFileMeta,
      setPlaying,
      setQueueIndex,
      setSource,
      setYtState,
    ]
  );

  const activePlaylistId = ytPlaylistId || (ytUrl ? extractPlaylistId(ytUrl) : null);
  const activeVideoId = ytUrl ? extractVideoId(ytUrl) : null;
  const isPlaylistMode = Boolean(activePlaylistId || queue.length > 1);

  const onNext = useCallback(() => {
    const state = useAuraStore.getState();
    if (state.queue.length > 1) {
      let nextIdx: number;
      if (state.shuffle) {
        const candidates = state.queue
          .map((_, i) => i)
          .filter((i) => i !== state.queueIndex);
        nextIdx = candidates[Math.floor(Math.random() * candidates.length)] ?? 0;
      } else if (state.queueIndex + 1 < state.queue.length) {
        nextIdx = state.queueIndex + 1;
      } else if (state.repeat === "all") {
        nextIdx = 0;
      } else {
        setPlaying(false);
        return;
      }
      void playQueueTrack(nextIdx);
      return;
    }

    const iframeList = ytPlayerRef.current?.getPlaylist();
    if (Array.isArray(iframeList) && iframeList.length > 1) {
      markTransitioning(800);
      ytPlayerRef.current?.nextVideo();
      setPlaying(true);
      return;
    }

    if (source === "youtube") {
      ytPlayerRef.current?.seekTo(0);
      ytPlayerRef.current?.play();
      setCurrentTime(0);
    } else if (source === "file") {
      engine.seek(0);
      setCurrentTime(0);
    }
  }, [engine, markTransitioning, playQueueTrack, setCurrentTime, setPlaying, source]);

  const onPrev = useCallback(() => {
    const state = useAuraStore.getState();
    if (state.currentTime > 4 && (source === "youtube" || source === "file")) {
      if (source === "youtube") ytPlayerRef.current?.seekTo(0);
      else engine.seek(0);
      setCurrentTime(0);
      return;
    }
    if (state.queue.length > 1) {
      const prevIdx = (state.queueIndex - 1 + state.queue.length) % state.queue.length;
      void playQueueTrack(prevIdx);
      return;
    }
    const iframeList = ytPlayerRef.current?.getPlaylist();
    if (Array.isArray(iframeList) && iframeList.length > 1) {
      markTransitioning(800);
      ytPlayerRef.current?.previousVideo();
      setPlaying(true);
      return;
    }
    if (source === "youtube") {
      ytPlayerRef.current?.seekTo(0);
      setCurrentTime(0);
    } else if (source === "file") {
      engine.seek(0);
      setCurrentTime(0);
    }
  }, [engine, markTransitioning, playQueueTrack, setCurrentTime, setPlaying, source]);

  const onSetYtMode = useCallback(
    (nextMode: "music" | "video") => {
      if (!ytUrl || ytMode === nextMode) return;
      setYtState(nextMode, ytUrl);
      ytPlayerRef.current?.setVolume(useAuraStore.getState().volume);
    },
    [setYtState, ytMode, ytUrl]
  );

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
          : "Could not capture tab audio. Enable tab audio sharing when prompted."
      );
    }
  }, [engine, setError]);

  const resetToHome = useCallback(() => {
    clearTransitioning();
    lastSyncedVideoIdRef.current = null;
    setPlaylistDrawerOpen(false);
    engine.stopToIdle();
    resetPlayback();
    setSource("idle");
  }, [clearTransitioning, engine, resetPlayback, setSource]);

  const onUpload = useCallback(() => {
    fileRef.current?.click();
  }, []);

  const onPlayPause = useCallback(() => {
    if (source === "idle") return;
    engine.unlock();

    if (playing) {
      clearTransitioning();
      engine.setYoutubeIframePlaying(false);
      engine.pause();
      if (source === "youtube") {
        ytPlayerRef.current?.pause();
      }
      setPlaying(false);
    } else {
      markTransitioning(1200);
      engine.play();
      if (source === "youtube") {
        ytPlayerRef.current?.setVolume(useAuraStore.getState().volume);
        ytPlayerRef.current?.play();
        ytPlayerRef.current?.unlockAudio();
      }
      setPlaying(true);
    }
  }, [clearTransitioning, engine, markTransitioning, playing, setPlaying, source]);

  const onSeek = useCallback(
    (ratio: number) => {
      const clamped = Math.max(0, Math.min(1, ratio));
      if (source === "youtube") {
        const dur = useAuraStore.getState().duration || ytPlayerRef.current?.getDuration() || 0;
        if (dur > 0) {
          const sec = clamped * dur;
          ytPlayerRef.current?.seekTo(sec);
          setCurrentTime(sec);
        }
        engine.seek(clamped);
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
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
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
        setPermissionModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onFullscreen, onPlayPause, setMode, setPanel, source, startDemo, startMic]);

  // YouTube embed callbacks
  const handleYtReady = useCallback(() => {
    setBusy(false);
    ytPlayerRef.current?.setVolume(useAuraStore.getState().volume);
    ytPlayerRef.current?.unlockAudio();
    if (useAuraStore.getState().playing) {
      ytPlayerRef.current?.play();
    }
  }, [setBusy]);

  const handleYtPlay = useCallback(
    (curTime: number) => {
      consecutiveErrorsRef.current = 0;
      setBusy(false);
      setPlaying(true);
      engine.setYoutubeIframePlaying(true, curTime);
      ytPlayerRef.current?.setVolume(useAuraStore.getState().volume);
      ytPlayerRef.current?.unlockAudio();
    },
    [engine, setBusy, setPlaying]
  );

  const handleYtFftFrame = useCallback(
    (
      freq: Uint8Array | null,
      time: Uint8Array | null,
      sampleRate: number,
      isPlaying: boolean,
      meta?: { tapMode?: string; ctxState?: string }
    ) => {
      engine.pushExternalFft(freq, time, sampleRate, isPlaying, meta);
    },
    [engine]
  );

  const handleYtPause = useCallback(() => {
    if (isTransitioningRef.current || useAuraStore.getState().busy) return;
    engine.setYoutubeIframePlaying(false);
    engine.pause();
    setPlaying(false);
  }, [engine, setPlaying]);

  const handleYtBuffer = useCallback(() => {
    engine.setYoutubeIframePlaying(false);
  }, [engine]);

  const handleYtProgress = useCallback(
    (curTime: number, dur: number) => {
      setCurrentTime(curTime);
      const s = useAuraStore.getState();
      if (s.playing && curTime > 0) {
        engine.setYoutubeIframePlaying(true, curTime);
      }
      engine.syncYoutubeClock(curTime, s.playing);
      if (dur > 0 && Math.abs(s.duration - dur) > 0.5) {
        setFileMeta(s.fileName, dur, s.thumbnail, s.artist);
      }
    },
    [engine, setCurrentTime, setFileMeta]
  );

  const handleYtDuration = useCallback(
    (dur: number) => {
      const s = useAuraStore.getState();
      if (dur > 0 && Math.abs(s.duration - dur) > 0.5) {
        setFileMeta(s.fileName, dur, s.thumbnail, s.artist);
      }
    },
    [setFileMeta]
  );

  const handleYtVideoData = useCallback(
    (vd: YouTubeVideoData) => {
      if (!vd.video_id) return;
      const s = useAuraStore.getState();
      if (
        isTransitioningRef.current &&
        lastSyncedVideoIdRef.current &&
        vd.video_id !== lastSyncedVideoIdRef.current
      ) {
        return;
      }

      const changed = vd.video_id !== lastSyncedVideoIdRef.current;
      if (changed) {
        lastSyncedVideoIdRef.current = vd.video_id;
        engine.loadYoutube(`https://www.youtube.com/watch?v=${vd.video_id}`);
      }

      const nextTitle = vd.title || s.fileName || "YouTube Track";
      const nextArtist = vd.author || s.artist || "YouTube";
      const nextThumb = changed || !s.thumbnail ? getThumbnailForVideoId(vd.video_id) : s.thumbnail;
      setFileMeta(nextTitle, s.duration, nextThumb, nextArtist);

      // Keep queue entry metadata and active index synchronized
      if (s.queue.length > 0) {
        const matchIdx = s.queue.findIndex((item) => item.id === vd.video_id);
        if (matchIdx >= 0) {
          if (matchIdx !== s.queueIndex) {
            setQueueIndex(matchIdx);
          }
          const curItem = s.queue[matchIdx];
          if (
            vd.title &&
            (curItem.title.startsWith("Track ") || curItem.title === "YouTube Audio")
          ) {
            const nextQueue = [...s.queue];
            nextQueue[matchIdx] = {
              ...curItem,
              title: vd.title,
              artist: vd.author || curItem.artist,
            };
            s.setQueue(nextQueue);
          }
        }
      }
    },
    [engine, setFileMeta, setQueueIndex]
  );

  const handleYtPlaylist = useCallback(
    (videoIds: string[], index: number) => {
      const state = useAuraStore.getState();
      if (!state.ytPlaylistId || videoIds.length <= 1) return;
      if (state.queue.length >= videoIds.length) return;

      const existingById = new Map(state.queue.map((it) => [it.id, it]));
      const merged: PlaylistItem[] = videoIds.map((vid, idx) => {
        const existing = existingById.get(vid);
        return (
          existing ?? {
            id: vid,
            url: `https://www.youtube.com/watch?v=${vid}`,
            title: `Track ${idx + 1}`,
            artist: "YouTube Playlist",
            thumbnail: getThumbnailForVideoId(vid),
            duration: 0,
          }
        );
      });
      const toHydrate = merged
        .filter((it) => it.title.startsWith("Track "))
        .map((it) => it.id);
      state.setQueue(merged);
      if (state.queue.length <= 1) {
        state.setQueueIndex(Math.max(0, Math.min(merged.length - 1, index)));
        setPlaylistDrawerOpen(true);
      }
      setPlaylistLoading(false);
      if (toHydrate.length > 0) {
        hydratePlaylistQueueMeta(toHydrate);
      }
    },
    [hydratePlaylistQueueMeta, setPlaylistLoading]
  );

  const handleYtEnded = useCallback(() => {
    const state = useAuraStore.getState();
    if (state.repeat === "one") {
      ytPlayerRef.current?.seekTo(0);
      ytPlayerRef.current?.play();
      setCurrentTime(0);
      return;
    }
    if (state.queue.length > 1) {
      onNext();
      return;
    }
    if (state.repeat === "all") {
      ytPlayerRef.current?.seekTo(0);
      ytPlayerRef.current?.play();
      setCurrentTime(0);
      return;
    }
    setPlaying(false);
  }, [onNext, setCurrentTime, setPlaying]);

  const handleYtError = useCallback(
    (code: number) => {
      clearTransitioning();
      setBusy(false);
      const s = useAuraStore.getState();
      const hasQueue = s.queue.length > 1;
      consecutiveErrorsRef.current += 1;

      if (code === 150 || code === 101 || code === 100 || code === 2 || code === 153) {
        if (hasQueue && consecutiveErrorsRef.current <= Math.min(8, s.queue.length)) {
          const badTitle = s.queue[s.queueIndex]?.title || "This track";
          setError(`“${badTitle}” cannot be embedded. Skipping to the next track…`);
          window.setTimeout(() => {
            setError(null);
            onNext();
          }, 1200);
          return;
        }
        setError(
          code === 153
            ? "YouTube embed blocked by browser referrer policy. Reload the extension tab and try again."
            : "This track has embedding disabled by its YouTube owner. Try another link or upload."
        );
        setPlaying(false);
        return;
      }

      if (hasQueue && consecutiveErrorsRef.current <= Math.min(8, s.queue.length)) {
        setError("Playback error on this track. Advancing to the next song…");
        window.setTimeout(() => {
          setError(null);
          onNext();
        }, 1200);
        return;
      }

      setError("Could not play this video. Try another YouTube link.");
      setPlaying(false);
    },
    [clearTransitioning, onNext, setBusy, setError, setPlaying]
  );

  const isRealAudioSignal =
    source === "file" ||
    source === "mic" ||
    source === "demo" ||
    tabAudioActive ||
    realAudioActive ||
    engine.hasExternalFft ||
    Boolean(engine.ytStreamActive);

  const activeModeLabel = MODES.find((m) => m.id === mode)?.label ?? mode;
  const signalStatus = !playing
    ? "Standby"
    : isRealAudioSignal
      ? "Live FFT"
      : "Syncing audio";

  return (
    <TooltipProvider>
      {source === "idle" ? (
        <div className="relative flex h-dvh w-full overflow-hidden bg-paper text-ink">
          <div className="studio-idle-canvas pointer-events-none absolute inset-0">
            <CanvasView engine={engine} />
          </div>
          <div className="studio-grain pointer-events-none absolute inset-0" aria-hidden="true" />
          <StartOverlay
            onMic={startMic}
            onUpload={onUpload}
            onDemo={startDemo}
            onYoutube={handleRequestYoutube}
          />
        </div>
      ) : (
        <div
          ref={splitContainerRef}
          className={cn(
            "relative flex h-dvh w-full flex-col overflow-hidden bg-paper text-ink lg:flex-row",
            isDraggingSplit && "select-none"
          )}
        >
          {/* Fullscreen pointer shield while dragging so iframe never swallows pointer events */}
          {isDraggingSplit && (
            <div
              className={cn(
                "fixed inset-0 z-50",
                isDesktop ? "cursor-col-resize" : "cursor-row-resize"
              )}
            />
          )}

          {/* Left / Top Resizable Deck: Player Studio */}
          <div
            style={isDesktop ? { width: `${splitRatio}%` } : { height: `${splitRatio}%` }}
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
              onSetYtMode={onSetYtMode}
              onToggleTabAudio={toggleTabAudio}
              onResetHome={resetToHome}
              isPlaylistMode={isPlaylistMode}
              playlistOpen={playlistDrawerOpen}
              onTogglePlaylist={() => setPlaylistDrawerOpen((prev) => !prev)}
              renderPlayer={() => (
                <YouTubeEmbedPlayer
                  ref={ytPlayerRef}
                  videoId={activeVideoId}
                  playlistId={activePlaylistId}
                  playing={playing}
                  volume={volume}
                  controls={ytMode === "video"}
                  onReady={handleYtReady}
                  onPlay={handleYtPlay}
                  onPause={handleYtPause}
                  onBuffer={handleYtBuffer}
                  onEnded={handleYtEnded}
                  onProgress={handleYtProgress}
                  onDuration={handleYtDuration}
                  onVideoData={handleYtVideoData}
                  onPlaylist={handleYtPlaylist}
                  onFftFrame={handleYtFftFrame}
                  onError={handleYtError}
                />
              )}
            />
          </div>

          {/* Machined Resizable Split Handle */}
          <div
            role="separator"
            tabIndex={0}
            aria-orientation={isDesktop ? "vertical" : "horizontal"}
            aria-valuenow={Math.round(splitRatio)}
            aria-valuemin={28}
            aria-valuemax={72}
            aria-label="Resize player and visualizer decks"
            title="Drag to resize decks or double-click to reset"
            onPointerDown={(e) => {
              e.preventDefault();
              setIsDraggingSplit(true);
            }}
            onDoubleClick={() => setSplitRatio(48)}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                e.preventDefault();
                setSplitRatio(splitRatio - 4);
              } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                e.preventDefault();
                setSplitRatio(splitRatio + 4);
              } else if (e.key === "Home") {
                e.preventDefault();
                setSplitRatio(48);
              }
            }}
            className={cn(
              "group relative z-30 flex shrink-0 touch-none items-center justify-center bg-paper focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-[-2px]",
              isDesktop
                ? "h-full w-3 cursor-col-resize border-x border-rule-2"
                : "h-3 w-full cursor-row-resize border-y border-rule-2"
            )}
          >
            <span
              className={cn(
                "flex items-center justify-center rounded-pill border bg-paper-2 text-muted transition-colors duration-150",
                isDesktop ? "h-10 w-3.5" : "h-3.5 w-10",
                isDraggingSplit ? "border-accent text-accent" : "border-rule group-hover:text-ink"
              )}
              aria-hidden="true"
            >
              {isDesktop ? (
                <GripVertical className="size-3" />
              ) : (
                <GripHorizontal className="size-3" />
              )}
            </span>
          </div>

          {/* Right / Bottom Resizable Deck: Visualizer Canvas + Studio Instrument Dock + Playlist Drawer */}
          <div
            style={
              isDesktop ? { width: `${100 - splitRatio}%` } : { height: `${100 - splitRatio}%` }
            }
            className="relative flex min-h-0 min-w-0 flex-1 flex-col items-center justify-center overflow-hidden bg-well"
          >
            {/* Top Status Readout */}
            <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-3 px-4 pt-4 sm:px-5">
              <div
                role="status"
                aria-live="polite"
                className="flex items-center gap-2 rounded-pill border border-rule bg-paper-2 px-3 py-1 text-xs font-medium text-ink-2 shadow-part"
              >
                <span
                  className={cn(
                    "size-2 rounded-pill",
                    !playing
                      ? "bg-muted"
                      : isRealAudioSignal
                        ? "bg-success"
                        : "bg-accent"
                  )}
                  aria-hidden="true"
                />
                <span>{signalStatus}</span>
              </div>

              <div className="flex items-center gap-2 rounded-pill border border-rule bg-paper-2 px-3 py-1 text-xs font-medium text-muted shadow-part">
                <span className="text-ink-2">{activeModeLabel}</span>
                <span className="h-3 w-px bg-rule" aria-hidden="true" />
                <span>{activeTheme.name}</span>
              </div>
            </div>

            {/* Live FFT Visualizer Canvas */}
            <div className="absolute inset-0 z-10 overflow-hidden">
              <CanvasView engine={engine} />
            </div>

            {/* Machined Instrument Control Dock */}
            <div
              className={cn(
                "studio-dock absolute inset-x-3 z-20 mx-auto flex max-w-2xl flex-col items-center gap-2.5 px-3 py-2.5 sm:inset-x-6 sm:px-4 sm:py-3 transition-transform duration-300",
                isPlaylistMode
                  ? playlistDrawerOpen
                    ? "bottom-16 opacity-0 pointer-events-none"
                    : "bottom-18"
                  : "bottom-4"
              )}
            >
              {/* Mode Tabs */}
              <div
                role="tablist"
                aria-label="Visualization scope mode"
                className="flex max-w-full flex-wrap items-center justify-center gap-1"
              >
                {MODES.map((m) => {
                  const active = mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setMode(m.id)}
                      className={cn(
                        "seg-item min-h-8 px-3 text-xs",
                        active && "seg-item--accent"
                      )}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>

              {/* Palette Swatches + Gain Fader */}
              <div className="flex flex-wrap items-center justify-center gap-3 border-t border-rule-2 pt-2 w-full">
                <div className="flex items-center gap-2" role="group" aria-label="Color palette">
                  {THEMES.map((theme) => {
                    const selected = themeId === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => setThemeId(theme.id)}
                        title={theme.name}
                        aria-label={`${theme.name} palette`}
                        aria-pressed={selected}
                        className={cn(
                          "icon-hit size-5 rounded-pill border transition-transform duration-150",
                          theme.swatchClass,
                          selected
                            ? "border-ink ring-2 ring-focus ring-offset-2 ring-offset-paper-2"
                            : "border-rule opacity-80 hover:opacity-100"
                        )}
                      />
                    );
                  })}
                </div>

                <span className="hidden h-4 w-px bg-rule sm:block" aria-hidden="true" />

                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="size-3.5 text-muted" aria-hidden="true" />
                  <label htmlFor="aura-studio-gain" className="text-xs font-medium text-muted">
                    Gain
                  </label>
                  <div className="w-20 sm:w-24">
                    <Slider
                      id="aura-studio-gain"
                      min={0.4}
                      max={2.4}
                      step={0.05}
                      value={[sensitivity]}
                      onValueChange={(v) => setSensitivity(v[0] ?? 1.2)}
                      aria-label="Visualizer gain"
                      className="h-8"
                    />
                  </div>
                  <span className="num w-9 text-right font-outlier text-xs text-ink-2">
                    {sensitivity.toFixed(1)}×
                  </span>
                </div>
              </div>
            </div>

            {/* Integrated Playlist Queue Drawer */}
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
        onPlay={handleRequestYoutube}
        onUpload={onUpload}
        onMic={startMic}
        onDemo={startDemo}
      />

      <PermissionModal
        isOpen={permissionModalOpen}
        onClose={() => setPermissionModalOpen(false)}
        onAcceptAudio={handleAcceptAudioPermission}
        onDirectPlay={handleDirectPlay}
      />

      <input
        ref={fileRef}
        type="file"
        accept="audio/*,video/*,.mp3,.wav,.m4a,.aac,.ogg,.flac,.mp4,.webm"
        className="sr-only"
        aria-hidden="true"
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
      <main className="flex h-dvh flex-col items-center justify-center gap-3 bg-paper px-6 text-center text-ink">
        <h1 className="font-display text-display font-normal tracking-display text-ink">AURA</h1>
        <p className="text-md text-muted">Sound, made visible.</p>
      </main>
    );
  }
  return <AuraApp />;
}
