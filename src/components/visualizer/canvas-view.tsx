import { useEffect, useRef } from "react";
import { AudioEngine } from "@/lib/visualizer/audio-engine";
import { createDrawState, renderFrame } from "@/lib/visualizer/render";
import { useAuraStore } from "@/lib/visualizer/store";
import { themeById } from "@/lib/visualizer/themes";

export function CanvasView({ engine, isFooter = false }: { engine: AudioEngine; isFooter?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const draw = createDrawState();
    let raf = 0;
    let last = performance.now();
    let clock = 0;
    let running = true;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const theme = themeById(useAuraStore.getState().themeId);
      if (!isFooter) {
        ctx.fillStyle = `rgb(${theme.bg[0]},${theme.bg[1]},${theme.bg[2]})`;
        ctx.fillRect(0, 0, w, h);
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) {
      ro.observe(canvas.parentElement);
    }

    const loop = (now: number) => {
      if (!running) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      clock += dt;
      const s = useAuraStore.getState();
      engine.sample(dt, s.sensitivity, clock);
      const parent = canvas.parentElement;
      renderFrame(
        ctx,
        parent?.clientWidth || window.innerWidth,
        parent?.clientHeight || window.innerHeight,
        engine,
        themeById(s.themeId),
        s.mode,
        dt,
        draw,
        isFooter,
      );
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [engine]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 size-full touch-none"
      aria-hidden="true"
    />
  );
}
