import { type ReactNode } from "react";
import {
  AudioLines,
  FastForward,
  Home,
  Link2,
  ListMusic,
  Maximize2,
  Mic,
  Minimize2,
  Pause,
  Play,
  Radio,
  Rewind,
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
  onSetYtMode,
  onToggleTabAudio,
  onResetHome,
  isPlaylistMode,
  playlistOpen,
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
  onSetYtMode?: (mode: "music" | "video") => void;
  onToggleTabAudio?: () => void;
  onResetHome?: () => void;
  isPlaylistMode?: boolean;
  playlistOpen?: boolean;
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
  const ytMode = useAuraStore((s) => s.ytMode);
  const ytUrl = useAuraStore((s) => s.ytUrl);
  const queue = useAuraStore((s) => s.queue);
  const queueIndex = useAuraStore((s) => s.queueIndex);
  const fullscreen = useAuraStore((s) => s.fullscreen);
  const tabAudioActive = useAuraStore((s) => s.tabAudioActive);
  const realAudioActive = useAuraStore((s) => s.realAudioActive);
  const isRealAudio =
    tabAudioActive || realAudioActive || engine.hasExternalFft || Boolean(engine.ytStreamActive);

  const canTransport = source !== "idle";
  const hasTimeline = source === "file" || source === "youtube";
  const progress = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;

  const fallbackYtVid = source === "youtube" && ytUrl ? extractVideoId(ytUrl) : null;
  const resolvedThumbnail =
    thumbnail || (fallbackYtVid ? getThumbnailForVideoId(fallbackYtVid) : null);

  const sourceSubtitle =
    source === "youtube"
      ? artist || "YouTube"
      : source === "file"
        ? "Local media file"
        : source === "mic"
          ? "Live microphone input"
          : source === "demo"
            ? "Synthesizer engine"
            : "Ready";

  return (
    <div className="studio-scroll relative flex size-full flex-col overflow-y-auto overflow-x-clip bg-paper">
      {/* Top Player Navigation Header */}
      <header className="studio-bar relative z-20 flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-5">
        <button
          type="button"
          onClick={onResetHome}
          aria-label="Return to AURA home"
          className="flex items-center gap-2.5 rounded-part py-1 pr-2 text-left transition-colors duration-200 hover:text-accent focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2"
        >
          <span
            className="flex size-8 shrink-0 items-center justify-center rounded-part border border-rule bg-well text-accent"
            aria-hidden="true"
          >
            <AudioLines className="size-4" />
          </span>
          <span className="font-display text-lg font-medium tracking-display text-ink">
            AURA
          </span>
        </button>

        <div className="flex flex-wrap items-center gap-1.5">
          <Tip label="Load a YouTube link or switch source">
            <button
              type="button"
              onClick={onSearch}
              className="btn-machined min-h-9 px-3 text-xs"
            >
              <Link2 className="size-3.5 text-accent" aria-hidden="true" />
              <span>YouTube link</span>
            </button>
          </Tip>

          {isPlaylistMode && onTogglePlaylist && (
            <Tip label={playlistOpen ? "Hide playlist queue" : "Open playlist queue"}>
              <button
                type="button"
                onClick={onTogglePlaylist}
                aria-expanded={Boolean(playlistOpen)}
                className={cn(
                  "btn-machined min-h-9 px-3 text-xs",
                  playlistOpen && "border-accent text-accent"
                )}
              >
                <ListMusic className="size-3.5 text-accent" aria-hidden="true" />
                <span className="num">
                  Queue {queue.length > 0 ? `(${queueIndex + 1}/${queue.length})` : ""}
                </span>
              </button>
            </Tip>
          )}

          <Tip label="Open local audio or video file">
            <button
              type="button"
              onClick={onUpload}
              aria-label="Open local audio or video file"
              aria-pressed={source === "file"}
              className={cn(
                "btn-quiet icon-hit size-9 p-0",
                source === "file" && "bg-paper-3 text-accent border-rule"
              )}
            >
              <Upload className="size-4" aria-hidden="true" />
            </button>
          </Tip>

          <Tip label={source === "mic" ? "Microphone active" : "Use microphone (M)"}>
            <button
              type="button"
              onClick={onMic}
              aria-label="Use live microphone"
              aria-pressed={source === "mic"}
              className={cn(
                "btn-quiet icon-hit size-9 p-0",
                source === "mic" && "bg-paper-3 text-accent border-rule"
              )}
            >
              <Mic className="size-4" aria-hidden="true" />
            </button>
          </Tip>

          <Tip label="Synth demo pulse">
            <button
              type="button"
              onClick={onDemo}
              aria-label="Play synth demo pulse"
              aria-pressed={source === "demo"}
              className={cn(
                "btn-quiet icon-hit size-9 p-0",
                source === "demo" && "bg-paper-3 text-accent border-rule"
              )}
            >
              <Radio className="size-4" aria-hidden="true" />
            </button>
          </Tip>

          <Tip label={fullscreen ? "Exit fullscreen (F)" : "Enter fullscreen (F)"}>
            <button
              type="button"
              onClick={onFullscreen}
              aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              className="btn-quiet icon-hit size-9 p-0"
            >
              {fullscreen ? (
                <Minimize2 className="size-4" aria-hidden="true" />
              ) : (
                <Maximize2 className="size-4" aria-hidden="true" />
              )}
            </button>
          </Tip>

          {onResetHome && (
            <Tip label="Return to launch console">
              <button
                type="button"
                onClick={onResetHome}
                aria-label="Return to launch console"
                className="btn-quiet icon-hit size-9 p-0"
              >
                <Home className="size-4" aria-hidden="true" />
              </button>
            </Tip>
          )}
        </div>
      </header>

      {/* Inline Error Banner */}
      {error && (
        <div
          role="alert"
          className="relative z-30 mx-4 mt-3 flex items-center justify-between gap-3 rounded-part border border-error bg-error-well px-4 py-2.5 text-sm text-error sm:mx-5"
        >
          <span className="min-w-0 flex-1 leading-snug">{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="btn-quiet shrink-0 min-h-8 px-2.5 text-xs text-error"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Media Viewport & Track Information */}
      <div className="relative z-10 flex min-h-40 w-full min-w-0 flex-1 flex-col items-center justify-center gap-5 px-4 py-5 sm:px-6">
        <div
          className={cn(
            "relative overflow-hidden border border-rule bg-well shadow-panel transition-transform duration-300",
            ytMode === "video" && source === "youtube"
              ? "aspect-video w-full max-w-2xl max-h-[52dvh] rounded-card"
              : "aspect-square w-[min(70%,22rem)] max-h-[44dvh] rounded-card"
          )}
        >
          {/* YouTube Embed IFrame stays mounted at full opacity so Chrome never throttles audio */}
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

          {/* Artwork or Local Media Cover when in Audio Mode */}
          {(source !== "youtube" || ytMode !== "video") && (
            <div className="pointer-events-none absolute inset-0 z-10 size-full overflow-hidden bg-well">
              {source === "youtube" && resolvedThumbnail ? (
                <img
                  src={resolvedThumbnail}
                  referrerPolicy="no-referrer"
                  width={480}
                  height={360}
                  className="size-full object-cover scale-[1.36]"
                  onLoad={(e) => {
                    const target = e.currentTarget;
                    if (target.naturalWidth === 120 && target.naturalHeight === 90) {
                      fallbackYouTubeThumbnail(target);
                    }
                  }}
                  onError={(e) => {
                    fallbackYouTubeThumbnail(e.currentTarget);
                  }}
                  alt={fileName || "Track artwork"}
                />
              ) : (
                <VideoView engine={engine} />
              )}
            </div>
          )}

          {/* Click surface to toggle play/pause in Audio mode */}
          {ytMode !== "video" && (
            <button
              type="button"
              onClick={onPlayPause}
              aria-label={playing ? "Pause playback" : "Resume playback"}
              className="absolute inset-0 z-20 cursor-pointer bg-transparent focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-[-2px]"
            />
          )}

          {/* Paused Overlay in Audio mode (or when autoplay paused) */}
          {source === "youtube" && !playing && !busy && ytMode !== "video" && (
            <button
              type="button"
              onClick={onPlayPause}
              aria-label="Resume YouTube playback"
              className="absolute inset-0 z-30 flex cursor-pointer flex-col items-center justify-center gap-3 bg-scrim transition-opacity duration-200"
            >
              <span className="flex size-16 items-center justify-center rounded-pill bg-accent text-accent-ink shadow-part">
                <Play className="ml-0.5 size-7 fill-current" aria-hidden="true" />
              </span>
              <span className="text-sm font-medium text-ink">Click to play</span>
            </button>
          )}

          {/* Loading Indicator */}
          {busy && (
            <div
              role="status"
              aria-live="polite"
              className="absolute inset-0 z-40 flex items-center justify-center bg-scrim"
            >
              <div className="flex items-center gap-3 rounded-pill border border-rule bg-paper-2 px-4 py-2 shadow-part">
                <span className="studio-spinner keep-motion" aria-hidden="true" />
                <span className="text-sm font-medium text-ink">Syncing stream…</span>
              </div>
            </div>
          )}
        </div>

        {/* Track Title, Artist, and Source Controls */}
        <div className="flex w-full max-w-2xl min-w-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-xl font-medium tracking-display text-ink">
              {source === "idle" ? "Idle" : fileName || "Playing track"}
            </h1>
            <p className="mt-1 truncate text-sm text-muted">{sourceSubtitle}</p>
          </div>

          {source === "youtube" && (
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {onToggleTabAudio && (
                <Tip
                  label={
                    isRealAudio
                      ? "Hardware tab audio capture is active"
                      : "Capture tab audio for bit-exact hardware FFT"
                  }
                >
                  <button
                    type="button"
                    onClick={onToggleTabAudio}
                    aria-pressed={isRealAudio}
                    className={cn(
                      "btn-machined min-h-9 px-3 text-xs",
                      isRealAudio && "border-success bg-success-well text-success"
                    )}
                  >
                    <Waves className="size-3.5" aria-hidden="true" />
                    <span>{isRealAudio ? "Live FFT active" : "Sync live FFT"}</span>
                  </button>
                </Tip>
              )}

              {onSetYtMode && (
                <div role="tablist" aria-label="YouTube display mode" className="seg-rail">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={ytMode !== "video"}
                    onClick={() => onSetYtMode("music")}
                    className="seg-item min-h-8 px-3 text-xs"
                  >
                    Audio
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={ytMode === "video"}
                    onClick={() => onSetYtMode("video")}
                    className="seg-item min-h-8 px-3 text-xs"
                  >
                    Video
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Machined Transport Console */}
      <div className="relative z-20 mt-auto shrink-0 border-t border-rule bg-paper-2 px-4 py-4 sm:px-6">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-3">
          {/* Timeline Scrubber */}
          {hasTimeline && (
            <div className="flex flex-col gap-1">
              <Slider
                min={0}
                max={1}
                step={0.002}
                value={[progress]}
                onValueChange={(vals) => {
                  const ratio = vals[0];
                  if (typeof ratio === "number") onSeek(ratio);
                }}
                aria-label="Track playback position"
                className="h-8"
              />
              <div className="num flex items-center justify-between font-outlier text-xs text-muted">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>
          )}

          {/* Transport Row */}
          <div className="grid grid-cols-3 items-center gap-2">
            {/* Volume Fader */}
            <div className="flex items-center gap-2 min-w-0">
              <Tip label={volume <= 0.001 ? "Unmute" : "Mute"}>
                <button
                  type="button"
                  onClick={() => setVolume(volume <= 0.001 ? 0.78 : 0)}
                  aria-label={volume <= 0.001 ? "Unmute volume" : "Mute volume"}
                  className="btn-quiet icon-hit size-9 shrink-0 p-0"
                >
                  {volume <= 0.001 ? (
                    <VolumeX className="size-4" aria-hidden="true" />
                  ) : (
                    <Volume2 className="size-4" aria-hidden="true" />
                  )}
                </button>
              </Tip>
              <div className="w-20 sm:w-24">
                <Slider
                  min={0}
                  max={1}
                  step={0.01}
                  value={[volume]}
                  onValueChange={(v) => setVolume(v[0] ?? 0.78)}
                  aria-label="Output volume"
                  className="h-9"
                />
              </div>
            </div>

            {/* Center Playback Controls */}
            <div className="flex items-center justify-center gap-3">
              <Tip label="Previous track">
                <button
                  type="button"
                  disabled={!canTransport}
                  onClick={onPrev}
                  aria-label="Previous track"
                  className="btn-quiet icon-hit size-9 p-0 text-ink-2"
                >
                  <Rewind className="size-4 fill-current" aria-hidden="true" />
                </button>
              </Tip>

              <button
                type="button"
                disabled={!canTransport}
                onClick={onPlayPause}
                aria-label={playing ? "Pause" : "Play"}
                className={cn(
                  "flex size-11 items-center justify-center rounded-pill border shadow-part transition-transform duration-150 active:translate-y-px disabled:opacity-55 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2",
                  playing
                    ? "border-accent bg-accent text-accent-ink"
                    : "border-rule bg-paper-3 text-ink hover:border-muted"
                )}
              >
                {playing ? (
                  <Pause className="size-5 fill-current" aria-hidden="true" />
                ) : (
                  <Play className="ml-0.5 size-5 fill-current" aria-hidden="true" />
                )}
              </button>

              <Tip label="Next track">
                <button
                  type="button"
                  disabled={!canTransport}
                  onClick={onNext}
                  aria-label="Next track"
                  className="btn-quiet icon-hit size-9 p-0 text-ink-2"
                >
                  <FastForward className="size-4 fill-current" aria-hidden="true" />
                </button>
              </Tip>
            </div>

            {/* Right Info / Mode Indicator */}
            <div className="flex items-center justify-end gap-2">
              {isPlaylistMode && onTogglePlaylist ? (
                <button
                  type="button"
                  onClick={onTogglePlaylist}
                  aria-label="Toggle playlist queue"
                  className="btn-quiet min-h-9 px-2.5 text-xs text-ink-2"
                >
                  <ListMusic className="size-4 text-accent" aria-hidden="true" />
                  <span className="hidden sm:inline">Playlist</span>
                </button>
              ) : (
                <span className="text-xs text-muted whitespace-nowrap">
                  {source === "youtube" ? "Single mode" : source === "file" ? "Local" : "Live"}
                </span>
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
