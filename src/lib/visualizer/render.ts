import type { AudioEngine } from "./audio-engine";
import type { VizMode, VizTheme } from "./types";

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  hue: number;
};

export type DrawState = {
  rot: number;
  rotSpeed: number;
  prevBass: number;
  particles: Particle[];
};

const PARTICLE_CAP = 90;

export function createDrawState(): DrawState {
  return { rot: 0, rotSpeed: 0.12, prevBass: 0, particles: [] };
}

export function renderFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  engine: AudioEngine,
  theme: VizTheme,
  mode: VizMode,
  dt: number,
  state: DrawState,
  isFooter: boolean = false
) {
  const [br, bg, bb] = theme.bg;
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  
  if (isFooter) {
    // Transparent background for seamless footer integration
    ctx.clearRect(0, 0, width, height);
  } else {
    // Trailing effect for standalone visualizer
    ctx.fillStyle = `rgba(${br},${bg},${bb},0.22)`;
    ctx.fillRect(0, 0, width, height);
  }

  const cx = width * 0.5;
  const cy = height * 0.5;
  const bass = engine.bass;
  const glow = theme.glow;
  const pulse = 0.55 + bass * 0.7;

  if (!isFooter) {
    const rad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(width, height) * 0.55);
    rad.addColorStop(0, `rgba(${glow[0]},${glow[1]},${glow[2]},${0.07 + bass * 0.16})`);
    rad.addColorStop(1, `rgba(${br},${bg},${bb},0)`);
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, width, height);
  }

  // Smooth rotation for buttery animation
  const targetRotSpeed = 0.08 + engine.mids * 0.20;
  state.rotSpeed += (targetRotSpeed - state.rotSpeed) * dt * 3.0;
  state.rot += dt * state.rotSpeed;
  
  spawnParticles(state, cx, cy, bass, width, height);
  stepParticles(state, dt, width, height);

  ctx.save();
  ctx.translate(cx, cy);

  if (mode === "halo") drawHalo(ctx, engine, theme, width, height, state.rot);
  else if (mode === "spectrum") drawSpectrum(ctx, engine, theme, width, height, isFooter);
  else if (mode === "orbit") drawOrbit(ctx, engine, theme, width, height, state.rot);
  else drawRibbon(ctx, engine, theme, width, height);

  ctx.restore();

  drawParticles(ctx, state, theme);
  drawVignette(ctx, width, height, pulse);
}

function drawHalo(
  ctx: CanvasRenderingContext2D,
  engine: AudioEngine,
  theme: VizTheme,
  width: number,
  height: number,
  rot: number,
) {
  const n = engine.bandCount;
  const minDim = Math.min(width, height);
  const inner = minDim * (0.08 + engine.bass * 0.02); // More elegant inner circle, lower base scale
  const span = minDim * 0.18; // Reduced span for less stretch
  const twoPi = Math.PI * 2;

  ctx.beginPath();
  ctx.arc(0, 0, inner * 0.7, 0, twoPi);
  const disc = ctx.createRadialGradient(0, 0, 0, 0, 0, inner * 0.7);
  const coreHue = engine.rms * 150;
  disc.addColorStop(0, `hsla(${coreHue}, 60%, 75%, ${0.12 + engine.bass * 0.20})`);
  disc.addColorStop(1, `hsla(${coreHue}, 60%, 75%, 0)`);
  ctx.fillStyle = disc;
  ctx.fill();

  ctx.strokeStyle = `hsla(${coreHue + 30}, 55%, 70%, ${0.25 + engine.bass * 0.25})`;
  ctx.lineWidth = 1.0; // Thinner base ring
  ctx.beginPath();
  ctx.arc(0, 0, inner, 0, twoPi);
  ctx.stroke();

  const barW = Math.max(1.2, ((twoPi * inner) / n) * 0.45); // Thinner bars
  for (let i = 0; i < n; i++) {
    const v = engine.bands[i];
    const p = engine.peaks[i];
    const a = rot + (i / n) * twoPi - Math.PI / 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const r0 = inner;
    const r1 = inner + Math.max(2, Math.pow(v, 1.2) * span); // Logarithmic curve
    
    const hue = (i / n) * 360 + (engine.rms * 120);
    const lit = 60 + (v * 20);
    const colorStr = `hsla(${hue}, 65%, ${lit}%, `;
    
    ctx.strokeStyle = colorStr + `0.20)`;
    ctx.lineWidth = barW * 1.4; // Thinner glow stroke
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(c * r0, s * r0);
    ctx.lineTo(c * r1, s * r1);
    ctx.stroke();
    
    ctx.strokeStyle = colorStr + `${0.4 + v * 0.5})`;
    ctx.lineWidth = barW * 0.8; // Thinner core stroke
    ctx.beginPath();
    ctx.moveTo(c * r0, s * r0);
    ctx.lineTo(c * r1, s * r1);
    ctx.stroke();

    if (p > v + 0.02) {
      const rp = inner + Math.pow(p, 1.2) * span;
      ctx.fillStyle = `hsla(${hue}, 80%, 85%, 0.6)`;
      ctx.beginPath();
      ctx.arc(c * rp, s * rp, Math.max(1.0, barW * 0.3), 0, twoPi);
      ctx.fill();
    }
  }
}

function drawSpectrum(
  ctx: CanvasRenderingContext2D,
  engine: AudioEngine,
  theme: VizTheme,
  width: number,
  height: number,
  isFooter: boolean = false
) {
  const n = engine.bandCount;
  const fieldW = Math.min(width * 0.88, 1080);
  
  // Calculate exact spacing so it stays perfectly centered and fits
  const step = fieldW / n;
  const colGap = Math.max(1, step * 0.25); // 25% gap, minimum 1px
  const colW = Math.max(1, step - colGap);
  
  const maxH = height * (isFooter ? 0.45 : 0.25); // Taller bars for footer, smaller base for single track 
  const startX = -fieldW / 2;

  // Baseline at the bottom area of the canvas instead of center if footer
  ctx.translate(0, isFooter ? height * 0.35 : height * 0.05);

  // LED segment dimensions
  const segH = 2;    // thin lit block
  const segGap = 2;  // clear gap between blocks
  const segStep = segH + segGap;

  for (let i = 0; i < n; i++) {
    const v = engine.bands[i];
    const p = engine.peaks[i];

    const colH = Math.max(segH, v * maxH);
    const peakH = p * maxH;
    const x = startX + i * step;

    // Colour: warm bass (red→yellow) → cool highs (cyan→violet)
    const hue = 20 + (i / n) * 220 + engine.rms * 30;
    const sat = 82;
    const lit = 58 + v * 24;

    const numSegs = Math.floor(colH / segStep);
    for (let s = 0; s < Math.max(1, numSegs); s++) {
      const segY = s * segStep;
      const tipRatio = numSegs > 1 ? s / (numSegs - 1) : 1;
      const alpha = 0.40 + tipRatio * 0.60;

      // Neon glow on the top 2–3 segments only
      ctx.shadowBlur = s >= numSegs - 2 ? 6 + v * 8 : s >= numSegs - 3 ? 2 : 0;
      ctx.shadowColor = `hsla(${hue}, ${sat}%, 85%, 0.9)`;
      ctx.fillStyle = `hsla(${hue}, ${sat}%, ${lit}%, ${alpha})`;

      ctx.fillRect(x, -(segY + segH), colW, segH); // ONLY pulse upwards (top half)
      if (!isFooter && s > 0) ctx.fillRect(x, segY, colW, segH); // Mirror downward if not in footer
    }
    ctx.shadowBlur = 0;

    // Glowing peak cap
    if (peakH > segH) {
      const peakSnapY = Math.floor(peakH / segStep) * segStep;
      ctx.shadowBlur = 10;
      ctx.shadowColor = `hsla(${hue}, 100%, 90%, 1)`;
      ctx.fillStyle = `hsla(${hue}, 100%, 96%, 0.95)`;
      ctx.fillRect(x, -(peakSnapY + segH), colW, segH);
      if (!isFooter) ctx.fillRect(x, peakSnapY, colW, segH);
      ctx.shadowBlur = 0;
    }
  }

  // Baseline divider line
  ctx.fillStyle = rgba(theme.mid, 0.12);
  ctx.fillRect(-fieldW / 2, 0, fieldW, 1);
}

function drawOrbit(
  ctx: CanvasRenderingContext2D,
  engine: AudioEngine,
  theme: VizTheme,
  width: number,
  height: number,
  rot: number,
) {
  const minDim = Math.min(width, height);
  const rings = 8; // Elegant density
  const n = engine.bandCount;
  for (let r = 0; r < rings; r++) {
    const t0 = Math.floor((r / rings) * n);
    const t1 = Math.floor(((r + 1) / rings) * n);
    let energy = 0;
    for (let i = t0; i < t1; i++) energy += engine.bands[i];
    energy /= Math.max(1, t1 - t0);
    
    const energySmooth = Math.pow(energy, 1.4);
    // Lower base scale, slight gentle pulse
    const radius = minDim * (0.06 + r * 0.035) + energySmooth * minDim * 0.015;
    
    const hue = (r / rings) * 360 + engine.rms * 100 + rot * 15;
    
    // Fine, glowing concentric orbital paths
    ctx.strokeStyle = `hsla(${hue}, 50%, 65%, ${0.08 + energySmooth * 0.15})`;
    ctx.lineWidth = 0.5 + energySmooth * 0.5; // Very fine line width
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Small glowing particles traveling along the orbits
    const dots = 3 + r; // Less dots per ring for a clean look
    for (let d = 0; d < dots; d++) {
      const speed = 0.2 + (rings - r) * 0.04;
      const a = rot * speed * (r % 2 === 0 ? 1 : -1) + (d / dots) * Math.PI * 2;
      
      const dotSize = 1.0 + r * 0.15 + energySmooth * 2.5;
      
      ctx.shadowBlur = energySmooth * 6 + 2; 
      ctx.shadowColor = `hsla(${hue + 20}, 70%, 75%, 0.6)`;
      ctx.fillStyle = `hsla(${hue + 20}, 80%, 90%, ${0.5 + energySmooth * 0.5})`;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * radius, Math.sin(a) * radius, dotSize, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }
}

function drawRibbon(
  ctx: CanvasRenderingContext2D,
  engine: AudioEngine,
  theme: VizTheme,
  width: number,
  height: number,
) {
  const bands = engine.bandCount;
  const n = engine.waveform.length;
  const w = Math.min(width * 0.85, 1000);
  const amp = height * (0.07 + engine.bass * 0.05); // Tighter amplitude for delicate look

  // Background filled ribbon area
  ctx.beginPath();
  ctx.moveTo(-w / 2, 0);
  for (let i = 0; i < bands; i++) {
    const x = -w / 2 + (i / (bands - 1)) * w;
    const y = -Math.max(1, Math.pow(engine.bands[i], 1.2) * amp);
    ctx.lineTo(x, y);
  }
  for (let i = bands - 1; i >= 0; i--) {
    const x = -w / 2 + (i / (bands - 1)) * w;
    const y = Math.max(1, Math.pow(engine.bands[i], 1.2) * amp * 0.9);
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  
  const ribbonHue = engine.rms * 200;
  const grad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  grad.addColorStop(0, `hsla(${ribbonHue}, 80%, 60%, 0)`);
  grad.addColorStop(0.5, `hsla(${ribbonHue + 60}, 80%, 60%, ${0.12 + engine.rms * 0.15})`);
  grad.addColorStop(1, `hsla(${ribbonHue + 120}, 80%, 60%, 0)`);
  ctx.fillStyle = grad;
  ctx.fill();

  // Waveform line
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i / (n - 1)) * w;
    const y = (engine.waveform[i] - 0.5) * 2 * amp * 0.8;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = `hsla(${ribbonHue + 40}, 90%, 65%, 0.35)`;
  ctx.lineWidth = 2.0; // Finer line
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();
  
  ctx.strokeStyle = `hsla(${ribbonHue + 80}, 100%, 85%, 0.7)`;
  ctx.lineWidth = 0.8; // Finer inner line
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-w / 2, 0);
  ctx.lineTo(w / 2, 0);
  ctx.strokeStyle = `hsla(${ribbonHue}, 50%, 50%, 0.1)`;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function spawnParticles(
  state: DrawState,
  cx: number,
  cy: number,
  bass: number,
  width: number,
  height: number,
) {
  const attack = bass - state.prevBass;
  state.prevBass = bass;
  if (attack < 0.08 || state.particles.length >= PARTICLE_CAP) return;
  const count = Math.min(10, 4 + Math.floor(attack * 28));
  const minDim = Math.min(width, height);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 18 + Math.random() * 70;
    state.particles.push({
      x: cx + Math.cos(a) * minDim * 0.08,
      y: cy + Math.sin(a) * minDim * 0.08,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      life: 0,
      max: 0.7 + Math.random() * 0.8,
      size: 1.2 + Math.random() * 2.4,
      hue: Math.random(),
    });
  }
}

function stepParticles(state: DrawState, dt: number, width: number, height: number) {
  const next: Particle[] = [];
  for (const p of state.particles) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.985;
    p.vy *= 0.985;
    if (p.life < p.max && p.x > -20 && p.x < width + 20 && p.y > -20 && p.y < height + 20) {
      next.push(p);
    }
  }
  state.particles = next;
}

function drawParticles(ctx: CanvasRenderingContext2D, state: DrawState, theme: VizTheme) {
  for (const p of state.particles) {
    const t = 1 - p.life / p.max;
    const color = mix3(theme.mid, theme.high, p.hue);
    ctx.fillStyle = rgba(color, t * 0.7);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (0.6 + t), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawVignette(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pulse: number,
) {
  const g = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.25,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.72,
  );
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, `rgba(0,0,0,${0.42 + (1 - pulse) * 0.08})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
}

function roundBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function mix3(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  const u = clamp01(t);
  return [
    a[0] + (b[0] - a[0]) * u,
    a[1] + (b[1] - a[1]) * u,
    a[2] + (b[2] - a[2]) * u,
  ];
}

function rgba(c: [number, number, number], a: number) {
  return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${clamp01(a)})`;
}

function clamp01(v: number) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
