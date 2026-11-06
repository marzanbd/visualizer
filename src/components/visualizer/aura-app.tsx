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
import { PermissionModal } from "./permission-modal";
import { cn } from "@/lib/utils";
import { THEMES, themeById } from "@/lib/visualizer/themes";
import {
  extractPlaylistId,
  extractVideoId,
  fetchVideoMetaById,
  getApiBaseUrl,
  getThumbnailForVideoId,
  isStaticHostingEnv,
  isValidYouTubeUrl,
  prewarmYouTubeStream,
  resolveYouTubeClientMeta,
} from "@/lib/youtube";
import { initFirebaseAnalytics } from "@/lib/firebase";
import ReactPlayer from "react-player/youtube";

const Player = (ReactPlayer as any).default
  ? (ReactPlayer as any).default
  : (ReactPlayer as any);

export function AuraApp() {
  const [engine] = useState(() => new AudioEngine());
  useEffect(() => {
    (window as any).__aura_engine = engine;
  }, [engine]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [permissionModalOpen, setPermissionModalOpen] = useState(false);
  const pendingUrlRef = useRef<{ url: string; linkMode: "auto" | "single" | "playlist" } | null>(null);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true
  );
  const [playlistDrawerOpen, setPlaylistDrawerOpen] = useState(false);
  const [playlistHintKey, setPlaylistHintKey] = useState(0);
  const splitContainerRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const playerRef = useRef<any>(null);
  const isTransitioningRef = useRef(false);
  const transitionTimerRef = useRef<number | null>(null);
  const busySafetyTimerRef = useRef<number | null>(null);
  const loadedPlaylistRef = useRef<string | null>(null);
  const lastSyncedVideoIdRef = useRef<string | null>(null);
  const lockedIframeUrlRef = useRef<{ key: string; url: string }>({ key: "", url: "" });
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

  const markTransitioning = useCallback((durationMs = 2800) => {
    isTransitioningRef.current = true;
    if (transitionTimerRef.current) {
      window.clearTimeout(transitionTimerRef.current);
    }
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
    (ms = 4000) => {
      if (busySafetyTimerRef.current) {
        window.clearTimeout(busySafetyTimerRef.current);
      }
      busySafetyTimerRef.current = window.setTimeout(() => {
        setBusy(false);
        busySafetyTimerRef.current = null;
      }, ms);
    },
    [setBusy]
  );

  // Track responsive breakpoint for split orientation
  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 1024);
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  /**
   * Synchronize YouTube IFrame volume with store volume.
   * AudioEngine master output is silenced (gain = 0) during YouTube mode,
   * so the YouTube IFrame is always the single audible source with zero double audio.
   */
  const syncIframeVolume = useCallback((currentVol: number) => {
    try {
      const internal = playerRef.current?.getInternalPlayer?.();
      if (!internal) return;
      if (currentVol <= 0.001) {
        internal.mute?.();
      } else {
        internal.unMute?.();
        internal.setVolume?.(Math.round(currentVol * 100));
      }
    } catch {
      // Ignore transient iframe state
    }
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
          setPlaying(false);
        }
      },
      onTabAudioChange: (active) => {
        setTabAudioActive(active);
        useAuraStore.getState().setRealAudioActive(active || Boolean(engine.ytStreamActive));
      },
      onStreamStateChange: (active) => {
        useAuraStore.getState().setRealAudioActive(active || Boolean(useAuraStore.getState().tabAudioActive));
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
    syncIframeVolume(volume);
  }, [engine, syncIframeVolume, volume]);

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

      engine.unlock();
      setBusy(true);
      setError(null);
      markTransitioning(4000);
      scheduleBusySafetyClear(5000);
      loadedPlaylistRef.current = null;
      lockedIframeUrlRef.current = { key: "", url: "" };
      setPlaylistDrawerOpen(false);
      engine.setYoutubeIframePlaying(false);

      const immediateVid = linkMode === "playlist" ? null : extractVideoId(url);
      const rawImmediateList = linkMode === "single" ? null : extractPlaylistId(url);
      const isRadioMixOnVideo = Boolean(
        immediateVid && rawImmediateList && rawImmediateList.startsWith("RD")
      );
      const immediateList =
        linkMode === "single" || (linkMode === "auto" && isRadioMixOnVideo)
          ? null
          : rawImmediateList;
      lastSyncedVideoIdRef.current = immediateVid;

      // Always clear any previous playlist queue before loading a new link
      useAuraStore.getState().setQueue([]);
      useAuraStore.getState().setQueueIndex(0);
      setCurrentTime(0);

      // Mount <Player> synchronously inside the user gesture for ALL YouTube links
      // so browser autoplay policy never blocks unmuted audio on Firebase Hosting or localhost.
      const isMusicLink = url.includes("music.youtube.com");
      const preferredMode = useAuraStore.getState().ytMode || (isMusicLink ? "music" : "video");
      const immediateUrl = immediateVid
        ? immediateList
          ? `https://www.youtube.com/watch?v=${immediateVid}&list=${immediateList}`
          : `https://www.youtube.com/watch?v=${immediateVid}`
        : immediateList
          ? `https://www.youtube.com/playlist?list=${immediateList}`
          : url.trim();
      const immediateThumb = immediateVid ? getThumbnailForVideoId(immediateVid) : null;

      setYtPlaylistId(immediateList);
      setYtState(preferredMode, immediateUrl);
      setFileMeta(
        immediateList && !immediateVid ? "Loading Playlist..." : "Loading Track...",
        0,
        immediateThumb,
        "YouTube"
      );
      setSource("youtube");
      setPlaying(true);
      setPanel("none");
      if (immediateVid) {
        engine.loadYoutube(`https://www.youtube.com/watch?v=${immediateVid}`);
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
          meta.thumbnail ||
          (meta.videoId ? getThumbnailForVideoId(meta.videoId) : immediateThumb);
        let artist = meta.artist;
        let loadedPlaylist = false;

        setYtPlaylistId(meta.playlistId);

        if (meta.playlistEntries && meta.playlistEntries.length > 0) {
          useAuraStore.getState().setQueue(meta.playlistEntries);
          useAuraStore.getState().setQueueIndex(0);
          targetUrl = meta.playlistEntries[0].url;
          title = meta.playlistEntries[0].title || title;
          thumbnail = meta.playlistEntries[0].thumbnail || thumbnail;
          artist = meta.playlistEntries[0].artist || artist;
          loadedPlaylist = true;
          for (let i = 1; i < Math.min(3, meta.playlistEntries.length); i++) {
            prewarmYouTubeStream(meta.playlistEntries[i].url);
          }
        } else if (
          meta.playlistId &&
          linkMode !== "single" &&
          !meta.playlistId.startsWith("RD") &&
          !isStaticHostingEnv()
        ) {
          try {
            const apiBase = getApiBaseUrl();
            const res = await fetch(
              `${apiBase}/api/youtube-meta?url=${encodeURIComponent(url)}`,
              { signal: AbortSignal.timeout(4000) }
            );
            const contentType = res.headers.get("content-type") || "";
            if (res.ok && contentType.includes("application/json")) {
              const info = await res.json();
              if (info.isPlaylist && Array.isArray(info.entries) && info.entries.length > 1) {
                useAuraStore.getState().setQueue(info.entries);
                useAuraStore.getState().setQueueIndex(0);
                targetUrl = info.entries[0].url;
                title = info.entries[0].title || title;
                thumbnail = info.entries[0].thumbnail || thumbnail;
                artist = info.entries[0].artist || artist;
                loadedPlaylist = true;
                for (let i = 1; i < Math.min(3, info.entries.length); i++) {
                  prewarmYouTubeStream(info.entries[i].url);
                }
              }
            }
          } catch {
            // Fall back to client playlist hydration via YouTube IFrame
          }
        }

        const resolvedVid = extractVideoId(targetUrl) || meta.videoId || immediateVid;
        if (resolvedVid) {
          lastSyncedVideoIdRef.current = resolvedVid;
          if (!thumbnail) {
            thumbnail = getThumbnailForVideoId(resolvedVid);
          }
        }

        if (!loadedPlaylist) {
          useAuraStore.getState().setQueue([
            {
              id: resolvedVid || targetUrl,
              url: resolvedVid
                ? `https://www.youtube.com/watch?v=${resolvedVid}`
                : targetUrl,
              title,
              thumbnail,
              artist,
              duration: 0,
            },
          ]);
          useAuraStore.getState().setQueueIndex(0);
        }

        // If single video was already mounted and playing, do not change the URL prop
        // to avoid triggering react-player's cueVideoById which pauses playback.
        const sameVideo = Boolean(resolvedVid && immediateVid && resolvedVid === immediateVid);
        const finalUrl = sameVideo ? immediateUrl : targetUrl;

        setYtState(preferredMode, finalUrl);
        const currentDur = useAuraStore.getState().duration;
        setFileMeta(title, currentDur > 0 ? currentDur : 0, thumbnail, artist);
        setSource("youtube");
        setPlaying(true);
        setPanel("none");
        if (meta.playlistId || loadedPlaylist) {
          setPlaylistDrawerOpen(false);
          setPlaylistHintKey((k) => k + 1);
        }

        if (!sameVideo) {
          engine.loadYoutube(finalUrl);
          engine.setVolume(useAuraStore.getState().volume);
          engine.play();
        }

        const internal = playerRef.current?.getInternalPlayer?.();
        if (internal) {
          try {
            syncIframeVolume(useAuraStore.getState().volume);
            const pState = internal.getPlayerState?.();
            if (pState === 1) {
              setBusy(false);
              engine.setYoutubeIframePlaying(true, Number(internal.getCurrentTime?.() || 0));
            } else {
              internal.playVideo?.();
            }
          } catch {}
        }
      } catch (err) {
        clearTransitioning();
        setBusy(false);
        setError(
          err instanceof Error
            ? err.message
            : "Could not load the YouTube track. Please check the link and try again."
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
      setSource,
      setYtPlaylistId,
      setYtState,
      syncIframeVolume,
    ]
  );

  const handleRequestYoutube = useCallback(
    (url: string, linkMode: "auto" | "single" | "playlist" = "auto") => {
      if (!isValidYouTubeUrl(url)) {
        setError(
          "Invalid link. Please paste a valid YouTube or YouTube Music URL (e.g. youtube.com/watch?v=… or youtu.be/…)."
        );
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
      // User cancelled tab audio or browser prompt failed; proceed to direct play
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

  const hydratePlaylistQueueMeta = useCallback((videoIds: string[]) => {
    let cursor = 0;
    const concurrency = 5;

    const worker = async () => {
      while (cursor < videoIds.length) {
        const idx = cursor++;
        const vid = videoIds[idx];
        if (!vid) continue;
        try {
          const m = await fetchVideoMetaById(vid);
          const latest = useAuraStore.getState().queue;
          if (!latest[idx] || latest[idx].id !== vid) return;
          if (
            latest[idx].title === m.title &&
            latest[idx].artist === m.artist &&
            latest[idx].thumbnail === m.thumbnail
          ) {
            continue;
          }
          const updated = [...latest];
          updated[idx] = {
            ...updated[idx],
            title: m.title,
            artist: m.artist,
            thumbnail: m.thumbnail || updated[idx].thumbnail,
          };
          useAuraStore.getState().setQueue(updated);
        } catch {
          // Ignore individual metadata fetch error
        }
      }
    };

    for (let w = 0; w < concurrency; w++) {
      void worker();
    }
  }, []);

  const syncFromYouTubeIframe = useCallback(() => {
    try {
      const internal = playerRef.current?.getInternalPlayer?.();
      if (!internal) return;

      const s = useAuraStore.getState();
      syncIframeVolume(s.volume);

      const pState = internal.getPlayerState?.();
      const curTime = Number(internal.getCurrentTime?.() || 0);
      if (s.playing && pState === 1) {
        if (s.busy) {
          setBusy(false);
        }
        engine.setYoutubeIframePlaying(true, curTime);
        if (curTime > 0 && Math.abs(s.currentTime - curTime) > 0.35) {
          setCurrentTime(curTime);
        }
      }

      const videoData = internal.getVideoData?.() as
        | { video_id?: string; title?: string; author?: string }
        | undefined;
      const dur = Number(internal.getDuration?.() || 0);

      // Ignore stale track metadata while the YouTube IFrame is still switching tracks
      if (
        isTransitioningRef.current &&
        lastSyncedVideoIdRef.current &&
        videoData?.video_id &&
        videoData.video_id !== lastSyncedVideoIdRef.current
      ) {
        return;
      }

      if (videoData?.video_id) {
        const videoChanged = videoData.video_id !== lastSyncedVideoIdRef.current;
        if (videoChanged) {
          lastSyncedVideoIdRef.current = videoData.video_id;
          engine.setYoutubeIframePlaying(pState === 1, curTime);
          void engine.loadYoutube(`https://www.youtube.com/watch?v=${videoData.video_id}`);
        }
        const nextTitle = videoData.title || s.fileName || "YouTube Track";
        const nextArtist = videoData.author || s.artist || "YouTube";
        const nextThumb =
          videoChanged || !s.thumbnail
            ? getThumbnailForVideoId(videoData.video_id)
            : s.thumbnail;
        const bestDur = dur > 0 ? dur : videoChanged ? 0 : s.duration;
        setFileMeta(nextTitle, bestDur, nextThumb, nextArtist);
      }

      const state = useAuraStore.getState();
      const activeListId =
        state.ytPlaylistId || extractPlaylistId(state.ytUrl || "");
      const playlistIds = internal.getPlaylist?.() as string[] | null | undefined;
      if (activeListId && Array.isArray(playlistIds) && playlistIds.length > 1) {
        const currentQueue = state.queue;
        const currentPlaylistIdx = Math.max(0, Number(internal.getPlaylistIndex?.() ?? 0));
        if (
          !isTransitioningRef.current &&
          state.queueIndex !== currentPlaylistIdx &&
          (!videoData?.video_id || playlistIds[currentPlaylistIdx] === videoData.video_id)
        ) {
          setQueueIndex(currentPlaylistIdx);
          const nextVid = playlistIds[currentPlaylistIdx + 1];
          if (nextVid) {
            prewarmYouTubeStream(`https://www.youtube.com/watch?v=${nextVid}`);
          }
        }

        if (currentQueue.length !== playlistIds.length) {
          setPlaylistHintKey((k) => (k === 0 ? 1 : k));
          for (let i = 0; i < Math.min(3, playlistIds.length); i++) {
            if (playlistIds[i]) {
              prewarmYouTubeStream(`https://www.youtube.com/watch?v=${playlistIds[i]}`);
            }
          }
          const existingById = new Map(currentQueue.map((item) => [item.id, item]));
          const initialItems: PlaylistItem[] = playlistIds.map((vid, idx) => {
            const existing = existingById.get(vid);
            return {
              id: vid,
              url: `https://www.youtube.com/watch?v=${vid}`,
              title:
                idx === currentPlaylistIdx && videoData?.title
                  ? videoData.title
                  : existing?.title && !existing.title.startsWith("Track ")
                    ? existing.title
                    : `Track ${idx + 1}`,
              thumbnail: existing?.thumbnail || getThumbnailForVideoId(vid, false),
              artist:
                idx === currentPlaylistIdx && videoData?.author
                  ? videoData.author
                  : existing?.artist && existing.artist !== "YouTube Playlist"
                    ? existing.artist
                    : "YouTube Playlist",
              duration: idx === currentPlaylistIdx && dur > 0 ? dur : existing?.duration || 0,
            };
          });
          state.setQueue(initialItems);
          hydratePlaylistQueueMeta(playlistIds);
        } else if (
          videoData?.title &&
          currentQueue[currentPlaylistIdx] &&
          (currentQueue[currentPlaylistIdx].title.startsWith("Track ") ||
            currentQueue[currentPlaylistIdx].title === "YouTube Audio")
        ) {
          const updated = [...currentQueue];
          updated[currentPlaylistIdx] = {
            ...updated[currentPlaylistIdx],
            title: videoData.title,
            artist: videoData.author || updated[currentPlaylistIdx].artist,
            duration: dur > 0 ? dur : updated[currentPlaylistIdx].duration,
          };
          state.setQueue(updated);
        }
      }
    } catch {
      // Ignore iframe inspection error
    }
  }, [
    engine,
    hydratePlaylistQueueMeta,
    setBusy,
    setCurrentTime,
    setFileMeta,
    setQueueIndex,
    syncIframeVolume,
  ]);

  const toggleYtMode = useCallback(() => {
    if (!ytUrl) return;
    const newMode = ytMode === "music" ? "video" : "music";
    setYtState(newMode, ytUrl);
    syncIframeVolume(useAuraStore.getState().volume);
  }, [ytUrl, ytMode, setYtState, syncIframeVolume]);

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
    clearTransitioning();
    loadedPlaylistRef.current = null;
    lastSyncedVideoIdRef.current = null;
    lockedIframeUrlRef.current = { key: "", url: "" };
    engine.stopToIdle();
    resetPlayback();
    setSource("idle");
  }, [clearTransitioning, engine, resetPlayback, setSource]);

  const onUpload = useCallback(() => {
    fileRef.current?.click();
  }, []);

  const playQueueTrack = useCallback(
    async (idx: number) => {
      engine.unlock();
      const state = useAuraStore.getState();
      const item = state.queue[idx];
      if (!item) return;

      const nextItem = state.queue[idx + 1];
      if (nextItem) {
        prewarmYouTubeStream(nextItem.url);
      }

      const vid =
        extractVideoId(item.url) || (item.id && item.id.length === 11 ? item.id : null);
      if (vid) {
        lastSyncedVideoIdRef.current = vid;
      }

      markTransitioning(2800);
      setBusy(true);
      scheduleBusySafetyClear(3500);
      setError(null);
      setQueueIndex(idx);
      setCurrentTime(0);
      setFileMeta(item.title, item.duration || 0, item.thumbnail, item.artist);
      setSource("youtube");
      setPlaying(true);
      engine.setYoutubeIframePlaying(false);
      engine.loadYoutube(item.url);
      engine.setVolume(state.volume);
      engine.play();

      const internal = playerRef.current?.getInternalPlayer?.();
      if (internal) {
        try {
          syncIframeVolume(state.volume);
          const currentPlaylist = internal.getPlaylist?.();
          if (
            Array.isArray(currentPlaylist) &&
            currentPlaylist.length > idx &&
            typeof internal.playVideoAt === "function"
          ) {
            internal.playVideoAt(idx);
          } else if (vid && typeof internal.loadVideoById === "function") {
            try {
              internal.loadVideoById({ videoId: vid, index: idx });
            } catch {
              internal.loadVideoById(vid);
            }
          } else {
            const currentMode = state.ytMode || "music";
            setYtState(currentMode, item.url);
          }
        } catch {
          if (vid && typeof internal.loadVideoById === "function") {
            try {
              internal.loadVideoById(vid);
            } catch {}
          }
        }
      } else {
        const currentMode = state.ytMode || "music";
        setYtState(currentMode, item.url);
      }

      const curInternal = playerRef.current?.getInternalPlayer?.();
      if (curInternal) {
        try {
          const pState = curInternal.getPlayerState?.();
          if (pState === 1) {
            setBusy(false);
            engine.setYoutubeIframePlaying(true, Number(curInternal.getCurrentTime?.() || 0));
          } else if (pState === 2 || pState === 5) {
            curInternal.playVideo?.();
          }
        } catch {}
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
      setPlaying,
      setQueueIndex,
      setSource,
      setYtState,
      syncIframeVolume,
    ]
  );

  const activePlaylistId = ytPlaylistId || (ytUrl ? extractPlaylistId(ytUrl) : null);
  const activeVideoId = ytUrl ? extractVideoId(ytUrl) : null;
  const isPlaylistMode = Boolean(activePlaylistId || queue.length > 1);

  // Poll YouTube player while in YouTube mode to keep playback state, track index & metadata synced
  useEffect(() => {
    if (source !== "youtube") return;
    const interval = setInterval(() => {
      syncFromYouTubeIframe();
    }, 600);
    return () => clearInterval(interval);
  }, [source, syncFromYouTubeIframe]);

  const onNext = useCallback(() => {
    const state = useAuraStore.getState();
    if (state.queue.length > 1) {
      const nextIdx = (state.queueIndex + 1) % state.queue.length;
      void playQueueTrack(nextIdx);
      return;
    }
    const internal = playerRef.current?.getInternalPlayer?.();
    const playlist = internal?.getPlaylist?.();
    if (Array.isArray(playlist) && playlist.length > 1) {
      try {
        markTransitioning(2500);
        internal.nextVideo?.();
        setPlaying(true);
        return;
      } catch {}
    }
    if (source === "youtube" || source === "file") {
      playerRef.current?.seekTo?.(0, "fraction");
      engine.seek(0);
      setCurrentTime(0);
    }
  }, [playQueueTrack, source, engine, markTransitioning, setPlaying, setCurrentTime]);

  const onPrev = useCallback(() => {
    const state = useAuraStore.getState();
    if (state.queue.length > 1) {
      const prevIdx = (state.queueIndex - 1 + state.queue.length) % state.queue.length;
      void playQueueTrack(prevIdx);
      return;
    }
    const internal = playerRef.current?.getInternalPlayer?.();
    const playlist = internal?.getPlaylist?.();
    if (Array.isArray(playlist) && playlist.length > 1) {
      try {
        markTransitioning(2500);
        internal.previousVideo?.();
        setPlaying(true);
        return;
      } catch {}
    }
    if (source === "youtube" || source === "file") {
      playerRef.current?.seekTo?.(0, "fraction");
      engine.seek(0);
      setCurrentTime(0);
    }
  }, [playQueueTrack, source, engine, markTransitioning, setPlaying, setCurrentTime]);

  useEffect(() => {
    const handlePlayNext = () => {
      onNext();
    };
    window.addEventListener("play-next-track", handlePlayNext);
    return () => window.removeEventListener("play-next-track", handlePlayNext);
  }, [onNext]);

  const onPlayPause = useCallback(() => {
    if (source === "idle") return;
    engine.unlock();

    const internal = playerRef.current?.getInternalPlayer?.();
    if (playing) {
      clearTransitioning();
      engine.setYoutubeIframePlaying(false);
      engine.pause();
      try {
        internal?.pauseVideo?.();
      } catch {}
      setPlaying(false);
    } else {
      markTransitioning(1500);
      engine.play();
      if (internal) {
        try {
          syncIframeVolume(useAuraStore.getState().volume);
          internal.playVideo?.();
        } catch {}
      }
      setPlaying(true);
    }
  }, [clearTransitioning, engine, markTransitioning, playing, setPlaying, source, syncIframeVolume]);

  const onSeek = useCallback(
    (ratio: number) => {
      const clamped = Math.max(0, Math.min(1, ratio));
      if (source === "youtube") {
        if (playerRef.current) {
          playerRef.current.seekTo(clamped, "fraction");
        }
        engine.seek(clamped);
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

  // Do NOT include &list= in rawIframeUrl when activeVideoId is present,
  // because react-player's getID(url) returns null if url contains list=,
  // which prevents YT.Player from receiving a valid videoId on init!
  // When only activePlaylistId is present, use fallback seed video so react-player never receives videoId: null.
  // The actual playlist is loaded via playerVars and loadPlaylist on onReady.
  const fallbackSeedVid = "dQw4w9WgXcQ";
  const rawIframeUrl = activeVideoId
    ? `https://www.youtube.com/watch?v=${activeVideoId}`
    : activePlaylistId
      ? `https://www.youtube.com/watch?v=${fallbackSeedVid}`
      : ytUrl || "";

  const playerInstanceKey = activePlaylistId
    ? `playlist-${activePlaylistId}`
    : isPlaylistMode
      ? "playlist-queue"
      : `video-${activeVideoId || "single"}`;

  if (
    lockedIframeUrlRef.current.key !== playerInstanceKey ||
    !lockedIframeUrlRef.current.url
  ) {
    lockedIframeUrlRef.current = { key: playerInstanceKey, url: rawIframeUrl };
  }
  const cleanIframeUrl = lockedIframeUrlRef.current.url;

  const isRealAudioSignal =
    source === "file" ||
    source === "mic" ||
    source === "demo" ||
    tabAudioActive ||
    realAudioActive ||
    Boolean(engine.ytStreamActive);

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
          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-black/40 px-3.5 py-1 backdrop-blur-md">
            <span
              className={cn(
                "size-2 rounded-full",
                !playing
                  ? "bg-white/40"
                  : isRealAudioSignal
                    ? "bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.8)]"
                    : "bg-amber-400 animate-pulse shadow-[0_0_8px_rgba(251,191,36,0.8)]"
              )}
            />
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-fg/90">
              {!playing
                ? "Standby"
                : isRealAudioSignal
                  ? "Real Audio FFT (100% Synced)"
                  : "Synthetic Beat (Click HD Sync for Real Audio)"}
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
            "absolute inset-x-4 sm:inset-x-8 z-30 flex flex-col items-center justify-center gap-3 rounded-3xl bg-black/55 px-4 py-3.5 shadow-[0_12px_50px_rgba(0,0,0,0.75)] backdrop-blur-2xl border border-white/10 transition-all duration-300",
            isPlaylistMode
              ? playlistDrawerOpen
                ? "bottom-[calc(48%+0.75rem)]"
                : "bottom-[4.75rem]"
              : "bottom-6"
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
            onYoutube={handleRequestYoutube}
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
                    key={playerInstanceKey}
                    ref={playerRef}
                    url={cleanIframeUrl}
                    playing={playing}
                    muted={volume <= 0.001}
                    volume={volume}
                    progressInterval={200}
                    width="100%"
                    height="100%"
                    controls={ytMode === "video"}
                    playsinline
                    config={{
                      youtube: {
                        playerVars: {
                          autoplay: 1,
                          controls: ytMode === "video" ? 1 : 0,
                          mute: volume <= 0.001 ? 1 : 0,
                          cc_load_policy: 0,
                          hl: "en",
                          iv_load_policy: 3,
                          rel: 0,
                          modestbranding: 1,
                          disablekb: ytMode === "video" ? 0 : 1,
                          ...(activePlaylistId && !activePlaylistId.startsWith("RD")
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
                      const internal = playerRef.current?.getInternalPlayer?.();
                      if (internal) {
                        syncIframeVolume(useAuraStore.getState().volume);
                        if (
                          activePlaylistId &&
                          !activePlaylistId.startsWith("RD") &&
                          loadedPlaylistRef.current !== activePlaylistId
                        ) {
                          loadedPlaylistRef.current = activePlaylistId;
                          try {
                            const cur = internal.getPlaylist?.();
                            if (!Array.isArray(cur) || cur.length <= 1) {
                              markTransitioning(2800);
                              internal.loadPlaylist?.({
                                list: activePlaylistId,
                                listType: "playlist",
                                index: Math.max(0, useAuraStore.getState().queueIndex),
                              });
                            } else if (useAuraStore.getState().playing) {
                              internal.playVideo?.();
                            }
                          } catch {}
                        } else if (useAuraStore.getState().playing) {
                          try {
                            internal.playVideo?.();
                          } catch {}
                        }
                      }
                      setBusy(false);
                      syncFromYouTubeIframe();
                    }}
                    onStart={() => {
                      consecutiveErrorsRef.current = 0;
                      syncIframeVolume(useAuraStore.getState().volume);
                      syncFromYouTubeIframe();
                    }}
                    onPlay={() => {
                      consecutiveErrorsRef.current = 0;
                      setBusy(false);
                      setPlaying(true);
                      const curTime = Number(playerRef.current?.getCurrentTime?.() || 0);
                      engine.setYoutubeIframePlaying(true, curTime);
                      syncIframeVolume(useAuraStore.getState().volume);
                      syncFromYouTubeIframe();
                    }}
                    onPause={() => {
                      if (isTransitioningRef.current || useAuraStore.getState().busy) {
                        return;
                      }
                      const internal = playerRef.current?.getInternalPlayer?.();
                      const pState = internal?.getPlayerState?.();
                      if (pState === -1 || pState === 3 || pState === 5) {
                        return;
                      }
                      engine.setYoutubeIframePlaying(false);
                      setPlaying(false);
                      engine.pause();
                    }}
                    onBuffer={() => {
                      const internal = playerRef.current?.getInternalPlayer?.();
                      if (internal?.getPlayerState?.() !== 1) {
                        engine.setYoutubeIframePlaying(false);
                      }
                    }}
                    onBufferEnd={() => {
                      setBusy(false);
                      const internal = playerRef.current?.getInternalPlayer?.();
                      if (internal?.getPlayerState?.() === 1) {
                        consecutiveErrorsRef.current = 0;
                        engine.setYoutubeIframePlaying(
                          true,
                          Number(playerRef.current?.getCurrentTime?.() || 0)
                        );
                      }
                    }}
                    onProgress={(p: { playedSeconds: number }) => {
                      setCurrentTime(p.playedSeconds);
                      const s = useAuraStore.getState();
                      const internal = playerRef.current?.getInternalPlayer?.();
                      const pState = internal?.getPlayerState?.();
                      if (s.playing && (pState === 1 || p.playedSeconds > 0)) {
                        engine.setYoutubeIframePlaying(true, p.playedSeconds);
                      }
                      engine.syncYoutubeClock(p.playedSeconds, s.playing);
                      if (s.duration === 0) {
                        const dur = Number(internal?.getDuration?.() || 0);
                        if (dur > 0) {
                          setFileMeta(s.fileName, dur, s.thumbnail, s.artist);
                        }
                      }
                    }}
                    onDuration={(d: number) => {
                      const s = useAuraStore.getState();
                      if (d > 0 && Math.abs(s.duration - d) > 0.5) {
                        setFileMeta(s.fileName, d, s.thumbnail, s.artist);
                      }
                    }}
                    onError={(err: any) => {
                      console.warn("[Aura] YouTube player error:", err);
                      clearTransitioning();
                      setBusy(false);
                      const s = useAuraStore.getState();
                      const hasQueue = s.queue.length > 1 || Boolean(s.ytPlaylistId);

                      consecutiveErrorsRef.current += 1;

                      if (err === 150 || err === 101 || err === 100 || err === 2) {
                        if (hasQueue && consecutiveErrorsRef.current <= Math.min(8, s.queue.length)) {
                          const badTitle = s.queue[s.queueIndex]?.title || "Current song";
                          setError(
                            `"${badTitle}" has embedding restricted by YouTube. Auto-skipping to next song...`
                          );
                          setTimeout(() => {
                            setError(null);
                            onNext();
                          }, 1200);
                          return;
                        }
                        if (hasQueue) {
                          setError("Multiple tracks in this playlist have embedding disabled by YouTube.");
                          setPlaying(false);
                          return;
                        }
                        setError(
                          "This track has embedding disabled by its YouTube owner. Please try another song or search for an alternate upload."
                        );
                        setPlaying(false);
                        return;
                      }

                      if (hasQueue && consecutiveErrorsRef.current <= Math.min(8, s.queue.length)) {
                        setError("Playback error on this track. Skipping to next song...");
                        setTimeout(() => {
                          setError(null);
                          onNext();
                        }, 1200);
                        return;
                      }

                      setError("Could not play this video. Please try another link.");
                      setPlaying(false);
                    }}
                    onEnded={() => {
                      const state = useAuraStore.getState();
                      if (state.queue.length > 1) {
                        window.dispatchEvent(new CustomEvent("play-next-track"));
                      } else {
                        const internal = playerRef.current?.getInternalPlayer?.();
                        const playlist = internal?.getPlaylist?.();
                        if (Array.isArray(playlist) && playlist.length > 1) {
                          syncFromYouTubeIframe();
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
                hintTrigger={playlistHintKey}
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
