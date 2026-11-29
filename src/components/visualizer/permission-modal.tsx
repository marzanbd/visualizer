import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Play, Waves, X } from "lucide-react";

export function PermissionModal({
  isOpen,
  onClose,
  onAcceptAudio,
  onDirectPlay,
}: {
  isOpen: boolean;
  onClose: () => void;
  onAcceptAudio: () => void | Promise<void>;
  onDirectPlay: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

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
    <dialog
      ref={dialogRef}
      aria-labelledby="aura-perm-title"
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
      <div className="flex items-center justify-between gap-4 border-b border-rule px-6 py-4">
        <div className="flex items-center gap-3">
          <span
            className="flex size-9 shrink-0 items-center justify-center rounded-part border border-rule bg-well text-accent"
            aria-hidden="true"
          >
            <Waves className="size-4" />
          </span>
          <h2 id="aura-perm-title" className="font-display text-title font-medium text-ink">
            Enable live hardware FFT
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close audio access dialog"
          className="btn-quiet icon-hit size-9 p-0"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-col gap-5 p-6">
        <p className="text-sm leading-relaxed text-muted">
          Capture audio directly from this tab to drive the visualizer with bit-exact 2048-point hardware FFT spectrum analysis.
        </p>

        <ol className="studio-well flex flex-col gap-3 p-4 text-sm text-ink-2 list-decimal list-inside">
          <li>Select “Allow tab audio” below.</li>
          <li>In the browser picker, select this tab, enable “Also share tab audio”, and confirm Share.</li>
        </ol>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            disabled={loading}
            aria-busy={loading}
            onClick={handleAccept}
            className="btn-primary w-full whitespace-nowrap"
          >
            {loading ? (
              <span className="studio-spinner keep-motion" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="size-4" aria-hidden="true" />
            )}
            <span>{loading ? "Connecting…" : "Allow audio"}</span>
          </button>

          <button
            type="button"
            onClick={handleDirect}
            className="btn-machined w-full whitespace-nowrap"
          >
            <Play className="size-4 text-accent" aria-hidden="true" />
            <span>Skip for now</span>
          </button>
        </div>
      </div>
    </dialog>
  );
}
