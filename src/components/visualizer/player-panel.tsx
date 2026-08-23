import { type ReactNode } from "react";
import {
  AudioLines,
  FastForward,
  Pause,
  Play,
  Rewind,
  Search,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn, formatTime } from "@/lib/utils";
import { useAuraStore } from "@/lib/visualizer/store";
import type { AudioEngine } from "@/lib/visualizer/audio-engine";
import { THEMES } from "@/lib/visualizer/themes";
import { VideoView } from "./video-view";

export function PlayerPanel({
  engine,
  onPlayPause,
  onSeek,
  onNext,
  onPrev,
  onSearch,
  onToggleYtMode,
  renderPlayer,
}: {
  engine: AudioEngine;
  onPlayPause: () => void;
  onSeek: (ratio: number) => void;
  onNext: () => void;
  onPrev: () => void;
  onSearch: () => void;
  onToggleYtMode?: () => void;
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
  const themeId = useAuraStore((s) => s.themeId);
  const ytMode = useAuraStore((s) => s.ytMode);

  const canTransport = source !== "idle";
  const hasTimeline = source === "file" || source === "youtube";
  const progress = duration > 0 ? currentTime / duration : 0;

  const activeTheme = THEMES.find((t) => t.id === themeId) || THEMES[0]!;

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-bg">
      {/* Ambient Background */}
      <div className="pointer-events-none absolute inset-0 z-0">
        {thumbnail ? (
          <img
            src={thumbnail}
            className="absolute inset-0 size-full object-cover opacity-[0.07] blur-[80px] saturate-200 scale-110"
            alt=""
          />
        ) : (
          <div
            className="absolute inset-0 opacity-10 blur-[120px]"
            style={{
              background: `radial-gradient(circle at 50% 30%, rgb(${activeTheme.high.join()}), transparent 70%)`,
            }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-bg/60 to-bg" />
      </div>

      {/* Header */}
      <div className="relative z-10 flex shrink-0 items-center justify-between px-6 pt-5 pb-2">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-full bg-accent/15 text-accent shadow-inner">
            <AudioLines className="size-4" />
          </div>
          <div>
            <p className="text-xs font-bold tracking-widest text-fg uppercase">AURA</p>
            <p className="text-[10px] text-muted">Premium Sound</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onSearch}
          className="group relative flex items-center gap-2 rounded-full border border-accent/20 bg-accent/5 px-4 py-2 text-sm font-semibold text-accent backdrop-blur-md transition-all hover:bg-accent/20 hover:shadow-[0_0_15px_rgba(var(--accent),0.2)] hover:scale-105 active:scale-95"
        >
          <Search className="size-4" />
          <span>Search</span>
        </button>
      </div>

      {/* Main Content Area (Artwork & Track Info) */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center min-h-[250px] w-full min-w-0 overflow-hidden">
        {/* Artwork / Video */}
        <div className="flex w-full justify-center px-8 py-4">
        <div
          className={cn(
            "relative w-full overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.5)] transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]",
            ytMode === "video" && source === "youtube"
              ? "aspect-video w-[95%] max-w-[1200px] rounded-2xl"
              : "aspect-square w-[75%] max-w-[400px] rounded-[2.5rem] mx-auto"
          )}
        >
          {source === "idle" ? (
            <div className="flex size-full flex-col items-center justify-center rounded-2xl bg-white/5 text-muted">
              <AudioLines className="mb-3 size-12 opacity-20" />
              <p className="text-xs opacity-50">No music playing</p>
            </div>
          ) : (
            <>
              {source === "youtube" && ytMode === "video" && renderPlayer ? (
                <div className="absolute inset-0 z-10 size-full">{renderPlayer()}</div>
              ) : source === "youtube" && thumbnail ? (
                <img
                  src={thumbnail}
                  className="absolute inset-0 z-10 size-full object-cover transition-opacity duration-1000"
                  style={{ imageRendering: "high-quality" as any }}
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    if (target.src.includes('maxresdefault')) {
                      target.src = target.src.replace('maxresdefault', 'hqdefault');
                    }
                  }}
                  alt="Thumbnail"
                />
              ) : (
                <VideoView engine={engine} />
              )}

              {/* Click to play/pause */}
              <div className="absolute inset-0 z-20 cursor-pointer" onClick={onPlayPause} />

              {/* Loading overlay */}
              {busy && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md">
                  <div className="flex flex-col items-center gap-3">
                    <div className="relative size-10">
                      <div className="absolute inset-0 rounded-full border-4 border-accent/20" />
                      <div className="absolute inset-0 rounded-full border-4 border-t-accent animate-spin" />
                    </div>
                    <span className="text-xs font-medium tracking-wide text-accent animate-pulse">
                      Loading...
                    </span>
                  </div>
                </div>
              )}
            </>
          )}
          {/* Glow ring */}
          <div className="pointer-events-none absolute inset-0 z-30 rounded-[inherit] ring-1 ring-inset ring-white/10" />
          {/* Drop shadow under art */}
          {thumbnail && source !== "idle" && (
            <div
              className="pointer-events-none absolute -bottom-4 left-1/2 -translate-x-1/2 w-4/5 h-6 blur-xl opacity-40 rounded-full"
              style={{ background: `rgb(${activeTheme.high.join()})` }}
            />
          )}
        </div>
        </div>

        {/* Track Info */}
        <div className="shrink-0 px-6 text-center mt-4 w-full min-w-0">
        <h1 className="truncate text-xl font-bold tracking-tight text-fg/95 drop-shadow-sm">
          {source === "idle" ? "Idle" : fileName || "Unknown Track"}
        </h1>
        <p className="mt-1 truncate text-xs font-medium uppercase tracking-[0.15em] text-muted/70">
          {source === "youtube"
            ? artist || "YouTube Audio"
            : source === "file"
            ? "Local File"
            : source === "demo"
            ? "Synthesizer"
            : "Ready to play"}
        </p>
      </div>
      </div>

      {/* Bottom Area: Controls */}
      <div className="relative mt-auto w-full shrink-0 pt-4 z-10 bg-bg/80 backdrop-blur-md">
        <div className="relative flex flex-col gap-5 px-8 pb-8 pt-2">
          {/* Progress Bar */}
          {hasTimeline && (
          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              aria-label="Seek"
              className="group relative flex h-5 w-full items-center"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = (e.clientX - rect.left) / rect.width;
                onSeek(ratio);
              }}
            >
              <div className="absolute inset-x-0 h-1 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-accent/80 to-accent transition-all duration-150 ease-linear"
                  style={{ width: `${Math.min(100, progress * 100)}%` }}
                />
              </div>
              <div
                className="absolute size-3 -translate-x-1/2 rounded-full bg-white opacity-0 shadow-lg shadow-accent/40 transition-all group-hover:opacity-100 group-hover:scale-125"
                style={{ left: `${Math.min(100, progress * 100)}%` }}
              />
            </button>
            <div className="flex justify-between font-mono text-[10px] text-muted/60">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>
        )}

        {/* Playback Controls Row */}
        <div className="flex items-center justify-between">
          {/* Volume */}
          <div className="flex items-center gap-2">
            <Tip label={volume === 0 ? "Unmute" : "Mute"}>
              <button
                type="button"
                className="text-muted/60 transition-colors hover:text-fg"
                onClick={() => setVolume(volume === 0 ? 0.7 : 0)}
              >
                {volume === 0 ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
              </button>
            </Tip>
            <div className="w-20">
              <Slider
                min={0}
                max={1}
                step={0.01}
                value={[volume]}
                onValueChange={(v) => setVolume(v[0] ?? 0.7)}
                aria-label="Volume"
              />
            </div>
          </div>

          {/* Transport */}
          <div className="flex items-center gap-4">
            <Tip label="Previous">
              <button
                type="button"
                disabled={!canTransport}
                onClick={onPrev}
                className="text-fg/50 transition-all hover:text-fg disabled:opacity-30 active:scale-90"
              >
                <Rewind className="size-5 fill-current" />
              </button>
            </Tip>

            <div className="relative">
              {playing && (
                <div className="absolute inset-0 rounded-full bg-accent/25 blur-lg" />
              )}
              <button
                type="button"
                disabled={!canTransport}
                onClick={onPlayPause}
                className={cn(
                  "relative flex size-14 items-center justify-center rounded-full border transition-all duration-300 hover:scale-105 active:scale-95 disabled:opacity-40",
                  playing
                    ? "border-accent/40 bg-accent text-bg shadow-[0_0_24px_rgba(255,255,255,0.15)]"
                    : "border-white/15 bg-white/10 text-fg backdrop-blur-md hover:bg-white/20"
                )}
              >
                {playing ? (
                  <Pause className="size-5 fill-current" />
                ) : (
                  <Play className="ml-1 size-5 fill-current" />
                )}
              </button>
            </div>

            <Tip label="Next">
              <button
                type="button"
                disabled={!canTransport}
                onClick={onNext}
                className="text-fg/50 transition-all hover:text-fg disabled:opacity-30 active:scale-90"
              >
                <FastForward className="size-5 fill-current" />
              </button>
            </Tip>
          </div>

          {/* Audio/Video Toggle */}
          <div className="w-20 flex justify-end">
            {source === "youtube" && onToggleYtMode && (
              <div className="flex rounded-full border border-white/10 bg-white/5 p-0.5 backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => ytMode !== "music" && onToggleYtMode()}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-wide transition-all",
                    ytMode === "music"
                      ? "bg-accent text-bg shadow-sm"
                      : "text-muted hover:text-fg"
                  )}
                >
                  Audio
                </button>
                <button
                  type="button"
                  onClick={() => ytMode !== "video" && onToggleYtMode()}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-wide transition-all",
                    ytMode === "video"
                      ? "bg-accent text-bg shadow-sm"
                      : "text-muted hover:text-fg"
                  )}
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
