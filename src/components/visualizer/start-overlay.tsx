import { useState } from "react";
import { AudioLines, Mic, Upload, Youtube } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuraStore } from "@/lib/visualizer/store";
import { THEMES, themeById } from "@/lib/visualizer/themes";
import { MODES } from "@/lib/visualizer/types";
import { prewarmYouTubeStream } from "@/lib/youtube";

export function StartOverlay({
  onMic,
  onUpload,
  onDemo,
  onYoutube,
}: {
  onMic: () => void;
  onUpload: () => void;
  onDemo: () => void;
  onYoutube: (url: string, linkMode?: "auto" | "single" | "playlist") => void;
}) {
  const [ytUrl, setYtUrl] = useState("");
  const [linkMode, setLinkMode] = useState<"auto" | "single" | "playlist">("auto");
  const error = useAuraStore((s) => s.error);
  const busy = useAuraStore((s) => s.busy);
  const mode = useAuraStore((s) => s.mode);
  const setMode = useAuraStore((s) => s.setMode);
  const themeId = useAuraStore((s) => s.themeId);
  const setThemeId = useAuraStore((s) => s.setThemeId);
  const activeTheme = themeById(themeId);

  return (
    <div
      className={cn(
        "relative z-10 flex w-full max-w-2xl flex-col items-center justify-center p-6 text-center animate-in fade-in slide-in-from-bottom-8 duration-700"
      )}
    >
      <div className="flex w-full flex-col items-center justify-center">
        <div
          className="stagger-in inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3.5 py-1 text-[11px] font-mono uppercase tracking-[0.25em] text-fg/80 backdrop-blur-md"
          style={{
            boxShadow: `0 0 24px rgba(${activeTheme.glow.join(",")}, 0.18)`,
          }}
        >
          <span>Client-Side Audio Studio</span>
        </div>

        <h1
          className="stagger-in mt-4 font-display text-5xl font-bold leading-tight tracking-display text-fg sm:text-7xl"
          style={{
            textShadow: `0 0 50px rgba(${activeTheme.glow.join(",")}, 0.35)`,
          }}
        >
          AURA
        </h1>
        <p className="stagger-in mt-3 max-w-md text-sm sm:text-base leading-relaxed text-muted text-pretty">
          Direct browser playback with real-time reactive visuals. Paste a YouTube link, drop a local audio file, or speak into your mic.
        </p>

        <form
          className="mt-5 sm:mt-7 flex w-full max-w-xl flex-col gap-2.5 sm:gap-3 rounded-2xl sm:rounded-3xl border border-white/10 bg-bg-elevated/60 p-3 sm:p-4 shadow-[0_20px_70px_rgba(0,0,0,0.65)] backdrop-blur-2xl transition-all focus-within:border-white/25"
          onSubmit={(e) => {
            e.preventDefault();
            if (ytUrl.trim()) {
              onYoutube(ytUrl.trim(), linkMode);
            }
          }}
        >
          {/* Top row: Input + Play Button */}
          <div className="flex w-full items-center gap-2">
            <div className="flex flex-1 items-center rounded-2xl border border-white/10 bg-black/50 px-3 sm:px-4 transition-colors focus-within:border-white/25">
              <Youtube className="mr-2 sm:mr-3 size-4 sm:size-5 shrink-0" style={{ color: activeTheme.accentHex }} />
              <input
                type="text"
                placeholder="Paste YouTube video or playlist link..."
                value={ytUrl}
                onChange={(e) => {
                  const val = e.target.value;
                  setYtUrl(val);
                  prewarmYouTubeStream(val);
                }}
                className="h-11 sm:h-12 flex-1 bg-transparent text-xs sm:text-base text-fg outline-none placeholder:text-muted/50"
                disabled={busy}
              />
            </div>
            <Button
              type="submit"
              variant="primary"
              className="h-11 sm:h-12 rounded-2xl px-4 sm:px-7 text-xs sm:text-sm font-semibold text-black shadow-xl shrink-0 transition-transform active:scale-95"
              style={{
                backgroundColor: activeTheme.accentHex,
                boxShadow: `0 0 25px rgba(${activeTheme.glow.join(",")}, 0.4)`,
              }}
              disabled={busy || !ytUrl.trim()}
            >
              {busy ? (
                <div className="size-5 animate-spin rounded-full border-2 border-black border-t-transparent" />
              ) : (
                "Launch"
              )}
            </Button>
          </div>

          {/* Bottom row: Explicit Single vs Playlist options */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-1">
            <span className="text-[11px] font-mono uppercase tracking-wider text-muted/70">
              Playback Mode:
            </span>
            <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-black/40 p-1">
              {(
                [
                  { id: "auto", label: "Auto-detect" },
                  { id: "single", label: "Single Track" },
                  { id: "playlist", label: "Playlist" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLinkMode(opt.id)}
                  className={cn(
                    "rounded-lg px-3 py-1 text-xs font-medium transition-all",
                    linkMode === opt.id
                      ? "bg-white/15 text-white shadow-sm"
                      : "text-muted hover:text-fg"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </form>

        {/* Source Buttons */}
        <div className="mt-6 flex w-full max-w-xl flex-wrap items-center justify-center gap-3">
          <Button
            variant="ghost"
            className="h-11 rounded-2xl bg-white/[0.04] hover:bg-white/[0.1] backdrop-blur-md border border-white/10 px-5"
            onClick={onUpload}
            disabled={busy}
          >
            <Upload className="mr-2 size-4" style={{ color: activeTheme.accentHex }} />
            Open Local Audio/Video
          </Button>
          <Button
            variant="ghost"
            className="h-11 rounded-2xl bg-white/[0.04] hover:bg-white/[0.1] backdrop-blur-md border border-white/10 px-5"
            onClick={onMic}
            disabled={busy}
          >
            <Mic className="mr-2 size-4" style={{ color: activeTheme.accentHex }} />
            Live Microphone
          </Button>
          <Button
            variant="ghost"
            className="h-11 rounded-2xl bg-white/[0.04] hover:bg-white/[0.1] backdrop-blur-md border border-white/10 px-5"
            onClick={onDemo}
            disabled={busy}
          >
            <AudioLines className="mr-2 size-4" style={{ color: activeTheme.accentHex }} />
            Synth Demo Pulse
          </Button>
        </div>

        {/* Visualizer Preview Mode & Theme Selector right on the home screen */}
        <div className="mt-8 flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-black/35 px-5 py-3.5 backdrop-blur-xl">
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium transition-all",
                  mode === m.id
                    ? "bg-white/20 text-white shadow-inner"
                    : "text-white/50 hover:bg-white/10 hover:text-white"
                )}
              >
                {m.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2.5">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setThemeId(t.id)}
                title={t.name}
                aria-label={t.name}
                className={cn(
                  "size-5 rounded-full border border-white/25 transition-transform hover:scale-115",
                  themeId === t.id && "scale-115 ring-2 ring-white ring-offset-2 ring-offset-black"
                )}
                style={{
                  background: `linear-gradient(135deg, rgb(${t.low.join()}), rgb(${t.high.join()}))`,
                }}
              />
            ))}
          </div>
        </div>

        {error ? (
          <p
            role="alert"
            className="mt-6 max-w-md rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-xs sm:text-sm leading-snug text-danger"
          >
            {error}
          </p>
        ) : (
          <p className="mt-6 font-mono text-[11px] text-subtle opacity-65">
            Space play/pause · F fullscreen · M mic · 1–6 visual modes
          </p>
        )}
      </div>
    </div>
  );
}
