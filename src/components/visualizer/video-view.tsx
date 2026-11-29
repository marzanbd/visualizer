import { useEffect, useRef } from "react";
import { AudioLines, Disc3, Mic, Radio } from "lucide-react";
import { AudioEngine } from "@/lib/visualizer/audio-engine";
import { useAuraStore } from "@/lib/visualizer/store";
import { themeById } from "@/lib/visualizer/themes";

export function VideoView({ engine }: { engine: AudioEngine }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const source = useAuraStore((s) => s.source);
  const playing = useAuraStore((s) => s.playing);
  const themeId = useAuraStore((s) => s.themeId);
  const theme = themeById(themeId);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let running = true;

    const render = () => {
      if (!running) return;
      const w = (canvas.width = canvas.clientWidth || 320);
      const h = (canvas.height = canvas.clientHeight || 320);
      const video = engine.videoElement as HTMLVideoElement | null;

      ctx.clearRect(0, 0, w, h);

      // If a local video file is loaded with video dimensions, draw its frame
      if (source === "file" && video && video.videoWidth > 0 && video.videoHeight > 0) {
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        const scale = Math.max(w / vw, h / vh);
        const dw = vw * scale;
        const dh = vh * scale;
        ctx.drawImage(video, (w - dw) / 2, (h - dh) / 2, dw, dh);
      } else {
        // Concentric acoustic level rings matching the active studio palette
        const cx = w / 2;
        const cy = h / 2;
        const maxR = Math.min(w, h) * 0.44;
        const bass = engine.bass;

        const [br, bg, bb] = theme.bg;
        ctx.fillStyle = `rgb(${br},${bg},${bb})`;
        ctx.fillRect(0, 0, w, h);

        for (let r = 1; r <= 5; r++) {
          const radius = maxR * (0.2 + r * 0.15) + bass * 14 * (r / 5);
          ctx.strokeStyle = `rgba(${theme.mid[0]},${theme.mid[1]},${theme.mid[2]},${0.1 + (5 - r) * 0.055})`;
          ctx.lineWidth = r === 1 ? 1.6 : 1;
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
    };
  }, [engine, source, theme]);

  const statusLabel =
    source === "mic"
      ? "Live microphone"
      : source === "demo"
        ? "Analog synth pulse"
        : source === "file"
          ? "Local media file"
          : "Standby";

  return (
    <div className="relative flex size-full items-center justify-center overflow-hidden bg-well">
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 size-full"
      />
      <div className="pointer-events-none relative z-10 flex flex-col items-center justify-center gap-3">
        <div className="flex size-16 items-center justify-center rounded-pill border border-rule bg-paper-2 text-accent shadow-part">
          {source === "mic" ? (
            <Mic className="size-7" aria-hidden="true" />
          ) : source === "demo" ? (
            <Radio className="size-7" aria-hidden="true" />
          ) : source === "file" ? (
            <Disc3
              className={`size-8 ${playing ? "animate-spin" : ""}`}
              style={{ animationDuration: "8s" }}
              aria-hidden="true"
            />
          ) : (
            <AudioLines className="size-7" aria-hidden="true" />
          )}
        </div>
        <span className="rounded-pill border border-rule bg-paper-2 px-3 py-1 text-xs font-medium text-ink-2">
          {statusLabel}
        </span>
      </div>
    </div>
  );
}
