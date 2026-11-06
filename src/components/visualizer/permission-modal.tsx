import { useState } from "react";
import { CheckCircle2, Play, Sparkles, Volume2, Waves, X } from "lucide-react";
import { useAuraStore } from "@/lib/visualizer/store";
import { themeById } from "@/lib/visualizer/themes";

export function PermissionModal({
  isOpen,
  onClose,
  onAcceptAudio,
  onDirectPlay,
}: {
  isOpen: boolean;
  onClose: () => void;
  onAcceptAudio: () => void;
  onDirectPlay: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const themeId = useAuraStore((s) => s.themeId);
  const activeTheme = themeById(themeId);

  if (!isOpen) return null;

  const handleAccept = async () => {
    setLoading(true);
    try {
      await onAcceptAudio();
    } finally {
      setLoading(false);
      onClose();
    }
  };

  const handleDirect = () => {
    onDirectPlay();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200">
      {/* Dark Blur Backdrop */}
      <div className="absolute inset-0 bg-black/80 backdrop-blur-xl" onClick={onClose} />

      {/* Modal Dialog Card */}
      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-white/20 bg-bg-elevated/95 p-6 sm:p-7 shadow-[0_0_90px_rgba(0,0,0,0.9)] backdrop-blur-2xl transition-all">
        {/* Ambient Top Glow */}
        <div
          className="pointer-events-none absolute -inset-px rounded-3xl opacity-35"
          style={{
            background: `radial-gradient(circle at top, ${activeTheme.accentHex}40, transparent 70%)`,
          }}
        />

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute right-5 top-5 rounded-full p-2 text-muted transition-colors hover:bg-white/10 hover:text-fg"
          aria-label="Close"
        >
          <X className="size-5" />
        </button>

        {/* Header Badge & Title */}
        <div className="relative flex flex-col items-center text-center">
          <div
            className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1 text-[11px] font-mono uppercase tracking-[0.2em] shadow-inner"
            style={{ color: activeTheme.accentHex }}
          >
            <Sparkles className="size-3.5" />
            <span>Audio Visualizer Access</span>
          </div>

          <h2 className="mt-3.5 text-xl sm:text-2xl font-bold tracking-tight text-fg">
            Enable Live Audio & Visualizer
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-muted max-w-md leading-relaxed">
            Allow browser audio capture to sync bit-exact real-time frequency spectrum and crystal-clear sound directly from this tab.
          </p>
        </div>

        {/* 2-Step Interactive Guide Box */}
        <div className="relative mt-5 flex flex-col gap-2.5 rounded-2xl border border-white/10 bg-black/45 p-4 text-xs">
          <div className="flex items-start gap-3">
            <div
              className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white/10 font-mono text-[11px] font-bold"
              style={{ color: activeTheme.accentHex }}
            >
              1
            </div>
            <p className="text-fg/90 leading-snug">
              Click <strong className="text-white">"Allow Audio & Start"</strong> below.
            </p>
          </div>

          <div className="flex items-start gap-3">
            <div
              className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white/10 font-mono text-[11px] font-bold"
              style={{ color: activeTheme.accentHex }}
            >
              2
            </div>
            <div className="text-fg/90 leading-snug">
              In the browser prompt, check <strong className="text-accent">"Also share tab audio"</strong>, select this tab, and click <strong className="text-white">Share</strong>.
            </div>
          </div>
        </div>

        {/* Feature Highlights */}
        <div className="relative mt-4 grid grid-cols-2 gap-2 text-[11px] text-muted/80">
          <div className="flex items-center gap-2 rounded-xl bg-white/[0.03] border border-white/5 px-3 py-2">
            <Waves className="size-4 text-emerald-400 shrink-0" />
            <span>Bit-Exact Hardware FFT</span>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-white/[0.03] border border-white/5 px-3 py-2">
            <Volume2 className="size-4 text-accent shrink-0" />
            <span>Studio Sound & HD Video</span>
          </div>
        </div>

        {/* Actions */}
        <div className="relative mt-6 flex flex-col gap-2.5">
          {/* Primary Permission Button */}
          <button
            type="button"
            disabled={loading}
            onClick={handleAccept}
            className="group flex w-full items-center justify-center gap-2.5 rounded-2xl py-3.5 px-5 text-sm font-bold text-black shadow-2xl transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
            style={{
              backgroundColor: activeTheme.accentHex,
              boxShadow: `0 0 35px rgba(${activeTheme.glow.join(",")}, 0.55)`,
            }}
          >
            {loading ? (
              <div className="size-5 animate-spin rounded-full border-2 border-black border-t-transparent" />
            ) : (
              <>
                <CheckCircle2 className="size-5" />
                <span>Allow Audio & Start</span>
              </>
            )}
          </button>

          {/* Secondary Direct Play Button */}
          <button
            type="button"
            onClick={handleDirect}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 py-2.5 px-4 text-xs font-semibold text-muted transition-colors hover:bg-white/10 hover:text-fg active:scale-[0.98]"
          >
            <Play className="size-3.5 fill-current" />
            <span>Play Video Directly (Standard Mode)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
