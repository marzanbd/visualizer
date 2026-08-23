import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AudioLines,
  BarChart3,
  Circle,
  Maximize2,
  Mic,
  Minimize2,
  Orbit,
  Pause,
  Play,
  SlidersHorizontal,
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
import type { VizMode } from "@/lib/visualizer/types";

const MODE_ICONS: Record<VizMode, typeof Circle> = {
  halo: Circle,
  spectrum: BarChart3,
  orbit: Orbit,
  ribbon: Waves,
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
  const sensitivity = useAuraStore((s) => s.sensitivity);
  const volume = useAuraStore((s) => s.volume);
  const fileName = useAuraStore((s) => s.fileName);
  const duration = useAuraStore((s) => s.duration);
  const currentTime = useAuraStore((s) => s.currentTime);
  const fullscreen = useAuraStore((s) => s.fullscreen);
  const panel = useAuraStore((s) => s.panel);
  const setMode = useAuraStore((s) => s.setMode);
  const setThemeId = useAuraStore((s) => s.setThemeId);
  const setSensitivity = useAuraStore((s) => s.setSensitivity);
  const setVolume = useAuraStore((s) => s.setVolume);
  const setPanel = useAuraStore((s) => s.setPanel);
  const setUiPinned = useAuraStore((s) => s.setUiPinned);

  const [visible, setVisible] = useState(true);
  const hideTimer = useRef<number | null>(null);
  const pinned = useRef(false);
  const active = source !== "idle";

  useEffect(() => {
    if (!active) {
      setVisible(true);
      return;
    }
    const bump = () => {
      if (pinned.current) {
        setVisible(true);
        return;
      }
      setVisible(true);
      if (hideTimer.current) window.clearTimeout(hideTimer.current);
      hideTimer.current = window.setTimeout(() => setVisible(false), 2800);
    };
    bump();
    window.addEventListener("mousemove", bump);
    window.addEventListener("pointerdown", bump);
    return () => {
      window.removeEventListener("mousemove", bump);
      window.removeEventListener("pointerdown", bump);
      if (hideTimer.current) window.clearTimeout(hideTimer.current);
    };
  }, [active]);

  if (!active) return null;

  const canTransport = source === "file" || source === "demo" || source === "youtube";
  const hasTimeline = source === "file" || source === "youtube";
  const progress = duration > 0 ? currentTime / duration : 0;

  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-x-0 bottom-0 z-20 dock-safe px-4",
        "transition-[opacity,transform] duration-fast ease-smooth-out",
        visible ? "opacity-100" : "opacity-0 translate-y-2",
      )}
    >
      <div
        className="pointer-events-auto mx-auto flex w-full max-w-3xl flex-col gap-2"
        onMouseEnter={() => {
          pinned.current = true;
          setUiPinned(true);
          setVisible(true);
        }}
        onMouseLeave={() => {
          pinned.current = false;
          setUiPinned(false);
        }}
      >
        {hasTimeline ? (
          <div className="flex items-center gap-3 px-1">
            <p className="min-w-0 flex-1 truncate text-xs text-muted">{fileName}</p>
            <p className="shrink-0 font-mono text-xs tabular-nums text-subtle">
              {formatTime(currentTime)} / {formatTime(duration)}
            </p>
          </div>
        ) : null}

        {hasTimeline ? (
          <button
            type="button"
            aria-label="Seek"
            className="relative h-3 w-full"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = (e.clientX - rect.left) / rect.width;
              onSeek(ratio);
            }}
          >
            <span className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 overflow-hidden rounded-full bg-fg/10">
              <span
                className="block h-full bg-accent"
                style={{ width: `${Math.min(100, progress * 100)}%` }}
              />
            </span>
          </button>
        ) : null}

        <div className="flex flex-wrap items-center gap-1 rounded-2xl bg-bg-elevated/90 p-2 shadow-panel">
          <Tip label={source === "mic" ? "Listening" : "Microphone"}>
            <Button
              size="icon"
              variant={source === "mic" ? "primary" : "ghost"}
              aria-label="Use microphone"
              aria-pressed={source === "mic"}
              onClick={onMic}
            >
              <Mic className="size-4" />
            </Button>
          </Tip>
          <Tip label="Open a track">
            <Button
              size="icon"
              variant="ghost"
              aria-label="Open a track"
              onClick={onUpload}
            >
              <Upload className="size-4" />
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
                <span className="relative size-4">
                  <Pause
                    className={cn(
                      "absolute inset-0 size-4 transition-[opacity,transform,filter] duration-fast ease-in-out",
                      playing
                        ? "opacity-100 scale-100 blur-0"
                        : "opacity-0 scale-[0.25] blur-[4px]",
                    )}
                  />
                  <Play
                    className={cn(
                      "absolute inset-0 size-4 ml-px transition-[opacity,transform,filter] duration-fast ease-in-out",
                      playing
                        ? "opacity-0 scale-[0.25] blur-[4px]"
                        : "opacity-100 scale-100 blur-0",
                    )}
                  />
                </span>
              </Button>
            </Tip>
          ) : (
            <span className="inline-flex size-11 items-center justify-center text-muted">
              <AudioLines className="size-4" />
            </span>
          )}

          <div className="ml-2 flex items-center gap-2 pr-2">
             <Tip label="Volume">
                <SlidersHorizontal className="size-3 text-muted" />
             </Tip>
             <div className="w-16 sm:w-24">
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

          <span className="mx-1 hidden h-5 w-px bg-border sm:block" />

          <div role="tablist" aria-label="Visualization mode" className="flex items-center">
            {(["halo", "spectrum", "orbit", "ribbon"] as VizMode[]).map((id) => {
              const Icon = MODE_ICONS[id];
              const on = mode === id;
              return (
                <Tip key={id} label={labelMode(id)}>
                  <Button
                    size="icon"
                    variant={on ? "quiet" : "ghost"}
                    aria-label={labelMode(id)}
                    aria-pressed={on}
                    onClick={() => setMode(id)}
                  >
                    <Icon className="size-4" />
                  </Button>
                </Tip>
              );
            })}
          </div>

          <span className="mx-1 hidden h-5 w-px bg-border sm:block" />

          <div className="hidden items-center gap-1 sm:flex" aria-label="Color theme">
            {THEMES.map((theme) => (
              <Tip key={theme.id} label={theme.name}>
                <button
                  type="button"
                  aria-label={theme.name}
                  aria-pressed={themeId === theme.id}
                  onClick={() => setThemeId(theme.id)}
                  className={cn(
                    "relative size-11 rounded-md transition-[background-color,transform] duration-quick ease-out hover:bg-fg/10 active:scale-[0.96]",
                    themeId === theme.id && "bg-fg/10",
                  )}
                >
                  <span
                    className={cn(
                      "mx-auto block size-3.5 rounded-full",
                      theme.swatchClass,
                      themeId === theme.id && "ring-2 ring-fg ring-offset-2 ring-offset-bg-elevated",
                    )}
                  />
                </button>
              </Tip>
            ))}
          </div>

          <div className="ml-auto flex items-center gap-1">
            <Tip label="Sensitivity and themes">
              <Button
                size="icon"
                variant={panel === "more" ? "quiet" : "ghost"}
                aria-label="More controls"
                aria-expanded={panel === "more"}
                onClick={() => setPanel(panel === "more" ? "none" : "more")}
              >
                <SlidersHorizontal className="size-4" />
              </Button>
            </Tip>
            <Tip label={fullscreen ? "Exit fullscreen" : "Fullscreen"}>
              <Button
                size="icon"
                variant="ghost"
                aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                onClick={onFullscreen}
              >
                {fullscreen ? (
                  <Minimize2 className="size-4" />
                ) : (
                  <Maximize2 className="size-4" />
                )}
              </Button>
            </Tip>
          </div>
        </div>

        <div
          className={cn(
            "overflow-hidden rounded-2xl bg-bg-elevated/90 shadow-panel transition-[opacity,transform,max-height] duration-fast ease-smooth-out",
            panel === "more"
              ? "max-h-72 opacity-100"
              : "pointer-events-none max-h-0 opacity-0",
          )}
        >
          <div className="grid gap-4 p-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="flex items-center justify-between text-xs text-muted">
                Sensitivity
                <span className="font-mono tabular-nums text-subtle">
                  {sensitivity.toFixed(2)}
                </span>
              </span>
              <Slider
                min={0.4}
                max={2.4}
                step={0.02}
                value={[sensitivity]}
                onValueChange={(v) => setSensitivity(v[0] ?? 1)}
                aria-label="Sensitivity"
              />
            </label>
            {/* Volume moved to main dock */}
            <div className="flex items-center gap-1 sm:hidden" aria-label="Color theme">
              {THEMES.map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  aria-label={theme.name}
                  aria-pressed={themeId === theme.id}
                  onClick={() => setThemeId(theme.id)}
                  className="relative size-11 rounded-lg"
                >
                  <span
                    className={cn(
                      "mx-auto block size-4 rounded-full",
                      theme.swatchClass,
                      themeId === theme.id && "ring-2 ring-fg ring-offset-2 ring-offset-bg-elevated",
                    )}
                  />
                </button>
              ))}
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

function labelMode(id: VizMode) {
  if (id === "halo") return "Halo";
  if (id === "spectrum") return "Bars";
  if (id === "orbit") return "Orbit";
  return "Wave";
}
