import { useState } from "react";
import { AudioLines, Loader2, Mic, Upload, X, Youtube } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuraStore } from "@/lib/visualizer/store";
import { themeById } from "@/lib/visualizer/themes";
import { prewarmYouTubeStream } from "@/lib/youtube";

export function SearchModal({
  isOpen,
  onClose,
  onPlay,
  onUpload,
  onMic,
  onDemo,
}: {
  isOpen: boolean;
  onClose: () => void;
  onPlay: (url: string, linkMode?: "auto" | "single" | "playlist") => void;
  onUpload?: () => void;
  onMic?: () => void;
  onDemo?: () => void;
}) {
  const [url, setUrl] = useState("");
  const [linkMode, setLinkMode] = useState<"auto" | "single" | "playlist">("auto");
  const [loading, setLoading] = useState(false);
  const themeId = useAuraStore((s) => s.themeId);
  const activeTheme = themeById(themeId);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    const submitted = url.trim();
    setLoading(true);
    setUrl("");
    setLoading(false);
    onClose();
    onPlay(submitted, linkMode);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-md" onClick={onClose} />

      {/* Modal Container */}
      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-white/15 bg-bg-elevated/95 shadow-[0_0_80px_rgba(0,0,0,0.85)] backdrop-blur-2xl transition-all">
        <div
          className="pointer-events-none absolute -inset-px rounded-3xl opacity-30"
          style={{
            background: `radial-gradient(circle at top, ${activeTheme.accentHex}33, transparent 70%)`,
          }}
        />

        <div className="relative flex items-center justify-between border-b border-white/[0.08] px-6 py-4 bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div
              className="flex size-9 items-center justify-center rounded-xl bg-white/5 shadow-inner"
              style={{ color: activeTheme.accentHex }}
            >
              <Youtube className="size-5" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-wide text-fg">Switch Audio Source</h2>
              <p className="text-[11px] text-muted">Play directly from your browser</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-muted transition-colors hover:bg-white/10 hover:text-fg"
          >
            <X className="size-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="relative p-6">
          <label className="mb-2 block text-xs font-medium text-muted">
            YouTube Video, Music, or Playlist URL
          </label>
          <div className="group relative flex items-center">
            <Youtube
              className="absolute left-4 z-10 size-5 text-muted transition-colors"
              style={{ color: url ? activeTheme.accentHex : undefined }}
            />
            <input
              type="text"
              autoFocus
              placeholder="https://youtube.com/watch?v=... or playlist link"
              className="relative w-full rounded-2xl border border-white/15 bg-black/50 py-3.5 pl-12 pr-4 text-sm text-fg placeholder:text-muted/50 backdrop-blur-sm transition-all focus:border-white/35 focus:bg-black/70 focus:outline-none"
              value={url}
              onChange={(e) => {
                const val = e.target.value;
                setUrl(val);
                prewarmYouTubeStream(val);
              }}
              disabled={loading}
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-black/40 p-1">
              {(
                [
                  { id: "auto", label: "Auto" },
                  { id: "single", label: "Single" },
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
                      ? "bg-white/15 text-white"
                      : "text-muted hover:text-fg"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={!url.trim() || loading}
              className="relative flex items-center justify-center gap-2 rounded-2xl px-6 py-2.5 text-xs font-bold text-black transition-all hover:scale-105 active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
              style={{
                backgroundColor: activeTheme.accentHex,
                boxShadow: `0 0 20px rgba(${activeTheme.glow.join(",")}, 0.35)`,
              }}
            >
              {loading ? <Loader2 className="size-4 animate-spin" /> : null}
              Play in Browser
            </button>
          </div>

          {/* Quick switch to Local File / Mic / Synth */}
          <div className="mt-6 border-t border-white/10 pt-5">
            <p className="mb-3 text-[11px] font-mono uppercase tracking-wider text-muted/70">
              Or switch to another local source
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              {onUpload && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onUpload();
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-white/[0.03] p-3 text-xs font-medium text-fg/85 transition-colors hover:bg-white/[0.08] hover:text-white"
                >
                  <Upload className="size-4" style={{ color: activeTheme.accentHex }} />
                  <span>Local File</span>
                </button>
              )}
              {onMic && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onMic();
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-white/[0.03] p-3 text-xs font-medium text-fg/85 transition-colors hover:bg-white/[0.08] hover:text-white"
                >
                  <Mic className="size-4" style={{ color: activeTheme.accentHex }} />
                  <span>Microphone</span>
                </button>
              )}
              {onDemo && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onDemo();
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-white/[0.03] p-3 text-xs font-medium text-fg/85 transition-colors hover:bg-white/[0.08] hover:text-white"
                >
                  <AudioLines className="size-4" style={{ color: activeTheme.accentHex }} />
                  <span>Synth Demo</span>
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
