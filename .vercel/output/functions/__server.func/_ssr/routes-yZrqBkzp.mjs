import { o as __toESM } from "../_runtime.mjs";
import { u as require_react } from "../_libs/@floating-ui/react-dom+[...].mjs";
import { n as Slot, s as require_jsx_runtime } from "../_libs/@radix-ui/react-collection+[...].mjs";
import { _ as ChevronDown, a as Upload, c as Rewind, d as Music2, f as Mic, g as ChevronUp, h as FastForward, i as Volume2, l as Play, m as ListMusic, n as X, p as LoaderCircle, r as VolumeX, s as Search, t as Youtube, u as Pause, v as AudioLines } from "../_libs/lucide-react.mjs";
import { i as SliderTrack, n as SliderRange, r as SliderThumb, t as Slider$1 } from "../_libs/@radix-ui/react-slider+[...].mjs";
import { a as Trigger, i as Root3, n as Portal, r as Provider, t as Content2 } from "../_libs/@radix-ui/react-tooltip+[...].mjs";
import { n as clsx, t as cva } from "../_libs/class-variance-authority+clsx.mjs";
import { t as twMerge } from "../_libs/tailwind-merge.mjs";
import { n as create, t as persist } from "../_libs/zustand.mjs";
import { t as require_youtube } from "../_libs/react-player.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/routes-yZrqBkzp.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var import_youtube = /* @__PURE__ */ __toESM(require_youtube());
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
	get videoElement() {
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
			this.analyser.smoothingTimeConstant = .7;
			this.analyser.minDecibels = -85;
			this.analyser.maxDecibels = -10;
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
			const el = document.createElement("video");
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
	async loadYoutube(ytUrl) {
		await this.ensureContext();
		this.stopAllSources({ keepMaster: true });
		if (!this.ctx || !this.input || !this.master) throw new Error("Audio is not available.");
		this.reconnectMaster();
		if (!this.mediaEl) {
			const el = document.createElement("video");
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
		if (this.objectUrl) {
			URL.revokeObjectURL(this.objectUrl);
			this.objectUrl = null;
		}
		this.mediaEl.src = `/api/yt?url=${encodeURIComponent(ytUrl)}`;
		this.mediaSource?.connect(this.input);
		this.source = "youtube";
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
		if (this.source === "file" || this.source === "youtube") this.mediaEl?.play();
		else if (this.source === "demo" && this.ctx?.state === "suspended") this.ctx.resume();
	}
	pause() {
		if (this.source === "file" || this.source === "youtube") this.mediaEl?.pause();
		else if (this.source === "demo" && this.ctx) this.ctx.suspend();
	}
	seek(ratio) {
		if (!this.mediaEl) return;
		if (Number.isFinite(this.mediaEl.duration)) this.mediaEl.currentTime = Math.max(0, Math.min(this.mediaEl.duration * ratio, this.mediaEl.duration));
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
		const smooth = 1 - Math.exp(-dt * 8);
		const peakFall = Math.exp(-dt * 2);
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
			const bassBoost = i < 12 ? 1.3 : i < 30 ? 1.1 : 1;
			const shaped = Math.min(1, Math.pow(raw, .72) * 1.2 * bassBoost);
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
	mode: "spectrum",
	themeId: "tide",
	sensitivity: 1.15,
	volume: .72,
	fileName: "",
	duration: 0,
	currentTime: 0,
	thumbnail: null,
	artist: null,
	error: null,
	busy: false,
	uiPinned: false,
	fullscreen: false,
	panel: "none",
	queue: [],
	queueIndex: 0,
	ytMode: null,
	ytUrl: null,
	setQueue: (queue) => set({ queue }),
	setQueueIndex: (queueIndex) => set({ queueIndex }),
	enqueue: (item) => set((s) => ({ queue: [...s.queue, item] })),
	setSource: (source) => set({
		source,
		error: null
	}),
	setYtState: (ytMode, ytUrl) => set({
		ytMode,
		ytUrl
	}),
	setPlaying: (playing) => set({ playing }),
	setMode: (mode) => set({ mode }),
	setThemeId: (themeId) => set({ themeId }),
	setSensitivity: (sensitivity) => set({ sensitivity }),
	setVolume: (volume) => set({ volume }),
	setFileMeta: (name, duration, thumbnail = null, artist = null) => set({
		fileName: name,
		duration,
		thumbnail,
		artist
	}),
	setCurrentTime: (time) => set({ currentTime: time }),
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
	version: 2,
	partialize: (s) => ({
		mode: s.mode,
		themeId: s.themeId,
		sensitivity: s.sensitivity,
		volume: s.volume,
		queue: s.queue
	})
}));
var PARTICLE_CAP = 90;
function createDrawState() {
	return {
		rot: 0,
		rotSpeed: .12,
		prevBass: 0,
		particles: []
	};
}
function renderFrame(ctx, width, height, engine, theme, mode, dt, state, isFooter = false) {
	const [br, bg, bb] = theme.bg;
	ctx.globalCompositeOperation = "source-over";
	ctx.globalAlpha = 1;
	if (isFooter) ctx.clearRect(0, 0, width, height);
	else {
		ctx.fillStyle = `rgba(${br},${bg},${bb},0.22)`;
		ctx.fillRect(0, 0, width, height);
	}
	const cx = width * .5;
	const cy = height * .5;
	const bass = engine.bass;
	const glow = theme.glow;
	const pulse = .55 + bass * .7;
	if (!isFooter) {
		const rad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(width, height) * .55);
		rad.addColorStop(0, `rgba(${glow[0]},${glow[1]},${glow[2]},${.07 + bass * .16})`);
		rad.addColorStop(1, `rgba(${br},${bg},${bb},0)`);
		ctx.fillStyle = rad;
		ctx.fillRect(0, 0, width, height);
	}
	const targetRotSpeed = .08 + engine.mids * .2;
	state.rotSpeed += (targetRotSpeed - state.rotSpeed) * dt * 3;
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
function drawHalo(ctx, engine, theme, width, height, rot) {
	const n = engine.bandCount;
	const minDim = Math.min(width, height);
	const inner = minDim * (.08 + engine.bass * .02);
	const span = minDim * .18;
	const twoPi = Math.PI * 2;
	ctx.beginPath();
	ctx.arc(0, 0, inner * .7, 0, twoPi);
	const disc = ctx.createRadialGradient(0, 0, 0, 0, 0, inner * .7);
	const coreHue = engine.rms * 150;
	disc.addColorStop(0, `hsla(${coreHue}, 60%, 75%, ${.12 + engine.bass * .2})`);
	disc.addColorStop(1, `hsla(${coreHue}, 60%, 75%, 0)`);
	ctx.fillStyle = disc;
	ctx.fill();
	ctx.strokeStyle = `hsla(${coreHue + 30}, 55%, 70%, ${.25 + engine.bass * .25})`;
	ctx.lineWidth = 1;
	ctx.beginPath();
	ctx.arc(0, 0, inner, 0, twoPi);
	ctx.stroke();
	const barW = Math.max(1.2, twoPi * inner / n * .45);
	for (let i = 0; i < n; i++) {
		const v = engine.bands[i];
		const p = engine.peaks[i];
		const a = rot + i / n * twoPi - Math.PI / 2;
		const c = Math.cos(a);
		const s = Math.sin(a);
		const r0 = inner;
		const r1 = inner + Math.max(2, Math.pow(v, 1.2) * span);
		const hue = i / n * 360 + engine.rms * 120;
		const colorStr = `hsla(${hue}, 65%, ${60 + v * 20}%, `;
		ctx.strokeStyle = colorStr + `0.20)`;
		ctx.lineWidth = barW * 1.4;
		ctx.lineCap = "round";
		ctx.beginPath();
		ctx.moveTo(c * r0, s * r0);
		ctx.lineTo(c * r1, s * r1);
		ctx.stroke();
		ctx.strokeStyle = colorStr + `${.4 + v * .5})`;
		ctx.lineWidth = barW * .8;
		ctx.beginPath();
		ctx.moveTo(c * r0, s * r0);
		ctx.lineTo(c * r1, s * r1);
		ctx.stroke();
		if (p > v + .02) {
			const rp = inner + Math.pow(p, 1.2) * span;
			ctx.fillStyle = `hsla(${hue}, 80%, 85%, 0.6)`;
			ctx.beginPath();
			ctx.arc(c * rp, s * rp, Math.max(1, barW * .3), 0, twoPi);
			ctx.fill();
		}
	}
}
function drawSpectrum(ctx, engine, theme, width, height, isFooter = false) {
	const n = engine.bandCount;
	const fieldW = Math.min(width * .88, 1080);
	const step = fieldW / n;
	const colGap = Math.max(1, step * .25);
	const colW = Math.max(1, step - colGap);
	const maxH = height * (isFooter ? .45 : .25);
	const startX = -fieldW / 2;
	ctx.translate(0, isFooter ? height * .35 : height * .05);
	const segH = 2;
	const segStep = 4;
	for (let i = 0; i < n; i++) {
		const v = engine.bands[i];
		const p = engine.peaks[i];
		const colH = Math.max(segH, v * maxH);
		const peakH = p * maxH;
		const x = startX + i * step;
		const hue = 20 + i / n * 220 + engine.rms * 30;
		const sat = 82;
		const lit = 58 + v * 24;
		const numSegs = Math.floor(colH / segStep);
		for (let s = 0; s < Math.max(1, numSegs); s++) {
			const segY = s * segStep;
			const alpha = .4 + (numSegs > 1 ? s / (numSegs - 1) : 1) * .6;
			ctx.shadowBlur = s >= numSegs - 2 ? 6 + v * 8 : s >= numSegs - 3 ? 2 : 0;
			ctx.shadowColor = `hsla(${hue}, ${sat}%, 85%, 0.9)`;
			ctx.fillStyle = `hsla(${hue}, ${sat}%, ${lit}%, ${alpha})`;
			ctx.fillRect(x, -(segY + segH), colW, segH);
			if (!isFooter && s > 0) ctx.fillRect(x, segY, colW, segH);
		}
		ctx.shadowBlur = 0;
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
	ctx.fillStyle = rgba(theme.mid, .12);
	ctx.fillRect(-fieldW / 2, 0, fieldW, 1);
}
function drawOrbit(ctx, engine, theme, width, height, rot) {
	const minDim = Math.min(width, height);
	const rings = 8;
	const n = engine.bandCount;
	for (let r = 0; r < rings; r++) {
		const t0 = Math.floor(r / rings * n);
		const t1 = Math.floor((r + 1) / rings * n);
		let energy = 0;
		for (let i = t0; i < t1; i++) energy += engine.bands[i];
		energy /= Math.max(1, t1 - t0);
		const energySmooth = Math.pow(energy, 1.4);
		const radius = minDim * (.06 + r * .035) + energySmooth * minDim * .015;
		const hue = r / rings * 360 + engine.rms * 100 + rot * 15;
		ctx.strokeStyle = `hsla(${hue}, 50%, 65%, ${.08 + energySmooth * .15})`;
		ctx.lineWidth = .5 + energySmooth * .5;
		ctx.beginPath();
		ctx.arc(0, 0, radius, 0, Math.PI * 2);
		ctx.stroke();
		const dots = 3 + r;
		for (let d = 0; d < dots; d++) {
			const a = rot * (.2 + (rings - r) * .04) * (r % 2 === 0 ? 1 : -1) + d / dots * Math.PI * 2;
			const dotSize = 1 + r * .15 + energySmooth * 2.5;
			ctx.shadowBlur = energySmooth * 6 + 2;
			ctx.shadowColor = `hsla(${hue + 20}, 70%, 75%, 0.6)`;
			ctx.fillStyle = `hsla(${hue + 20}, 80%, 90%, ${.5 + energySmooth * .5})`;
			ctx.beginPath();
			ctx.arc(Math.cos(a) * radius, Math.sin(a) * radius, dotSize, 0, Math.PI * 2);
			ctx.fill();
			ctx.shadowBlur = 0;
		}
	}
}
function drawRibbon(ctx, engine, theme, width, height) {
	const bands = engine.bandCount;
	const n = engine.waveform.length;
	const w = Math.min(width * .85, 1e3);
	const amp = height * (.07 + engine.bass * .05);
	ctx.beginPath();
	ctx.moveTo(-w / 2, 0);
	for (let i = 0; i < bands; i++) {
		const x = -w / 2 + i / (bands - 1) * w;
		const y = -Math.max(1, Math.pow(engine.bands[i], 1.2) * amp);
		ctx.lineTo(x, y);
	}
	for (let i = bands - 1; i >= 0; i--) {
		const x = -w / 2 + i / (bands - 1) * w;
		const y = Math.max(1, Math.pow(engine.bands[i], 1.2) * amp * .9);
		ctx.lineTo(x, y);
	}
	ctx.closePath();
	const ribbonHue = engine.rms * 200;
	const grad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
	grad.addColorStop(0, `hsla(${ribbonHue}, 80%, 60%, 0)`);
	grad.addColorStop(.5, `hsla(${ribbonHue + 60}, 80%, 60%, ${.12 + engine.rms * .15})`);
	grad.addColorStop(1, `hsla(${ribbonHue + 120}, 80%, 60%, 0)`);
	ctx.fillStyle = grad;
	ctx.fill();
	ctx.beginPath();
	for (let i = 0; i < n; i++) {
		const x = -w / 2 + i / (n - 1) * w;
		const y = (engine.waveform[i] - .5) * 2 * amp * .8;
		if (i === 0) ctx.moveTo(x, y);
		else ctx.lineTo(x, y);
	}
	ctx.strokeStyle = `hsla(${ribbonHue + 40}, 90%, 65%, 0.35)`;
	ctx.lineWidth = 2;
	ctx.lineJoin = "round";
	ctx.lineCap = "round";
	ctx.stroke();
	ctx.strokeStyle = `hsla(${ribbonHue + 80}, 100%, 85%, 0.7)`;
	ctx.lineWidth = .8;
	ctx.stroke();
	ctx.beginPath();
	ctx.moveTo(-w / 2, 0);
	ctx.lineTo(w / 2, 0);
	ctx.strokeStyle = `hsla(${ribbonHue}, 50%, 50%, 0.1)`;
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
function CanvasView({ engine, isFooter = false }) {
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
		if (canvas.parentElement) ro.observe(canvas.parentElement);
		const loop = (now) => {
			if (!running) return;
			const dt = Math.min(.1, (now - last) / 1e3);
			last = now;
			clock += dt;
			const s = useAuraStore.getState();
			engine.sample(dt, s.sensitivity, clock);
			const parent = canvas.parentElement;
			renderFrame(ctx, parent?.clientWidth || window.innerWidth, parent?.clientHeight || window.innerHeight, engine, themeById(s.themeId), s.mode, dt, draw, isFooter);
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
function VideoView({ engine }) {
	const containerRef = (0, import_react.useRef)(null);
	const [show, setShow] = (0, import_react.useState)(false);
	const thumbnail = useAuraStore((s) => s.thumbnail);
	const source = useAuraStore((s) => s.source);
	(0, import_react.useEffect)(() => {
		const interval = setInterval(() => {
			setShow(engine.source === "youtube");
		}, 500);
		return () => clearInterval(interval);
	}, [engine]);
	(0, import_react.useEffect)(() => {
		if (!containerRef.current || !engine.videoElement || !show) return;
		const container = containerRef.current;
		const video = engine.videoElement;
		video.style.width = "100%";
		video.style.height = "100%";
		video.style.objectFit = "cover";
		video.style.position = "absolute";
		video.style.opacity = "0.4";
		video.style.filter = "blur(4px)";
		container.appendChild(video);
		return () => {
			if (container.contains(video)) container.removeChild(video);
		};
	}, [engine, show]);
	if (!show) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		ref: containerRef,
		className: "absolute inset-0 size-full overflow-hidden pointer-events-none mix-blend-screen",
		children: source === "youtube" && thumbnail && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
			src: thumbnail,
			alt: "Thumbnail",
			className: "absolute inset-0 size-full object-cover transition-opacity duration-1000"
		})
	});
}
function PlayerPanel({ engine, onPlayPause, onSeek, onNext, onPrev, onSearch, onToggleYtMode, renderPlayer }) {
	const source = useAuraStore((s) => s.source);
	const playing = useAuraStore((s) => s.playing);
	const volume = useAuraStore((s) => s.volume);
	const setVolume = useAuraStore((s) => s.setVolume);
	const fileName = useAuraStore((s) => s.fileName);
	const duration = useAuraStore((s) => s.duration);
	const currentTime = useAuraStore((s) => s.currentTime);
	const thumbnail = useAuraStore((s) => s.thumbnail);
	const artist = useAuraStore((s) => s.artist);
	const busy = useAuraStore((s) => s.busy);
	const themeId = useAuraStore((s) => s.themeId);
	const ytMode = useAuraStore((s) => s.ytMode);
	const canTransport = source !== "idle";
	const hasTimeline = source === "file" || source === "youtube";
	const progress = duration > 0 ? currentTime / duration : 0;
	const activeTheme = THEMES.find((t) => t.id === themeId) || THEMES[0];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "relative flex h-full flex-col overflow-hidden bg-bg",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "pointer-events-none absolute inset-0 z-0",
				children: [thumbnail ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					src: thumbnail,
					className: "absolute inset-0 size-full object-cover opacity-[0.07] blur-[80px] saturate-200 scale-110",
					alt: ""
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "absolute inset-0 opacity-10 blur-[120px]",
					style: { background: `radial-gradient(circle at 50% 30%, rgb(${activeTheme.high.join()}), transparent 70%)` }
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "absolute inset-0 bg-gradient-to-b from-transparent via-bg/60 to-bg" })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "relative z-10 flex shrink-0 items-center justify-between px-6 pt-5 pb-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex size-8 items-center justify-center rounded-full bg-accent/15 text-accent shadow-inner",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AudioLines, { className: "size-4" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs font-bold tracking-widest text-fg uppercase",
						children: "AURA"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-[10px] text-muted",
						children: "Premium Sound"
					})] })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: onSearch,
					className: "group relative flex items-center gap-2 rounded-full border border-accent/20 bg-accent/5 px-4 py-2 text-sm font-semibold text-accent backdrop-blur-md transition-all hover:bg-accent/20 hover:shadow-[0_0_15px_rgba(var(--accent),0.2)] hover:scale-105 active:scale-95",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "size-4" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Search" })]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "relative z-10 flex flex-1 flex-col items-center justify-center min-h-[250px] w-full min-w-0 overflow-hidden",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex w-full justify-center px-8 py-4",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: cn("relative w-full overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.5)] transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]", ytMode === "video" && source === "youtube" ? "aspect-video w-[95%] max-w-[1200px] rounded-2xl" : "aspect-square w-[75%] max-w-[400px] rounded-[2.5rem] mx-auto"),
						children: [
							source === "idle" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex size-full flex-col items-center justify-center rounded-2xl bg-white/5 text-muted",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AudioLines, { className: "mb-3 size-12 opacity-20" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs opacity-50",
									children: "No music playing"
								})]
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
								source === "youtube" && ytMode === "video" && renderPlayer ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "absolute inset-0 z-10 size-full",
									children: renderPlayer()
								}) : source === "youtube" && thumbnail ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
									src: thumbnail,
									className: "absolute inset-0 z-10 size-full object-cover transition-opacity duration-1000",
									style: { imageRendering: "high-quality" },
									onError: (e) => {
										const target = e.target;
										if (target.src.includes("maxresdefault")) target.src = target.src.replace("maxresdefault", "hqdefault");
									},
									alt: "Thumbnail"
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(VideoView, { engine }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "absolute inset-0 z-20 cursor-pointer",
									onClick: onPlayPause
								}),
								busy && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex flex-col items-center gap-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "relative size-10",
											children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "absolute inset-0 rounded-full border-4 border-accent/20" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "absolute inset-0 rounded-full border-4 border-t-accent animate-spin" })]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "text-xs font-medium tracking-wide text-accent animate-pulse",
											children: "Loading..."
										})]
									})
								})
							] }),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "pointer-events-none absolute inset-0 z-30 rounded-[inherit] ring-1 ring-inset ring-white/10" }),
							thumbnail && source !== "idle" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "pointer-events-none absolute -bottom-4 left-1/2 -translate-x-1/2 w-4/5 h-6 blur-xl opacity-40 rounded-full",
								style: { background: `rgb(${activeTheme.high.join()})` }
							})
						]
					})
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "shrink-0 px-6 text-center mt-4 w-full min-w-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
						className: "truncate text-xl font-bold tracking-tight text-fg/95 drop-shadow-sm",
						children: source === "idle" ? "Idle" : fileName || "Unknown Track"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-1 truncate text-xs font-medium uppercase tracking-[0.15em] text-muted/70",
						children: source === "youtube" ? artist || "YouTube Audio" : source === "file" ? "Local File" : source === "demo" ? "Synthesizer" : "Ready to play"
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "relative mt-auto w-full shrink-0 pt-4 z-10 bg-bg/80 backdrop-blur-md",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "relative flex flex-col gap-5 px-8 pb-8 pt-2",
					children: [hasTimeline && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-col gap-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							"aria-label": "Seek",
							className: "group relative flex h-5 w-full items-center",
							onClick: (e) => {
								const rect = e.currentTarget.getBoundingClientRect();
								onSeek((e.clientX - rect.left) / rect.width);
							},
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "absolute inset-x-0 h-1 overflow-hidden rounded-full bg-white/10",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "h-full rounded-full bg-gradient-to-r from-accent/80 to-accent transition-all duration-150 ease-linear",
									style: { width: `${Math.min(100, progress * 100)}%` }
								})
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "absolute size-3 -translate-x-1/2 rounded-full bg-white opacity-0 shadow-lg shadow-accent/40 transition-all group-hover:opacity-100 group-hover:scale-125",
								style: { left: `${Math.min(100, progress * 100)}%` }
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex justify-between font-mono text-[10px] text-muted/60",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: formatTime(currentTime) }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: formatTime(duration) })]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tip, {
									label: volume === 0 ? "Unmute" : "Mute",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										className: "text-muted/60 transition-colors hover:text-fg",
										onClick: () => setVolume(volume === 0 ? .7 : 0),
										children: volume === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(VolumeX, { className: "size-4" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Volume2, { className: "size-4" })
									})
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-20",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Slider, {
										min: 0,
										max: 1,
										step: .01,
										value: [volume],
										onValueChange: (v) => setVolume(v[0] ?? .7),
										"aria-label": "Volume"
									})
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-4",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tip, {
										label: "Previous",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											disabled: !canTransport,
											onClick: onPrev,
											className: "text-fg/50 transition-all hover:text-fg disabled:opacity-30 active:scale-90",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Rewind, { className: "size-5 fill-current" })
										})
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "relative",
										children: [playing && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "absolute inset-0 rounded-full bg-accent/25 blur-lg" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											disabled: !canTransport,
											onClick: onPlayPause,
											className: cn("relative flex size-14 items-center justify-center rounded-full border transition-all duration-300 hover:scale-105 active:scale-95 disabled:opacity-40", playing ? "border-accent/40 bg-accent text-bg shadow-[0_0_24px_rgba(255,255,255,0.15)]" : "border-white/15 bg-white/10 text-fg backdrop-blur-md hover:bg-white/20"),
											children: playing ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pause, { className: "size-5 fill-current" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Play, { className: "ml-1 size-5 fill-current" })
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tip, {
										label: "Next",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											disabled: !canTransport,
											onClick: onNext,
											className: "text-fg/50 transition-all hover:text-fg disabled:opacity-30 active:scale-90",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FastForward, { className: "size-5 fill-current" })
										})
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "w-20 flex justify-end",
								children: source === "youtube" && onToggleYtMode && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex rounded-full border border-white/10 bg-white/5 p-0.5 backdrop-blur-md",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => ytMode !== "music" && onToggleYtMode(),
										className: cn("rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-wide transition-all", ytMode === "music" ? "bg-accent text-bg shadow-sm" : "text-muted hover:text-fg"),
										children: "Audio"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => ytMode !== "video" && onToggleYtMode(),
										className: cn("rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-wide transition-all", ytMode === "video" ? "bg-accent text-bg shadow-sm" : "text-muted hover:text-fg"),
										children: "Video"
									})]
								})
							})
						]
					})]
				})
			})
		]
	});
}
function Tip({ label, children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Tooltip, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TooltipTrigger, {
		asChild: true,
		children
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TooltipContent, { children: label })] });
}
function SearchModal({ isOpen, onClose, onPlay }) {
	const [url, setUrl] = (0, import_react.useState)("");
	const [loading, setLoading] = (0, import_react.useState)(false);
	if (!isOpen) return null;
	const handleSubmit = (e) => {
		e.preventDefault();
		if (!url.trim()) return;
		setLoading(true);
		setTimeout(() => {
			onPlay(url.trim());
			setLoading(false);
			setUrl("");
			onClose();
		}, 400);
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "fixed inset-0 z-50 flex items-center justify-center p-4 animate-in fade-in duration-300",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "absolute inset-0 bg-black/60 backdrop-blur-md",
			onClick: onClose
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "relative w-full max-w-md overflow-hidden rounded-[1.5rem] border border-white/10 bg-bg/80 shadow-[0_0_80px_rgba(0,0,0,0.8)] backdrop-blur-2xl transition-all scale-in-95 animate-in slide-in-from-bottom-8 duration-500 ease-out",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "pointer-events-none absolute -inset-px rounded-[1.5rem] bg-gradient-to-b from-accent/20 to-transparent opacity-50" }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "relative flex items-center justify-between border-b border-white/[0.06] px-6 py-4 bg-white/[0.02]",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex size-8 items-center justify-center rounded-lg bg-accent/10 shadow-inner",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "size-4 text-accent" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "text-lg font-bold tracking-wide text-fg",
							children: "Search Music"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						onClick: onClose,
						className: "rounded-full p-2 text-muted transition-colors hover:bg-white/10 hover:text-fg",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "size-5" })
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: handleSubmit,
					className: "relative p-6",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "mb-5 text-xs text-muted/80 leading-relaxed",
							children: [
								"Paste a ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-fg font-medium",
									children: "YouTube"
								}),
								" or ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-fg font-medium",
									children: "YouTube Music"
								}),
								" link below to play it instantly."
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "group relative flex items-center",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "absolute -inset-0.5 rounded-xl bg-gradient-to-r from-accent/40 to-accent/0 opacity-0 blur transition duration-500 group-focus-within:opacity-100" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, { className: "absolute left-4 z-10 size-5 text-muted transition-colors group-focus-within:text-accent" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "text",
									autoFocus: true,
									placeholder: "https://youtube.com/watch?v=...",
									className: "relative w-full rounded-xl border border-white/10 bg-black/40 py-3.5 pl-12 pr-5 text-sm text-fg placeholder:text-muted/50 backdrop-blur-sm transition-all focus:border-accent/50 focus:bg-black/60 focus:outline-none focus:ring-1 focus:ring-accent/50",
									value: url,
									onChange: (e) => setUrl(e.target.value),
									disabled: loading
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "mt-6 flex justify-end",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "submit",
								disabled: !url.trim() || loading,
								className: "relative flex items-center justify-center gap-2 rounded-full bg-accent px-6 py-2.5 text-xs font-bold text-bg transition-all hover:bg-accent/90 hover:shadow-[0_0_15px_rgba(var(--accent),0.4)] hover:scale-105 active:scale-95 disabled:opacity-50 disabled:pointer-events-none",
								children: [loading ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "size-4 animate-spin" }) : null, "Play Audio"]
							})
						})
					]
				})
			]
		})]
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
function StartOverlay({ onMic, onUpload, onDemo, onYoutube }) {
	const [ytUrl, setYtUrl] = (0, import_react.useState)("");
	const [linkMode, setLinkMode] = (0, import_react.useState)("auto");
	useAuraStore((s) => s.source);
	const error = useAuraStore((s) => s.error);
	const busy = useAuraStore((s) => s.busy);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: cn("relative z-10 flex w-full max-w-2xl flex-col items-center justify-center p-6 text-center animate-in fade-in slide-in-from-bottom-8 duration-1000"),
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex w-full flex-col items-center justify-center",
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
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					className: "mt-8 flex w-full max-w-xl flex-col gap-3 rounded-2xl border border-border/40 bg-bg-elevated/40 p-4 shadow-2xl backdrop-blur-xl transition-all focus-within:border-accent/50 focus-within:ring-2 focus-within:ring-accent/20",
					onSubmit: (e) => {
						e.preventDefault();
						if (ytUrl) {
							let finalUrl = ytUrl;
							if (linkMode === "single") try {
								const parsed = new URL(finalUrl);
								parsed.searchParams.delete("list");
								parsed.searchParams.delete("index");
								finalUrl = parsed.toString();
							} catch {}
							onYoutube(finalUrl);
						}
					},
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex w-full items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-1 items-center px-4 bg-bg/50 rounded-xl border border-border/20",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Youtube, { className: "mr-3 size-5 text-muted" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								placeholder: "Paste YouTube or YouTube Music Link...",
								value: ytUrl,
								onChange: (e) => setYtUrl(e.target.value),
								className: "h-12 flex-1 bg-transparent text-base text-fg outline-none placeholder:text-muted/60",
								disabled: busy
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							type: "submit",
							variant: "primary",
							className: "h-12 rounded-xl bg-fg px-8 text-bg hover:bg-fg/90 shadow-xl shrink-0",
							disabled: busy || !ytUrl,
							children: busy ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "size-5 animate-spin rounded-full border-2 border-bg border-t-fg/20" }) : "Play"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex items-center justify-center w-full mt-1",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2 bg-bg/50 p-1 rounded-xl border border-border/10",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setLinkMode("auto"),
									className: cn("px-4 py-1.5 rounded-lg text-xs font-medium transition-all", linkMode === "auto" ? "bg-accent text-bg shadow-sm" : "text-muted hover:text-fg"),
									children: "Auto-detect"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setLinkMode("single"),
									className: cn("px-4 py-1.5 rounded-lg text-xs font-medium transition-all", linkMode === "single" ? "bg-accent text-bg shadow-sm" : "text-muted hover:text-fg"),
									children: "Single Track"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setLinkMode("playlist"),
									className: cn("px-4 py-1.5 rounded-lg text-xs font-medium transition-all", linkMode === "playlist" ? "bg-accent text-bg shadow-sm" : "text-muted hover:text-fg"),
									children: "Playlist"
								})
							]
						})
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-12 flex w-full max-w-lg flex-wrap items-center justify-center gap-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
							variant: "ghost",
							className: "h-12 rounded-xl bg-bg/50 backdrop-blur-md border border-border/20",
							onClick: onMic,
							disabled: busy,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, { className: "mr-2 size-4" }), "Microphone"]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
							variant: "ghost",
							className: "h-12 rounded-xl bg-bg/50 backdrop-blur-md border border-border/20",
							onClick: onUpload,
							disabled: busy,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "mr-2 size-4" }), "Open local track"]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
							variant: "ghost",
							className: "h-12 rounded-xl bg-bg/50 backdrop-blur-md border border-border/20",
							onClick: onDemo,
							disabled: busy,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AudioLines, { className: "mr-2 size-4" }), "Play demo pulse"]
						})
					]
				}),
				error ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					role: "alert",
					className: "mt-8 max-w-sm rounded-lg bg-danger/10 px-4 py-3 text-sm leading-snug text-danger text-pretty",
					children: error
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-10 font-mono text-xs text-subtle opacity-60",
					children: "Space play · F fullscreen · 1–4 modes"
				})
			]
		})
	});
}
function PlaylistPanel({ onPlayQueueItem, onNext, onPrev }) {
	const queue = useAuraStore((s) => s.queue);
	const queueIndex = useAuraStore((s) => s.queueIndex);
	const playing = useAuraStore((s) => s.playing);
	const [collapsed, setCollapsed] = (0, import_react.useState)(true);
	const [hintDismissed, setHintDismissed] = (0, import_react.useState)(true);
	(0, import_react.useEffect)(() => {
		const seen = localStorage.getItem("playlist-hint-seen");
		setHintDismissed(!!seen);
	}, []);
	const togglePlaylist = (e) => {
		if (e) e.stopPropagation();
		if (!hintDismissed) {
			setHintDismissed(true);
			localStorage.setItem("playlist-hint-seen", "true");
		}
		setCollapsed(!collapsed);
	};
	const currentTrack = queue[queueIndex];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: cn("absolute inset-x-0 bottom-0 z-50 flex h-full w-full flex-col bg-bg/80 backdrop-blur-2xl border-t border-white/10 shadow-[0_-10px_40px_rgba(0,0,0,0.5)] transition-transform duration-[600ms] ease-[cubic-bezier(0.23,1,0.32,1)]", collapsed ? "translate-y-[calc(100%-4.5rem)]" : "translate-y-0"),
		children: [
			!hintDismissed && collapsed && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "absolute -top-[5.5rem] right-4 flex flex-col items-end animate-bounce pointer-events-none z-50",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "relative rounded-2xl border border-accent/20 bg-black/80 px-5 py-3 text-sm font-medium text-white/90 shadow-[0_10px_40px_rgba(0,0,0,0.8)] backdrop-blur-2xl max-w-[240px] text-right leading-snug",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "absolute inset-0 rounded-2xl bg-gradient-to-br from-accent/10 to-transparent opacity-50" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "relative z-10",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
							className: "text-accent",
							children: "Up Next:"
						}), " Click here to explore your playlist and change tracks."]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "mr-5 -mt-1",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronDown, { className: "size-6 text-accent/80 drop-shadow-[0_0_8px_rgba(var(--accent),0.5)]" })
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "relative z-20 flex h-[4.5rem] shrink-0 items-center justify-between px-6 cursor-pointer hover:bg-white/[0.02] transition-colors",
				onClick: togglePlaylist,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-4 flex-1 min-w-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex size-10 items-center justify-center rounded-lg bg-accent/10 shrink-0",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ListMusic, { className: "size-5 text-accent" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "text-xs font-medium tracking-widest text-accent uppercase opacity-80",
							children: "Up Next"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "truncate text-sm font-semibold text-fg",
							children: currentTrack ? currentTrack.title : "No Track"
						})]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-4 shrink-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "hidden sm:flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 mr-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-xs font-mono font-medium text-accent",
								children: queueIndex + 1
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-[10px] text-muted/50",
								children: "/"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-[10px] font-mono text-muted",
								children: queue.length
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						onClick: togglePlaylist,
						className: cn("flex size-10 items-center justify-center rounded-full transition-all hover:scale-105 active:scale-95", collapsed && !hintDismissed ? "bg-accent text-bg shadow-[0_0_20px_rgba(var(--accent),0.5)] animate-pulse" : "bg-white/5 text-muted hover:bg-white/10 hover:text-fg"),
						children: collapsed ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronUp, { className: "size-5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronDown, { className: "size-5" })
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "relative z-10 flex-1 overflow-y-auto py-2 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]",
				children: queue.map((item, idx) => {
					const isActive = idx === queueIndex;
					return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						onClick: () => onPlayQueueItem(idx),
						className: cn("group flex w-full items-center gap-3 px-4 py-2.5 text-left transition-all duration-200", isActive ? "bg-white/[0.06]" : idx < queueIndex ? "opacity-40 hover:opacity-70" : "hover:bg-white/[0.04]"),
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex w-5 shrink-0 items-center justify-center",
								children: isActive ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "flex items-end justify-center gap-[3px] h-4",
									children: playing ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "w-1 rounded-full bg-accent origin-bottom animate-[eq-bar_0.7s_ease-in-out_infinite]",
											style: { height: "14px" }
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "w-1 rounded-full bg-accent origin-bottom animate-[eq-bar_0.5s_ease-in-out_infinite_0.1s]",
											style: { height: "16px" }
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "w-1 rounded-full bg-accent origin-bottom animate-[eq-bar_0.8s_ease-in-out_infinite_0.2s]",
											style: { height: "12px" }
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "w-1 rounded-full bg-accent origin-bottom animate-[eq-bar_0.6s_ease-in-out_infinite_0.3s]",
											style: { height: "15px" }
										})
									] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Music2, { className: "size-3.5 text-accent" })
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[11px] font-mono text-muted/40 group-hover:hidden",
									children: idx + 1
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative size-10 shrink-0 overflow-hidden rounded-lg bg-white/5",
								children: [item.thumbnail ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
									src: item.thumbnail,
									alt: item.title,
									className: cn("size-full object-cover transition-all duration-300", isActive ? "brightness-110 saturate-110" : "brightness-75 group-hover:brightness-100")
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "flex size-full items-center justify-center",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AudioLines, { className: "size-4 text-muted/40" })
								}), isActive && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "absolute inset-0 rounded-lg ring-1 ring-accent/60" })]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex-1 min-w-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: cn("truncate text-[13px] font-medium leading-snug transition-colors", isActive ? "text-accent" : "text-fg/80 group-hover:text-fg"),
									children: item.title
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "truncate text-[11px] text-muted/50 mt-0.5 leading-none",
									children: item.artist
								})]
							}),
							isActive && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "shrink-0 rounded-full bg-accent/15 px-2 py-0.5",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[9px] font-bold uppercase tracking-widest text-accent",
									children: playing ? "Playing" : "Paused"
								})
							})
						]
					}, idx);
				})
			})
		]
	});
}
var Player = import_youtube.default.default ? import_youtube.default.default : import_youtube.default;
var MODES = ["spectrum", "ribbon"];
function AuraApp() {
	const [engine] = (0, import_react.useState)(() => new AudioEngine());
	const [searchOpen, setSearchOpen] = (0, import_react.useState)(false);
	const fileRef = (0, import_react.useRef)(null);
	const playerRef = (0, import_react.useRef)(null);
	const source = useAuraStore((s) => s.source);
	const playing = useAuraStore((s) => s.playing);
	const volume = useAuraStore((s) => s.volume);
	const setSource = useAuraStore((s) => s.setSource);
	const setPlaying = useAuraStore((s) => s.setPlaying);
	const setMode = useAuraStore((s) => s.setMode);
	const mode = useAuraStore((s) => s.mode);
	const themeId = useAuraStore((s) => s.themeId);
	const setThemeId = useAuraStore((s) => s.setThemeId);
	const ytMode = useAuraStore((s) => s.ytMode);
	const ytUrl = useAuraStore((s) => s.ytUrl);
	const setYtState = useAuraStore((s) => s.setYtState);
	const setFileMeta = useAuraStore((s) => s.setFileMeta);
	const setCurrentTime = useAuraStore((s) => s.setCurrentTime);
	const setError = useAuraStore((s) => s.setError);
	const setBusy = useAuraStore((s) => s.setBusy);
	const setFullscreen = useAuraStore((s) => s.setFullscreen);
	const setPanel = useAuraStore((s) => s.setPanel);
	const queue = useAuraStore((s) => s.queue);
	const queueIndex = useAuraStore((s) => s.queueIndex);
	const setQueueIndex = useAuraStore((s) => s.setQueueIndex);
	const resetPlayback = useAuraStore((s) => s.resetPlayback);
	(0, import_react.useEffect)(() => {
		engine.setHandlers({
			onMeta: (duration) => {
				const s = useAuraStore.getState();
				setFileMeta(s.fileName, duration);
			},
			onTime: (current) => setCurrentTime(current),
			onEnded: () => {
				if (useAuraStore.getState().queue.length > 1) window.dispatchEvent(new CustomEvent("play-next-track"));
				else setPlaying(false);
			}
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
			useAuraStore.getState().setQueue([{
				id: "demo",
				url: "demo",
				title: "Demo pulse",
				thumbnail: null,
				artist: "Synthesizer",
				duration: 0
			}]);
			useAuraStore.getState().setQueueIndex(0);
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
			const title = stripExt(file.name);
			setFileMeta(title, engine.audioElement?.duration || 0);
			setSource("file");
			setPlaying(true);
			setPanel("none");
			useAuraStore.getState().setQueue([{
				id: "file",
				url: "file",
				title,
				thumbnail: null,
				artist: "Local File",
				duration: 0
			}]);
			useAuraStore.getState().setQueueIndex(0);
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
	const loadYoutube = (0, import_react.useCallback)(async (url) => {
		const isValidYouTubeUrl = (u) => {
			try {
				const host = new URL(u.trim()).hostname.replace(/^www\./, "");
				return host === "youtube.com" || host === "music.youtube.com" || host === "youtu.be" || host === "m.youtube.com";
			} catch {
				return false;
			}
		};
		if (!isValidYouTubeUrl(url)) {
			setError("Invalid link. Please paste a valid YouTube or YouTube Music URL (e.g. youtube.com/watch?v=… or youtu.be/…).");
			return;
		}
		setBusy(true);
		setError(null);
		try {
			let targetUrl = url;
			const res = await fetch(`/api/yt-info?url=${encodeURIComponent(url)}`);
			let title = "YouTube Track";
			let thumbnail = null;
			let artist = null;
			if (res.ok) {
				const info = await res.json();
				if (info.isPlaylist && info.entries?.length > 0) {
					useAuraStore.getState().setQueue(info.entries);
					useAuraStore.getState().setQueueIndex(0);
					targetUrl = info.entries[0].url;
					if (info.entries[0].title) title = info.entries[0].title;
					thumbnail = info.entries[0].thumbnail || info.thumbnail;
					artist = info.entries[0].artist || info.artist;
				} else {
					if (info.title) title = info.title;
					if (info.thumbnail) thumbnail = info.thumbnail;
					if (info.artist) artist = info.artist;
					useAuraStore.getState().setQueue([{
						id: targetUrl,
						url: targetUrl,
						title,
						thumbnail,
						artist: artist || "Unknown",
						duration: 0
					}]);
					useAuraStore.getState().setQueueIndex(0);
				}
			}
			await engine.loadYoutube(targetUrl);
			engine.setVolume(useAuraStore.getState().volume);
			setYtState("music", targetUrl);
			setFileMeta(title, engine.audioElement?.duration || 0, thumbnail, artist);
			setSource("youtube");
			setPlaying(true);
			setPanel("none");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Could not load the YouTube track. Please check the link and try again.");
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
		setSource,
		setYtState
	]);
	const toggleYtMode = (0, import_react.useCallback)(async () => {
		if (!ytUrl) return;
		const newMode = ytMode === "music" ? "video" : "music";
		setBusy(true);
		setError(null);
		try {
			if (newMode === "music") {
				engine.setVolume(useAuraStore.getState().volume);
				setYtState("music", ytUrl);
				engine.play();
				setPlaying(true);
			} else {
				engine.setVolume(0);
				setYtState("video", ytUrl);
				engine.play();
				setPlaying(true);
			}
		} catch (err) {
			setError(err instanceof Error ? err.message : "Could not toggle mode.");
		} finally {
			setBusy(false);
		}
	}, [
		ytUrl,
		ytMode,
		engine,
		setYtState,
		setPlaying,
		setBusy,
		setError
	]);
	const onUpload = (0, import_react.useCallback)(() => {
		fileRef.current?.click();
	}, []);
	const playQueueTrack = (0, import_react.useCallback)(async (idx) => {
		const state = useAuraStore.getState();
		const item = state.queue[idx];
		if (!item) return;
		setBusy(true);
		setError(null);
		try {
			setQueueIndex(idx);
			await engine.loadYoutube(item.url);
			if ((state.ytMode || "music") === "music") {
				engine.setVolume(state.volume);
				setYtState("music", item.url);
				engine.play();
			} else {
				engine.setVolume(0);
				setYtState("video", item.url);
				engine.play();
			}
			setFileMeta(item.title, engine.audioElement?.duration || 0, item.thumbnail, item.artist);
			setSource("youtube");
			setPlaying(true);
		} catch (err) {
			setError(err instanceof Error ? err.message : String(err));
			setPlaying(false);
		} finally {
			setBusy(false);
		}
	}, [
		engine,
		setBusy,
		setError,
		setFileMeta,
		setPlaying,
		setSource,
		setYtState,
		setQueueIndex
	]);
	const onNext = (0, import_react.useCallback)(() => {
		if (queue.length > 0) {
			const nextIdx = (queueIndex + 1) % queue.length;
			playQueueTrack(nextIdx);
		}
	}, [
		queue,
		queueIndex,
		playQueueTrack
	]);
	const onPrev = (0, import_react.useCallback)(() => {
		if (queue.length > 0) {
			const prevIdx = (queueIndex - 1 + queue.length) % queue.length;
			playQueueTrack(prevIdx);
		}
	}, [
		queue,
		queueIndex,
		playQueueTrack
	]);
	(0, import_react.useEffect)(() => {
		const handlePlayNext = () => {
			onNext();
		};
		window.addEventListener("play-next-track", handlePlayNext);
		return () => window.removeEventListener("play-next-track", handlePlayNext);
	}, [onNext]);
	const onPlayPause = (0, import_react.useCallback)(() => {
		if (source === "idle") return;
		if (playing) engine.pause();
		else engine.play();
		setPlaying(!playing);
	}, [
		engine,
		playing,
		setPlaying,
		source
	]);
	const onSeek = (0, import_react.useCallback)((ratio) => {
		if (source === "youtube" && ytMode === "video" && playerRef.current) {
			playerRef.current.seekTo(ratio, "fraction");
			engine.seek(ratio);
			return;
		}
		engine.seek(ratio);
	}, [
		engine,
		source,
		ytMode
	]);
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
	const isPlaylistMode = queue.length > 1;
	const renderVisualizerNode = (isFooter) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: cn("relative flex size-full flex-col items-center justify-center overflow-hidden transition-all", isFooter ? "" : "bg-bg-elevated/5"),
		children: [
			!isFooter && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "absolute inset-x-0 top-0 z-20 flex items-center justify-center pt-8 opacity-60",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-col items-center",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "font-mono text-[10px] uppercase tracking-[0.3em] text-muted",
						children: "AURA"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-1 text-xs font-medium text-fg",
						children: "Live Audio Analysis"
					})]
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "absolute inset-0 z-10 flex items-center justify-center overflow-hidden",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "relative size-full z-20",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CanvasView, { engine })
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "pointer-events-none absolute inset-0 z-20 viz-vignette" }),
			ytMode !== "video" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "pointer-events-none absolute -left-1/4 -top-1/4 z-0 size-1/2 rounded-full bg-accent/20 blur-[120px]" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "pointer-events-none absolute -bottom-1/4 -right-1/4 z-0 size-1/2 rounded-full bg-accent/20 blur-[120px]" })] }),
			!isFooter && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: cn("absolute inset-x-8 z-30 flex flex-col items-center justify-center gap-4 rounded-2xl bg-black/40 py-4 shadow-2xl backdrop-blur-xl border border-white/5 transition-all", isPlaylistMode ? "bottom-[5.5rem]" : "bottom-8"),
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					role: "tablist",
					"aria-label": "Visualization mode",
					className: "flex items-center gap-2",
					children: MODES.map((m) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						role: "tab",
						"aria-selected": mode === m,
						onClick: () => setMode(m),
						className: cn("rounded-full px-4 py-1.5 text-xs font-semibold tracking-wide capitalize transition-all", mode === m ? "bg-white/20 text-white shadow-inner" : "text-white/50 hover:bg-white/10 hover:text-white"),
						children: m
					}, m))
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex items-center gap-3",
					"aria-label": "Color theme",
					children: THEMES.map((theme) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						onClick: () => setThemeId(theme.id),
						"aria-label": theme.name,
						"aria-pressed": themeId === theme.id,
						className: cn("size-6 rounded-full border border-white/20 shadow-lg transition-transform hover:scale-110", themeId === theme.id ? "scale-110 ring-2 ring-white/60 ring-offset-2 ring-offset-transparent" : "scale-100"),
						style: { background: `linear-gradient(135deg, rgb(${theme.bg.join()}), rgb(${theme.high.join()}))` }
					}, theme.id))
				})]
			})
		]
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(TooltipProvider, { children: [
		source === "idle" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "relative flex h-dvh w-full items-center justify-center overflow-hidden bg-bg text-fg",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "absolute inset-0 opacity-20",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CanvasView, { engine })
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "pointer-events-none absolute inset-0 viz-vignette" }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(StartOverlay, {
					onMic: startMic,
					onUpload,
					onDemo: startDemo,
					onYoutube: loadYoutube
				})
			]
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "relative flex h-dvh w-full flex-col bg-bg text-fg lg:grid overflow-hidden lg:grid-cols-2",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "relative z-10 flex h-full min-h-0 min-w-0 flex-col animate-in fade-in slide-in-from-bottom-4 duration-700",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PlayerPanel, {
					engine,
					onPlayPause,
					onSeek,
					onSearch: () => setSearchOpen(true),
					onNext,
					onPrev,
					onToggleYtMode: toggleYtMode,
					renderPlayer: () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "relative size-full overflow-hidden rounded-2xl",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Player, {
							ref: playerRef,
							url: ytUrl || "",
							playing,
							volume,
							width: "100%",
							height: "100%",
							controls: false,
							config: { youtube: { playerVars: {
								cc_load_policy: 0,
								cc_lang_pref: "zz",
								hl: "en",
								iv_load_policy: 3,
								rel: 0,
								disablekb: 1
							} } },
							style: {
								position: "absolute",
								top: 0,
								left: 0
							},
							onProgress: (p) => {
								setCurrentTime(p.playedSeconds);
								if (engine.audioElement) {
									if (Math.abs(engine.audioElement.currentTime - p.playedSeconds) > .5 && engine.audioElement.duration > 0) engine.seek(p.playedSeconds / engine.audioElement.duration);
								}
							},
							onDuration: (d) => setFileMeta(useAuraStore.getState().fileName, d, useAuraStore.getState().thumbnail, useAuraStore.getState().artist),
							onEnded: () => {
								if (useAuraStore.getState().queue.length > 1) window.dispatchEvent(new CustomEvent("play-next-track"));
								else setPlaying(false);
							}
						})
					})
				})
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "relative flex h-[40vh] w-full min-w-0 flex-col items-center justify-center lg:h-full animate-in fade-in duration-1000 overflow-hidden",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:40px_40px] [mask-image:radial-gradient(ellipse_80%_80%_at_50%_50%,#000_20%,transparent_100%)]" }),
					renderVisualizerNode(false),
					isPlaylistMode && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PlaylistPanel, {
						onPlayQueueItem: (idx) => {
							playQueueTrack(idx);
						},
						onNext,
						onPrev
					})
				]
			})]
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SearchModal, {
			isOpen: searchOpen,
			onClose: () => setSearchOpen(false),
			onPlay: loadYoutube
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
	] });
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
