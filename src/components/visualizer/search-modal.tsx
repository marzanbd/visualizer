import { useEffect, useRef, useState } from "react";
import { AudioLines, Link2, Mic, Upload, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { inspectYouTubeInput, prewarmYouTubeStream } from "@/lib/youtube";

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
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  const [linkMode, setLinkMode] = useState<"auto" | "single" | "playlist">("auto");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
      requestAnimationFrame(() => inputRef.current?.focus());
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const inspection = inspectYouTubeInput(url);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const submitted = url.trim();
    if (!submitted) {
      setLocalError("Paste a YouTube video or playlist link to launch.");
      inputRef.current?.focus();
      return;
    }
    if (!inspection.valid) {
      setLocalError("That link does not look like a YouTube video or playlist URL.");
      inputRef.current?.focus();
      return;
    }
    setLocalError(null);
    setUrl("");
    onClose();
    onPlay(submitted, linkMode);
  };

  let helperText = "Supports single videos, YouTube Music links, and full playlists.";
  if (localError) {
    helperText = localError;
  } else if (inspection.kind === "single") {
    helperText = "Single track detected.";
  } else if (inspection.kind === "playlist") {
    helperText = "Playlist detected. Full queue will load.";
  } else if (inspection.kind === "video-in-playlist") {
    helperText =
      linkMode === "single"
        ? "Playing only this single track."
        : "Loading the full playlist starting at this track.";
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="aura-source-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
      className="studio-dialog"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-4 border-b border-rule px-6 py-4">
        <div className="flex items-center gap-3 min-w-0">
          <span
            className="flex size-9 shrink-0 items-center justify-center rounded-part border border-rule bg-well text-accent"
            aria-hidden="true"
          >
            <Link2 className="size-4" />
          </span>
          <div className="min-w-0">
            <h2 id="aura-source-dialog-title" className="font-display text-title font-medium text-ink">
              Switch audio source
            </h2>
            <p className="text-sm text-muted">Load a YouTube track, playlist, or local source</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close source dialog"
          className="btn-quiet icon-hit size-9 p-0"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="flex flex-col gap-5 p-6" noValidate>
        <div className="flex flex-col gap-2">
          <label htmlFor="aura-modal-yt-url" className="text-sm font-medium text-ink-2">
            YouTube video, music, or playlist URL
          </label>
          <input
            ref={inputRef}
            id="aura-modal-yt-url"
            name="modalYoutubeUrl"
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="https://youtube.com/watch?v=… or playlist URL"
            value={url}
            aria-invalid={Boolean(localError)}
            aria-describedby="aura-modal-yt-help"
            onChange={(e) => {
              const val = e.target.value;
              setUrl(val);
              if (localError) setLocalError(null);
              prewarmYouTubeStream(val);
            }}
            className="studio-input"
          />
          <p
            id="aura-modal-yt-help"
            role={localError ? "alert" : "status"}
            aria-live="polite"
            className={cn(
              "min-h-[1lh] text-sm",
              localError ? "text-error" : "text-muted"
            )}
          >
            {helperText}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="radiogroup" aria-label="Playback mode" className="seg-rail">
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
                role="radio"
                aria-checked={linkMode === opt.id}
                onClick={() => setLinkMode(opt.id)}
                className="seg-item"
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button type="submit" disabled={!url.trim()} className="btn-primary">
            Play now
          </button>
        </div>

        {/* Local Sources */}
        <div className="border-t border-rule pt-5">
          <p className="mb-3 text-sm font-medium text-muted">Other input sources</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {onUpload && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onUpload();
                }}
                className="btn-machined w-full"
              >
                <Upload className="size-4 text-accent" aria-hidden="true" />
                <span>Local file</span>
              </button>
            )}
            {onMic && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onMic();
                }}
                className="btn-machined w-full"
              >
                <Mic className="size-4 text-accent" aria-hidden="true" />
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
                className="btn-machined w-full"
              >
                <AudioLines className="size-4 text-accent" aria-hidden="true" />
                <span>Synth pulse</span>
              </button>
            )}
          </div>
        </div>
      </form>
    </dialog>
  );
}
