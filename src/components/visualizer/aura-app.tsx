import { useCallback, useEffect, useRef, useState } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AudioEngine } from "@/lib/visualizer/audio-engine";
import { useAuraStore } from "@/lib/visualizer/store";
import type { VizMode } from "@/lib/visualizer/types";
import { CanvasView } from "./canvas-view";
import { PlayerPanel } from "./player-panel";
import { SearchModal } from "./search-modal";
import { StartOverlay } from "./start-overlay";
import { PlaylistPanel } from "./playlist-panel";
import { cn } from "@/lib/utils";
import { THEMES } from "@/lib/visualizer/themes";
import ReactPlayer from "react-player/youtube";

// Use the YouTube specific player to avoid Vite dynamic import issues
const Player = (ReactPlayer as any).default ? (ReactPlayer as any).default : (ReactPlayer as any);

const MODES: VizMode[] = ["spectrum", "ribbon"];

export function AuraApp() {
  const [engine] = useState(() => new AudioEngine());
  const [searchOpen, setSearchOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const playerRef = useRef<any>(null);

  const source = useAuraStore((s) => s.source);
  const playing = useAuraStore((s) => s.playing);
  const volume = useAuraStore((s) => s.volume);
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
  const queue = useAuraStore((s) => s.queue);
  const queueIndex = useAuraStore((s) => s.queueIndex);
  const setQueueIndex = useAuraStore((s) => s.setQueueIndex);
  const resetPlayback = useAuraStore((s) => s.resetPlayback);

  useEffect(() => {
    engine.setHandlers({
      onMeta: (duration) => {
        const s = useAuraStore.getState();
        setFileMeta(s.fileName, duration);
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
    });
    return () => engine.destroy();
  }, [engine, setCurrentTime, setFileMeta, setPlaying]);


  useEffect(() => {
    engine.setVolume(volume);
  }, [engine, volume]);

  useEffect(() => {
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, [setFullscreen]);

  const startMic = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      await engine.startMic();
      resetPlayback();
      setSource("mic");
      setPlaying(true);
      setPanel("none");
    } catch (err) {
      const message =
        err instanceof DOMException && err.name === "NotAllowedError"
          ? "Microphone access was blocked. Open a track or play the demo pulse instead."
          : err instanceof Error
            ? err.message
            : "Could not open the microphone.";
      setError(message);
    } finally {
      setBusy(false);
    }
  }, [engine, resetPlayback, setBusy, setError, setPanel, setPlaying, setSource]);

  const startDemo = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      await engine.startDemo();
      engine.setVolume(useAuraStore.getState().volume);
      setFileMeta("Demo pulse", 0);
      setSource("demo");
      setPlaying(true);
      setPanel("none");
      
      // Clear queue so we enter Single mode
      useAuraStore.getState().setQueue([{
        id: "demo", url: "demo", title: "Demo pulse", thumbnail: null, artist: "Synthesizer", duration: 0
      }]);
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
        setFileMeta(title, engine.audioElement?.duration || 0);
        setSource("file");
        void engine.play();
        setPlaying(true);
        setPanel("none");
        
        // Clear queue so we enter Single mode
        useAuraStore.getState().setQueue([{
          id: "file", url: "file", title, thumbnail: null, artist: "Local File", duration: 0
        }]);
        useAuraStore.getState().setQueueIndex(0);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "That file could not be read. Try an MP3, WAV, or M4A.",
        );
      } finally {
        setBusy(false);
      }
    },
    [engine, setBusy, setError, setFileMeta, setPanel, setPlaying, setSource],
  );

  const loadYoutube = useCallback(
    async (url: string) => {
      // ── Validate URL before anything else ─────────────────────────────────
      const isValidYouTubeUrl = (u: string) => {
        try {
          const parsed = new URL(u.trim());
          const host = parsed.hostname.replace(/^www\./, "");
          return (
            host === "youtube.com" ||
            host === "music.youtube.com" ||
            host === "youtu.be" ||
            host === "m.youtube.com"
          );
        } catch {
          return false;
        }
      };
      if (!isValidYouTubeUrl(url)) {
        setError(
          "Invalid link. Please paste a valid YouTube or YouTube Music URL (e.g. youtube.com/watch?v=… or youtu.be/…).",
        );
        return;
      }
      // ──────────────────────────────────────────────────────────────────────
      setBusy(true);
      setError(null);
      try {
        let targetUrl = url;
        
        const res = await fetch(`/api/youtube-meta?url=${encodeURIComponent(url)}`);
        let title = "YouTube Track";
        let thumbnail = null;
        let artist = null;
        
        if (res.ok) {
          const info = await res.json();
          if (info.isPlaylist && info.entries?.length > 0) {
            useAuraStore.getState().setQueue(info.entries);
            useAuraStore.getState().setQueueIndex(0);
            
            targetUrl = info.entries[0].url;
            if (info.entries[0].title) title = info.entries[0].title;
            thumbnail = info.entries[0].thumbnail || info.thumbnail;
            artist = info.entries[0].artist || info.artist;
          } else {
            if (info.title) title = info.title;
            if (info.thumbnail) thumbnail = info.thumbnail;
            if (info.artist) artist = info.artist;
            
            // If it's a single track, clear any existing playlist queue so we don't mistakenly show the playlist
            useAuraStore.getState().setQueue([{
              id: targetUrl,
              url: targetUrl,
              title,
              thumbnail,
              artist: artist || "Unknown",
              duration: 0
            }]);
            useAuraStore.getState().setQueueIndex(0);
          }
        } else {
          const errText = await res.text();
          throw new Error(`Failed to load video info: ${errText || res.statusText}`);
        }

        // Always load into AudioEngine to drive visualizer
        await engine.loadYoutube(targetUrl);

        // Default to Audio Mode (music) for all YouTube links
        engine.setVolume(useAuraStore.getState().volume);
        setYtState("music", targetUrl);
        
        setFileMeta(title, engine.audioElement?.duration || 0, thumbnail, artist);
        setSource("youtube");
        void engine.play();
        setPlaying(true);
        setPanel("none");
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not load the YouTube track. Please check the link and try again.",
        );
      } finally {
        setBusy(false);
      }
    },
    [engine, setBusy, setError, setFileMeta, setPanel, setPlaying, setSource, setYtState],
  );

  const toggleYtMode = useCallback(async () => {
    if (!ytUrl) return;
    const newMode = ytMode === "music" ? "video" : "music";
    setBusy(true);
    setError(null);
    try {
      if (newMode === "music") {
        engine.setVolume(useAuraStore.getState().volume);
        setYtState("music", ytUrl);
        void engine.play();
        setPlaying(true);
      } else {
        engine.setVolume(0);
        setYtState("video", ytUrl);
        // We let the ReactPlayer handle playback state for video, but we MUST
        // also play the background engine silently so the visualizer gets data.
        void engine.play();
        setPlaying(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not toggle mode.");
    } finally {
      setBusy(false);
    }
  }, [ytUrl, ytMode, engine, setYtState, setPlaying, setBusy, setError]);

  const onUpload = useCallback(() => {
    fileRef.current?.click();
  }, []);

  const playQueueTrack = useCallback(async (idx: number) => {
    const state = useAuraStore.getState();
    const item = state.queue[idx];
    if (!item) return;

    setBusy(true);
    setError(null);
    try {
      setQueueIndex(idx);
      await engine.loadYoutube(item.url);
      
      const currentMode = state.ytMode || "music";
      
      if (currentMode === "music") {
        engine.setVolume(state.volume);
        setYtState("music", item.url);
        void engine.play();
      } else {
        engine.setVolume(0);
        setYtState("video", item.url);
        void engine.play();
      }
      
      setFileMeta(item.title, engine.audioElement?.duration || 0, item.thumbnail, item.artist);
      setSource("youtube");
      setPlaying(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setPlaying(false);
    } finally {
      setBusy(false);
    }
  }, [engine, setBusy, setError, setFileMeta, setPlaying, setSource, setYtState, setQueueIndex]);

  const onNext = useCallback(() => {
    if (queue.length > 0) {
      const nextIdx = (queueIndex + 1) % queue.length;
      void playQueueTrack(nextIdx);
    }
  }, [queue, queueIndex, playQueueTrack]);

  const onPrev = useCallback(() => {
    if (queue.length > 0) {
      const prevIdx = (queueIndex - 1 + queue.length) % queue.length;
      void playQueueTrack(prevIdx);
    }
  }, [queue, queueIndex, playQueueTrack]);

  useEffect(() => {
    const handlePlayNext = () => {
      onNext();
    };
    window.addEventListener("play-next-track", handlePlayNext);
    return () => window.removeEventListener("play-next-track", handlePlayNext);
  }, [onNext]);

  const onPlayPause = useCallback(() => {
    if (source === "idle") return;
    
    if (playing) {
       engine.pause();
    } else {
       void engine.play();
    }
    setPlaying(!playing);
  }, [engine, playing, setPlaying, source]);

  const onSeek = useCallback(
    (ratio: number) => {
      if (source === "youtube" && ytMode === "video" && playerRef.current) {
        playerRef.current.seekTo(ratio, 'fraction');
        engine.seek(ratio);
        return;
      }
      engine.seek(ratio);
    },
    [engine, source, ytMode]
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
      } else if (e.key >= "1" && e.key <= "4") {
        setMode(MODES[Number(e.key) - 1] ?? "halo");
      } else if (e.key === "Escape") {
        setPanel("none");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onFullscreen, onPlayPause, setMode, setPanel, source, startDemo, startMic]);

  const isPlaylistMode = queue.length > 1;

  const renderVisualizerNode = (isFooter: boolean) => (
    <div className={cn(
      "relative flex size-full flex-col items-center justify-center overflow-hidden transition-all",
      isFooter
        ? "" // No mask, full visibility for footer
        : "bg-bg-elevated/5"
    )}>
      {/* Premium Header - only show if not footer */}
      {!isFooter && (
        <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-center pt-8 opacity-60">
          <div className="flex flex-col items-center">
            <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-muted">AURA</p>
            <p className="mt-1 text-xs font-medium text-fg">Live Audio Analysis</p>
          </div>
        </div>
      )}

      {/* The Canvas */}
      <div className="absolute inset-0 z-10 flex items-center justify-center overflow-hidden">
        <div className="relative size-full z-20">
          <CanvasView engine={engine} />
        </div>
      </div>
      
      <div className="pointer-events-none absolute inset-0 z-20 viz-vignette" />
      
      {/* Decorative glows (only for visualizer) */}
      {ytMode !== "video" && (
        <>
          <div className="pointer-events-none absolute -left-1/4 -top-1/4 z-0 size-1/2 rounded-full bg-accent/20 blur-[120px]" />
          <div className="pointer-events-none absolute -bottom-1/4 -right-1/4 z-0 size-1/2 rounded-full bg-accent/20 blur-[120px]" />
        </>
      )}
      
      {/* Controls Bar at bottom of Visualizer */}
      {!isFooter && (
        <div className={cn(
          "absolute inset-x-8 z-30 flex flex-col items-center justify-center gap-4 rounded-2xl bg-black/40 py-4 shadow-2xl backdrop-blur-xl border border-white/5 transition-all",
          isPlaylistMode ? "bottom-[5.5rem]" : "bottom-8"
        )}>
        <div role="tablist" aria-label="Visualization mode" className="flex items-center gap-2">
          {MODES.map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={cn(
                "rounded-full px-4 py-1.5 text-xs font-semibold tracking-wide capitalize transition-all",
                mode === m
                  ? "bg-white/20 text-white shadow-inner"
                  : "text-white/50 hover:bg-white/10 hover:text-white",
              )}
            >
              {m}
            </button>
          ))}
        </div>
        
        <div className="flex items-center gap-3" aria-label="Color theme">
          {THEMES.map((theme) => (
            <button
              key={theme.id}
              onClick={() => setThemeId(theme.id)}
              aria-label={theme.name}
              aria-pressed={themeId === theme.id}
              className={cn(
                "size-6 rounded-full border border-white/20 shadow-lg transition-transform hover:scale-110",
                themeId === theme.id ? "scale-110 ring-2 ring-white/60 ring-offset-2 ring-offset-transparent" : "scale-100",
              )}
              style={{
                background: `linear-gradient(135deg, rgb(${theme.bg.join()}), rgb(${theme.high.join()}))`,
              }}
            />
          ))}
        </div>
        </div>
      )}
    </div>
  );

  return (
    <TooltipProvider>
      {source === "idle" ? (
        <div className="relative flex h-dvh w-full items-center justify-center overflow-hidden bg-bg text-fg">
          {/* Visualizer as subtle background */}
          <div className="absolute inset-0 opacity-20">
             <CanvasView engine={engine} />
          </div>
          <div className="pointer-events-none absolute inset-0 viz-vignette" />
          <StartOverlay onMic={startMic} onUpload={onUpload} onDemo={startDemo} onYoutube={loadYoutube} />
        </div>
      ) : (
        <div className="relative flex h-dvh w-full flex-col bg-bg text-fg lg:grid overflow-hidden lg:grid-cols-2">
          {/* Left Side: Player Panel */}
          <div className="relative z-10 flex h-full min-h-0 min-w-0 flex-col animate-in fade-in slide-in-from-bottom-4 duration-700">
            <PlayerPanel 
              engine={engine} 
              onPlayPause={onPlayPause} 
              onSeek={onSeek} 
              onSearch={() => setSearchOpen(true)}
              onNext={onNext} 
              onPrev={onPrev}
              onToggleYtMode={toggleYtMode}
              renderPlayer={() => (
                 <div className="relative size-full overflow-hidden rounded-2xl">
                   <Player
                     ref={playerRef}
                     url={ytUrl || ""}
                     playing={playing}
                     volume={volume}
                     width="100%"
                     height="100%"
                     controls={false}
                     config={{
                       youtube: {
                         playerVars: {
                           cc_load_policy: 0,
                           cc_lang_pref: 'zz', // Force an invalid language to hide captions
                           hl: 'en',
                           iv_load_policy: 3,
                           rel: 0,
                           disablekb: 1, // Disable keyboard controls (like 'c' to turn on captions)
                         }
                       }
                     }}
                     style={{ position: 'absolute', top: 0, left: 0 }}
                     onProgress={(p: any) => {
                      setCurrentTime(p.playedSeconds);
                      // Sync engine to video if drift is > 0.5s
                      if (engine.audioElement) {
                        const diff = Math.abs(engine.audioElement.currentTime - p.playedSeconds);
                        if (diff > 0.5 && engine.audioElement.duration > 0) {
                           engine.seek(p.playedSeconds / engine.audioElement.duration);
                        }
                      }
                   }}
                   onDuration={(d: any) => setFileMeta(useAuraStore.getState().fileName, d, useAuraStore.getState().thumbnail, useAuraStore.getState().artist)}
                     onEnded={() => {
                        const state = useAuraStore.getState();
                        if (state.queue.length > 1) {
                           window.dispatchEvent(new CustomEvent("play-next-track"));
                        } else {
                           setPlaying(false);
                        }
                     }}
                   />
                 </div>
              )}
            />
          </div>

          {/* Right Side: Visualizer + Playlist Overlay */}
          <div className="relative flex h-[40vh] w-full min-w-0 flex-col items-center justify-center lg:h-full animate-in fade-in duration-1000 overflow-hidden">
            {/* Background Grid Pattern */}
            <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:40px_40px] [mask-image:radial-gradient(ellipse_80%_80%_at_50%_50%,#000_20%,transparent_100%)]" />
            
            {/* The Visualizer */}
            {renderVisualizerNode(false)}

            {/* Playlist Drawer Overlay */}
            {isPlaylistMode && (
              <PlaylistPanel 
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
      />

      <input
        ref={fileRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac"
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
  useEffect(() => setReady(true), []);
  if (!ready) {
    return (
      <main className="flex h-dvh flex-col items-center justify-center bg-bg px-6 text-center text-fg">
        <p className="font-mono text-xs tracking-widest text-muted uppercase">
          Visualizer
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
