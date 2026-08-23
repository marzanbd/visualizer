import { useState } from "react";
import { AudioLines, Mic, Upload, Youtube } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuraStore } from "@/lib/visualizer/store";

export function StartOverlay({
  onMic,
  onUpload,
  onDemo,
  onYoutube,
}: {
  onMic: () => void;
  onUpload: () => void;
  onDemo: () => void;
  onYoutube: (url: string) => void;
}) {
  const [ytUrl, setYtUrl] = useState("");
  const [linkMode, setLinkMode] = useState<"auto" | "single" | "playlist">("auto");
  const source = useAuraStore((s) => s.source);
  const error = useAuraStore((s) => s.error);
  const busy = useAuraStore((s) => s.busy);
  const visible = source === "idle";

  return (
    <div
      className={cn(
        "relative z-10 flex w-full max-w-2xl flex-col items-center justify-center p-6 text-center animate-in fade-in slide-in-from-bottom-8 duration-1000",
      )}
    >
      <div className="flex w-full flex-col items-center justify-center">
        <p className="stagger-in font-mono text-xs tracking-widest text-muted uppercase">
          Visualizer
        </p>
        <h1 className="stagger-in mt-3 font-display text-5xl font-semibold leading-tight tracking-display text-fg sm:text-7xl">
          AURA
        </h1>
        <p className="stagger-in mt-4 max-w-sm text-base leading-normal text-muted text-pretty">
          Sound, made visible. Listen through the microphone or open a track.
        </p>

        <form 
          className="mt-8 flex w-full max-w-xl flex-col gap-3 rounded-2xl border border-border/40 bg-bg-elevated/40 p-4 shadow-2xl backdrop-blur-xl transition-all focus-within:border-accent/50 focus-within:ring-2 focus-within:ring-accent/20"
          onSubmit={(e) => {
            e.preventDefault();
            if (ytUrl) {
              let finalUrl = ytUrl;
              if (linkMode === "single") {
                try {
                  const parsed = new URL(finalUrl);
                  parsed.searchParams.delete("list");
                  parsed.searchParams.delete("index");
                  finalUrl = parsed.toString();
                } catch {
                  // ignore parse error, just use it
                }
              }
              onYoutube(finalUrl);
            }
          }}
        >
          {/* Top row: Input + Play Button */}
          <div className="flex w-full items-center gap-2">
            <div className="flex flex-1 items-center px-4 bg-bg/50 rounded-xl border border-border/20">
             <Youtube className="mr-3 size-5 text-muted" />
             <input
               type="text"
               placeholder="Paste YouTube or YouTube Music Link..."
               value={ytUrl}
               onChange={(e) => setYtUrl(e.target.value)}
               className="h-12 flex-1 bg-transparent text-base text-fg outline-none placeholder:text-muted/60"
               disabled={busy}
             />
            </div>
            <Button
              type="submit"
              variant="primary"
              className="h-12 rounded-xl bg-fg px-8 text-bg hover:bg-fg/90 shadow-xl shrink-0"
              disabled={busy || !ytUrl}
            >
              {busy ? (
                <div className="size-5 animate-spin rounded-full border-2 border-bg border-t-fg/20" />
              ) : (
                "Play"
              )}
            </Button>
          </div>
          
          {/* Bottom row: Explicit Single vs Playlist options */}
          <div className="flex items-center justify-center w-full mt-1">
            <div className="flex items-center gap-2 bg-bg/50 p-1 rounded-xl border border-border/10">
               <button
                 type="button"
                 onClick={() => setLinkMode("auto")}
                 className={cn("px-4 py-1.5 rounded-lg text-xs font-medium transition-all", linkMode === "auto" ? "bg-accent text-bg shadow-sm" : "text-muted hover:text-fg")}
               >
                 Auto-detect
               </button>
               <button
                 type="button"
                 onClick={() => setLinkMode("single")}
                 className={cn("px-4 py-1.5 rounded-lg text-xs font-medium transition-all", linkMode === "single" ? "bg-accent text-bg shadow-sm" : "text-muted hover:text-fg")}
               >
                 Single Track
               </button>
               <button
                 type="button"
                 onClick={() => setLinkMode("playlist")}
                 className={cn("px-4 py-1.5 rounded-lg text-xs font-medium transition-all", linkMode === "playlist" ? "bg-accent text-bg shadow-sm" : "text-muted hover:text-fg")}
               >
                 Playlist
               </button>
            </div>
          </div>
        </form>

        <div className="mt-12 flex w-full max-w-lg flex-wrap items-center justify-center gap-4">
          <Button
            variant="ghost"
            className="h-12 rounded-xl bg-bg/50 backdrop-blur-md border border-border/20"
            onClick={onMic}
            disabled={busy}
          >
            <Mic className="mr-2 size-4" />
            Microphone
          </Button>
          <Button
            variant="ghost"
            className="h-12 rounded-xl bg-bg/50 backdrop-blur-md border border-border/20"
            onClick={onUpload}
            disabled={busy}
          >
            <Upload className="mr-2 size-4" />
            Open local track
          </Button>
          <Button
            variant="ghost"
            className="h-12 rounded-xl bg-bg/50 backdrop-blur-md border border-border/20"
            onClick={onDemo}
            disabled={busy}
          >
            <AudioLines className="mr-2 size-4" />
            Play demo pulse
          </Button>
        </div>

        {error ? (
          <p
            role="alert"
            className="mt-8 max-w-sm rounded-lg bg-danger/10 px-4 py-3 text-sm leading-snug text-danger text-pretty"
          >
            {error}
          </p>
        ) : (
          <p className="mt-10 font-mono text-xs text-subtle opacity-60">
            Space play · F fullscreen · 1–4 modes
          </p>
        )}
      </div>
    </div>
  );
}
