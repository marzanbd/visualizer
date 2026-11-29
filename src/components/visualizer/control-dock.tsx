import { type ReactNode } from "react";
import {
  AudioLines,
  BarChart3,
  Circle,
  Grid3x3,
  Maximize2,
  Mic,
  Minimize2,
  Orbit,
  Pause,
  Play,
  SlidersHorizontal,
  Sparkles,
  Upload,
  Waves,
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
import { THEMES } from "@/lib/visualizer/themes";
import { MODES, type VizMode } from "@/lib/visualizer/types";

const MODE_ICONS: Record<VizMode, typeof Circle> = {
  halo: Circle,
  spectrum: BarChart3,
  orbit: Orbit,
  ribbon: Waves,
  cyber: Grid3x3,
  nebula: Sparkles,
};

export function ControlDock({
  onMic,
  onUpload,
  onPlayPause,
  onSeek,
  onFullscreen,
}: {
  onMic: () => void;
  onUpload: () => void;
  onPlayPause: () => void;
  onSeek: (ratio: number) => void;
  onFullscreen: () => void;
}) {
  const source = useAuraStore((s) => s.source);
  const playing = useAuraStore((s) => s.playing);
  const mode = useAuraStore((s) => s.mode);
  const themeId = useAuraStore((s) => s.themeId);
  const volume = useAuraStore((s) => s.volume);
  const fileName = useAuraStore((s) => s.fileName);
  const duration = useAuraStore((s) => s.duration);
  const currentTime = useAuraStore((s) => s.currentTime);
  const fullscreen = useAuraStore((s) => s.fullscreen);
  const setMode = useAuraStore((s) => s.setMode);
  const setThemeId = useAuraStore((s) => s.setThemeId);
  const setVolume = useAuraStore((s) => s.setVolume);

  if (source === "idle") return null;

  const canTransport = source === "file" || source === "demo" || source === "youtube";
  const hasTimeline = source === "file" || source === "youtube";
  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-4 z-20 px-4">
      <div className="studio-dock pointer-events-auto mx-auto flex w-full max-w-3xl flex-col gap-2 p-3">
        {hasTimeline && (
          <div className="flex items-center justify-between gap-3 px-1">
            <p className="min-w-0 flex-1 truncate text-xs text-muted">{fileName}</p>
            <p className="num shrink-0 font-outlier text-xs text-muted">
              {formatTime(currentTime)} / {formatTime(duration)}
            </p>
          </div>
        )}

        {hasTimeline && (
          <Slider
            min={0}
            max={1}
            step={0.002}
            value={[progress]}
            onValueChange={(v) => onSeek(v[0] ?? 0)}
            aria-label="Seek"
            className="h-7"
          />
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          <Tip label={source === "mic" ? "Listening" : "Microphone"}>
            <Button
              size="icon"
              variant={source === "mic" ? "primary" : "ghost"}
              aria-label="Use microphone"
              aria-pressed={source === "mic"}
              onClick={onMic}
            >
              <Mic className="size-4" aria-hidden="true" />
            </Button>
          </Tip>
          <Tip label="Open a track">
            <Button size="icon" variant="ghost" aria-label="Open a track" onClick={onUpload}>
              <Upload className="size-4" aria-hidden="true" />
            </Button>
          </Tip>
          {canTransport ? (
            <Tip label={playing ? "Pause" : "Play"}>
              <Button
                size="icon"
                variant="ghost"
                aria-label={playing ? "Pause" : "Play"}
                onClick={onPlayPause}
              >
                {playing ? (
                  <Pause className="size-4" aria-hidden="true" />
                ) : (
                  <Play className="size-4" aria-hidden="true" />
                )}
              </Button>
            </Tip>
          ) : (
            <span className="inline-flex size-9 items-center justify-center text-muted">
              <AudioLines className="size-4" aria-hidden="true" />
            </span>
          )}

          <div className="ml-2 flex items-center gap-2 pr-2">
            <SlidersHorizontal className="size-3.5 text-muted" aria-hidden="true" />
            <div className="w-20">
              <Slider
                min={0}
                max={1}
                step={0.01}
                value={[volume]}
                onValueChange={(v) => setVolume(v[0] ?? 0.78)}
                aria-label="Volume"
                className="h-8"
              />
            </div>
          </div>

          <span className="mx-1 hidden h-5 w-px bg-rule sm:block" aria-hidden="true" />

          <div role="tablist" aria-label="Visualization mode" className="flex items-center gap-1">
            {MODES.map(({ id, label }) => {
              const Icon = MODE_ICONS[id];
              const on = mode === id;
              return (
                <Tip key={id} label={label}>
                  <Button
                    size="icon"
                    variant={on ? "quiet" : "ghost"}
                    role="tab"
                    aria-label={label}
                    aria-selected={on}
                    onClick={() => setMode(id)}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                  </Button>
                </Tip>
              );
            })}
          </div>

          <span className="mx-1 hidden h-5 w-px bg-rule sm:block" aria-hidden="true" />

          <div className="hidden items-center gap-1.5 sm:flex" role="group" aria-label="Color theme">
            {THEMES.map((theme) => (
              <Tip key={theme.id} label={theme.name}>
                <button
                  type="button"
                  aria-label={`${theme.name} palette`}
                  aria-pressed={themeId === theme.id}
                  onClick={() => setThemeId(theme.id)}
                  className={cn(
                    "icon-hit size-5 rounded-pill border transition-transform duration-150",
                    theme.swatchClass,
                    themeId === theme.id
                      ? "border-ink ring-2 ring-focus ring-offset-2 ring-offset-paper-2"
                      : "border-rule opacity-80 hover:opacity-100"
                  )}
                />
              </Tip>
            ))}
          </div>

          <div className="ml-auto flex items-center gap-1">
            <Tip label={fullscreen ? "Exit fullscreen" : "Fullscreen"}>
              <Button
                size="icon"
                variant="ghost"
                aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                onClick={onFullscreen}
              >
                {fullscreen ? (
                  <Minimize2 className="size-4" aria-hidden="true" />
                ) : (
                  <Maximize2 className="size-4" aria-hidden="true" />
                )}
              </Button>
            </Tip>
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
