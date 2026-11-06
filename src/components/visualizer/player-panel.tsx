import { type ReactNode } from "react";
import {
  AudioLines,
  FastForward,
  Home,
  ListMusic,
  Maximize2,
  Mic,
  Minimize2,
  Pause,
  Play,
  Radio,
  Rewind,
  Search,
  Upload,
  Volume2,
  VolumeX,
  Waves,
} from "lucide-react";
import { Slider } from "@/components/ui/slider";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn, formatTime } from "@/lib/utils";
import { useAuraStore } from "@/lib/visualizer/store";
import type { AudioEngine } from "@/lib/visualizer/audio-engine";
import { themeById } from "@/lib/visualizer/themes";
import { extractVideoId, getThumbnailForVideoId } from "@/lib/youtube";
import { VideoView } from "./video-view";

function fallbackYouTubeThumbnail(target: HTMLImageElement) {
  if (target.src.includes("maxresdefault")) {
    target.src = target.src.replace("maxresdefault", "hqdefault");
  } else if (target.src.includes("hqdefault")) {
    target.src = target.src.replace("hqdefault", "mqdefault");
  } else if (target.src.includes("mqdefault")) {
    target.src = target.src.replace("mqdefault", "0");
  }
}

export function PlayerPanel({
  engine,
  onPlayPause,
  onSeek,
  onNext,
  onPrev,
  onSearch,
  onUpload,
  onMic,
  onDemo,
  onFullscreen,
  onToggleYtMode,
  onToggleTabAudio,
  onResetHome,
  isPlaylistMode,
  onTogglePlaylist,
  renderPlayer,
}: {
  engine: AudioEngine;
  onPlayPause: () => void;
  onSeek: (ratio: number) => void;
  onNext: () => void;
  onPrev: () => void;
  onSearch: () => void;
  onUpload: () => void;
  onMic: () => void;
  onDemo: () => void;
  onFullscreen: () => void;
  onToggleYtMode?: () => void;
  onToggleTabAudio?: () => void;
  onResetHome?: () => void;
  isPlaylistMode?: boolean;
  onTogglePlaylist?: () => void;
  renderPlayer?: () => ReactNode;
}) {
  const source = useAuraStore((s) => s.source);
  const playing = useAuraStore((s) => s.playing);
  const volume = useAuraStore((s) => s.volume);
  const setVolume = useAuraStore((s) => s.setVolume);
  const fileName = useAuraStore((s) => s.fileName);
  const duration = useAuraStore((s) => s.duration);
  const currentTime = useAuraStore((s) => s.currentTime);
  const thumbnail = useAuraStore((s) => s.thumbnail);
  const artist = useAuraStore((s) => s.artist);
  const busy = useAuraStore((s) => s.busy);
  const error = useAuraStore((s) => s.error);
  const setError = useAuraStore((s) => s.setError);
  const themeId = useAuraStore((s) => s.themeId);
  const ytMode = useAuraStore((s) => s.ytMode);
  const ytUrl = useAuraStore((s) => s.ytUrl);
  const fullscreen = useAuraStore((s) => s.fullscreen);
  const tabAudioActive = useAuraStore((s) => s.tabAudioActive);
  const realAudioActive = useAuraStore((s) => s.realAudioActive);
  const isRealAudio = tabAudioActive || realAudioActive || Boolean(engine.ytStreamActive);

  const canTransport = source !== "idle";
  const hasTimeline = source === "file" || source === "youtube";
  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  const fallbackYtVid = source === "youtube" && ytUrl ? extractVideoId(ytUrl) : null;
  const resolvedThumbnail =
    thumbnail || (fallbackYtVid ? getThumbnailForVideoId(fallbackYtVid) : null);

  const activeTheme = themeById(themeId);

  return (
    <div className="relative flex size-full flex-col overflow-hidden bg-bg">
      {/* Ambient Background */}
      <div className="pointer-events-none absolute inset-0 z-0">
        {resolvedThumbnail ? (
          <img
            src={resolvedThumbnail}
            referrerPolicy="no-referrer"
            onError={(e) => fallbackYouTubeThumbnail(e.currentTarget)}
            className="absolute inset-0 size-full object-cover opacity-[0.12] blur-[90px] saturate-200 scale-110 transition-all duration-1000"
            alt=""
          />
        ) : (
          <div
            className="absolute inset-0 opacity-15 blur-[120px] transition-all duration-700"
            style={{
              background: `radial-gradient(circle at 50% 30%, rgb(${activeTheme.high.join()}), transparent 70%)`,
            }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-bg/40 via-bg/75 to-bg" />
      </div>

      {/* Header Navigation & Quick Source Switcher */}
      <div className="relative z-20 flex shrink-0 flex-wrap items-center justify-between gap-2 px-5 pt-4 pb-2">
        <button
          type="button"
          onClick={onResetHome}
          className="group flex items-center gap-2.5 text-left transition-opacity hover:opacity-85"
          title="Back to Home"
        >
          <div
            className="flex size-8 items-center justify-center rounded-xl bg-white/10 shadow-inner transition-transform group-hover:scale-105"
            style={{ color: activeTheme.accentHex }}
          >
            <AudioLines className="size-4" />
          </div>
          <div>
            <p className="text-xs font-bold tracking-widest text-fg uppercase">AURA</p>
            <p className="text-[10px] text-muted">Browser Studio</p>
          </div>
        </button>

        <div className="flex items-center gap-1.5">
          <Tip label="Paste YouTube Link or Switch Source">
            <button
              type="button"
              onClick={onSearch}
              className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-fg backdrop-blur-md transition-all hover:bg-white/[0.14] active:scale-95"
              style={{
                borderColor: `${activeTheme.accentHex}40`,
              }}
            >
              <Search className="size-3.5" style={{ color: activeTheme.accentHex }} />
              <span>YouTube / Link</span>
            </button>
          </Tip>

          {isPlaylistMode && onTogglePlaylist && (
            <Tip label="Toggle Playlist Drawer">
              <button
                type="button"
                onClick={onTogglePlaylist}
                className="flex items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.08] px-3 py-1.5 text-xs font-semibold text-fg backdrop-blur-md transition-all hover:bg-white/[0.18] active:scale-95"
                style={{
                  color: activeTheme.accentHex,
                  borderColor: `${activeTheme.accentHex}60`,
                }}
              >
                <ListMusic className="size-3.5" />
                <span>Playlist</span>
              </button>
            </Tip>
          )}

          <Tip label="Open Local Audio or Video File">
            <button
              type="button"
              onClick={onUpload}
              className={cn(
                "flex size-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-muted transition-all hover:bg-white/10 hover:text-fg",
                source === "file" && "border-white/30 bg-white/15 text-white"
              )}
            >
              <Upload className="size-3.5" />
            </button>
          </Tip>

          <Tip label={source === "mic" ? "Microphone Active" : "Use Microphone"}>
            <button
              type="button"
              onClick={onMic}
              className={cn(
                "flex size-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-muted transition-all hover:bg-white/10 hover:text-fg",
                source === "mic" && "border-white/30 bg-white/15 text-white"
              )}
              style={
                source === "mic"
                  ? { color: activeTheme.accentHex, borderColor: activeTheme.accentHex }
                  : undefined
              }
            >
              <Mic className="size-3.5" />
            </button>
          </Tip>

          <Tip label="Synth Demo Pulse">
            <button
              type="button"
              onClick={onDemo}
              className={cn(
                "flex size-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-muted transition-all hover:bg-white/10 hover:text-fg",
                source === "demo" && "border-white/30 bg-white/15 text-white"
              )}
            >
              <Radio className="size-3.5" />
            </button>
          </Tip>

          <Tip label={fullscreen ? "Exit Fullscreen (F)" : "Fullscreen (F)"}>
            <button
              type="button"
              onClick={onFullscreen}
              className="flex size-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-muted transition-all hover:bg-white/10 hover:text-fg"
            >
              {fullscreen ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
            </button>
          </Tip>

          {onResetHome && (
            <Tip label="Home Screen">
              <button
                type="button"
                onClick={onResetHome}
                className="flex size-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-muted transition-all hover:bg-white/10 hover:text-fg"
              >
                <Home className="size-3.5" />
              </button>
            </Tip>
          )}
        </div>
      </div>

      {/* Dismissible Error Alert if any */}
      {error && (
        <div className="relative z-30 mx-6 mt-2 flex items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/15 px-4 py-2 text-xs text-danger backdrop-blur-md">
          <span className="truncate">{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="shrink-0 font-bold uppercase tracking-wider hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Content Area (Artwork & Track Info) — Scales Fluidly with Split Panel Width */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center min-h-[180px] w-full min-w-0 overflow-hidden px-5 py-2">
        <div
          className={cn(
            "relative overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.65)] transition-[border-radius,box-shadow] duration-300",
            ytMode === "video" && source === "youtube"
              ? "aspect-video w-[94%] max-w-[1200px] max-h-[60vh] rounded-2xl"
              : "aspect-square w-[66%] max-w-[420px] max-h-[48vh] rounded-[2.25rem] mx-auto"
          )}
        >
          {/* YouTube Video Player Container — Always rendered with full opacity so browser never throttles background audio */}
          {source === "youtube" && renderPlayer && (
            <div
              className={cn(
                "absolute inset-0 size-full",
                ytMode === "video" ? "z-20 pointer-events-auto" : "z-0 pointer-events-none"
              )}
            >
              {renderPlayer()}
            </div>
          )}

          {/* Artwork View when in Audio mode — Sits at z-10 with pointer-events-none so player is hidden visually but stays 100% active to browser */}
          {(source !== "youtube" || ytMode !== "video") && (
            <div className="absolute inset-0 z-10 size-full overflow-hidden bg-bg pointer-events-none">
              {source === "youtube" && resolvedThumbnail ? (
                <img
                  src={resolvedThumbnail}
                  referrerPolicy="no-referrer"
                  className="size-full object-cover scale-[1.34] transition-transform duration-700"
                  onLoad={(e) => {
                    const target = e.currentTarget;
                    if (target.naturalWidth === 120 && target.naturalHeight === 90) {
                      fallbackYouTubeThumbnail(target);
                    }
                  }}
                  onError={(e) => {
                    fallbackYouTubeThumbnail(e.currentTarget);
                  }}
                  alt={fileName || "Track Artwork"}
                />
              ) : (
                <VideoView engine={engine} />
              )}
            </div>
          )}

          {/* Click overlay to toggle play/pause in Audio mode */}
          {ytMode !== "video" && (
            <div
              className="absolute inset-0 z-30 cursor-pointer"
              onClick={onPlayPause}
              title={playing ? "Click to pause" : "Click to play"}
            />
          )}

          {/* Prominent Play overlay when paused or blocked by browser autoplay policy */}
          {source === "youtube" && !playing && !busy && (
            <div
              onClick={onPlayPause}
              className="absolute inset-0 z-30 flex cursor-pointer flex-col items-center justify-center bg-black/55 backdrop-blur-[2px] transition-all hover:bg-black/45"
            >
              <div
                className="flex size-18 items-center justify-center rounded-full shadow-[0_0_30px_rgba(0,0,0,0.8)] transition-transform hover:scale-110 active:scale-95"
                style={{ backgroundColor: activeTheme.accentHex }}
              >
                <Play className="ml-1 size-8 text-black fill-current" />
              </div>
              <p className="mt-3 text-xs font-bold uppercase tracking-widest text-white drop-shadow-md">
                Click to Play
              </p>
            </div>
          )}

          {/* Loading overlay */}
          {busy && (
            <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/65 backdrop-blur-md">
              <div className="flex flex-col items-center gap-3">
                <div className="relative size-10">
                  <div className="absolute inset-0 rounded-full border-4 border-white/15" />
                  <div
                    className="absolute inset-0 rounded-full border-4 border-t-transparent animate-spin"
                    style={{
                      borderColor: `${activeTheme.accentHex} transparent transparent transparent`,
                    }}
                  />
                </div>
                <span
                  className="text-xs font-medium tracking-wide animate-pulse"
                  style={{ color: activeTheme.accentHex }}
                >
                  Syncing Stream...
                </span>
              </div>
            </div>
          )}

          {/* Subtle border ring */}
          <div className="pointer-events-none absolute inset-0 z-30 rounded-[inherit] ring-1 ring-inset ring-white/15" />
        </div>

        {/* Track Title & Artist Info */}
        <div className="shrink-0 px-4 text-center mt-4 w-full max-w-xl min-w-0">
          <h1 className="truncate text-lg sm:text-xl font-bold tracking-tight text-fg drop-shadow-sm">
            {source === "idle" ? "Idle" : fileName || "Playing Track"}
          </h1>
          <div className="mt-1 flex items-center justify-center gap-2">
            <p className="truncate text-xs font-medium uppercase tracking-[0.14em] text-muted/80">
              {source === "youtube"
                ? artist || "YouTube Audio"
                : source === "file"
                  ? "Local Audio File"
                  : source === "mic"
                    ? "Live Microphone Input"
                    : source === "demo"
                      ? "Synthesizer Engine"
                      : "Ready"}
            </p>

            {source === "youtube" && onToggleTabAudio && (
              <Tip
                label={
                  isRealAudio
                    ? "Direct 100% Real Hardware Audio Active (Bit-Exact FFT Spectrum)"
                    : "Click to sync 100% real hardware audio frequencies for this tab"
                }
              >
                <button
                  type="button"
                  onClick={onToggleTabAudio}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium transition-all shadow-sm",
                    isRealAudio
                      ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.3)]"
                      : "border-accent/40 bg-accent/15 text-accent hover:bg-accent/25 hover:text-white hover:scale-105 active:scale-95 animate-pulse"
                  )}
                >
                  <Waves className={cn("size-3.5", isRealAudio ? "text-emerald-300 animate-pulse" : "text-accent")} />
                  <span>{isRealAudio ? "Real Audio (100% Synced)" : "⚡ Sync Real Audio"}</span>
                </button>
              </Tip>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Transport Controls */}
      <div className="relative mt-auto w-full shrink-0 z-20 bg-bg/85 backdrop-blur-xl border-t border-white/[0.05]">
        <div className="relative flex flex-col gap-4 px-6 pb-6 pt-3">
          {/* Progress Bar */}
          {hasTimeline && (
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                aria-label="Seek"
                className="group relative flex h-5 w-full items-center"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  onSeek(ratio);
                }}
              >
                <div className="absolute inset-x-0 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-150 ease-linear"
                    style={{
                      width: `${Math.min(100, progress * 100)}%`,
                      backgroundColor: activeTheme.accentHex,
                      boxShadow: `0 0 12px ${activeTheme.accentHex}`,
                    }}
                  />
                </div>
                <div
                  className="absolute size-3.5 -translate-x-1/2 rounded-full bg-white opacity-0 shadow-lg transition-all group-hover:opacity-100 group-hover:scale-110"
                  style={{ left: `${Math.min(100, progress * 100)}%` }}
                />
              </button>
              <div className="flex justify-between font-mono text-[10px] text-muted/70">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>
          )}

          {/* Playback Controls Row */}
          <div className="flex items-center justify-between gap-2">
            {/* Volume */}
            <div className="flex items-center gap-2 min-w-[96px]">
              <Tip label={volume === 0 ? "Unmute" : "Mute"}>
                <button
                  type="button"
                  className="text-muted/70 transition-colors hover:text-fg"
                  onClick={() => setVolume(volume === 0 ? 0.75 : 0)}
                >
                  {volume === 0 ? (
                    <VolumeX className="size-4" />
                  ) : (
                    <Volume2 className="size-4" />
                  )}
                </button>
              </Tip>
              <div className="w-20">
                <Slider
                  min={0}
                  max={1}
                  step={0.01}
                  value={[volume]}
                  onValueChange={(v) => setVolume(v[0] ?? 0.75)}
                  aria-label="Volume"
                />
              </div>
            </div>

            {/* Transport Buttons */}
            <div className="flex items-center gap-4">
              <Tip label="Previous Track">
                <button
                  type="button"
                  disabled={!canTransport}
                  onClick={onPrev}
                  className="text-fg/60 transition-all hover:text-fg disabled:opacity-30 active:scale-90"
                >
                  <Rewind className="size-5 fill-current" />
                </button>
              </Tip>

              <div className="relative">
                {playing && (
                  <div
                    className="absolute inset-0 rounded-full blur-lg opacity-45"
                    style={{ backgroundColor: activeTheme.accentHex }}
                  />
                )}
                <button
                  type="button"
                  disabled={!canTransport}
                  onClick={onPlayPause}
                  className={cn(
                    "relative flex size-13 items-center justify-center rounded-full border transition-all duration-300 hover:scale-105 active:scale-95 disabled:opacity-40",
                    playing
                      ? "border-white/30 text-black shadow-xl"
                      : "border-white/15 bg-white/10 text-fg backdrop-blur-md hover:bg-white/20"
                  )}
                  style={
                    playing
                      ? {
                          backgroundColor: activeTheme.accentHex,
                        }
                      : undefined
                  }
                >
                  {playing ? (
                    <Pause className="size-5 fill-current" />
                  ) : (
                    <Play className="ml-0.5 size-5 fill-current" />
                  )}
                </button>
              </div>

              <Tip label="Next Track">
                <button
                  type="button"
                  disabled={!canTransport}
                  onClick={onNext}
                  className="text-fg/60 transition-all hover:text-fg disabled:opacity-30 active:scale-90"
                >
                  <FastForward className="size-5 fill-current" />
                </button>
              </Tip>
            </div>

            {/* Audio/Video Mode Switcher */}
            <div className="flex min-w-[96px] items-center gap-2 justify-end">
              {isPlaylistMode && onTogglePlaylist && (
                <button
                  type="button"
                  onClick={onTogglePlaylist}
                  className="flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-bold text-fg backdrop-blur-md transition-all hover:bg-white/15 active:scale-95"
                  title="Toggle Playlist"
                >
                  <ListMusic className="size-3" style={{ color: activeTheme.accentHex }} />
                  <span>List</span>
                </button>
              )}
              {source === "youtube" && onToggleYtMode && (
                <div className="flex rounded-full border border-white/10 bg-white/5 p-0.5 backdrop-blur-md">
                  <button
                    type="button"
                    onClick={() => ytMode !== "music" && onToggleYtMode()}
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wide transition-all",
                      ytMode === "music"
                        ? "text-black shadow-sm"
                        : "text-muted hover:text-fg"
                    )}
                    style={
                      ytMode === "music"
                        ? { backgroundColor: activeTheme.accentHex }
                        : undefined
                    }
                  >
                    Audio
                  </button>
                  <button
                    type="button"
                    onClick={() => ytMode !== "video" && onToggleYtMode()}
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wide transition-all",
                      ytMode === "video"
                        ? "text-black shadow-sm"
                        : "text-muted hover:text-fg"
                    )}
                    style={
                      ytMode === "video"
                        ? { backgroundColor: activeTheme.accentHex }
                        : undefined
                    }
                  >
                    Video
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Tip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
