import { useEffect, useRef } from "react";
import { AudioEngine } from "@/lib/visualizer/audio-engine";
import { createDrawState, renderFrame } from "@/lib/visualizer/render";
import { useAuraStore } from "@/lib/visualizer/store";
import { themeById } from "@/lib/visualizer/themes";

export function CanvasView({
  engine,
  isFooter = false,
}: {
  engine: AudioEngine;
  isFooter?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: isFooter });
    if (!ctx) return;

    const draw = createDrawState();
    let raf = 0;
    let last = performance.now();
    let clock = 0;
    let running = true;

    // Offscreen scratch buffer so resizing the split pane NEVER clears accumulated glow/trails to black
    const scratchCanvas = document.createElement("canvas");
    const scratchCtx = scratchCanvas.getContext("2d");

    const syncCanvasSize = (w: number, h: number, dpr: number, bg: [number, number, number]) => {
      const targetW = Math.max(1, Math.floor(w * dpr));
      const targetH = Math.max(1, Math.floor(h * dpr));
      if (canvas.width === targetW && canvas.height === targetH) return;

      const prevW = canvas.width;
      const prevH = canvas.height;
      const hadContent = prevW > 0 && prevH > 0 && scratchCtx;

      if (hadContent) {
        scratchCanvas.width = prevW;
        scratchCanvas.height = prevH;
        scratchCtx.clearRect(0, 0, prevW, prevH);
        scratchCtx.drawImage(canvas, 0, 0);
      }

      canvas.width = targetW;
      canvas.height = targetH;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (!isFooter) {
        ctx.fillStyle = `rgb(${bg[0]},${bg[1]},${bg[2]})`;
        ctx.fillRect(0, 0, w, h);
      }

      if (hadContent) {
        ctx.drawImage(scratchCanvas, 0, 0, prevW, prevH, 0, 0, w, h);
      }
    };

    const loop = (now: number) => {
      if (!running) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      clock += dt;
      try {
        const s = useAuraStore.getState();
        const activeTheme = themeById(s.themeId);
        const parent = canvas.parentElement;
        const w = Math.max(1, parent?.clientWidth || window.innerWidth);
        const h = Math.max(1, parent?.clientHeight || window.innerHeight);
        const dpr = Math.min(2, window.devicePixelRatio || 1);

        // Synchronously resize right before drawing in the same animation frame
        syncCanvasSize(w, h, dpr, activeTheme.bg);

        engine.sample(dt, s.sensitivity, clock, s.playing, s.currentTime, s.volume);
        renderFrame(
          ctx,
          w,
          h,
          engine,
          activeTheme,
          s.mode,
          dt,
          draw,
          isFooter
        );
      } catch (err) {
        console.error("[CanvasView] frame error:", err);
      }
      if (running) {
        raf = requestAnimationFrame(loop);
      }
    };
    raf = requestAnimationFrame(loop);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
    };
  }, [engine, isFooter]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 size-full touch-none"
      aria-hidden="true"
    />
  );
}
