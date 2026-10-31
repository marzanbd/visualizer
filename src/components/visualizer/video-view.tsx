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

      // If a local video file is loaded and has video dimensions, paint its frame
      if (source === "file" && video && video.videoWidth > 0 && video.videoHeight > 0) {
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        const scale = Math.max(w / vw, h / vh);
        const dw = vw * scale;
        const dh = vh * scale;
        ctx.drawImage(video, (w - dw) / 2, (h - dh) / 2, dw, dh);
      } else {
        // Reactive ambient rings inside the artwork card
        const cx = w / 2;
        const cy = h / 2;
        const maxR = Math.min(w, h) * 0.44;
        const bass = engine.bass;

        const bgGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR * 1.4);
        bgGrad.addColorStop(
          0,
          `rgba(${theme.glow[0]},${theme.glow[1]},${theme.glow[2]},${0.18 + bass * 0.35})`
        );
        bgGrad.addColorStop(
          0.6,
          `rgba(${theme.low[0]},${theme.low[1]},${theme.low[2]},${0.12 + engine.mids * 0.2})`
        );
        bgGrad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);

        for (let r = 1; r <= 4; r++) {
          const radius = maxR * (0.28 + r * 0.16) + bass * 18 * (r / 4);
          ctx.strokeStyle = `rgba(${theme.mid[0]},${theme.mid[1]},${theme.mid[2]},${0.12 + (4 - r) * 0.06})`;
          ctx.lineWidth = 1.5;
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

  return (
    <div className="relative flex size-full items-center justify-center overflow-hidden bg-black/40">
      <canvas ref={canvasRef} className="absolute inset-0 size-full" />
      <div className="relative z-10 flex flex-col items-center justify-center gap-3 pointer-events-none">
        <div
          className="flex size-20 items-center justify-center rounded-full border border-white/15 bg-black/50 backdrop-blur-xl shadow-2xl transition-transform duration-300"
          style={{
            boxShadow: `0 0 40px rgba(${theme.glow.join(",")}, 0.35)`,
          }}
        >
          {source === "mic" ? (
            <Mic className="size-8 text-white animate-pulse" />
          ) : source === "demo" ? (
            <Radio className="size-8 text-white animate-pulse" />
          ) : source === "file" ? (
            <Disc3 className={`size-9 text-white ${playing ? "animate-spin" : ""}`} style={{ animationDuration: "6s" }} />
          ) : (
            <AudioLines className="size-8 text-white/80" />
          )}
        </div>
        <span className="rounded-full border border-white/10 bg-black/40 px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-white/75 backdrop-blur-md">
          {source === "mic"
            ? "Live Microphone"
            : source === "demo"
              ? "Analog Synth Pulse"
              : source === "file"
                ? "Direct Browser Audio"
                : "Ready"}
        </span>
      </div>
    </div>
  );
}
