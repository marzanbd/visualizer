import { useRef, useState } from "react";
import { AudioLines, Link2, Mic, Radio, Upload } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { useAuraStore } from "@/lib/visualizer/store";
import { THEMES } from "@/lib/visualizer/themes";
import { MODES } from "@/lib/visualizer/types";
import { inspectYouTubeInput, isExtensionEnv, prewarmYouTubeStream } from "@/lib/youtube";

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
  const [localError, setLocalError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const error = useAuraStore((s) => s.error);
  const setError = useAuraStore((s) => s.setError);
  const busy = useAuraStore((s) => s.busy);
  const mode = useAuraStore((s) => s.mode);
  const setMode = useAuraStore((s) => s.setMode);
  const themeId = useAuraStore((s) => s.themeId);
  const setThemeId = useAuraStore((s) => s.setThemeId);
  const sensitivity = useAuraStore((s) => s.sensitivity);
  const setSensitivity = useAuraStore((s) => s.setSensitivity);

  const inspection = inspectYouTubeInput(ytUrl);
  const inExtension = isExtensionEnv();

  let detectionHint = "Supports YouTube videos, YouTube Music tracks, and full playlists.";
  if (inspection.kind === "invalid") {
    detectionHint = "Paste a YouTube watch, youtu.be, or playlist URL.";
  } else if (inspection.kind === "single") {
    detectionHint = "Single track detected. Ready to launch.";
  } else if (inspection.kind === "playlist") {
    detectionHint = "Playlist detected. Full track queue will load automatically.";
  } else if (inspection.kind === "video-in-playlist") {
    if (linkMode === "single") {
      detectionHint = "Track in playlist detected. Playing only this single track.";
    } else if (linkMode === "playlist") {
      detectionHint = "Track in playlist detected. Loading the full playlist from this song.";
    } else if (inspection.isRadioMix) {
      detectionHint = "Radio mix detected. Auto plays the single track; choose Playlist for the mix.";
    } else {
      detectionHint = "Track in playlist detected. Auto loads the full playlist from this song.";
    }
  }

  const activeError = localError || error;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = ytUrl.trim();
    if (!trimmed) {
      setLocalError("Paste a YouTube video or playlist URL to launch.");
      inputRef.current?.focus();
      return;
    }
    if (!inspection.valid) {
      setLocalError("That link does not look like a YouTube video or playlist URL.");
      inputRef.current?.focus();
      return;
    }
    setLocalError(null);
    onYoutube(trimmed, linkMode);
  };

  return (
    <div className="relative z-10 flex h-full w-full flex-col justify-between overflow-y-auto">
      {/* Top Studio Header Bar */}
      <header className="studio-bar shrink-0">
        <div className="container flex min-h-14 flex-wrap items-center justify-between gap-2.5 py-2 sm:gap-4">
          <div className="flex items-center gap-2.5">
            <span
              className="flex size-8 items-center justify-center rounded-part border border-rule bg-well text-accent"
              aria-hidden="true"
            >
              <AudioLines className="size-4" />
            </span>
            <span className="font-display text-lg font-medium tracking-display text-ink">
              AURA
            </span>
            <span className="text-sm text-muted">
              {inExtension ? "Chrome Extension" : "Audio Studio"}
            </span>
          </div>

          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-3">
            <div role="tablist" aria-label="Visualizer scope mode" className="seg-rail max-w-full">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={mode === m.id}
                  onClick={() => setMode(m.id)}
                  className={cn("seg-item", mode === m.id && "seg-item--accent")}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2" role="group" aria-label="Studio theme palette">
              {THEMES.map((t) => {
                const selected = themeId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    title={t.name}
                    aria-label={`${t.name} palette`}
                    aria-pressed={selected}
                    onClick={() => setThemeId(t.id)}
                    className={cn(
                      "icon-hit size-5 rounded-pill border transition-transform duration-200",
                      t.swatchClass,
                      selected
                        ? "border-ink ring-2 ring-focus ring-offset-2 ring-offset-paper-2"
                        : "border-rule opacity-80 hover:opacity-100"
                    )}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </header>

      {/* Main Machined Studio Launch Workbench */}
      <main className="container flex flex-1 items-center py-6 sm:py-8 lg:py-10">
        <div className="grid w-full grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-10">
          {/* Left Column: Statement + Local Sources */}
          <div className="flex flex-col gap-5 lg:col-span-6 lg:gap-6">
            <div className="flex flex-col gap-3">
              <h1 className="font-display text-display font-normal tracking-display text-ink">
                Sound, made visible.
              </h1>
              <p className="max-w-[52ch] text-md leading-relaxed text-muted">
                Play any YouTube single track or full playlist, open a local media file, or feed live microphone audio into six real-time scopes.
              </p>
            </div>

            {/* Direct Source Deck */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={onUpload}
                disabled={busy}
                className="btn-machined"
              >
                <Upload className="size-4 text-accent" aria-hidden="true" />
                <span>Open local file</span>
              </button>
              <button
                type="button"
                onClick={onMic}
                disabled={busy}
                className="btn-machined"
              >
                <Mic className="size-4 text-accent" aria-hidden="true" />
                <span>Live microphone</span>
              </button>
              <button
                type="button"
                onClick={onDemo}
                disabled={busy}
                className="btn-machined"
              >
                <Radio className="size-4 text-accent" aria-hidden="true" />
                <span>Synth pulse</span>
              </button>
            </div>

            {/* Desktop Keyboard Reference (hidden on narrow touch screens) */}
            <dl className="hidden flex-wrap items-center gap-x-6 gap-y-2 border-t border-rule pt-4 text-sm text-muted md:flex">
              <div className="flex items-center gap-2">
                <dt>
                  <kbd className="studio-kbd">Space</kbd>
                </dt>
                <dd>Play or pause</dd>
              </div>
              <div className="flex items-center gap-2">
                <dt>
                  <kbd className="studio-kbd">F</kbd>
                </dt>
                <dd>Fullscreen</dd>
              </div>
              <div className="flex items-center gap-2">
                <dt>
                  <kbd className="studio-kbd">M</kbd>
                </dt>
                <dd>Microphone</dd>
              </div>
              <div className="flex items-center gap-2">
                <dt>
                  <kbd className="studio-kbd">1 to 6</kbd>
                </dt>
                <dd>Visual modes</dd>
              </div>
            </dl>
          </div>

          {/* Right Column: Ribbon Machined YouTube Input Console */}
          <section
            aria-label="YouTube link deck"
            className="studio-panel flex flex-col gap-5 p-5 sm:p-6 lg:col-span-6"
          >
            <div className="flex items-center gap-2.5 border-b border-rule pb-4">
              <Link2 className="size-4 shrink-0 text-accent" aria-hidden="true" />
              <h2 className="font-display text-title font-medium text-ink">
                YouTube single or playlist
              </h2>
            </div>

            <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
              <div className="flex flex-col gap-2">
                <label htmlFor="aura-yt-input" className="text-sm font-medium text-ink-2">
                  Track or playlist URL
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    ref={inputRef}
                    id="aura-yt-input"
                    name="youtubeUrl"
                    type="url"
                    inputMode="url"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="https://youtube.com/watch?v=… or playlist URL"
                    value={ytUrl}
                    aria-invalid={Boolean(activeError) || inspection.kind === "invalid"}
                    aria-describedby="aura-yt-helper"
                    onChange={(e) => {
                      const val = e.target.value;
                      setYtUrl(val);
                      if (localError) setLocalError(null);
                      if (error) setError(null);
                      prewarmYouTubeStream(val);
                    }}
                    disabled={busy}
                    className="studio-input sm:flex-1"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    aria-busy={busy}
                    className="btn-primary shrink-0"
                  >
                    {busy ? (
                      <>
                        <span className="studio-spinner keep-motion" aria-hidden="true" />
                        <span>Loading…</span>
                      </>
                    ) : (
                      <span>Launch</span>
                    )}
                  </button>
                </div>

                {/* Reserved helper / error line (F14) */}
                <p
                  id="aura-yt-helper"
                  role={activeError ? "alert" : "status"}
                  aria-live="polite"
                  className={cn(
                    "min-h-[1lh] text-sm leading-snug",
                    activeError || inspection.kind === "invalid" ? "text-error" : "text-muted"
                  )}
                >
                  {activeError || detectionHint}
                </p>
              </div>

              {/* Explicit Playback Mode Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule-2 pt-4">
                <span className="text-sm font-medium text-muted">Playback mode</span>
                <div role="radiogroup" aria-label="Playback mode" className="seg-rail">
                  {(
                    [
                      { id: "auto", label: "Auto" },
                      { id: "single", label: "Single track" },
                      { id: "playlist", label: "Playlist" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={linkMode === opt.id}
                      onClick={() => setLinkMode(opt.id)}
                      className="seg-item"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Machined Gain Fader Preview */}
              <div className="studio-well flex items-center justify-between gap-4 px-4 py-2">
                <label htmlFor="aura-idle-gain" className="shrink-0 text-sm font-medium text-muted">
                  Input gain
                </label>
                <div className="max-w-52 flex-1">
                  <Slider
                    id="aura-idle-gain"
                    min={0.4}
                    max={2.4}
                    step={0.05}
                    value={[sensitivity]}
                    onValueChange={(v) => setSensitivity(v[0] ?? 1.2)}
                    aria-label="Visualizer input gain"
                  />
                </div>
                <span className="num w-11 text-right font-outlier text-sm text-ink">
                  {sensitivity.toFixed(1)}×
                </span>
              </div>
            </form>
          </section>
        </div>
      </main>

      {/* Quiet bottom status bar */}
      <footer className="shrink-0 border-t border-rule-2 bg-paper">
        <div className="container flex min-h-11 items-center justify-between gap-4 py-2 text-sm text-muted">
          <span>Direct playback with real-time FFT spectrum</span>
          <span className="num font-outlier text-xs text-muted">2048-point FFT</span>
        </div>
      </footer>
    </div>
  );
}
