import { i as __toESM } from "../_runtime.mjs";
import { u as require_react } from "../_libs/@floating-ui/react-dom+[...].mjs";
import { n as Slot, s as require_jsx_runtime } from "../_libs/@radix-ui/react-collection+[...].mjs";
import { a as Play, c as Minimize2, d as Circle, f as ChartColumn, i as SlidersHorizontal, l as Mic, n as Upload, o as Pause, p as AudioLines, s as Orbit, t as Waves, u as Maximize2 } from "../_libs/lucide-react.mjs";
import { i as SliderTrack, n as SliderRange, r as SliderThumb, t as Slider$1 } from "../_libs/@radix-ui/react-slider+[...].mjs";
import { a as Trigger, i as Root3, n as Portal, r as Provider, t as Content2 } from "../_libs/@radix-ui/react-tooltip+[...].mjs";
import { n as clsx, t as cva } from "../_libs/class-variance-authority+clsx.mjs";
import { t as twMerge } from "../_libs/tailwind-merge.mjs";
import { n as create, t as persist } from "../_libs/zustand.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/routes-DPtheEAq.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
function cn(...inputs) {
	return twMerge(clsx(inputs));
}
function formatTime(seconds) {
	if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
	return `${Math.floor(seconds / 60)}:${Math.floor(seconds % 60).toString().padStart(2, "0")}`;
}
function TooltipProvider({ delayDuration = 400, ...props }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Provider, {
		delayDuration,
		...props
	});
}
function Tooltip(props) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Root3, { ...props });
}
function TooltipTrigger(props) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trigger, { ...props });
}
function TooltipContent({ className, sideOffset = 8, ...props }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Portal, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Content2, {
		sideOffset,
		className: cn("z-50 rounded-md bg-bg-elevated px-2.5 py-1.5 text-xs text-fg shadow-panel", className),
		...props
	}) });
}
var FFT_SIZE = 2048;
var BAND_COUNT = 96;
var WAVE_COUNT = 256;
var MIN_HZ = 30;
var MAX_HZ = 16e3;
var AudioEngine = class {
	ctx = null;
	analyser = null;
	bands = new Float32Array(BAND_COUNT);
	peaks = new Float32Array(BAND_COUNT);
	waveform = new Float32Array(WAVE_COUNT);
	bass = 0;
	mids = 0;
	treble = 0;
	rms = 0;
	source = "idle";
	clock = 0;
	freqBytes = /* @__PURE__ */ new Uint8Array(0);
	timeBytes = /* @__PURE__ */ new Uint8Array(0);
	logIndex0 = new Float32Array(BAND_COUNT);
	logIndex1 = new Float32Array(BAND_COUNT);
	input = null;
	master = null;
	mediaEl = null;
	mediaSource = null;
	micStream = null;
	micSource = null;
	demoVoices = [];
	nextKick = 0;
	objectUrl = null;
	onMeta = null;
	onTime = null;
	onEnded = null;
	get bandCount() {
		return BAND_COUNT;
	}
	get audioElement() {
		return this.mediaEl;
	}
	setHandlers(handlers) {
		this.onMeta = handlers.onMeta ?? null;
		this.onTime = handlers.onTime ?? null;
		this.onEnded = handlers.onEnded ?? null;
	}
	async ensureContext() {
		if (!this.ctx) {
			const Ctx = window.AudioContext || window.webkitAudioContext;
			this.ctx = new Ctx({ latencyHint: "interactive" });
			this.analyser = this.ctx.createAnalyser();
			this.analyser.fftSize = FFT_SIZE;
			this.analyser.smoothingTimeConstant = .68;
			this.analyser.minDecibels = -92;
			this.analyser.maxDecibels = -18;
			this.freqBytes = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
			this.timeBytes = new Uint8Array(new ArrayBuffer(this.analyser.fftSize));
			this.input = this.ctx.createGain();
			this.input.gain.value = 1;
			this.master = this.ctx.createGain();
			this.master.gain.value = .72;
			this.input.connect(this.analyser);
			this.analyser.connect(this.master);
			this.buildLogMap();
			this.bindVisibility();
		}
		if (this.ctx.state === "suspended") await this.ctx.resume();
		return this.ctx;
	}
	setVolume(value) {
		if (!this.master || !this.ctx) return;
		const gain = value * value;
		this.master.gain.setTargetAtTime(gain, this.ctx.currentTime, .03);
	}
	async startMic() {
		await this.ensureContext();
		this.stopAllSources({ keepMaster: true });
		if (!this.ctx || !this.input) throw new Error("Audio is not available.");
		if (!navigator.mediaDevices?.getUserMedia) throw new Error("This browser does not support microphone capture.");
		const stream = await navigator.mediaDevices.getUserMedia({ audio: {
			echoCancellation: false,
			noiseSuppression: false,
			autoGainControl: false
		} });
		this.micStream = stream;
		this.micSource = this.ctx.createMediaStreamSource(stream);
		this.micSource.connect(this.input);
		this.master?.disconnect();
		this.source = "mic";
	}
	async loadFile(file) {
		await this.ensureContext();
		this.stopAllSources({ keepMaster: true });
		if (!this.ctx || !this.input || !this.master) throw new Error("Audio is not available.");
		this.reconnectMaster();
		if (!this.mediaEl) {
			const el = new Audio();
			el.preload = "auto";
			el.crossOrigin = "anonymous";
			el.addEventListener("loadedmetadata", () => {
				this.onMeta?.(el.duration);
			});
			el.addEventListener("timeupdate", () => {
				this.onTime?.(el.currentTime, el.duration || 0);
			});
			el.addEventListener("ended", () => {
				this.onEnded?.();
			});
			this.mediaEl = el;
			this.mediaSource = this.ctx.createMediaElementSource(el);
		}
		if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
		this.objectUrl = URL.createObjectURL(file);
		this.mediaEl.src = this.objectUrl;
		this.mediaSource?.connect(this.input);
		this.source = "file";
		try {
			await this.mediaEl.play();
		} catch {
			throw new Error("Playback was blocked. Tap play to start the track.");
		}
	}
	async startDemo() {
		await this.ensureContext();
		this.stopAllSources({ keepMaster: true });
		if (!this.ctx || !this.input) throw new Error("Audio is not available.");
		this.reconnectMaster();
		const pad = this.ctx.createOscillator();
		pad.type = "sawtooth";
		pad.frequency.value = 110;
		const pad2 = this.ctx.createOscillator();
		pad2.type = "triangle";
		pad2.frequency.value = 164.81;
		const filter = this.ctx.createBiquadFilter();
		filter.type = "lowpass";
		filter.Q.value = .9;
		filter.frequency.value = 520;
		const padGain = this.ctx.createGain();
		padGain.gain.value = .16;
		const lfo = this.ctx.createOscillator();
		lfo.type = "sine";
		lfo.frequency.value = .12;
		const lfoGain = this.ctx.createGain();
		lfoGain.gain.value = 380;
		lfo.connect(lfoGain);
		lfoGain.connect(filter.frequency);
		pad.connect(filter);
		pad2.connect(filter);
		filter.connect(padGain);
		padGain.connect(this.input);
		pad.start();
		pad2.start();
		lfo.start();
		this.demoVoices.push({ stop: (when) => pad.stop(when) }, { stop: (when) => pad2.stop(when) }, { stop: (when) => lfo.stop(when) });
		this.nextKick = this.ctx.currentTime + .05;
		this.source = "demo";
	}
	play() {
		if (this.source === "file") this.mediaEl?.play();
		else if (this.source === "demo" && this.ctx?.state === "suspended") this.ctx.resume();
	}
	pause() {
		if (this.source === "file") this.mediaEl?.pause();
		else if (this.source === "demo" && this.ctx) this.ctx.suspend();
	}
	seek(ratio) {
		if (!this.mediaEl || !Number.isFinite(this.mediaEl.duration)) return;
		this.mediaEl.currentTime = Math.max(0, Math.min(this.mediaEl.duration * ratio, this.mediaEl.duration));
	}
	stopToIdle() {
		this.stopAllSources({ keepMaster: false });
		this.source = "idle";
		this.bass = 0;
		this.rms = 0;
	}
	sample(dt, sensitivity, clock) {
		this.clock = clock;
		if (this.source === "demo") this.tickDemo();
		if (!this.analyser || this.source === "idle") {
			this.fillIdle(clock);
			this.decayPeaks(dt);
			return;
		}
		this.analyser.getByteFrequencyData(this.freqBytes);
		this.analyser.getByteTimeDomainData(this.timeBytes);
		const n = this.freqBytes.length;
		let bass = 0;
		let mids = 0;
		let treble = 0;
		let energy = 0;
		const smooth = 1 - Math.exp(-dt * 10);
		const peakFall = Math.exp(-dt * 1.15);
		for (let i = 0; i < BAND_COUNT; i++) {
			const i0 = this.logIndex0[i] | 0;
			const i1 = Math.max(i0 + 1, this.logIndex1[i] | 0);
			let sum = 0;
			let count = 0;
			for (let j = i0; j < i1 && j < n; j++) {
				sum += this.freqBytes[j];
				count++;
			}
			const raw = Math.min(1, sum / Math.max(1, count) / 255 * sensitivity);
			const shaped = Math.min(1, Math.pow(raw, .82) * 1.08);
			this.bands[i] += (shaped - this.bands[i]) * smooth;
			if (this.bands[i] > this.peaks[i]) this.peaks[i] = this.bands[i];
			else this.peaks[i] *= peakFall;
			energy += this.bands[i];
			if (i < 10) bass += this.bands[i];
			else if (i < 48) mids += this.bands[i];
			else treble += this.bands[i];
		}
		this.bass += (bass / 10 - this.bass) * smooth;
		this.mids += (mids / 38 - this.mids) * smooth;
		this.treble += (treble / Math.max(1, 48) - this.treble) * smooth;
		this.rms += (energy / BAND_COUNT - this.rms) * smooth;
		const step = Math.max(1, Math.floor(this.timeBytes.length / WAVE_COUNT));
		const waveSmooth = 1 - Math.exp(-dt * 22);
		for (let i = 0; i < WAVE_COUNT; i++) {
			const centered = (this.timeBytes[i * step] - 128) / 128;
			const amplified = Math.tanh(centered * 2.4) * .5 + .5;
			this.waveform[i] += (amplified - this.waveform[i]) * waveSmooth;
		}
	}
	destroy() {
		this.stopAllSources({ keepMaster: false });
		if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
		this.objectUrl = null;
		this.ctx?.close();
		this.ctx = null;
		this.analyser = null;
	}
	fillIdle(clock) {
		for (let i = 0; i < BAND_COUNT; i++) {
			const u = i / BAND_COUNT;
			const v = .18 + .16 * Math.sin(clock * .55 + u * Math.PI * 4) + .1 * Math.sin(clock * 1.05 + u * Math.PI * 11) + .07 * Math.sin(clock * .22 + u * 5.2);
			const next = Math.max(.04, v) * .55;
			this.bands[i] += (next - this.bands[i]) * .08;
			if (this.bands[i] > this.peaks[i]) this.peaks[i] = this.bands[i];
			else this.peaks[i] *= .985;
		}
		this.bass = .22 + .08 * Math.sin(clock * .8);
		this.mids = .18 + .06 * Math.sin(clock * .5 + 1);
		this.treble = .12 + .05 * Math.sin(clock * 1.3);
		this.rms = .16 + .04 * Math.sin(clock * .4);
		for (let i = 0; i < WAVE_COUNT; i++) {
			const u = i / WAVE_COUNT;
			this.waveform[i] = .5 + .12 * Math.sin(clock * 1.4 + u * Math.PI * 6) + .05 * Math.sin(clock * 2.6 + u * Math.PI * 18);
		}
	}
	decayPeaks(dt) {
		const peakFall = Math.exp(-dt * .8);
		for (let i = 0; i < BAND_COUNT; i++) this.peaks[i] *= peakFall;
	}
	tickDemo() {
		if (!this.ctx || !this.input) return;
		const now = this.ctx.currentTime;
		while (this.nextKick < now + .12) {
			this.scheduleKick(this.nextKick);
			this.scheduleHat(this.nextKick + .3);
			this.scheduleHat(this.nextKick + .45);
			this.nextKick += .6;
		}
	}
	scheduleKick(time) {
		if (!this.ctx || !this.input) return;
		const osc = this.ctx.createOscillator();
		const gain = this.ctx.createGain();
		osc.type = "sine";
		osc.frequency.setValueAtTime(118, time);
		osc.frequency.exponentialRampToValueAtTime(42, time + .16);
		gain.gain.setValueAtTime(.9, time);
		gain.gain.exponentialRampToValueAtTime(.001, time + .28);
		osc.connect(gain);
		gain.connect(this.input);
		osc.start(time);
		osc.stop(time + .3);
	}
	scheduleHat(time) {
		if (!this.ctx || !this.input) return;
		const buffer = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * .08), this.ctx.sampleRate);
		const data = buffer.getChannelData(0);
		for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
		const src = this.ctx.createBufferSource();
		src.buffer = buffer;
		const filter = this.ctx.createBiquadFilter();
		filter.type = "highpass";
		filter.frequency.value = 7e3;
		const gain = this.ctx.createGain();
		gain.gain.setValueAtTime(.12, time);
		gain.gain.exponentialRampToValueAtTime(.001, time + .07);
		src.connect(filter);
		filter.connect(gain);
		gain.connect(this.input);
		src.start(time);
		src.stop(time + .08);
	}
	stopAllSources({ keepMaster }) {
		this.mediaEl?.pause();
		try {
			this.mediaSource?.disconnect();
		} catch {}
		try {
			this.micSource?.disconnect();
		} catch {}
		this.micStream?.getTracks().forEach((t) => t.stop());
		this.micStream = null;
		this.micSource = null;
		const when = this.ctx?.currentTime ?? 0;
		for (const voice of this.demoVoices) try {
			voice.stop(when + .02);
		} catch {}
		this.demoVoices = [];
		if (!keepMaster) try {
			this.master?.disconnect();
		} catch {}
		else this.reconnectMaster();
	}
	reconnectMaster() {
		if (!this.analyser || !this.master || !this.ctx) return;
		try {
			this.master.disconnect();
		} catch {}
		this.analyser.connect(this.master);
		this.master.connect(this.ctx.destination);
	}
	buildLogMap() {
		if (!this.ctx || !this.analyser) return;
		const nyquist = this.ctx.sampleRate / 2;
		const bins = this.analyser.frequencyBinCount;
		for (let i = 0; i < BAND_COUNT; i++) {
			const t0 = i / BAND_COUNT;
			const t1 = (i + 1) / BAND_COUNT;
			const f0 = MIN_HZ * Math.pow(MAX_HZ / MIN_HZ, t0);
			const f1 = MIN_HZ * Math.pow(MAX_HZ / MIN_HZ, t1);
			this.logIndex0[i] = Math.max(0, Math.floor(f0 / nyquist * bins));
			this.logIndex1[i] = Math.min(bins, Math.floor(f1 / nyquist * bins));
		}
	}
	bindVisibility() {
		const resume = () => {
			if (this.ctx && this.ctx.state === "suspended" && this.source !== "idle") this.ctx.resume();
		};
		document.addEventListener("visibilitychange", resume);
		window.addEventListener("focus", resume);
	}
};
var useAuraStore = create()(persist((set) => ({
	source: "idle",
	playing: false,
	mode: "halo",
	themeId: "tide",
	sensitivity: 1.15,
	volume: .72,
	fileName: "",
	duration: 0,
	currentTime: 0,
	error: null,
	busy: false,
	uiPinned: false,
	fullscreen: false,
	panel: "none",
	setSource: (source) => set({
		source,
		error: null
	}),
	setPlaying: (playing) => set({ playing }),
	setMode: (mode) => set({ mode }),
	setThemeId: (themeId) => set({ themeId }),
	setSensitivity: (sensitivity) => set({ sensitivity }),
	setVolume: (volume) => set({ volume }),
	setFileMeta: (fileName, duration) => set({
		fileName,
		duration
	}),
	setCurrentTime: (currentTime) => set({ currentTime }),
	setError: (error) => set({ error }),
	setBusy: (busy) => set({ busy }),
	setUiPinned: (uiPinned) => set({ uiPinned }),
	setFullscreen: (fullscreen) => set({ fullscreen }),
	setPanel: (panel) => set({ panel }),
	resetPlayback: () => set({
		playing: false,
		fileName: "",
		duration: 0,
		currentTime: 0
	})
}), {
	name: "aura-viz",
	version: 1,
	partialize: (s) => ({
		mode: s.mode,
		themeId: s.themeId,
		sensitivity: s.sensitivity,
		volume: s.volume
	})
}));
var PARTICLE_CAP = 90;
function createDrawState() {
	return {
		rot: 0,
		prevBass: 0,
		particles: []
	};
}
function renderFrame(ctx, width, height, engine, theme, mode, dt, state) {
	const [br, bg, bb] = theme.bg;
	ctx.globalCompositeOperation = "source-over";
	ctx.globalAlpha = 1;
	ctx.fillStyle = `rgba(${br},${bg},${bb},0.22)`;
	ctx.fillRect(0, 0, width, height);
	const cx = width * .5;
	const cy = height * .5;
	const bass = engine.bass;
	const glow = theme.glow;
	const pulse = .55 + bass * .7;
	const rad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(width, height) * .55);
	rad.addColorStop(0, `rgba(${glow[0]},${glow[1]},${glow[2]},${.07 + bass * .16})`);
	rad.addColorStop(1, `rgba(${br},${bg},${bb},0)`);
	ctx.fillStyle = rad;
	ctx.fillRect(0, 0, width, height);
	state.rot += dt * (.12 + engine.mids * .35);
	spawnParticles(state, cx, cy, bass, width, height);
	stepParticles(state, dt, width, height);
	ctx.save();
	ctx.translate(cx, cy);
	if (mode === "halo") drawHalo(ctx, engine, theme, width, height, state.rot);
	else if (mode === "spectrum") drawSpectrum(ctx, engine, theme, width, height);
	else if (mode === "orbit") drawOrbit(ctx, engine, theme, width, height, state.rot);
	else drawRibbon(ctx, engine, theme, width, height);
	ctx.restore();
	drawParticles(ctx, state, theme);
	drawVignette(ctx, width, height, pulse);
}
function drawHalo(ctx, engine, theme, width, height, rot) {
	const n = engine.bandCount;
	const minDim = Math.min(width, height);
	const inner = minDim * (.15 + engine.bass * .045);
	const span = minDim * .34;
	const twoPi = Math.PI * 2;
	ctx.beginPath();
	ctx.arc(0, 0, inner * .7, 0, twoPi);
	const disc = ctx.createRadialGradient(0, 0, 0, 0, 0, inner * .7);
	disc.addColorStop(0, rgba(theme.high, .16 + engine.bass * .28));
	disc.addColorStop(1, rgba(theme.mid, 0));
	ctx.fillStyle = disc;
	ctx.fill();
	ctx.strokeStyle = rgba(theme.mid, .35 + engine.bass * .3);
	ctx.lineWidth = 1.5;
	ctx.beginPath();
	ctx.arc(0, 0, inner, 0, twoPi);
	ctx.stroke();
	const barW = Math.max(2.4, twoPi * inner / n * .62);
	for (let i = 0; i < n; i++) {
		const v = engine.bands[i];
		const p = engine.peaks[i];
		const a = rot + i / n * twoPi - Math.PI / 2;
		const c = Math.cos(a);
		const s = Math.sin(a);
		const r0 = inner;
		const r1 = inner + Math.max(6, v * span);
		const color = mix3(theme.mid, theme.high, clamp01(v * 1.35));
		ctx.strokeStyle = rgba(color, .28);
		ctx.lineWidth = barW * 1.7;
		ctx.lineCap = "round";
		ctx.beginPath();
		ctx.moveTo(c * r0, s * r0);
		ctx.lineTo(c * r1, s * r1);
		ctx.stroke();
		ctx.strokeStyle = rgba(color, .45 + v * .55);
		ctx.lineWidth = barW;
		ctx.beginPath();
		ctx.moveTo(c * r0, s * r0);
		ctx.lineTo(c * r1, s * r1);
		ctx.stroke();
		if (p > v + .03) {
			const rp = inner + p * span;
			ctx.fillStyle = rgba(theme.high, .8);
			ctx.beginPath();
			ctx.arc(c * rp, s * rp, Math.max(1.2, barW * .34), 0, twoPi);
			ctx.fill();
		}
	}
}
function drawSpectrum(ctx, engine, theme, width, height) {
	const n = engine.bandCount;
	const fieldW = Math.min(width * .84, 1040);
	const gap = 1.5;
	const barW = Math.max(2.5, fieldW / n - gap);
	const maxH = height * .42;
	const startX = -fieldW / 2;
	for (let i = 0; i < n; i++) {
		const v = engine.bands[i];
		const p = engine.peaks[i];
		const h = Math.max(3, v * maxH);
		const x = startX + i * (barW + gap);
		const color = mix3(theme.low, mix3(theme.mid, theme.high, v), clamp01(v * 1.15 + i / n * .15));
		ctx.fillStyle = rgba(color, .28);
		roundBar(ctx, x - .6, -h, barW + 1.2, h * 2, Math.min((barW + 1.2) / 2, 5));
		ctx.fillStyle = rgba(color, .92);
		roundBar(ctx, x, -h, barW, h * 2, Math.min(barW / 2, 4));
		ctx.fillStyle = rgba(theme.high, .7);
		ctx.fillRect(x, -p * maxH - 2, barW, 2);
		ctx.fillRect(x, p * maxH, barW, 2);
	}
	ctx.fillStyle = rgba(theme.mid, .28);
	ctx.fillRect(-fieldW / 2, -.5, fieldW, 1);
}
function drawOrbit(ctx, engine, theme, width, height, rot) {
	const minDim = Math.min(width, height);
	const rings = 7;
	const n = engine.bandCount;
	for (let r = 0; r < rings; r++) {
		const t0 = Math.floor(r / rings * n);
		const t1 = Math.floor((r + 1) / rings * n);
		let energy = 0;
		for (let i = t0; i < t1; i++) energy += engine.bands[i];
		energy /= Math.max(1, t1 - t0);
		const radius = minDim * (.08 + r * .055) + energy * minDim * .04;
		ctx.strokeStyle = rgba(mix3(theme.low, theme.mid, r / rings), .18 + energy * .7);
		ctx.lineWidth = 1.5 + energy * 7;
		ctx.beginPath();
		ctx.arc(0, 0, radius, 0, Math.PI * 2);
		ctx.stroke();
		const dots = 8 + r * 2;
		for (let d = 0; d < dots; d++) {
			const a = rot * (.4 + r * .18) * (r % 2 === 0 ? 1 : -1) + d / dots * Math.PI * 2;
			ctx.fillStyle = rgba(mix3(theme.mid, theme.high, energy), .35 + energy * .6);
			ctx.beginPath();
			ctx.arc(Math.cos(a) * radius, Math.sin(a) * radius, 1.4 + energy * 2.4, 0, Math.PI * 2);
			ctx.fill();
		}
	}
}
function drawRibbon(ctx, engine, theme, width, height) {
	const bands = engine.bandCount;
	const n = engine.waveform.length;
	const w = Math.min(width * .88, 1140);
	const amp = height * (.22 + engine.bass * .16);
	ctx.beginPath();
	ctx.moveTo(-w / 2, 0);
	for (let i = 0; i < bands; i++) {
		const x = -w / 2 + i / (bands - 1) * w;
		const y = -Math.max(4, engine.bands[i] * amp);
		ctx.lineTo(x, y);
	}
	for (let i = bands - 1; i >= 0; i--) {
		const x = -w / 2 + i / (bands - 1) * w;
		const y = Math.max(4, engine.bands[i] * amp * .92);
		ctx.lineTo(x, y);
	}
	ctx.closePath();
	ctx.fillStyle = rgba(theme.mid, .16 + engine.rms * .22);
	ctx.fill();
	ctx.strokeStyle = rgba(theme.high, .35);
	ctx.lineWidth = 1.2;
	ctx.stroke();
	ctx.beginPath();
	for (let i = 0; i < n; i++) {
		const x = -w / 2 + i / (n - 1) * w;
		const y = (engine.waveform[i] - .5) * 2 * amp * 1.15;
		if (i === 0) ctx.moveTo(x, y);
		else ctx.lineTo(x, y);
	}
	ctx.strokeStyle = rgba(theme.mid, .35);
	ctx.lineWidth = 6;
	ctx.lineJoin = "round";
	ctx.lineCap = "round";
	ctx.stroke();
	ctx.strokeStyle = rgba(theme.high, .92);
	ctx.lineWidth = 2.4;
	ctx.stroke();
	ctx.beginPath();
	ctx.moveTo(-w / 2, 0);
	ctx.lineTo(w / 2, 0);
	ctx.strokeStyle = rgba(theme.high, .18);
	ctx.lineWidth = 1;
	ctx.stroke();
}
function spawnParticles(state, cx, cy, bass, width, height) {
	const attack = bass - state.prevBass;
	state.prevBass = bass;
	if (attack < .08 || state.particles.length >= PARTICLE_CAP) return;
	const count = Math.min(10, 4 + Math.floor(attack * 28));
	const minDim = Math.min(width, height);
	for (let i = 0; i < count; i++) {
		const a = Math.random() * Math.PI * 2;
		const speed = 18 + Math.random() * 70;
		state.particles.push({
			x: cx + Math.cos(a) * minDim * .08,
			y: cy + Math.sin(a) * minDim * .08,
			vx: Math.cos(a) * speed,
			vy: Math.sin(a) * speed,
			life: 0,
			max: .7 + Math.random() * .8,
			size: 1.2 + Math.random() * 2.4,
			hue: Math.random()
		});
	}
}
function stepParticles(state, dt, width, height) {
	const next = [];
	for (const p of state.particles) {
		p.life += dt;
		p.x += p.vx * dt;
		p.y += p.vy * dt;
		p.vx *= .985;
		p.vy *= .985;
		if (p.life < p.max && p.x > -20 && p.x < width + 20 && p.y > -20 && p.y < height + 20) next.push(p);
	}
	state.particles = next;
}
function drawParticles(ctx, state, theme) {
	for (const p of state.particles) {
		const t = 1 - p.life / p.max;
		ctx.fillStyle = rgba(mix3(theme.mid, theme.high, p.hue), t * .7);
		ctx.beginPath();
		ctx.arc(p.x, p.y, p.size * (.6 + t), 0, Math.PI * 2);
		ctx.fill();
	}
}
function drawVignette(ctx, width, height, pulse) {
	const g = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * .25, width / 2, height / 2, Math.max(width, height) * .72);
	g.addColorStop(0, "rgba(0,0,0,0)");
	g.addColorStop(1, `rgba(0,0,0,${.42 + (1 - pulse) * .08})`);
	ctx.fillStyle = g;
	ctx.fillRect(0, 0, width, height);
}
function roundBar(ctx, x, y, w, h, r) {
	ctx.beginPath();
	ctx.roundRect(x, y, w, h, r);
	ctx.fill();
}
function mix3(a, b, t) {
	const u = clamp01(t);
	return [
		a[0] + (b[0] - a[0]) * u,
		a[1] + (b[1] - a[1]) * u,
		a[2] + (b[2] - a[2]) * u
	];
}
function rgba(c, a) {
	return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${clamp01(a)})`;
}
function clamp01(v) {
	return v < 0 ? 0 : v > 1 ? 1 : v;
}
var THEMES = [
	{
		id: "tide",
		name: "Tide",
		swatchClass: "theme-swatch-tide",
		low: [
			19,
			78,
			74
		],
		mid: [
			45,
			212,
			191
		],
		high: [
			204,
			251,
			241
		],
		glow: [
			45,
			212,
			191
		],
		bg: [
			7,
			7,
			10
		]
	},
	{
		id: "ember",
		name: "Ember",
		swatchClass: "theme-swatch-ember",
		low: [
			124,
			45,
			18
		],
		mid: [
			251,
			113,
			133
		],
		high: [
			254,
			215,
			170
		],
		glow: [
			251,
			113,
			133
		],
		bg: [
			10,
			6,
			6
		]
	},
	{
		id: "frost",
		name: "Frost",
		swatchClass: "theme-swatch-frost",
		low: [
			30,
			58,
			95
		],
		mid: [
			125,
			211,
			252
		],
		high: [
			240,
			249,
			255
		],
		glow: [
			125,
			211,
			252
		],
		bg: [
			6,
			8,
			12
		]
	},
	{
		id: "noir",
		name: "Noir",
		swatchClass: "theme-swatch-noir",
		low: [
			63,
			63,
			70
		],
		mid: [
			212,
			212,
			216
		],
		high: [
			250,
			250,
			250
		],
		glow: [
			228,
			228,
			231
		],
		bg: [
			7,
			7,
			10
		]
	},
	{
		id: "moss",
		name: "Moss",
		swatchClass: "theme-swatch-moss",
		low: [
			20,
			83,
			45
		],
		mid: [
			134,
			239,
			172
		],
		high: [
			236,
			252,
			203
		],
		glow: [
			134,
			239,
			172
		],
		bg: [
			6,
			9,
			7
		]
	}
];
function themeById(id) {
	return THEMES.find((t) => t.id === id) ?? THEMES[0];
}
function CanvasView({ engine }) {
	const canvasRef = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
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
			const dpr = Math.min(2, window.devicePixelRatio || 1);
			const w = window.innerWidth;
			const h = window.innerHeight;
			canvas.width = Math.floor(w * dpr);
			canvas.height = Math.floor(h * dpr);
			canvas.style.width = `${w}px`;
			canvas.style.height = `${h}px`;
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			const theme = themeById(useAuraStore.getState().themeId);
			ctx.fillStyle = `rgb(${theme.bg[0]},${theme.bg[1]},${theme.bg[2]})`;
			ctx.fillRect(0, 0, w, h);
		};
		resize();
		const ro = new ResizeObserver(resize);
		ro.observe(document.documentElement);
		const loop = (now) => {
			if (!running) return;
			const dt = Math.min(.1, (now - last) / 1e3);
			last = now;
			clock += dt;
			const s = useAuraStore.getState();
			engine.sample(dt, s.sensitivity, clock);
			renderFrame(ctx, window.innerWidth, window.innerHeight, engine, themeById(s.themeId), s.mode, dt, draw);
			raf = requestAnimationFrame(loop);
		};
		raf = requestAnimationFrame(loop);
		return () => {
			running = false;
			cancelAnimationFrame(raf);
			ro.disconnect();
		};
	}, [engine]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("canvas", {
		ref: canvasRef,
		className: "absolute inset-0 size-full touch-none",
		"aria-hidden": "true"
	});
}
var buttonVariants = cva("inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium select-none outline-none disabled:pointer-events-none disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-bg transition-[background-color,color,box-shadow,opacity,transform] duration-quick ease-out active:not-disabled:scale-[0.96]", {
	variants: {
		variant: {
			primary: "bg-accent text-accent-fg hover:bg-fg",
			quiet: "bg-bg-subtle text-fg shadow-panel hover:bg-fg/10",
			ghost: "bg-transparent text-fg hover:bg-fg/10",
			danger: "bg-danger/15 text-danger hover:bg-danger/25"
		},
		size: {
			md: "h-11 rounded-lg px-4 text-sm",
			sm: "h-9 rounded-md px-3 text-sm",
			icon: "size-11 rounded-lg",
			"icon-sm": "size-9 rounded-md"
		}
	},
	defaultVariants: {
		variant: "quiet",
		size: "md"
	}
});
function Button({ className, variant, size, asChild, ...props }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(asChild ? Slot : "button", {
		"data-slot": "button",
		className: cn(buttonVariants({
			variant,
			size
		}), className),
		...props
	});
}
function Slider({ className, ...props }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Slider$1, {
		"data-slot": "slider",
		className: cn("relative flex h-11 w-full touch-none items-center select-none", className),
		...props,
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderTrack, {
			className: "relative h-1 w-full grow overflow-hidden rounded-full bg-fg/10",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderRange, { className: "absolute h-full bg-accent" })
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SliderThumb, { className: "block size-4 rounded-full bg-fg shadow-panel outline-none transition-[box-shadow,transform] duration-quick ease-out hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring/50" })]
	});
}
var MODE_ICONS = {
	halo: Circle,
	spectrum: ChartColumn,
	orbit: Orbit,
	ribbon: Waves
};
function ControlDock({ onMic, onUpload, onPlayPause, onSeek, onFullscreen }) {
	const source = useAuraStore((s) => s.source);
	const playing = useAuraStore((s) => s.playing);
	const mode = useAuraStore((s) => s.mode);
	const themeId = useAuraStore((s) => s.themeId);
	const sensitivity = useAuraStore((s) => s.sensitivity);
	const volume = useAuraStore((s) => s.volume);
	const fileName = useAuraStore((s) => s.fileName);
	const duration = useAuraStore((s) => s.duration);
	const currentTime = useAuraStore((s) => s.currentTime);
	const fullscreen = useAuraStore((s) => s.fullscreen);
	const panel = useAuraStore((s) => s.panel);
	const setMode = useAuraStore((s) => s.setMode);
	const setThemeId = useAuraStore((s) => s.setThemeId);
	const setSensitivity = useAuraStore((s) => s.setSensitivity);
	const setVolume = useAuraStore((s) => s.setVolume);
	const setPanel = useAuraStore((s) => s.setPanel);
	const setUiPinned = useAuraStore((s) => s.setUiPinned);
	const [visible, setVisible] = (0, import_react.useState)(true);
	const hideTimer = (0, import_react.useRef)(null);
	const pinned = (0, import_react.useRef)(false);
	const active = source !== "idle";
	(0, import_react.useEffect)(() => {
		if (!active) {
			setVisible(true);
			return;
		}
		const bump = () => {
			if (pinned.current) {
				setVisible(true);
				return;
			}
			setVisible(true);
			if (hideTimer.current) window.clearTimeout(hideTimer.current);
			hideTimer.current = window.setTimeout(() => setVisible(false), 2800);
		};
		bump();
		window.addEventListener("mousemove", bump);
		window.addEventListener("pointerdown", bump);
		return () => {
			window.removeEventListener("mousemove", bump);
			window.removeEventListener("pointerdown", bump);
			if (hideTimer.current) window.clearTimeout(hideTimer.current);
		};
	}, [active]);
	if (!active) return null;
	const canTransport = source === "file" || source === "demo";
	const progress = duration > 0 ? currentTime / duration : 0;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: cn("pointer-events-none absolute inset-x-0 bottom-0 z-20 dock-safe px-4", "transition-[opacity,transform] duration-fast ease-smooth-out", visible ? "opacity-100" : "opacity-0 translate-y-2"),
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "pointer-events-auto mx-auto flex w-full max-w-3xl flex-col gap-2",
			onMouseEnter: () => {
				pinned.current = true;
				setUiPinned(true);
				setVisible(true);
			},
			onMouseLeave: () => {
				pinned.current = false;
				setUiPinned(false);
			},
			children: [
				source === "file" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-3 px-1",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "min-w-0 flex-1 truncate text-xs text-muted",
						children: fileName
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "shrink-0 font-mono text-xs tabular-nums text-subtle",
						children: [
							formatTime(currentTime),
							" / ",
							formatTime(duration)
						]
					})]
				}) : null,
				source === "file" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					"aria-label": "Seek",
					className: "relative h-3 w-full",
					onClick: (e) => {
						const rect = e.currentTarget.getBoundingClientRect();
						onSeek((e.clientX - rect.left) / rect.width);
					},
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 overflow-hidden rounded-full bg-fg/10",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "block h-full bg-accent",
							style: { width: `${Math.min(100, progress * 100)}%` }
						})
					})
				}) : null,
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center gap-1 rounded-2xl bg-bg-elevated/90 p-2 shadow-panel",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tip, {
							label: source === "mic" ? "Listening" : "Microphone",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
								size: "icon",
								variant: source === "mic" ? "primary" : "ghost",
								"aria-label": "Use microphone",
								"aria-pressed": source === "mic",
								onClick: onMic,
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, { className: "size-4" })
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tip, {
							label: "Open a track",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
								size: "icon",
								variant: "ghost",
								"aria-label": "Open a track",
								onClick: onUpload,
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "size-4" })
							})
						}),
						canTransport ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tip, {
							label: playing ? "Pause" : "Play",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
								size: "icon",
								variant: "ghost",
								"aria-label": playing ? "Pause" : "Play",
								onClick: onPlayPause,
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "relative size-4",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pause, { className: cn("absolute inset-0 size-4 transition-[opacity,transform,filter] duration-fast ease-in-out", playing ? "opacity-100 scale-100 blur-0" : "opacity-0 scale-[0.25] blur-[4px]") }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Play, { className: cn("absolute inset-0 size-4 ml-px transition-[opacity,transform,filter] duration-fast ease-in-out", playing ? "opacity-0 scale-[0.25] blur-[4px]" : "opacity-100 scale-100 blur-0") })]
								})
							})
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "inline-flex size-11 items-center justify-center text-muted",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AudioLines, { className: "size-4" })
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "mx-1 hidden h-5 w-px bg-border sm:block" }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							role: "tablist",
							"aria-label": "Visualization mode",
							className: "flex items-center",
							children: [
								"halo",
								"spectrum",
								"orbit",
								"ribbon"
							].map((id) => {
								const Icon = MODE_ICONS[id];
								const on = mode === id;
								return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tip, {
									label: labelMode(id),
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
										size: "icon",
										variant: on ? "quiet" : "ghost",
										"aria-label": labelMode(id),
										"aria-pressed": on,
										onClick: () => setMode(id),
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { className: "size-4" })
									})
								}, id);
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "mx-1 hidden h-5 w-px bg-border sm:block" }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "hidden items-center gap-1 sm:flex",
							"aria-label": "Color theme",
							children: THEMES.map((theme) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tip, {
								label: theme.name,
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									"aria-label": theme.name,
									"aria-pressed": themeId === theme.id,
									onClick: () => setThemeId(theme.id),
									className: cn("relative size-11 rounded-md transition-[background-color,transform] duration-quick ease-out hover:bg-fg/10 active:scale-[0.96]", themeId === theme.id && "bg-fg/10"),
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: cn("mx-auto block size-3.5 rounded-full", theme.swatchClass, themeId === theme.id && "ring-2 ring-fg ring-offset-2 ring-offset-bg-elevated") })
								})
							}, theme.id))
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "ml-auto flex items-center gap-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tip, {
								label: "Sensitivity and themes",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
									size: "icon",
									variant: panel === "more" ? "quiet" : "ghost",
									"aria-label": "More controls",
									"aria-expanded": panel === "more",
									onClick: () => setPanel(panel === "more" ? "none" : "more"),
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SlidersHorizontal, { className: "size-4" })
								})
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tip, {
								label: fullscreen ? "Exit fullscreen" : "Fullscreen",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
									size: "icon",
									variant: "ghost",
									"aria-label": fullscreen ? "Exit fullscreen" : "Enter fullscreen",
									onClick: onFullscreen,
									children: fullscreen ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minimize2, { className: "size-4" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Maximize2, { className: "size-4" })
								})
							})]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: cn("overflow-hidden rounded-2xl bg-bg-elevated/90 shadow-panel transition-[opacity,transform,max-height] duration-fast ease-smooth-out", panel === "more" ? "max-h-72 opacity-100" : "pointer-events-none max-h-0 opacity-0"),
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid gap-4 p-4 sm:grid-cols-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "flex flex-col gap-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "flex items-center justify-between text-xs text-muted",
									children: ["Sensitivity", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-mono tabular-nums text-subtle",
										children: sensitivity.toFixed(2)
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Slider, {
									min: .4,
									max: 2.4,
									step: .02,
									value: [sensitivity],
									onValueChange: (v) => setSensitivity(v[0] ?? 1),
									"aria-label": "Sensitivity"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "flex flex-col gap-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "flex items-center justify-between text-xs text-muted",
									children: ["Volume", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "font-mono tabular-nums text-subtle",
										children: Math.round(volume * 100)
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Slider, {
									min: 0,
									max: 1,
									step: .01,
									value: [volume],
									onValueChange: (v) => setVolume(v[0] ?? .7),
									"aria-label": "Volume"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex items-center gap-1 sm:hidden",
								"aria-label": "Color theme",
								children: THEMES.map((theme) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									"aria-label": theme.name,
									"aria-pressed": themeId === theme.id,
									onClick: () => setThemeId(theme.id),
									className: "relative size-11 rounded-lg",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: cn("mx-auto block size-4 rounded-full", theme.swatchClass, themeId === theme.id && "ring-2 ring-fg ring-offset-2 ring-offset-bg-elevated") })
								}, theme.id))
							})
						]
					})
				})
			]
		})
	});
}
function Tip({ label, children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Tooltip, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TooltipTrigger, {
		asChild: true,
		children
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TooltipContent, { children: label })] });
}
function labelMode(id) {
	if (id === "halo") return "Halo";
	if (id === "spectrum") return "Bars";
	if (id === "orbit") return "Orbit";
	return "Wave";
}
function StartOverlay({ onMic, onUpload, onDemo }) {
	const source = useAuraStore((s) => s.source);
	const error = useAuraStore((s) => s.error);
	const busy = useAuraStore((s) => s.busy);
	const visible = source === "idle";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: cn("pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-6", "transition-[opacity,transform] duration-slow ease-smooth-out", visible ? "opacity-100" : "opacity-0 translate-y-2"),
		"aria-hidden": !visible,
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: cn("flex max-w-lg flex-col items-center text-center", visible ? "pointer-events-auto" : "pointer-events-none"),
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "stagger-in font-mono text-xs tracking-widest text-muted uppercase",
					children: "Visualizer"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					className: "stagger-in mt-3 font-display text-5xl font-semibold leading-tight tracking-display text-fg sm:text-7xl",
					children: "AURA"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "stagger-in mt-4 max-w-sm text-base leading-normal text-muted text-pretty",
					children: "Sound, made visible. Listen through the microphone or open a track."
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "stagger-in mt-8 flex w-full max-w-sm flex-col gap-3 sm:flex-row",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
						variant: "primary",
						className: "h-12 flex-1 rounded-xl",
						onClick: onMic,
						disabled: busy,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, { className: "size-4" }), "Microphone"]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
						variant: "quiet",
						className: "h-12 flex-1 rounded-xl",
						onClick: onUpload,
						disabled: busy,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "size-4" }), "Open a track"]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: onDemo,
					disabled: busy,
					className: "stagger-in mt-5 inline-flex h-11 items-center gap-2 text-sm text-muted transition-[color,transform] duration-quick ease-out hover:text-fg active:scale-[0.96] disabled:opacity-40",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AudioLines, { className: "size-4" }), "Play a demo pulse"]
				}),
				error ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					role: "alert",
					className: "mt-5 max-w-sm text-sm leading-snug text-danger text-pretty",
					children: error
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-6 font-mono text-xs text-subtle",
					children: "Space play · F fullscreen · 1–4 modes"
				})
			]
		})
	});
}
var MODES = [
	"halo",
	"spectrum",
	"orbit",
	"ribbon"
];
function AuraApp() {
	const [engine] = (0, import_react.useState)(() => new AudioEngine());
	const fileRef = (0, import_react.useRef)(null);
	const source = useAuraStore((s) => s.source);
	const playing = useAuraStore((s) => s.playing);
	const volume = useAuraStore((s) => s.volume);
	const setSource = useAuraStore((s) => s.setSource);
	const setPlaying = useAuraStore((s) => s.setPlaying);
	const setMode = useAuraStore((s) => s.setMode);
	const setFileMeta = useAuraStore((s) => s.setFileMeta);
	const setCurrentTime = useAuraStore((s) => s.setCurrentTime);
	const setError = useAuraStore((s) => s.setError);
	const setBusy = useAuraStore((s) => s.setBusy);
	const setFullscreen = useAuraStore((s) => s.setFullscreen);
	const setPanel = useAuraStore((s) => s.setPanel);
	const resetPlayback = useAuraStore((s) => s.resetPlayback);
	(0, import_react.useEffect)(() => {
		engine.setHandlers({
			onMeta: (duration) => {
				const s = useAuraStore.getState();
				setFileMeta(s.fileName, duration);
			},
			onTime: (current) => setCurrentTime(current),
			onEnded: () => setPlaying(false)
		});
		return () => engine.destroy();
	}, [
		engine,
		setCurrentTime,
		setFileMeta,
		setPlaying
	]);
	(0, import_react.useEffect)(() => {
		engine.setVolume(volume);
	}, [engine, volume]);
	(0, import_react.useEffect)(() => {
		const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
		document.addEventListener("fullscreenchange", onFs);
		return () => document.removeEventListener("fullscreenchange", onFs);
	}, [setFullscreen]);
	const startMic = (0, import_react.useCallback)(async () => {
		setBusy(true);
		setError(null);
		try {
			await engine.startMic();
			resetPlayback();
			setSource("mic");
			setPlaying(true);
			setPanel("none");
		} catch (err) {
			const message = err instanceof DOMException && err.name === "NotAllowedError" ? "Microphone access was blocked. Open a track or play the demo pulse instead." : err instanceof Error ? err.message : "Could not open the microphone.";
			setError(message);
		} finally {
			setBusy(false);
		}
	}, [
		engine,
		resetPlayback,
		setBusy,
		setError,
		setPanel,
		setPlaying,
		setSource
	]);
	const startDemo = (0, import_react.useCallback)(async () => {
		setBusy(true);
		setError(null);
		try {
			await engine.startDemo();
			engine.setVolume(useAuraStore.getState().volume);
			setFileMeta("Demo pulse", 0);
			setSource("demo");
			setPlaying(true);
			setPanel("none");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Could not start the demo.");
		} finally {
			setBusy(false);
		}
	}, [
		engine,
		setBusy,
		setError,
		setFileMeta,
		setPanel,
		setPlaying,
		setSource
	]);
	const loadFile = (0, import_react.useCallback)(async (file) => {
		setBusy(true);
		setError(null);
		try {
			await engine.loadFile(file);
			engine.setVolume(useAuraStore.getState().volume);
			setFileMeta(stripExt(file.name), engine.audioElement?.duration || 0);
			setSource("file");
			setPlaying(true);
			setPanel("none");
		} catch (err) {
			setError(err instanceof Error ? err.message : "That file could not be read. Try an MP3, WAV, or M4A.");
		} finally {
			setBusy(false);
		}
	}, [
		engine,
		setBusy,
		setError,
		setFileMeta,
		setPanel,
		setPlaying,
		setSource
	]);
	const onUpload = (0, import_react.useCallback)(() => {
		fileRef.current?.click();
	}, []);
	const onPlayPause = (0, import_react.useCallback)(() => {
		if (source !== "file" && source !== "demo") return;
		if (playing) {
			engine.pause();
			setPlaying(false);
		} else {
			engine.play();
			setPlaying(true);
		}
	}, [
		engine,
		playing,
		setPlaying,
		source
	]);
	const onSeek = (0, import_react.useCallback)((ratio) => {
		engine.seek(ratio);
	}, [engine]);
	const onFullscreen = (0, import_react.useCallback)(async () => {
		try {
			const root = document.documentElement;
			if (document.fullscreenElement) await document.exitFullscreen();
			else if (root.requestFullscreen) await root.requestFullscreen();
			else await root.webkitRequestFullscreen?.();
		} catch {
			setError("Fullscreen is not available in this browser.");
		}
	}, [setError]);
	(0, import_react.useEffect)(() => {
		const onKey = (e) => {
			const tag = e.target?.tagName;
			if (tag === "INPUT" || tag === "TEXTAREA") return;
			if (e.code === "Space") {
				e.preventDefault();
				if (source === "idle") startDemo();
				else onPlayPause();
			} else if (e.key === "f" || e.key === "F") {
				e.preventDefault();
				onFullscreen();
			} else if (e.key === "m" || e.key === "M") {
				e.preventDefault();
				startMic();
			} else if (e.key >= "1" && e.key <= "4") setMode(MODES[Number(e.key) - 1] ?? "halo");
			else if (e.key === "Escape") setPanel("none");
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [
		onFullscreen,
		onPlayPause,
		setMode,
		setPanel,
		source,
		startDemo,
		startMic
	]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TooltipProvider, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "relative h-dvh w-full overflow-hidden bg-bg text-fg",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CanvasView, { engine }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "pointer-events-none absolute inset-0 viz-vignette" }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(StartOverlay, {
				onMic: startMic,
				onUpload,
				onDemo: startDemo
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ControlDock, {
				onMic: startMic,
				onUpload,
				onPlayPause,
				onSeek,
				onFullscreen
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
				ref: fileRef,
				type: "file",
				accept: "audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac",
				className: "sr-only",
				"aria-hidden": true,
				tabIndex: -1,
				onChange: (e) => {
					const file = e.target.files?.[0];
					e.target.value = "";
					if (file) loadFile(file);
				}
			})
		]
	}) });
}
function stripExt(name) {
	return name.replace(/\.[^/.]+$/, "");
}
function AuraShell() {
	const [ready, setReady] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => setReady(true), []);
	if (!ready) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
		className: "flex h-dvh flex-col items-center justify-center bg-bg px-6 text-center text-fg",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "font-mono text-xs tracking-widest text-muted uppercase",
				children: "Visualizer"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "mt-3 font-display text-5xl font-semibold tracking-display",
				children: "AURA"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-4 text-muted",
				children: "Sound, made visible."
			})
		]
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AuraApp, {});
}
function Home() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AuraShell, {});
}
//#endregion
export { Home as component };
