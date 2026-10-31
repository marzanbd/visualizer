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
  tone: number;
};

export type DrawState = {
  rot: number;
  rotSpeed: number;
  gridOffset: number;
  prevBass: number;
  shockwaves: { r: number; maxR: number; alpha: number }[];
  particles: Particle[];
};

const PARTICLE_CAP = 120;

export function createDrawState(): DrawState {
  return {
    rot: 0,
    rotSpeed: 0.14,
    gridOffset: 0,
    prevBass: 0,
    shockwaves: [],
    particles: [],
  };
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
    ctx.clearRect(0, 0, width, height);
  } else {
    ctx.fillStyle = `rgba(${br},${bg},${bb},0.25)`;
    ctx.fillRect(0, 0, width, height);
  }

  const cx = width * 0.5;
  const cy = height * 0.5;
  const bass = engine.bass;
  const glow = theme.glow;
  const pulse = 0.55 + bass * 0.75;

  if (!isFooter) {
    const rad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(width, height) * 0.62);
    rad.addColorStop(0, `rgba(${glow[0]},${glow[1]},${glow[2]},${0.09 + bass * 0.2})`);
    rad.addColorStop(0.5, `rgba(${theme.low[0]},${theme.low[1]},${theme.low[2]},${0.04 + engine.mids * 0.08})`);
    rad.addColorStop(1, `rgba(${br},${bg},${bb},0)`);
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, width, height);
  }

  const targetRotSpeed = 0.09 + engine.mids * 0.25 + bass * 0.12;
  state.rotSpeed += (targetRotSpeed - state.rotSpeed) * dt * 3.5;
  state.rot += dt * state.rotSpeed;
  state.gridOffset = (state.gridOffset + dt * (0.45 + bass * 1.4)) % 1;

  spawnParticlesAndShockwaves(state, cx, cy, bass, width, height);
  stepEffects(state, dt, width, height);

  if (!isFooter) {
    drawShockwaves(ctx, cx, cy, state, theme);
  }

  ctx.save();
  ctx.translate(cx, cy);

  if (mode === "halo") drawHalo(ctx, engine, theme, width, height, state.rot);
  else if (mode === "spectrum") drawSpectrum(ctx, engine, theme, width, height, isFooter);
  else if (mode === "orbit") drawOrbit(ctx, engine, theme, width, height, state.rot);
  else if (mode === "cyber") drawCyberGrid(ctx, engine, theme, width, height, state.gridOffset);
  else if (mode === "nebula") drawNebula(ctx, engine, theme, width, height, state.rot);
  else drawRibbon(ctx, engine, theme, width, height);

  ctx.restore();

  drawParticles(ctx, state, theme);
  if (!isFooter) {
    drawVignette(ctx, width, height, pulse);
  }
}

function paletteColor(theme: VizTheme, u: number, energy = 0): [number, number, number] {
  const clamped = clamp01(u);
  const base =
    clamped < 0.5
      ? mix3(theme.low, theme.mid, clamped * 2)
      : mix3(theme.mid, theme.high, (clamped - 0.5) * 2);
  if (energy > 0) {
    return mix3(base, theme.high, clamp01(energy * 0.45));
  }
  return base;
}

function drawHalo(
  ctx: CanvasRenderingContext2D,
  engine: AudioEngine,
  theme: VizTheme,
  width: number,
  height: number,
  rot: number
) {
  const n = engine.bandCount;
  const minDim = Math.min(width, height);
  const inner = minDim * (0.11 + engine.bass * 0.035);
  const span = minDim * 0.22;
  const twoPi = Math.PI * 2;

  // Inner core aura
  ctx.beginPath();
  ctx.arc(0, 0, inner * 0.85, 0, twoPi);
  const disc = ctx.createRadialGradient(0, 0, 0, 0, 0, inner * 0.85);
  disc.addColorStop(0, rgba(theme.high, 0.18 + engine.bass * 0.28));
  disc.addColorStop(0.55, rgba(theme.mid, 0.08 + engine.mids * 0.15));
  disc.addColorStop(1, rgba(theme.low, 0));
  ctx.fillStyle = disc;
  ctx.fill();

  // Inner waveform ring
  ctx.beginPath();
  const waveLen = engine.waveform.length;
  for (let i = 0; i <= waveLen; i++) {
    const idx = i % waveLen;
    const a = (i / waveLen) * twoPi - Math.PI / 2 - rot * 0.5;
    const wVal = (engine.waveform[idx] - 0.5) * inner * 0.32;
    const r = inner * 0.72 + wVal;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.strokeStyle = rgba(theme.high, 0.45 + engine.treble * 0.35);
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Base Halo ring
  ctx.strokeStyle = rgba(theme.mid, 0.35 + engine.bass * 0.35);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, inner, 0, twoPi);
  ctx.stroke();

  const barW = Math.max(1.5, ((twoPi * inner) / n) * 0.48);
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const v = engine.bands[i];
    const p = engine.peaks[i];
    const a = rot + u * twoPi - Math.PI / 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const r0 = inner;
    const r1 = inner + Math.max(3, Math.pow(v, 1.15) * span);

    const col = paletteColor(theme, u, v);

    // Outer glow bar
    ctx.strokeStyle = rgba(col, 0.22 + v * 0.25);
    ctx.lineWidth = barW * 1.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(c * r0, s * r0);
    ctx.lineTo(c * r1, s * r1);
    ctx.stroke();

    // Crisp inner bar
    ctx.strokeStyle = rgba(mix3(col, theme.high, v * 0.5), 0.5 + v * 0.5);
    ctx.lineWidth = barW * 0.85;
    ctx.beginPath();
    ctx.moveTo(c * r0, s * r0);
    ctx.lineTo(c * r1, s * r1);
    ctx.stroke();

    if (p > v + 0.015) {
      const rp = inner + Math.pow(p, 1.15) * span;
      ctx.fillStyle = rgba(theme.high, 0.78);
      ctx.beginPath();
      ctx.arc(c * rp, s * rp, Math.max(1.2, barW * 0.38), 0, twoPi);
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
  const fieldW = Math.min(width * 0.9, 1140);

  const step = fieldW / n;
  const colGap = Math.max(1.2, step * 0.24);
  const colW = Math.max(1.5, step - colGap);

  const maxH = height * (isFooter ? 0.45 : 0.38);
  const startX = -fieldW / 2;

  ctx.translate(0, isFooter ? height * 0.35 : height * 0.05);

  const segH = 2.5;
  const segGap = 2;
  const segStep = segH + segGap;

  for (let i = 0; i < n; i++) {
    const u = i / n;
    const v = engine.bands[i];
    const p = engine.peaks[i];

    // Power curve for lively bounce
    const colH = Math.max(segH, Math.pow(v, 0.84) * maxH);
    const peakH = Math.pow(p, 0.84) * maxH;
    const x = startX + i * step;

    // Vibrant spectrum: Warm bass (red/orange) -> Neon green/cyan -> Violet/magenta highs
    const hue = 25 + u * 225 + engine.rms * 35;
    const sat = 86;
    const lit = 58 + v * 24;

    const numSegs = Math.max(1, Math.floor(colH / segStep));

    for (let s = 0; s < numSegs; s++) {
      const segY = s * segStep;
      const tipRatio = numSegs > 1 ? s / (numSegs - 1) : 1;
      const alpha = 0.45 + tipRatio * 0.55;

      if (s >= numSegs - 2) {
        ctx.shadowBlur = 10 + v * 12;
        ctx.shadowColor = `hsla(${hue}, 95%, 70%, 0.85)`;
      } else {
        ctx.shadowBlur = 0;
      }

      ctx.fillStyle = `hsla(${hue}, ${sat}%, ${lit + tipRatio * 10}%, ${alpha})`;
      ctx.fillRect(x, -(segY + segH), colW, segH);

      // Soft reflection below baseline
      if (!isFooter && s > 0) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = `hsla(${hue}, ${sat}%, ${lit}%, ${alpha * 0.25 * (1 - tipRatio * 0.5)})`;
        ctx.fillRect(x, segY, colW, segH);
      }
    }
    ctx.shadowBlur = 0;

    // Floating Peak Cap
    if (peakH > segH + 2 && p > v + 0.015) {
      const peakSnapY = Math.floor(peakH / segStep) * segStep;
      ctx.shadowBlur = 12;
      ctx.shadowColor = `hsla(${hue}, 95%, 75%, 0.95)`;
      ctx.fillStyle = `hsla(${hue}, 95%, 90%, 1)`;
      ctx.fillRect(x, -(peakSnapY + segH), colW, segH);
      if (!isFooter) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = `hsla(${hue}, 80%, 75%, 0.28)`;
        ctx.fillRect(x, peakSnapY, colW, segH);
      }
      ctx.shadowBlur = 0;
    }
  }

  ctx.fillStyle = rgba(theme.mid, 0.28);
  ctx.fillRect(-fieldW / 2, 0, fieldW, 1.2);
}

function drawOrbit(
  ctx: CanvasRenderingContext2D,
  engine: AudioEngine,
  theme: VizTheme,
  width: number,
  height: number,
  rot: number
) {
  const minDim = Math.min(width, height);
  const rings = 9;
  const n = engine.bandCount;

  // Central gravity core
  const coreR = minDim * (0.035 + engine.bass * 0.025);
  const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, coreR * 2.5);
  coreGrad.addColorStop(0, rgba(theme.high, 0.85));
  coreGrad.addColorStop(0.4, rgba(theme.mid, 0.35));
  coreGrad.addColorStop(1, rgba(theme.low, 0));
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(0, 0, coreR * 2.5, 0, Math.PI * 2);
  ctx.fill();

  for (let r = 0; r < rings; r++) {
    const u = r / (rings - 1);
    const t0 = Math.floor((r / rings) * n);
    const t1 = Math.floor(((r + 1) / rings) * n);
    let energy = 0;
    for (let i = t0; i < t1; i++) energy += engine.bands[i];
    energy /= Math.max(1, t1 - t0);

    const energySmooth = Math.pow(energy, 1.3);
    const radius = minDim * (0.065 + r * 0.036) + energySmooth * minDim * 0.02;
    const col = paletteColor(theme, u, energySmooth);

    ctx.strokeStyle = rgba(col, 0.14 + energySmooth * 0.32);
    ctx.lineWidth = 0.8 + energySmooth * 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

    const dots = 3 + r;
    for (let d = 0; d < dots; d++) {
      const speed = 0.24 + (rings - r) * 0.045;
      const dir = r % 2 === 0 ? 1 : -1;
      const a = rot * speed * dir + (d / dots) * Math.PI * 2;
      const dotSize = 1.4 + r * 0.18 + energySmooth * 3.2;

      ctx.shadowBlur = 4 + energySmooth * 10;
      ctx.shadowColor = rgba(theme.high, 0.8);
      ctx.fillStyle = rgba(mix3(col, theme.high, 0.55), 0.65 + energySmooth * 0.35);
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
  height: number
) {
  const bands = engine.bandCount;
  const n = engine.waveform.length;
  const w = Math.min(width * 0.88, 1040);
  const amp = height * (0.1 + engine.bass * 0.08);

  // Upper & lower frequency envelope silk ribbon
  ctx.beginPath();
  ctx.moveTo(-w / 2, 0);
  for (let i = 0; i < bands; i++) {
    const x = -w / 2 + (i / (bands - 1)) * w;
    const y = -Math.max(2, Math.pow(engine.bands[i], 1.15) * amp);
    ctx.lineTo(x, y);
  }
  for (let i = bands - 1; i >= 0; i--) {
    const x = -w / 2 + (i / (bands - 1)) * w;
    const y = Math.max(2, Math.pow(engine.bands[i], 1.15) * amp * 0.85);
    ctx.lineTo(x, y);
  }
  ctx.closePath();

  const grad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  grad.addColorStop(0, rgba(theme.low, 0));
  grad.addColorStop(0.2, rgba(theme.low, 0.2 + engine.bass * 0.2));
  grad.addColorStop(0.5, rgba(theme.mid, 0.28 + engine.rms * 0.25));
  grad.addColorStop(0.8, rgba(theme.high, 0.2 + engine.treble * 0.2));
  grad.addColorStop(1, rgba(theme.high, 0));
  ctx.fillStyle = grad;
  ctx.fill();

  // Oscilloscope waveform glow
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i / (n - 1)) * w;
    const y = (engine.waveform[i] - 0.5) * 2.2 * amp;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = rgba(theme.mid, 0.45 + engine.rms * 0.35);
  ctx.lineWidth = 3.2;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();

  ctx.strokeStyle = rgba(theme.high, 0.9);
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Horizon reference line
  ctx.beginPath();
  ctx.moveTo(-w / 2, 0);
  ctx.lineTo(w / 2, 0);
  ctx.strokeStyle = rgba(theme.mid, 0.16);
  ctx.lineWidth = 1;
  ctx.stroke();
}

/**
 * NEW MODE 1: Cyber Grid 3D
 * Synthwave 3D perspective floor grid + pulsating digital sun + twin horizon mountain spectrum
 */
function drawCyberGrid(
  ctx: CanvasRenderingContext2D,
  engine: AudioEngine,
  theme: VizTheme,
  width: number,
  height: number,
  gridOffset: number
) {
  const horizonY = -height * 0.04;
  const bottomY = height * 0.48;
  const fieldW = width * 0.95;

  // 1. Pulsating Digital Sun above the horizon
  const sunRadius = Math.min(width, height) * (0.13 + engine.bass * 0.035);
  const sunY = horizonY - sunRadius * 0.55;
  const sunGrad = ctx.createLinearGradient(0, sunY - sunRadius, 0, sunY + sunRadius);
  sunGrad.addColorStop(0, rgba(theme.high, 0.9));
  sunGrad.addColorStop(0.55, rgba(theme.mid, 0.75));
  sunGrad.addColorStop(1, rgba(theme.low, 0.15));

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, sunY, sunRadius, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = sunGrad;
  ctx.fillRect(-sunRadius, sunY - sunRadius, sunRadius * 2, sunRadius * 2);

  // Retro scanline slices through lower half of the sun
  ctx.fillStyle = `rgb(${theme.bg[0]},${theme.bg[1]},${theme.bg[2]})`;
  for (let s = 0; s < 6; s++) {
    const sliceY = sunY + sunRadius * (0.1 + s * 0.15);
    const sliceH = 1.5 + s * 1.2;
    ctx.fillRect(-sunRadius, sliceY, sunRadius * 2, sliceH);
  }
  ctx.restore();

  // 2. Horizon Mountain Equalizer
  const n = Math.floor(engine.bandCount * 0.65);
  ctx.beginPath();
  ctx.moveTo(-fieldW / 2, horizonY);
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    // Symmetrical center-weighted index
    const symIdx = Math.floor(Math.abs(u - 0.5) * 2 * (n - 1));
    const v = engine.bands[symIdx];
    const x = -fieldW / 2 + u * fieldW;
    const peakY = horizonY - Math.pow(v, 1.15) * height * 0.24;
    ctx.lineTo(x, peakY);
  }
  ctx.lineTo(fieldW / 2, horizonY);
  ctx.closePath();

  const mountainGrad = ctx.createLinearGradient(0, horizonY - height * 0.24, 0, horizonY);
  mountainGrad.addColorStop(0, rgba(theme.high, 0.75));
  mountainGrad.addColorStop(0.5, rgba(theme.mid, 0.4));
  mountainGrad.addColorStop(1, rgba(theme.low, 0.1));
  ctx.fillStyle = mountainGrad;
  ctx.fill();
  ctx.strokeStyle = rgba(theme.high, 0.85);
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 3. 3D Perspective Grid Floor
  const gridHeight = bottomY - horizonY;
  const vLines = 18;
  ctx.lineWidth = 1;

  for (let i = -vLines; i <= vLines; i++) {
    const norm = i / vLines;
    const xTop = norm * (fieldW * 0.18);
    const xBot = norm * (fieldW * 0.95);
    const bandIdx = Math.min(engine.bandCount - 1, Math.floor(Math.abs(norm) * 48));
    const energy = engine.bands[bandIdx];

    ctx.strokeStyle = rgba(
      paletteColor(theme, Math.abs(norm), energy),
      0.18 + energy * 0.45
    );
    ctx.beginPath();
    ctx.moveTo(xTop, horizonY);
    ctx.lineTo(xBot, bottomY);
    ctx.stroke();
  }

  // Horizontal perspective lines moving toward viewer
  const hLines = 12;
  for (let j = 0; j < hLines; j++) {
    const prog = (j + gridOffset) / hLines;
    // Perspective exponential curve
    const y = horizonY + Math.pow(prog, 2.1) * gridHeight;
    const alpha = clamp01(prog * 0.65) * (0.25 + engine.bass * 0.45);
    ctx.strokeStyle = rgba(theme.mid, alpha);
    ctx.lineWidth = 0.8 + prog * 1.4;
    ctx.beginPath();
    ctx.moveTo(-fieldW * 0.5, y);
    ctx.lineTo(fieldW * 0.5, y);
    ctx.stroke();
  }

  // Glowing horizon beam
  ctx.shadowBlur = 14 + engine.bass * 18;
  ctx.shadowColor = rgba(theme.high, 0.9);
  ctx.strokeStyle = rgba(theme.high, 0.9);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-fieldW / 2, horizonY);
  ctx.lineTo(fieldW / 2, horizonY);
  ctx.stroke();
  ctx.shadowBlur = 0;
}

/**
 * NEW MODE 2: Cosmic Nebula Vortex
 * Logarithmic spiral galaxy arms driven by frequency spectrum & bass gravity waves
 */
function drawNebula(
  ctx: CanvasRenderingContext2D,
  engine: AudioEngine,
  theme: VizTheme,
  width: number,
  height: number,
  rot: number
) {
  const minDim = Math.min(width, height);
  const maxR = minDim * 0.42;
  const n = engine.bandCount;
  const arms = 3;

  // Glowing nebula core
  const coreRadius = minDim * (0.06 + engine.bass * 0.05);
  const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, coreRadius * 2.4);
  coreGrad.addColorStop(0, rgba(theme.high, 0.9));
  coreGrad.addColorStop(0.35, rgba(theme.mid, 0.45 + engine.bass * 0.25));
  coreGrad.addColorStop(1, rgba(theme.low, 0));
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(0, 0, coreRadius * 2.4, 0, Math.PI * 2);
  ctx.fill();

  for (let arm = 0; arm < arms; arm++) {
    const armOffset = (arm / arms) * Math.PI * 2;
    ctx.beginPath();

    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const v = engine.bands[i];
      const spiralAngle = armOffset - rot * 1.4 + u * Math.PI * 3.2;
      const r = minDim * 0.03 + u * maxR + v * minDim * 0.045;
      const x = Math.cos(spiralAngle) * r;
      const y = Math.sin(spiralAngle) * r;

      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }

    ctx.strokeStyle = rgba(theme.mid, 0.22 + engine.rms * 0.3);
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Draw glowing star nodes along each spiral arm
    for (let i = 0; i < n; i += 2) {
      const u = i / (n - 1);
      const v = engine.bands[i];
      const p = engine.peaks[i];
      const spiralAngle = armOffset - rot * 1.4 + u * Math.PI * 3.2;
      const r = minDim * 0.03 + u * maxR + v * minDim * 0.045;
      const x = Math.cos(spiralAngle) * r;
      const y = Math.sin(spiralAngle) * r;

      const col = paletteColor(theme, u, v);
      const size = 1.4 + v * 4.8 + (1 - u) * 1.5;

      ctx.fillStyle = rgba(col, 0.35 + v * 0.65);
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();

      if (p > 0.45 && i % 4 === 0) {
        ctx.fillStyle = rgba(theme.high, p * 0.85);
        ctx.beginPath();
        ctx.arc(x, y, size * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function spawnParticlesAndShockwaves(
  state: DrawState,
  cx: number,
  cy: number,
  bass: number,
  width: number,
  height: number
) {
  const attack = bass - state.prevBass;
  state.prevBass = bass;
  if (attack < 0.065) return;

  const minDim = Math.min(width, height);

  if (attack > 0.11 && state.shockwaves.length < 4) {
    state.shockwaves.push({
      r: minDim * 0.08,
      maxR: minDim * 0.48,
      alpha: Math.min(0.55, attack * 2.2),
    });
  }

  if (state.particles.length >= PARTICLE_CAP) return;
  const count = Math.min(12, 4 + Math.floor(attack * 32));
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 22 + Math.random() * 85;
    state.particles.push({
      x: cx + Math.cos(a) * minDim * 0.07,
      y: cy + Math.sin(a) * minDim * 0.07,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      life: 0,
      max: 0.75 + Math.random() * 0.9,
      size: 1.3 + Math.random() * 2.6,
      tone: Math.random(),
    });
  }
}

function stepEffects(state: DrawState, dt: number, width: number, height: number) {
  const nextParticles: Particle[] = [];
  for (const p of state.particles) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.986;
    p.vy *= 0.986;
    if (
      p.life < p.max &&
      p.x > -20 &&
      p.x < width + 20 &&
      p.y > -20 &&
      p.y < height + 20
    ) {
      nextParticles.push(p);
    }
  }
  state.particles = nextParticles;

  const nextWaves: { r: number; maxR: number; alpha: number }[] = [];
  for (const w of state.shockwaves) {
    w.r += (w.maxR - w.r) * dt * 2.8;
    w.alpha *= Math.exp(-dt * 2.6);
    if (w.alpha > 0.02) {
      nextWaves.push(w);
    }
  }
  state.shockwaves = nextWaves;
}

function drawShockwaves(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  state: DrawState,
  theme: VizTheme
) {
  for (const w of state.shockwaves) {
    if (w.r <= 0.5) continue;
    ctx.strokeStyle = rgba(theme.high, w.alpha * 0.45);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(0.5, w.r), 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, state: DrawState, theme: VizTheme) {
  for (const p of state.particles) {
    const t = clamp01(1 - p.life / p.max);
    const r = Math.max(0.5, p.size * (0.6 + t));
    const color = mix3(theme.mid, theme.high, p.tone);
    ctx.fillStyle = rgba(color, t * 0.75);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawVignette(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pulse: number
) {
  const g = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.25,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.72
  );
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, `rgba(0,0,0,${0.4 + (1 - pulse) * 0.08})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
}

function mix3(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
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
