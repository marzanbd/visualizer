import { o as __toESM } from "../_runtime.mjs";
import { u as require_react } from "../_libs/@floating-ui/react-dom+[...].mjs";
import { n as Slot, s as require_jsx_runtime } from "../_libs/@radix-ui/react-collection+[...].mjs";
import { C as GripHorizontal, D as ChevronDown, E as ChevronUp, O as AudioLines, S as GripVertical, T as Disc3, _ as Mic, a as Volume2, b as ListMusic, c as Sparkles, d as Rewind, f as Radio, g as Minimize2, h as Music2, i as VolumeX, l as SlidersHorizontal, m as Pause, n as X, o as Upload, p as Play, r as Waves, t as Youtube, u as Search, v as Maximize2, w as FastForward, x as House, y as LoaderCircle } from "../_libs/lucide-react.mjs";
import { a as getThumbnailForVideoId, i as fetchVideoMetaById, n as extractPlaylistId, o as isValidYouTubeUrl, r as extractVideoId, s as resolveYouTubeClientMeta } from "./router-BA3DCO_v.mjs";
import { i as SliderTrack, n as SliderRange, r as SliderThumb, t as Slider$1 } from "../_libs/@radix-ui/react-slider+[...].mjs";
import { a as Trigger, i as Root3, n as Portal, r as Provider, t as Content2 } from "../_libs/@radix-ui/react-tooltip+[...].mjs";
import { n as clsx, t as cva } from "../_libs/class-variance-authority+clsx.mjs";
import { t as twMerge } from "../_libs/tailwind-merge.mjs";
import { n as create, t as persist } from "../_libs/zustand.mjs";
import { t as require_youtube } from "../_libs/react-player.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/routes-CW4_TGHL.js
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
	ytStreamActive = false;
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
	tabStream = null;
	tabSource = null;
	demoVoices = [];
	nextKick = 0;
	objectUrl = null;
	ytTrackHash = 128;
	ytBpm = 124;
	reactiveClock = 0;
	ytStreamFailed = false;
	onMeta = null;
	onTime = null;
	onEnded = null;
	onTabAudioChange = null;
	onStreamStateChange = null;
	get bandCount() {
		return BAND_COUNT;
	}
	get audioElement() {
		return this.mediaEl;
	}
	get videoElement() {
		return this.mediaEl;
	}
	get hasTabAudio() {
		return Boolean(this.tabStream && this.tabSource);
	}
	setHandlers(handlers) {
		this.onMeta = handlers.onMeta ?? null;
		this.onTime = handlers.onTime ?? null;
		this.onEnded = handlers.onEnded ?? null;
		this.onTabAudioChange = handlers.onTabAudioChange ?? null;
		this.onStreamStateChange = handlers.onStreamStateChange ?? null;
	}
	async ensureContext() {
		if (!this.ctx) {
			const Ctx = window.AudioContext || window.webkitAudioContext;
			this.ctx = new Ctx({ latencyHint: "interactive" });
			this.analyser = this.ctx.createAnalyser();
			this.analyser.fftSize = FFT_SIZE;
			this.analyser.smoothingTimeConstant = .72;
			this.analyser.minDecibels = -85;
			this.analyser.maxDecibels = -10;
			this.freqBytes = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
			this.timeBytes = new Uint8Array(new ArrayBuffer(this.analyser.fftSize));
			this.input = this.ctx.createGain();
			this.input.gain.value = 1;
			this.master = this.ctx.createGain();
			this.master.gain.value = .78;
			this.input.connect(this.analyser);
			this.analyser.connect(this.master);
			this.buildLogMap();
			this.bindVisibility();
		}
		if (this.ctx.state === "suspended") try {
			await this.ctx.resume();
		} catch {}
		return this.ctx;
	}
	ensureMediaElement() {
		if (!this.ctx) return null;
		if (!this.mediaEl) {
			const el = document.createElement("video");
			el.preload = "auto";
			el.playsInline = true;
			el.crossOrigin = "anonymous";
			el.addEventListener("loadedmetadata", () => {
				if (el.duration && Number.isFinite(el.duration)) this.onMeta?.(el.duration);
			});
			el.addEventListener("canplay", () => {
				if (this.source === "youtube") {
					this.ytStreamActive = true;
					this.ytStreamFailed = false;
					this.onStreamStateChange?.(true);
				}
			});
			el.addEventListener("playing", () => {
				if (this.source === "youtube") {
					this.ytStreamActive = true;
					this.ytStreamFailed = false;
					this.onStreamStateChange?.(true);
				}
			});
			el.addEventListener("timeupdate", () => {
				if (el.currentTime > 0) this.onTime?.(el.currentTime, el.duration || 0);
			});
			el.addEventListener("ended", () => {
				this.onEnded?.();
			});
			el.addEventListener("error", () => {
				if (this.source === "youtube") {
					this.ytStreamActive = false;
					this.ytStreamFailed = true;
					try {
						el.pause();
						el.removeAttribute("src");
					} catch {}
					this.onStreamStateChange?.(false);
				}
			});
			this.mediaEl = el;
			this.mediaSource = this.ctx.createMediaElementSource(el);
		}
		return this.mediaEl;
	}
	setVolume(value) {
		if (!this.master || !this.ctx) return;
		const gain = value * value;
		this.master.gain.setTargetAtTime(gain, this.ctx.currentTime, .03);
	}
	async startMic() {
		await this.ensureContext();
		this.stopAllSources({ keepMaster: false });
		if (!this.ctx || !this.input) throw new Error("Audio context is not available.");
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
		if (!this.ctx || !this.input || !this.master) throw new Error("Audio engine is not available.");
		this.reconnectMaster();
		const el = this.ensureMediaElement();
		if (!el) throw new Error("Could not create media element.");
		if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
		this.objectUrl = URL.createObjectURL(file);
		el.src = this.objectUrl;
		this.mediaSource?.connect(this.input);
		this.source = "file";
	}
	async loadYoutube(ytUrl) {
		await this.ensureContext();
		this.stopAllSources({
			keepMaster: true,
			keepTabAudio: true
		});
		if (!this.ctx || !this.input || !this.master) throw new Error("Audio is not available.");
		this.reconnectMaster();
		let hash = 0;
		for (let i = 0; i < ytUrl.length; i++) hash = hash * 31 + ytUrl.charCodeAt(i) | 0;
		this.ytTrackHash = Math.abs(hash) || 128;
		this.ytBpm = 112 + this.ytTrackHash % 25;
		this.ytStreamActive = false;
		if (!(typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"))) {
			this.ytStreamFailed = true;
			this.source = "youtube";
			this.onStreamStateChange?.(false);
			return;
		}
		this.ytStreamFailed = false;
		const el = this.ensureMediaElement();
		if (el) {
			if (this.objectUrl) {
				URL.revokeObjectURL(this.objectUrl);
				this.objectUrl = null;
			}
			el.src = `/api/youtube-stream?url=${encodeURIComponent(ytUrl)}`;
			this.mediaSource?.connect(this.input);
		}
		this.source = "youtube";
	}
	startYoutubeStreamFallback(ytUrl) {
		const el = this.ensureMediaElement();
		if (el && this.input) {
			el.src = `/api/youtube-stream?url=${encodeURIComponent(ytUrl)}`;
			this.mediaSource?.connect(this.input);
			el.play().catch(() => {});
		}
	}
	async startTabAudioCapture() {
		await this.ensureContext();
		if (!this.ctx || !this.input) return false;
		if (!navigator.mediaDevices?.getDisplayMedia) throw new Error("Tab audio capture is not supported in this browser.");
		this.stopTabAudio();
		const stream = await navigator.mediaDevices.getDisplayMedia({
			video: true,
			audio: {
				echoCancellation: false,
				noiseSuppression: false,
				autoGainControl: false
			},
			preferCurrentTab: true,
			selfBrowserSurface: "include",
			systemAudio: "include"
		});
		const audioTracks = stream.getAudioTracks();
		stream.getVideoTracks().forEach((vt) => vt.stop());
		if (audioTracks.length === 0) {
			stream.getTracks().forEach((t) => t.stop());
			throw new Error("No audio track shared. Make sure \"Also share tab audio\" is checked in the browser prompt.");
		}
		const audioOnlyStream = new MediaStream(audioTracks);
		audioTracks[0]?.addEventListener("ended", () => {
			this.stopTabAudio();
		});
		this.tabStream = audioOnlyStream;
		this.tabSource = this.ctx.createMediaStreamSource(audioOnlyStream);
		this.tabSource.connect(this.input);
		this.onTabAudioChange?.(true);
		return true;
	}
	stopTabAudio() {
		try {
			this.tabSource?.disconnect();
		} catch {}
		this.tabStream?.getTracks().forEach((t) => t.stop());
		this.tabStream = null;
		this.tabSource = null;
		this.onTabAudioChange?.(false);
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
		const sub = this.ctx.createOscillator();
		sub.type = "sine";
		sub.frequency.value = 55;
		const filter = this.ctx.createBiquadFilter();
		filter.type = "lowpass";
		filter.Q.value = 1.2;
		filter.frequency.value = 580;
		const padGain = this.ctx.createGain();
		padGain.gain.value = .16;
		const lfo = this.ctx.createOscillator();
		lfo.type = "sine";
		lfo.frequency.value = .16;
		const lfoGain = this.ctx.createGain();
		lfoGain.gain.value = 420;
		lfo.connect(lfoGain);
		lfoGain.connect(filter.frequency);
		pad.connect(filter);
		pad2.connect(filter);
		sub.connect(filter);
		filter.connect(padGain);
		padGain.connect(this.input);
		pad.start();
		pad2.start();
		sub.start();
		lfo.start();
		this.demoVoices.push({ stop: (when) => pad.stop(when) }, { stop: (when) => pad2.stop(when) }, { stop: (when) => sub.stop(when) }, { stop: (when) => lfo.stop(when) });
		this.nextKick = this.ctx.currentTime + .05;
		this.source = "demo";
	}
	play() {
		if (this.source === "file" || this.source === "youtube") {
			if (this.ctx?.state === "suspended") this.ctx.resume();
			this.mediaEl?.play().catch(() => {});
		} else if (this.source === "demo" && this.ctx?.state === "suspended") this.ctx.resume();
	}
	pause() {
		if (this.source === "file" || this.source === "youtube") this.mediaEl?.pause();
		else if (this.source === "demo" && this.ctx) this.ctx.suspend();
	}
	seek(ratio) {
		if (!this.mediaEl) return;
		if (Number.isFinite(this.mediaEl.duration) && this.mediaEl.duration > 0) this.mediaEl.currentTime = Math.max(0, Math.min(this.mediaEl.duration * ratio, this.mediaEl.duration));
	}
	stopToIdle() {
		this.stopAllSources({ keepMaster: false });
		this.source = "idle";
		this.ytStreamActive = false;
		this.bass = 0;
		this.mids = 0;
		this.treble = 0;
		this.rms = 0;
	}
	sample(dt, sensitivity, clock, isPlaying = true, _mediaTime = 0, volume = .8) {
		this.clock = clock;
		if (this.source === "demo" && isPlaying) this.tickDemo();
		if (this.source === "idle" || !this.analyser) {
			this.fillIdle(clock);
			this.decayPeaks(dt);
			return;
		}
		this.analyser.getByteFrequencyData(this.freqBytes);
		this.analyser.getByteTimeDomainData(this.timeBytes);
		let rawSignalSum = 0;
		for (let k = 0; k < 64 && k < this.freqBytes.length; k++) rawSignalSum += this.freqBytes[k];
		if (this.source === "youtube" && rawSignalSum < 16) {
			if (!this.ytStreamFailed || !isPlaying || volume <= .001) {
				this.fillIdle(clock);
				this.decayPeaks(dt);
				return;
			}
			this.reactiveClock += dt;
			this.fillYouTubeReactive(dt, sensitivity, this.reactiveClock);
			return;
		}
		const n = this.freqBytes.length;
		let bass = 0;
		let mids = 0;
		let treble = 0;
		let energy = 0;
		const smooth = 1 - Math.exp(-dt * 12);
		const peakFall = Math.exp(-dt * 2.2);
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
			const bassBoost = i < 12 ? 1.28 : i < 32 ? 1.12 : 1;
			const shaped = Math.min(1, Math.pow(raw, .74) * 1.18 * bassBoost);
			this.bands[i] += (shaped - this.bands[i]) * smooth;
			if (this.bands[i] > this.peaks[i]) this.peaks[i] = this.bands[i];
			else this.peaks[i] *= peakFall;
			energy += this.bands[i];
			if (i < 12) bass += this.bands[i];
			else if (i < 52) mids += this.bands[i];
			else treble += this.bands[i];
		}
		this.bass += (bass / 12 - this.bass) * smooth;
		this.mids += (mids / 40 - this.mids) * smooth;
		this.treble += (treble / Math.max(1, 44) - this.treble) * smooth;
		this.rms += (energy / BAND_COUNT - this.rms) * smooth;
		const step = Math.max(1, Math.floor(this.timeBytes.length / WAVE_COUNT));
		const waveSmooth = 1 - Math.exp(-dt * 24);
		for (let i = 0; i < WAVE_COUNT; i++) {
			const centered = (this.timeBytes[i * step] - 128) / 128;
			const amplified = Math.tanh(centered * 2.4 * sensitivity) * .5 + .5;
			this.waveform[i] += (amplified - this.waveform[i]) * waveSmooth;
		}
	}
	fillYouTubeReactive(dt, sensitivity, t) {
		const bps = this.ytBpm / 60;
		const beatPos = t * bps;
		const beatFrac = beatPos - Math.floor(beatPos);
		const barBeat = Math.floor(beatPos) % 4;
		const phraseIntensity = .76 + .24 * Math.sin(t * .35 + this.ytTrackHash % 7);
		const kickEnv = Math.pow(Math.max(0, 1 - beatFrac * 3.6), 2.6);
		const ghostKick = barBeat === 2 && beatFrac > .5 ? Math.pow(Math.max(0, 1 - (beatFrac - .5) * 4.5), 2.4) * .6 : 0;
		const kick = Math.max(kickEnv, ghostKick) * phraseIntensity;
		const snareEnv = barBeat === 1 || barBeat === 3 ? Math.pow(Math.max(0, 1 - beatFrac * 4.4), 2.2) : 0;
		const eighthFrac = beatPos * 2 % 1;
		const hatEnv = Math.pow(Math.max(0, 1 - eighthFrac * 3.2), 2.2) * (.4 + .35 * Math.sin(beatPos * Math.PI));
		const formant1 = .22 + .1 * Math.sin(t * 1.35 + .5);
		const formant2 = .46 + .13 * Math.cos(t * 1.05 + 1.8);
		const formant3 = .72 + .1 * Math.sin(t * 1.65 + 3.1);
		const attackSmooth = 1 - Math.exp(-dt * 18);
		const releaseSmooth = 1 - Math.exp(-dt * 9);
		const peakFall = Math.exp(-dt * 1.85);
		let bassSum = 0;
		let midsSum = 0;
		let trebleSum = 0;
		let energySum = 0;
		for (let i = 0; i < BAND_COUNT; i++) {
			const u = i / BAND_COUNT;
			const subShape = Math.exp(-Math.pow(u / .11, 1.8));
			const bassGroove = .5 + .5 * Math.sin(t * bps * Math.PI - u * 6);
			const bassLine = subShape * (.16 + kick * .64 + bassGroove * .16);
			const d1 = (u - formant1) / .085;
			const d2 = (u - formant2) / .095;
			const d3 = (u - formant3) / .085;
			const f1 = Math.exp(-d1 * d1) * (.42 + .26 * Math.sin(t * 3.2 + i * .18));
			const f2 = Math.exp(-d2 * d2) * (.38 + .24 * Math.cos(t * 4.1 - i * .15));
			const f3 = Math.exp(-d3 * d3) * (.3 + .2 * Math.sin(t * 2.7 + i * .22));
			const harmonic = (f1 + f2 + f3) * phraseIntensity;
			const snareBand = Math.exp(-Math.pow((u - .38) / .15, 2)) * snareEnv * .48;
			const highEnv = Math.pow(Math.max(0, (u - .45) / .55), 1.3) * (1 - u * .35);
			const shimmer = .55 + .45 * Math.sin(t * 6.5 + i * .45) * Math.cos(t * 4.2 - i * .3);
			const highs = highEnv * (hatEnv * .48 + snareEnv * .28 + .12) * shimmer;
			const articulation = .9 + .1 * Math.sin(i * .55 + t * 2.4);
			const combined = (bassLine + harmonic + snareBand + highs) * articulation * (.76 * sensitivity);
			const target = Math.min(.94, Math.max(.03, combined));
			const rate = target > this.bands[i] ? attackSmooth : releaseSmooth;
			this.bands[i] += (target - this.bands[i]) * rate;
			if (this.bands[i] > this.peaks[i]) this.peaks[i] = this.bands[i];
			else this.peaks[i] *= peakFall;
			energySum += this.bands[i];
			if (i < 12) bassSum += this.bands[i];
			else if (i < 52) midsSum += this.bands[i];
			else trebleSum += this.bands[i];
		}
		const metaSmooth = 1 - Math.exp(-dt * 12);
		this.bass += (bassSum / 12 - this.bass) * metaSmooth;
		this.mids += (midsSum / 40 - this.mids) * metaSmooth;
		this.treble += (trebleSum / Math.max(1, 44) - this.treble) * metaSmooth;
		this.rms += (energySum / BAND_COUNT - this.rms) * metaSmooth;
		const waveSmooth = 1 - Math.exp(-dt * 20);
		for (let i = 0; i < WAVE_COUNT; i++) {
			const u = i / WAVE_COUNT;
			const env = Math.sin(u * Math.PI);
			const lowWave = Math.sin(u * Math.PI * 4 - t * 8.5) * this.bass * .48;
			const midWave = Math.sin(u * Math.PI * 10 + t * 13) * this.mids * .32;
			const highWave = Math.sin(u * Math.PI * 24 - t * 21) * (this.treble * .2 + snareEnv * .15);
			const sampleVal = .5 + (lowWave + midWave + highWave) * env * Math.min(1.4, sensitivity);
			this.waveform[i] += (Math.max(.04, Math.min(.96, sampleVal)) - this.waveform[i]) * waveSmooth;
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
			const v = .16 + .14 * Math.sin(clock * .55 + u * Math.PI * 4) + .08 * Math.sin(clock * 1.05 + u * Math.PI * 11) + .06 * Math.sin(clock * .22 + u * 5.2);
			const next = Math.max(.03, v) * .5;
			this.bands[i] += (next - this.bands[i]) * .08;
			if (this.bands[i] > this.peaks[i]) this.peaks[i] = this.bands[i];
			else this.peaks[i] *= .985;
		}
		this.bass = .18 + .06 * Math.sin(clock * .8);
		this.mids = .15 + .05 * Math.sin(clock * .5 + 1);
		this.treble = .1 + .04 * Math.sin(clock * 1.3);
		this.rms = .14 + .04 * Math.sin(clock * .4);
		for (let i = 0; i < WAVE_COUNT; i++) {
			const u = i / WAVE_COUNT;
			this.waveform[i] = .5 + .1 * Math.sin(clock * 1.4 + u * Math.PI * 6) + .04 * Math.sin(clock * 2.6 + u * Math.PI * 18);
		}
	}
	decayPeaks(dt) {
		const peakFall = Math.exp(-dt * .9);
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
		osc.frequency.setValueAtTime(122, time);
		osc.frequency.exponentialRampToValueAtTime(42, time + .16);
		gain.gain.setValueAtTime(.92, time);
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
		gain.gain.setValueAtTime(.14, time);
		gain.gain.exponentialRampToValueAtTime(.001, time + .07);
		src.connect(filter);
		filter.connect(gain);
		gain.connect(this.input);
		src.start(time);
		src.stop(time + .08);
	}
	stopAllSources({ keepMaster, keepTabAudio = false }) {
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
		if (!keepTabAudio) this.stopTabAudio();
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
	sensitivity: 1.2,
	volume: .78,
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
	tabAudioActive: false,
	splitRatio: 48,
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
	setTabAudioActive: (tabAudioActive) => set({ tabAudioActive }),
	setSplitRatio: (splitRatio) => set({ splitRatio: Math.max(25, Math.min(75, splitRatio)) }),
	resetPlayback: () => set({
		playing: false,
		fileName: "",
		duration: 0,
		currentTime: 0,
		queue: [],
		queueIndex: 0,
		ytUrl: null,
		ytMode: null
	})
}), {
	name: "aura-viz",
	version: 5,
	migrate: (persistedState) => ({
		...persistedState,
		queue: [],
		queueIndex: 0
	}),
	partialize: (s) => ({
		mode: s.mode,
		themeId: s.themeId,
		sensitivity: s.sensitivity,
		volume: s.volume,
		splitRatio: s.splitRatio
	})
}));
var MODES = [
	{
		id: "spectrum",
		label: "Bars"
	},
	{
		id: "halo",
		label: "Halo"
	},
	{
		id: "ribbon",
		label: "Wave"
	},
	{
		id: "orbit",
		label: "Orbit"
	},
	{
		id: "cyber",
		label: "Cyber Grid",
		badge: "NEW"
	},
	{
		id: "nebula",
		label: "Nebula",
		badge: "NEW"
	}
];
var PARTICLE_CAP = 120;
function createDrawState() {
	return {
		rot: 0,
		rotSpeed: .14,
		gridOffset: 0,
		prevBass: 0,
		shockwaves: [],
		particles: []
	};
}
function renderFrame(ctx, width, height, engine, theme, mode, dt, state, isFooter = false) {
	const [br, bg, bb] = theme.bg;
	ctx.globalCompositeOperation = "source-over";
	ctx.globalAlpha = 1;
	if (isFooter) ctx.clearRect(0, 0, width, height);
	else {
		ctx.fillStyle = `rgba(${br},${bg},${bb},0.25)`;
		ctx.fillRect(0, 0, width, height);
	}
	const cx = width * .5;
	const cy = height * .5;
	const bass = engine.bass;
	const glow = theme.glow;
	const pulse = .55 + bass * .75;
	if (!isFooter) {
		const rad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(width, height) * .62);
		rad.addColorStop(0, `rgba(${glow[0]},${glow[1]},${glow[2]},${.09 + bass * .2})`);
		rad.addColorStop(.5, `rgba(${theme.low[0]},${theme.low[1]},${theme.low[2]},${.04 + engine.mids * .08})`);
		rad.addColorStop(1, `rgba(${br},${bg},${bb},0)`);
		ctx.fillStyle = rad;
		ctx.fillRect(0, 0, width, height);
	}
	const targetRotSpeed = .09 + engine.mids * .25 + bass * .12;
	state.rotSpeed += (targetRotSpeed - state.rotSpeed) * dt * 3.5;
	state.rot += dt * state.rotSpeed;
	state.gridOffset = (state.gridOffset + dt * (.45 + bass * 1.4)) % 1;
	spawnParticlesAndShockwaves(state, cx, cy, bass, width, height);
	stepEffects(state, dt, width, height);
	if (!isFooter) drawShockwaves(ctx, cx, cy, state, theme);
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
	if (!isFooter) drawVignette(ctx, width, height, pulse);
}
function paletteColor(theme, u, energy = 0) {
	const clamped = clamp01(u);
	const base = clamped < .5 ? mix3(theme.low, theme.mid, clamped * 2) : mix3(theme.mid, theme.high, (clamped - .5) * 2);
	if (energy > 0) return mix3(base, theme.high, clamp01(energy * .45));
	return base;
}
function drawHalo(ctx, engine, theme, width, height, rot) {
	const n = engine.bandCount;
	const minDim = Math.min(width, height);
	const inner = minDim * (.11 + engine.bass * .035);
	const span = minDim * .22;
	const twoPi = Math.PI * 2;
	ctx.beginPath();
	ctx.arc(0, 0, inner * .85, 0, twoPi);
	const disc = ctx.createRadialGradient(0, 0, 0, 0, 0, inner * .85);
	disc.addColorStop(0, rgba(theme.high, .18 + engine.bass * .28));
	disc.addColorStop(.55, rgba(theme.mid, .08 + engine.mids * .15));
	disc.addColorStop(1, rgba(theme.low, 0));
	ctx.fillStyle = disc;
	ctx.fill();
	ctx.beginPath();
	const waveLen = engine.waveform.length;
	for (let i = 0; i <= waveLen; i++) {
		const idx = i % waveLen;
		const a = i / waveLen * twoPi - Math.PI / 2 - rot * .5;
		const wVal = (engine.waveform[idx] - .5) * inner * .32;
		const r = inner * .72 + wVal;
		const x = Math.cos(a) * r;
		const y = Math.sin(a) * r;
		if (i === 0) ctx.moveTo(x, y);
		else ctx.lineTo(x, y);
	}
	ctx.closePath();
	ctx.strokeStyle = rgba(theme.high, .45 + engine.treble * .35);
	ctx.lineWidth = 1.4;
	ctx.stroke();
	ctx.strokeStyle = rgba(theme.mid, .35 + engine.bass * .35);
	ctx.lineWidth = 1.5;
	ctx.beginPath();
	ctx.arc(0, 0, inner, 0, twoPi);
	ctx.stroke();
	const barW = Math.max(1.5, twoPi * inner / n * .48);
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
		ctx.strokeStyle = rgba(col, .22 + v * .25);
		ctx.lineWidth = barW * 1.6;
		ctx.lineCap = "round";
		ctx.beginPath();
		ctx.moveTo(c * r0, s * r0);
		ctx.lineTo(c * r1, s * r1);
		ctx.stroke();
		ctx.strokeStyle = rgba(mix3(col, theme.high, v * .5), .5 + v * .5);
		ctx.lineWidth = barW * .85;
		ctx.beginPath();
		ctx.moveTo(c * r0, s * r0);
		ctx.lineTo(c * r1, s * r1);
		ctx.stroke();
		if (p > v + .015) {
			const rp = inner + Math.pow(p, 1.15) * span;
			ctx.fillStyle = rgba(theme.high, .78);
			ctx.beginPath();
			ctx.arc(c * rp, s * rp, Math.max(1.2, barW * .38), 0, twoPi);
			ctx.fill();
		}
	}
}
function drawSpectrum(ctx, engine, theme, width, height, isFooter = false) {
	const n = engine.bandCount;
	const fieldW = Math.min(width * .9, 1100);
	const step = fieldW / n;
	const colGap = Math.max(1.2, step * .26);
	const colW = Math.max(1.2, step - colGap);
	const maxH = height * (isFooter ? .45 : .28);
	const startX = -fieldW / 2;
	ctx.translate(0, isFooter ? height * .35 : height * .04);
	const segH = 2.5;
	const segStep = 4.5;
	for (let i = 0; i < n; i++) {
		const u = i / n;
		const v = engine.bands[i];
		const p = engine.peaks[i];
		const colH = Math.max(segH, v * maxH);
		const peakH = p * maxH;
		const x = startX + i * step;
		const baseCol = paletteColor(theme, u, v);
		const numSegs = Math.max(1, Math.floor(colH / segStep));
		for (let s = 0; s < numSegs; s++) {
			const segY = s * segStep;
			const tipRatio = numSegs > 1 ? s / (numSegs - 1) : 1;
			const segColor = mix3(baseCol, theme.high, tipRatio * .55);
			const alpha = .42 + tipRatio * .58;
			if (s >= numSegs - 2) {
				ctx.shadowBlur = 8 + v * 10;
				ctx.shadowColor = rgba(theme.high, .85);
			} else ctx.shadowBlur = 0;
			ctx.fillStyle = rgba(segColor, alpha);
			ctx.fillRect(x, -(segY + segH), colW, segH);
			if (!isFooter && s > 0) {
				ctx.shadowBlur = 0;
				ctx.fillStyle = rgba(segColor, alpha * .28 * (1 - tipRatio * .5));
				ctx.fillRect(x, segY, colW, segH);
			}
		}
		ctx.shadowBlur = 0;
		if (peakH > segH) {
			const peakSnapY = Math.floor(peakH / segStep) * segStep;
			ctx.shadowBlur = 10;
			ctx.shadowColor = rgba(theme.high, .95);
			ctx.fillStyle = rgba(theme.high, .95);
			ctx.fillRect(x, -(peakSnapY + segH), colW, segH);
			if (!isFooter) {
				ctx.shadowBlur = 0;
				ctx.fillStyle = rgba(theme.high, .25);
				ctx.fillRect(x, peakSnapY, colW, segH);
			}
			ctx.shadowBlur = 0;
		}
	}
	ctx.fillStyle = rgba(theme.mid, .22);
	ctx.fillRect(-fieldW / 2, 0, fieldW, 1);
}
function drawOrbit(ctx, engine, theme, width, height, rot) {
	const minDim = Math.min(width, height);
	const rings = 9;
	const n = engine.bandCount;
	const coreR = minDim * (.035 + engine.bass * .025);
	const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, coreR * 2.5);
	coreGrad.addColorStop(0, rgba(theme.high, .85));
	coreGrad.addColorStop(.4, rgba(theme.mid, .35));
	coreGrad.addColorStop(1, rgba(theme.low, 0));
	ctx.fillStyle = coreGrad;
	ctx.beginPath();
	ctx.arc(0, 0, coreR * 2.5, 0, Math.PI * 2);
	ctx.fill();
	for (let r = 0; r < rings; r++) {
		const u = r / 8;
		const t0 = Math.floor(r / rings * n);
		const t1 = Math.floor((r + 1) / rings * n);
		let energy = 0;
		for (let i = t0; i < t1; i++) energy += engine.bands[i];
		energy /= Math.max(1, t1 - t0);
		const energySmooth = Math.pow(energy, 1.3);
		const radius = minDim * (.065 + r * .036) + energySmooth * minDim * .02;
		const col = paletteColor(theme, u, energySmooth);
		ctx.strokeStyle = rgba(col, .14 + energySmooth * .32);
		ctx.lineWidth = .8 + energySmooth * 1.2;
		ctx.beginPath();
		ctx.arc(0, 0, radius, 0, Math.PI * 2);
		ctx.stroke();
		const dots = 3 + r;
		for (let d = 0; d < dots; d++) {
			const speed = .24 + (rings - r) * .045;
			const dir = r % 2 === 0 ? 1 : -1;
			const a = rot * speed * dir + d / dots * Math.PI * 2;
			const dotSize = 1.4 + r * .18 + energySmooth * 3.2;
			ctx.shadowBlur = 4 + energySmooth * 10;
			ctx.shadowColor = rgba(theme.high, .8);
			ctx.fillStyle = rgba(mix3(col, theme.high, .55), .65 + energySmooth * .35);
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
	const w = Math.min(width * .88, 1040);
	const amp = height * (.1 + engine.bass * .08);
	ctx.beginPath();
	ctx.moveTo(-w / 2, 0);
	for (let i = 0; i < bands; i++) {
		const x = -w / 2 + i / (bands - 1) * w;
		const y = -Math.max(2, Math.pow(engine.bands[i], 1.15) * amp);
		ctx.lineTo(x, y);
	}
	for (let i = bands - 1; i >= 0; i--) {
		const x = -w / 2 + i / (bands - 1) * w;
		const y = Math.max(2, Math.pow(engine.bands[i], 1.15) * amp * .85);
		ctx.lineTo(x, y);
	}
	ctx.closePath();
	const grad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
	grad.addColorStop(0, rgba(theme.low, 0));
	grad.addColorStop(.2, rgba(theme.low, .2 + engine.bass * .2));
	grad.addColorStop(.5, rgba(theme.mid, .28 + engine.rms * .25));
	grad.addColorStop(.8, rgba(theme.high, .2 + engine.treble * .2));
	grad.addColorStop(1, rgba(theme.high, 0));
	ctx.fillStyle = grad;
	ctx.fill();
	ctx.beginPath();
	for (let i = 0; i < n; i++) {
		const x = -w / 2 + i / (n - 1) * w;
		const y = (engine.waveform[i] - .5) * 2.2 * amp;
		if (i === 0) ctx.moveTo(x, y);
		else ctx.lineTo(x, y);
	}
	ctx.strokeStyle = rgba(theme.mid, .45 + engine.rms * .35);
	ctx.lineWidth = 3.2;
	ctx.lineJoin = "round";
	ctx.lineCap = "round";
	ctx.stroke();
	ctx.strokeStyle = rgba(theme.high, .9);
	ctx.lineWidth = 1.2;
	ctx.stroke();
	ctx.beginPath();
	ctx.moveTo(-w / 2, 0);
	ctx.lineTo(w / 2, 0);
	ctx.strokeStyle = rgba(theme.mid, .16);
	ctx.lineWidth = 1;
	ctx.stroke();
}
/**
* NEW MODE 1: Cyber Grid 3D
* Synthwave 3D perspective floor grid + pulsating digital sun + twin horizon mountain spectrum
*/
function drawCyberGrid(ctx, engine, theme, width, height, gridOffset) {
	const horizonY = -height * .04;
	const bottomY = height * .48;
	const fieldW = width * .95;
	const sunRadius = Math.min(width, height) * (.13 + engine.bass * .035);
	const sunY = horizonY - sunRadius * .55;
	const sunGrad = ctx.createLinearGradient(0, sunY - sunRadius, 0, sunY + sunRadius);
	sunGrad.addColorStop(0, rgba(theme.high, .9));
	sunGrad.addColorStop(.55, rgba(theme.mid, .75));
	sunGrad.addColorStop(1, rgba(theme.low, .15));
	ctx.save();
	ctx.beginPath();
	ctx.arc(0, sunY, sunRadius, 0, Math.PI * 2);
	ctx.clip();
	ctx.fillStyle = sunGrad;
	ctx.fillRect(-sunRadius, sunY - sunRadius, sunRadius * 2, sunRadius * 2);
	ctx.fillStyle = `rgb(${theme.bg[0]},${theme.bg[1]},${theme.bg[2]})`;
	for (let s = 0; s < 6; s++) {
		const sliceY = sunY + sunRadius * (.1 + s * .15);
		const sliceH = 1.5 + s * 1.2;
		ctx.fillRect(-sunRadius, sliceY, sunRadius * 2, sliceH);
	}
	ctx.restore();
	const n = Math.floor(engine.bandCount * .65);
	ctx.beginPath();
	ctx.moveTo(-fieldW / 2, horizonY);
	for (let i = 0; i < n; i++) {
		const u = i / (n - 1);
		const symIdx = Math.floor(Math.abs(u - .5) * 2 * (n - 1));
		const v = engine.bands[symIdx];
		const x = -fieldW / 2 + u * fieldW;
		const peakY = horizonY - Math.pow(v, 1.15) * height * .24;
		ctx.lineTo(x, peakY);
	}
	ctx.lineTo(fieldW / 2, horizonY);
	ctx.closePath();
	const mountainGrad = ctx.createLinearGradient(0, horizonY - height * .24, 0, horizonY);
	mountainGrad.addColorStop(0, rgba(theme.high, .75));
	mountainGrad.addColorStop(.5, rgba(theme.mid, .4));
	mountainGrad.addColorStop(1, rgba(theme.low, .1));
	ctx.fillStyle = mountainGrad;
	ctx.fill();
	ctx.strokeStyle = rgba(theme.high, .85);
	ctx.lineWidth = 1.5;
	ctx.stroke();
	const gridHeight = bottomY - horizonY;
	const vLines = 18;
	ctx.lineWidth = 1;
	for (let i = -18; i <= vLines; i++) {
		const norm = i / vLines;
		const xTop = norm * (fieldW * .18);
		const xBot = norm * (fieldW * .95);
		const bandIdx = Math.min(engine.bandCount - 1, Math.floor(Math.abs(norm) * 48));
		const energy = engine.bands[bandIdx];
		ctx.strokeStyle = rgba(paletteColor(theme, Math.abs(norm), energy), .18 + energy * .45);
		ctx.beginPath();
		ctx.moveTo(xTop, horizonY);
		ctx.lineTo(xBot, bottomY);
		ctx.stroke();
	}
	const hLines = 12;
	for (let j = 0; j < hLines; j++) {
		const prog = (j + gridOffset) / hLines;
		const y = horizonY + Math.pow(prog, 2.1) * gridHeight;
		const alpha = clamp01(prog * .65) * (.25 + engine.bass * .45);
		ctx.strokeStyle = rgba(theme.mid, alpha);
		ctx.lineWidth = .8 + prog * 1.4;
		ctx.beginPath();
		ctx.moveTo(-fieldW * .5, y);
		ctx.lineTo(fieldW * .5, y);
		ctx.stroke();
	}
	ctx.shadowBlur = 14 + engine.bass * 18;
	ctx.shadowColor = rgba(theme.high, .9);
	ctx.strokeStyle = rgba(theme.high, .9);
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
function drawNebula(ctx, engine, theme, width, height, rot) {
	const minDim = Math.min(width, height);
	const maxR = minDim * .42;
	const n = engine.bandCount;
	const arms = 3;
	const coreRadius = minDim * (.06 + engine.bass * .05);
	const coreGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, coreRadius * 2.4);
	coreGrad.addColorStop(0, rgba(theme.high, .9));
	coreGrad.addColorStop(.35, rgba(theme.mid, .45 + engine.bass * .25));
	coreGrad.addColorStop(1, rgba(theme.low, 0));
	ctx.fillStyle = coreGrad;
	ctx.beginPath();
	ctx.arc(0, 0, coreRadius * 2.4, 0, Math.PI * 2);
	ctx.fill();
	for (let arm = 0; arm < arms; arm++) {
		const armOffset = arm / arms * Math.PI * 2;
		ctx.beginPath();
		for (let i = 0; i < n; i++) {
			const u = i / (n - 1);
			const v = engine.bands[i];
			const spiralAngle = armOffset - rot * 1.4 + u * Math.PI * 3.2;
			const r = minDim * .03 + u * maxR + v * minDim * .045;
			const x = Math.cos(spiralAngle) * r;
			const y = Math.sin(spiralAngle) * r;
			if (i === 0) ctx.moveTo(x, y);
			else ctx.lineTo(x, y);
		}
		ctx.strokeStyle = rgba(theme.mid, .22 + engine.rms * .3);
		ctx.lineWidth = 2.2;
		ctx.stroke();
		for (let i = 0; i < n; i += 2) {
			const u = i / (n - 1);
			const v = engine.bands[i];
			const p = engine.peaks[i];
			const spiralAngle = armOffset - rot * 1.4 + u * Math.PI * 3.2;
			const r = minDim * .03 + u * maxR + v * minDim * .045;
			const x = Math.cos(spiralAngle) * r;
			const y = Math.sin(spiralAngle) * r;
			const col = paletteColor(theme, u, v);
			const size = 1.4 + v * 4.8 + (1 - u) * 1.5;
			ctx.fillStyle = rgba(col, .35 + v * .65);
			ctx.beginPath();
			ctx.arc(x, y, size, 0, Math.PI * 2);
			ctx.fill();
			if (p > .45 && i % 4 === 0) {
				ctx.fillStyle = rgba(theme.high, p * .85);
				ctx.beginPath();
				ctx.arc(x, y, size * .45, 0, Math.PI * 2);
				ctx.fill();
			}
		}
	}
}
function spawnParticlesAndShockwaves(state, cx, cy, bass, width, height) {
	const attack = bass - state.prevBass;
	state.prevBass = bass;
	if (attack < .065) return;
	const minDim = Math.min(width, height);
	if (attack > .11 && state.shockwaves.length < 4) state.shockwaves.push({
		r: minDim * .08,
		maxR: minDim * .48,
		alpha: Math.min(.55, attack * 2.2)
	});
	if (state.particles.length >= PARTICLE_CAP) return;
	const count = Math.min(12, 4 + Math.floor(attack * 32));
	for (let i = 0; i < count; i++) {
		const a = Math.random() * Math.PI * 2;
		const speed = 22 + Math.random() * 85;
		state.particles.push({
			x: cx + Math.cos(a) * minDim * .07,
			y: cy + Math.sin(a) * minDim * .07,
			vx: Math.cos(a) * speed,
			vy: Math.sin(a) * speed,
			life: 0,
			max: .75 + Math.random() * .9,
			size: 1.3 + Math.random() * 2.6,
			tone: Math.random()
		});
	}
}
function stepEffects(state, dt, width, height) {
	const nextParticles = [];
	for (const p of state.particles) {
		p.life += dt;
		p.x += p.vx * dt;
		p.y += p.vy * dt;
		p.vx *= .986;
		p.vy *= .986;
		if (p.life < p.max && p.x > -20 && p.x < width + 20 && p.y > -20 && p.y < height + 20) nextParticles.push(p);
	}
	state.particles = nextParticles;
	const nextWaves = [];
	for (const w of state.shockwaves) {
		w.r += (w.maxR - w.r) * dt * 2.8;
		w.alpha *= Math.exp(-dt * 2.6);
		if (w.alpha > .02) nextWaves.push(w);
	}
	state.shockwaves = nextWaves;
}
function drawShockwaves(ctx, cx, cy, state, theme) {
	for (const w of state.shockwaves) {
		if (w.r <= .5) continue;
		ctx.strokeStyle = rgba(theme.high, w.alpha * .45);
		ctx.lineWidth = 1.5;
		ctx.beginPath();
		ctx.arc(cx, cy, Math.max(.5, w.r), 0, Math.PI * 2);
		ctx.stroke();
	}
}
function drawParticles(ctx, state, theme) {
	for (const p of state.particles) {
		const t = clamp01(1 - p.life / p.max);
		const r = Math.max(.5, p.size * (.6 + t));
		ctx.fillStyle = rgba(mix3(theme.mid, theme.high, p.tone), t * .75);
		ctx.beginPath();
		ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
		ctx.fill();
	}
}
function drawVignette(ctx, width, height, pulse) {
	const g = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * .25, width / 2, height / 2, Math.max(width, height) * .72);
	g.addColorStop(0, "rgba(0,0,0,0)");
	g.addColorStop(1, `rgba(0,0,0,${.4 + (1 - pulse) * .08})`);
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
		accentHex: "#2dd4bf",
		low: [
			15,
			118,
			110
		],
		mid: [
			45,
			212,
			191
		],
		high: [
			153,
			246,
			228
		],
		glow: [
			45,
			212,
			191
		],
		bg: [
			5,
			10,
			14
		]
	},
	{
		id: "ember",
		name: "Ember",
		swatchClass: "theme-swatch-ember",
		accentHex: "#fb7185",
		low: [
			159,
			18,
			57
		],
		mid: [
			251,
			113,
			133
		],
		high: [
			253,
			186,
			116
		],
		glow: [
			251,
			113,
			133
		],
		bg: [
			13,
			6,
			9
		]
	},
	{
		id: "cyberpunk",
		name: "Cyberpunk",
		swatchClass: "theme-swatch-cyberpunk",
		accentHex: "#f43f5e",
		low: [
			190,
			24,
			93
		],
		mid: [
			236,
			72,
			153
		],
		high: [
			34,
			211,
			238
		],
		glow: [
			236,
			72,
			153
		],
		bg: [
			8,
			5,
			16
		]
	},
	{
		id: "amethyst",
		name: "Amethyst",
		swatchClass: "theme-swatch-amethyst",
		accentHex: "#a855f7",
		low: [
			88,
			28,
			135
		],
		mid: [
			168,
			85,
			247
		],
		high: [
			232,
			121,
			249
		],
		glow: [
			168,
			85,
			247
		],
		bg: [
			8,
			6,
			15
		]
	},
	{
		id: "frost",
		name: "Frost",
		swatchClass: "theme-swatch-frost",
		accentHex: "#38bdf8",
		low: [
			3,
			105,
			161
		],
		mid: [
			56,
			189,
			248
		],
		high: [
			224,
			242,
			254
		],
		glow: [
			56,
			189,
			248
		],
		bg: [
			5,
			9,
			15
		]
	},
	{
		id: "moss",
		name: "Moss",
		swatchClass: "theme-swatch-moss",
		accentHex: "#4ade80",
		low: [
			21,
			128,
			61
		],
		mid: [
			74,
			222,
			128
		],
		high: [
			217,
			249,
			157
		],
		glow: [
			74,
			222,
			128
		],
		bg: [
			5,
			11,
			8
		]
	},
	{
		id: "noir",
		name: "Noir",
		swatchClass: "theme-swatch-noir",
		accentHex: "#e4e4e7",
		low: [
			82,
			82,
			91
		],
		mid: [
			212,
			212,
			216
		],
		high: [
			255,
			255,
			255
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
		const ctx = canvas.getContext("2d", { alpha: isFooter });
		if (!ctx) return;
		const draw = createDrawState();
		let raf = 0;
		let last = performance.now();
		let clock = 0;
		let running = true;
		const scratchCanvas = document.createElement("canvas");
		const scratchCtx = scratchCanvas.getContext("2d");
		const syncCanvasSize = (w, h, dpr, bg) => {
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
			if (hadContent) ctx.drawImage(scratchCanvas, 0, 0, prevW, prevH, 0, 0, w, h);
		};
		const loop = (now) => {
			if (!running) return;
			const dt = Math.min(.1, (now - last) / 1e3);
			last = now;
			clock += dt;
			const s = useAuraStore.getState();
			const activeTheme = themeById(s.themeId);
			const parent = canvas.parentElement;
			const w = Math.max(1, parent?.clientWidth || window.innerWidth);
			const h = Math.max(1, parent?.clientHeight || window.innerHeight);
			const dpr = Math.min(2, window.devicePixelRatio || 1);
			syncCanvasSize(w, h, dpr, activeTheme.bg);
			engine.sample(dt, s.sensitivity, clock, s.playing, s.currentTime, s.volume);
			renderFrame(ctx, w, h, engine, activeTheme, s.mode, dt, draw, isFooter);
			raf = requestAnimationFrame(loop);
		};
		raf = requestAnimationFrame(loop);
		return () => {
			running = false;
			cancelAnimationFrame(raf);
		};
	}, [engine, isFooter]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("canvas", {
		ref: canvasRef,
		className: "absolute inset-0 size-full touch-none",
		"aria-hidden": "true"
	});
}
function VideoView({ engine }) {
	const canvasRef = (0, import_react.useRef)(null);
	const source = useAuraStore((s) => s.source);
	const playing = useAuraStore((s) => s.playing);
	const theme = themeById(useAuraStore((s) => s.themeId));
	(0, import_react.useEffect)(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;
		let raf = 0;
		let running = true;
		const render = () => {
			if (!running) return;
			const w = canvas.width = canvas.clientWidth || 320;
			const h = canvas.height = canvas.clientHeight || 320;
			const video = engine.videoElement;
			ctx.clearRect(0, 0, w, h);
			if (source === "file" && video && video.videoWidth > 0 && video.videoHeight > 0) {
				const vw = video.videoWidth;
				const vh = video.videoHeight;
				const scale = Math.max(w / vw, h / vh);
				const dw = vw * scale;
				const dh = vh * scale;
				ctx.drawImage(video, (w - dw) / 2, (h - dh) / 2, dw, dh);
			} else {
				const cx = w / 2;
				const cy = h / 2;
				const maxR = Math.min(w, h) * .44;
				const bass = engine.bass;
				const bgGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR * 1.4);
				bgGrad.addColorStop(0, `rgba(${theme.glow[0]},${theme.glow[1]},${theme.glow[2]},${.18 + bass * .35})`);
				bgGrad.addColorStop(.6, `rgba(${theme.low[0]},${theme.low[1]},${theme.low[2]},${.12 + engine.mids * .2})`);
				bgGrad.addColorStop(1, "rgba(0,0,0,0)");
				ctx.fillStyle = bgGrad;
				ctx.fillRect(0, 0, w, h);
				for (let r = 1; r <= 4; r++) {
					const radius = maxR * (.28 + r * .16) + bass * 18 * (r / 4);
					ctx.strokeStyle = `rgba(${theme.mid[0]},${theme.mid[1]},${theme.mid[2]},${.12 + (4 - r) * .06})`;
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
	}, [
		engine,
		source,
		theme
	]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "relative flex size-full items-center justify-center overflow-hidden bg-black/40",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("canvas", {
			ref: canvasRef,
			className: "absolute inset-0 size-full"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "relative z-10 flex flex-col items-center justify-center gap-3 pointer-events-none",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "flex size-20 items-center justify-center rounded-full border border-white/15 bg-black/50 backdrop-blur-xl shadow-2xl transition-transform duration-300",
				style: { boxShadow: `0 0 40px rgba(${theme.glow.join(",")}, 0.35)` },
				children: source === "mic" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, { className: "size-8 text-white animate-pulse" }) : source === "demo" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Radio, { className: "size-8 text-white animate-pulse" }) : source === "file" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Disc3, {
					className: `size-9 text-white ${playing ? "animate-spin" : ""}`,
					style: { animationDuration: "6s" }
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AudioLines, { className: "size-8 text-white/80" })
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "rounded-full border border-white/10 bg-black/40 px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-white/75 backdrop-blur-md",
				children: source === "mic" ? "Live Microphone" : source === "demo" ? "Analog Synth Pulse" : source === "file" ? "Direct Browser Audio" : "Ready"
			})]
		})]
	});
}
function PlayerPanel({ engine, onPlayPause, onSeek, onNext, onPrev, onSearch, onUpload, onMic, onDemo, onFullscreen, onToggleYtMode, onToggleTabAudio, onResetHome, renderPlayer }) {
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
	const error = useAuraStore((s) => s.error);
	const setError = useAuraStore((s) => s.setError);
	const themeId = useAuraStore((s) => s.themeId);
	const ytMode = useAuraStore((s) => s.ytMode);
	const fullscreen = useAuraStore((s) => s.fullscreen);
	const tabAudioActive = useAuraStore((s) => s.tabAudioActive);
	const canTransport = source !== "idle";
	const hasTimeline = source === "file" || source === "youtube";
	const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;
	const activeTheme = themeById(themeId);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "relative flex size-full flex-col overflow-hidden bg-bg",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "pointer-events-none absolute inset-0 z-0",
				children: [thumbnail ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					src: thumbnail,
					className: "absolute inset-0 size-full object-cover opacity-[0.12] blur-[90px] saturate-200 scale-110 transition-all duration-1000",
					alt: ""
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "absolute inset-0 opacity-15 blur-[120px] transition-all duration-700",
					style: { background: `radial-gradient(circle at 50% 30%, rgb(${activeTheme.high.join()}), transparent 70%)` }
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "absolute inset-0 bg-gradient-to-b from-bg/40 via-bg/75 to-bg" })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "relative z-20 flex shrink-0 flex-wrap items-center justify-between gap-2 px-5 pt-4 pb-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: onResetHome,
					className: "group flex items-center gap-2.5 text-left transition-opacity hover:opacity-85",
					title: "Back to Home",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex size-8 items-center justify-center rounded-xl bg-white/10 shadow-inner transition-transform group-hover:scale-105",
						style: { color: activeTheme.accentHex },
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AudioLines, { className: "size-4" })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs font-bold tracking-widest text-fg uppercase",
						children: "AURA"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-[10px] text-muted",
						children: "Browser Studio"
					})] })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-1.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tip, {
							label: "Paste YouTube Link or Switch Source",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: onSearch,
								className: "flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-fg backdrop-blur-md transition-all hover:bg-white/[0.14] active:scale-95",
								style: { borderColor: `${activeTheme.accentHex}40` },
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Search, {
									className: "size-3.5",
									style: { color: activeTheme.accentHex }
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "YouTube / Link" })]
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tip, {
							label: "Open Local Audio or Video File",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: onUpload,
								className: cn("flex size-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-muted transition-all hover:bg-white/10 hover:text-fg", source === "file" && "border-white/30 bg-white/15 text-white"),
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, { className: "size-3.5" })
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tip, {
							label: source === "mic" ? "Microphone Active" : "Use Microphone",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: onMic,
								className: cn("flex size-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-muted transition-all hover:bg-white/10 hover:text-fg", source === "mic" && "border-white/30 bg-white/15 text-white"),
								style: source === "mic" ? {
									color: activeTheme.accentHex,
									borderColor: activeTheme.accentHex
								} : void 0,
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, { className: "size-3.5" })
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tip, {
							label: "Synth Demo Pulse",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: onDemo,
								className: cn("flex size-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-muted transition-all hover:bg-white/10 hover:text-fg", source === "demo" && "border-white/30 bg-white/15 text-white"),
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Radio, { className: "size-3.5" })
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tip, {
							label: fullscreen ? "Exit Fullscreen (F)" : "Fullscreen (F)",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: onFullscreen,
								className: "flex size-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-muted transition-all hover:bg-white/10 hover:text-fg",
								children: fullscreen ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Minimize2, { className: "size-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Maximize2, { className: "size-3.5" })
							})
						}),
						onResetHome && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tip, {
							label: "Home Screen",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: onResetHome,
								className: "flex size-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-muted transition-all hover:bg-white/10 hover:text-fg",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(House, { className: "size-3.5" })
							})
						})
					]
				})]
			}),
			error && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "relative z-30 mx-6 mt-2 flex items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/15 px-4 py-2 text-xs text-danger backdrop-blur-md",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "truncate",
					children: error
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: () => setError(null),
					className: "shrink-0 font-bold uppercase tracking-wider hover:underline",
					children: "Dismiss"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "relative z-10 flex flex-1 flex-col items-center justify-center min-h-[180px] w-full min-w-0 overflow-hidden px-5 py-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: cn("relative overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.65)] transition-[border-radius,box-shadow] duration-300", ytMode === "video" && source === "youtube" ? "aspect-video w-[94%] max-w-[1200px] max-h-[60vh] rounded-2xl" : "aspect-square w-[66%] max-w-[420px] max-h-[48vh] rounded-[2.25rem] mx-auto"),
					children: [
						source === "youtube" && renderPlayer && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: cn("absolute inset-0 size-full transition-opacity duration-300", ytMode === "video" ? "z-20 opacity-100" : "z-0 opacity-0 pointer-events-none"),
							children: renderPlayer()
						}),
						(source !== "youtube" || ytMode !== "video") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "absolute inset-0 z-10 size-full",
							children: source === "youtube" && thumbnail ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
								src: thumbnail,
								className: "size-full object-cover transition-transform duration-700",
								onError: (e) => {
									const target = e.target;
									if (target.src.includes("maxresdefault")) target.src = target.src.replace("maxresdefault", "hqdefault");
								},
								alt: fileName || "Track Artwork"
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(VideoView, { engine })
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "absolute inset-0 z-30 cursor-pointer",
							onClick: onPlayPause,
							title: playing ? "Click to pause" : "Click to play"
						}),
						busy && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "absolute inset-0 z-40 flex items-center justify-center bg-black/65 backdrop-blur-md",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-col items-center gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "relative size-10",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "absolute inset-0 rounded-full border-4 border-white/15" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "absolute inset-0 rounded-full border-4 border-t-transparent animate-spin",
										style: { borderColor: `${activeTheme.accentHex} transparent transparent transparent` }
									})]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-xs font-medium tracking-wide animate-pulse",
									style: { color: activeTheme.accentHex },
									children: "Syncing Stream..."
								})]
							})
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "pointer-events-none absolute inset-0 z-30 rounded-[inherit] ring-1 ring-inset ring-white/15" })
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "shrink-0 px-4 text-center mt-4 w-full max-w-xl min-w-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
						className: "truncate text-lg sm:text-xl font-bold tracking-tight text-fg drop-shadow-sm",
						children: source === "idle" ? "Idle" : fileName || "Playing Track"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-1 flex items-center justify-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "truncate text-xs font-medium uppercase tracking-[0.14em] text-muted/80",
							children: source === "youtube" ? artist || "YouTube Audio" : source === "file" ? "Local Audio File" : source === "mic" ? "Live Microphone Input" : source === "demo" ? "Synthesizer Engine" : "Ready"
						}), source === "youtube" && onToggleTabAudio && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tip, {
							label: tabAudioActive ? "Direct Tab Audio FFT Active (Click to disconnect)" : "Optional: Share browser tab audio for bit-exact hardware FFT",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "button",
								onClick: onToggleTabAudio,
								className: cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-mono transition-all", tabAudioActive ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-300" : "border-white/10 bg-white/5 text-muted hover:bg-white/10 hover:text-fg"),
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Waves, { className: "size-2.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: tabAudioActive ? "HD FFT Sync" : "Smart Sync" })]
							})
						})]
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "relative mt-auto w-full shrink-0 z-20 bg-bg/85 backdrop-blur-xl border-t border-white/[0.05]",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "relative flex flex-col gap-4 px-6 pb-6 pt-3",
					children: [hasTimeline && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-col gap-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							"aria-label": "Seek",
							className: "group relative flex h-5 w-full items-center",
							onClick: (e) => {
								const rect = e.currentTarget.getBoundingClientRect();
								onSeek(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)));
							},
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "absolute inset-x-0 h-1.5 overflow-hidden rounded-full bg-white/10",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "h-full rounded-full transition-all duration-150 ease-linear",
									style: {
										width: `${Math.min(100, progress * 100)}%`,
										backgroundColor: activeTheme.accentHex,
										boxShadow: `0 0 12px ${activeTheme.accentHex}`
									}
								})
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "absolute size-3.5 -translate-x-1/2 rounded-full bg-white opacity-0 shadow-lg transition-all group-hover:opacity-100 group-hover:scale-110",
								style: { left: `${Math.min(100, progress * 100)}%` }
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex justify-between font-mono text-[10px] text-muted/70",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: formatTime(currentTime) }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: formatTime(duration) })]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between gap-2",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2 min-w-[96px]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tip, {
									label: volume === 0 ? "Unmute" : "Mute",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										className: "text-muted/70 transition-colors hover:text-fg",
										onClick: () => setVolume(volume === 0 ? .75 : 0),
										children: volume === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(VolumeX, { className: "size-4" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Volume2, { className: "size-4" })
									})
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-20",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Slider, {
										min: 0,
										max: 1,
										step: .01,
										value: [volume],
										onValueChange: (v) => setVolume(v[0] ?? .75),
										"aria-label": "Volume"
									})
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-4",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tip, {
										label: "Previous Track",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											disabled: !canTransport,
											onClick: onPrev,
											className: "text-fg/60 transition-all hover:text-fg disabled:opacity-30 active:scale-90",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Rewind, { className: "size-5 fill-current" })
										})
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "relative",
										children: [playing && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "absolute inset-0 rounded-full blur-lg opacity-45",
											style: { backgroundColor: activeTheme.accentHex }
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											disabled: !canTransport,
											onClick: onPlayPause,
											className: cn("relative flex size-13 items-center justify-center rounded-full border transition-all duration-300 hover:scale-105 active:scale-95 disabled:opacity-40", playing ? "border-white/30 text-black shadow-xl" : "border-white/15 bg-white/10 text-fg backdrop-blur-md hover:bg-white/20"),
											style: playing ? { backgroundColor: activeTheme.accentHex } : void 0,
											children: playing ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pause, { className: "size-5 fill-current" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Play, { className: "ml-0.5 size-5 fill-current" })
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Tip, {
										label: "Next Track",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											disabled: !canTransport,
											onClick: onNext,
											className: "text-fg/60 transition-all hover:text-fg disabled:opacity-30 active:scale-90",
											children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FastForward, { className: "size-5 fill-current" })
										})
									})
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex min-w-[96px] justify-end",
								children: source === "youtube" && onToggleYtMode && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex rounded-full border border-white/10 bg-white/5 p-0.5 backdrop-blur-md",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => ytMode !== "music" && onToggleYtMode(),
										className: cn("rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wide transition-all", ytMode === "music" ? "text-black shadow-sm" : "text-muted hover:text-fg"),
										style: ytMode === "music" ? { backgroundColor: activeTheme.accentHex } : void 0,
										children: "Audio"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "button",
										onClick: () => ytMode !== "video" && onToggleYtMode(),
										className: cn("rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wide transition-all", ytMode === "video" ? "text-black shadow-sm" : "text-muted hover:text-fg"),
										style: ytMode === "video" ? { backgroundColor: activeTheme.accentHex } : void 0,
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
function SearchModal({ isOpen, onClose, onPlay, onUpload, onMic, onDemo }) {
	const [url, setUrl] = (0, import_react.useState)("");
	const [linkMode, setLinkMode] = (0, import_react.useState)("auto");
	const [loading, setLoading] = (0, import_react.useState)(false);
	const activeTheme = themeById(useAuraStore((s) => s.themeId));
	if (!isOpen) return null;
	const handleSubmit = (e) => {
		e.preventDefault();
		if (!url.trim()) return;
		setLoading(true);
		setTimeout(() => {
			onPlay(url.trim(), linkMode);
			setLoading(false);
			setUrl("");
			onClose();
		}, 150);
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "fixed inset-0 z-50 flex items-center justify-center p-4 animate-in fade-in duration-200",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "absolute inset-0 bg-black/70 backdrop-blur-md",
			onClick: onClose
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "relative w-full max-w-lg overflow-hidden rounded-3xl border border-white/15 bg-bg-elevated/95 shadow-[0_0_80px_rgba(0,0,0,0.85)] backdrop-blur-2xl transition-all",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "pointer-events-none absolute -inset-px rounded-3xl opacity-30",
					style: { background: `radial-gradient(circle at top, ${activeTheme.accentHex}33, transparent 70%)` }
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "relative flex items-center justify-between border-b border-white/[0.08] px-6 py-4 bg-white/[0.02]",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex size-9 items-center justify-center rounded-xl bg-white/5 shadow-inner",
							style: { color: activeTheme.accentHex },
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Youtube, { className: "size-5" })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "text-base font-bold tracking-wide text-fg",
							children: "Switch Audio Source"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-[11px] text-muted",
							children: "Play directly from your browser"
						})] })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "button",
						onClick: onClose,
						className: "rounded-full p-2 text-muted transition-colors hover:bg-white/10 hover:text-fg",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "size-5" })
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					onSubmit: handleSubmit,
					className: "relative p-6",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "mb-2 block text-xs font-medium text-muted",
							children: "YouTube Video, Music, or Playlist URL"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "group relative flex items-center",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Youtube, {
								className: "absolute left-4 z-10 size-5 text-muted transition-colors",
								style: { color: url ? activeTheme.accentHex : void 0 }
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								autoFocus: true,
								placeholder: "https://youtube.com/watch?v=... or playlist link",
								className: "relative w-full rounded-2xl border border-white/15 bg-black/50 py-3.5 pl-12 pr-4 text-sm text-fg placeholder:text-muted/50 backdrop-blur-sm transition-all focus:border-white/35 focus:bg-black/70 focus:outline-none",
								value: url,
								onChange: (e) => setUrl(e.target.value),
								disabled: loading
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "mt-4 flex flex-wrap items-center justify-between gap-3",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "flex items-center gap-1 rounded-xl border border-white/10 bg-black/40 p-1",
								children: [
									{
										id: "auto",
										label: "Auto"
									},
									{
										id: "single",
										label: "Single"
									},
									{
										id: "playlist",
										label: "Playlist"
									}
								].map((opt) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => setLinkMode(opt.id),
									className: cn("rounded-lg px-3 py-1 text-xs font-medium transition-all", linkMode === opt.id ? "bg-white/15 text-white" : "text-muted hover:text-fg"),
									children: opt.label
								}, opt.id))
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "submit",
								disabled: !url.trim() || loading,
								className: "relative flex items-center justify-center gap-2 rounded-2xl px-6 py-2.5 text-xs font-bold text-black transition-all hover:scale-105 active:scale-95 disabled:opacity-40 disabled:pointer-events-none",
								style: {
									backgroundColor: activeTheme.accentHex,
									boxShadow: `0 0 20px rgba(${activeTheme.glow.join(",")}, 0.35)`
								},
								children: [loading ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, { className: "size-4 animate-spin" }) : null, "Play in Browser"]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "mt-6 border-t border-white/10 pt-5",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "mb-3 text-[11px] font-mono uppercase tracking-wider text-muted/70",
								children: "Or switch to another local source"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-3 gap-2.5",
								children: [
									onUpload && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => {
											onClose();
											onUpload();
										},
										className: "flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-white/[0.03] p-3 text-xs font-medium text-fg/85 transition-colors hover:bg-white/[0.08] hover:text-white",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, {
											className: "size-4",
											style: { color: activeTheme.accentHex }
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Local File" })]
									}),
									onMic && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => {
											onClose();
											onMic();
										},
										className: "flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-white/[0.03] p-3 text-xs font-medium text-fg/85 transition-colors hover:bg-white/[0.08] hover:text-white",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, {
											className: "size-4",
											style: { color: activeTheme.accentHex }
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Microphone" })]
									}),
									onDemo && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
										type: "button",
										onClick: () => {
											onClose();
											onDemo();
										},
										className: "flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-white/[0.03] p-3 text-xs font-medium text-fg/85 transition-colors hover:bg-white/[0.08] hover:text-white",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AudioLines, {
											className: "size-4",
											style: { color: activeTheme.accentHex }
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Synth Demo" })]
									})
								]
							})]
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
	const error = useAuraStore((s) => s.error);
	const busy = useAuraStore((s) => s.busy);
	const mode = useAuraStore((s) => s.mode);
	const setMode = useAuraStore((s) => s.setMode);
	const themeId = useAuraStore((s) => s.themeId);
	const setThemeId = useAuraStore((s) => s.setThemeId);
	const activeTheme = themeById(themeId);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: cn("relative z-10 flex w-full max-w-2xl flex-col items-center justify-center p-6 text-center animate-in fade-in slide-in-from-bottom-8 duration-700"),
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex w-full flex-col items-center justify-center",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "stagger-in inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-1 text-[11px] font-mono uppercase tracking-[0.25em] text-fg/80 backdrop-blur-md",
					style: { boxShadow: `0 0 24px rgba(${activeTheme.glow.join(",")}, 0.18)` },
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, {
						className: "size-3",
						style: { color: activeTheme.accentHex }
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Client-Side Audio Studio" })]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					className: "stagger-in mt-4 font-display text-5xl font-bold leading-tight tracking-display text-fg sm:text-7xl",
					style: { textShadow: `0 0 50px rgba(${activeTheme.glow.join(",")}, 0.35)` },
					children: "AURA"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "stagger-in mt-3 max-w-md text-sm sm:text-base leading-relaxed text-muted text-pretty",
					children: "Direct browser playback with real-time reactive visuals. Paste a YouTube link, drop a local audio file, or speak into your mic."
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
					className: "mt-7 flex w-full max-w-xl flex-col gap-3 rounded-3xl border border-white/10 bg-bg-elevated/60 p-4 shadow-[0_20px_70px_rgba(0,0,0,0.65)] backdrop-blur-2xl transition-all focus-within:border-white/25",
					onSubmit: (e) => {
						e.preventDefault();
						if (ytUrl.trim()) onYoutube(ytUrl.trim(), linkMode);
					},
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex w-full items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex flex-1 items-center rounded-2xl border border-white/10 bg-black/50 px-4 transition-colors focus-within:border-white/25",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Youtube, {
								className: "mr-3 size-5 shrink-0",
								style: { color: activeTheme.accentHex }
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "text",
								placeholder: "Paste YouTube video or playlist link...",
								value: ytUrl,
								onChange: (e) => setYtUrl(e.target.value),
								className: "h-12 flex-1 bg-transparent text-sm sm:text-base text-fg outline-none placeholder:text-muted/50",
								disabled: busy
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							type: "submit",
							variant: "primary",
							className: "h-12 rounded-2xl px-7 font-semibold text-black shadow-xl shrink-0 transition-transform active:scale-95",
							style: {
								backgroundColor: activeTheme.accentHex,
								boxShadow: `0 0 25px rgba(${activeTheme.glow.join(",")}, 0.4)`
							},
							disabled: busy || !ytUrl.trim(),
							children: busy ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "size-5 animate-spin rounded-full border-2 border-black border-t-transparent" }) : "Launch"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-between gap-2 px-1 pt-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-[11px] font-mono uppercase tracking-wider text-muted/70",
							children: "Playback Mode:"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex items-center gap-1 rounded-xl border border-white/10 bg-black/40 p-1",
							children: [
								{
									id: "auto",
									label: "Auto-detect"
								},
								{
									id: "single",
									label: "Single Track"
								},
								{
									id: "playlist",
									label: "Playlist"
								}
							].map((opt) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => setLinkMode(opt.id),
								className: cn("rounded-lg px-3 py-1 text-xs font-medium transition-all", linkMode === opt.id ? "bg-white/15 text-white shadow-sm" : "text-muted hover:text-fg"),
								children: opt.label
							}, opt.id))
						})]
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-6 flex w-full max-w-xl flex-wrap items-center justify-center gap-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
							variant: "ghost",
							className: "h-11 rounded-2xl bg-white/[0.04] hover:bg-white/[0.1] backdrop-blur-md border border-white/10 px-5",
							onClick: onUpload,
							disabled: busy,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Upload, {
								className: "mr-2 size-4",
								style: { color: activeTheme.accentHex }
							}), "Open Local Audio/Video"]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
							variant: "ghost",
							className: "h-11 rounded-2xl bg-white/[0.04] hover:bg-white/[0.1] backdrop-blur-md border border-white/10 px-5",
							onClick: onMic,
							disabled: busy,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, {
								className: "mr-2 size-4",
								style: { color: activeTheme.accentHex }
							}), "Live Microphone"]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
							variant: "ghost",
							className: "h-11 rounded-2xl bg-white/[0.04] hover:bg-white/[0.1] backdrop-blur-md border border-white/10 px-5",
							onClick: onDemo,
							disabled: busy,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AudioLines, {
								className: "mr-2 size-4",
								style: { color: activeTheme.accentHex }
							}), "Synth Demo Pulse"]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-8 flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-black/35 px-5 py-3.5 backdrop-blur-xl",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex flex-wrap items-center justify-center gap-1.5",
						children: MODES.map((m) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setMode(m.id),
							className: cn("rounded-full px-3 py-1 text-xs font-medium transition-all", mode === m.id ? "bg-white/20 text-white shadow-inner" : "text-white/50 hover:bg-white/10 hover:text-white"),
							children: m.label
						}, m.id))
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex items-center gap-2.5",
						children: THEMES.map((t) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: () => setThemeId(t.id),
							title: t.name,
							"aria-label": t.name,
							className: cn("size-5 rounded-full border border-white/25 transition-transform hover:scale-115", themeId === t.id && "scale-115 ring-2 ring-white ring-offset-2 ring-offset-black"),
							style: { background: `linear-gradient(135deg, rgb(${t.low.join()}), rgb(${t.high.join()}))` }
						}, t.id))
					})]
				}),
				error ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					role: "alert",
					className: "mt-6 max-w-md rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-xs sm:text-sm leading-snug text-danger",
					children: error
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-6 font-mono text-[11px] text-subtle opacity-65",
					children: "Space play/pause · F fullscreen · M mic · 1–6 visual modes"
				})
			]
		})
	});
}
function PlaylistPanel({ onPlayQueueItem }) {
	const queue = useAuraStore((s) => s.queue);
	const queueIndex = useAuraStore((s) => s.queueIndex);
	const playing = useAuraStore((s) => s.playing);
	const setQueue = useAuraStore((s) => s.setQueue);
	const setQueueIndex = useAuraStore((s) => s.setQueueIndex);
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
	const clearPlaylistToSingle = (e) => {
		e.stopPropagation();
		const activeItem = queue[queueIndex];
		setQueue(activeItem ? [activeItem] : []);
		setQueueIndex(0);
	};
	const currentTrack = queue[queueIndex];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: cn("absolute inset-x-0 bottom-0 z-50 flex h-full w-full flex-col bg-bg/85 backdrop-blur-2xl border-t border-white/10 shadow-[0_-10px_40px_rgba(0,0,0,0.5)] transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]", collapsed ? "translate-y-[calc(100%-4.5rem)]" : "translate-y-0"),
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
					className: "flex items-center gap-2.5 shrink-0",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "hidden sm:flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 mr-1",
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
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: togglePlaylist,
							title: collapsed ? "Expand Playlist" : "Collapse Playlist",
							className: cn("flex size-9 items-center justify-center rounded-full transition-all hover:scale-105 active:scale-95", collapsed && !hintDismissed ? "bg-accent text-bg shadow-[0_0_20px_rgba(var(--accent),0.5)] animate-pulse" : "bg-white/5 text-muted hover:bg-white/10 hover:text-fg"),
							children: collapsed ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronUp, { className: "size-4" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChevronDown, { className: "size-4" })
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: clearPlaylistToSingle,
							title: "Clear Playlist & Keep Current Song",
							"aria-label": "Clear Playlist",
							className: "flex size-9 items-center justify-center rounded-full bg-white/5 text-muted transition-all hover:bg-danger/20 hover:text-danger hover:scale-105 active:scale-95",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { className: "size-4" })
						})
					]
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
var isLocalhostEnv = () => typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
function AuraApp() {
	const [engine] = (0, import_react.useState)(() => new AudioEngine());
	const [searchOpen, setSearchOpen] = (0, import_react.useState)(false);
	const [ytStreamFailed, setYtStreamFailed] = (0, import_react.useState)(() => !isLocalhostEnv());
	const [ytStreamReady, setYtStreamReady] = (0, import_react.useState)(false);
	const [isDraggingSplit, setIsDraggingSplit] = (0, import_react.useState)(false);
	const [isDesktop, setIsDesktop] = (0, import_react.useState)(() => typeof window !== "undefined" ? window.innerWidth >= 1024 : true);
	const splitContainerRef = (0, import_react.useRef)(null);
	const fileRef = (0, import_react.useRef)(null);
	const playerRef = (0, import_react.useRef)(null);
	const source = useAuraStore((s) => s.source);
	const playing = useAuraStore((s) => s.playing);
	const volume = useAuraStore((s) => s.volume);
	const sensitivity = useAuraStore((s) => s.sensitivity);
	const setSensitivity = useAuraStore((s) => s.setSensitivity);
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
	const setTabAudioActive = useAuraStore((s) => s.setTabAudioActive);
	const splitRatio = useAuraStore((s) => s.splitRatio);
	const setSplitRatio = useAuraStore((s) => s.setSplitRatio);
	const queue = useAuraStore((s) => s.queue);
	const queueIndex = useAuraStore((s) => s.queueIndex);
	const setQueueIndex = useAuraStore((s) => s.setQueueIndex);
	const resetPlayback = useAuraStore((s) => s.resetPlayback);
	const activeTheme = themeById(themeId);
	(0, import_react.useEffect)(() => {
		const onResize = () => setIsDesktop(window.innerWidth >= 1024);
		onResize();
		window.addEventListener("resize", onResize);
		return () => window.removeEventListener("resize", onResize);
	}, []);
	/**
	* Strictly silence the YouTube IFrame whenever the Web Audio stream is active
	* so there is NEVER double sound when switching between Audio and Video mode!
	*/
	const enforceSingleAudioSource = (0, import_react.useCallback)((streamFailed, currentVol) => {
		try {
			const internal = playerRef.current?.getInternalPlayer?.();
			if (!internal) return;
			if (!streamFailed) {
				internal.mute?.();
				internal.setVolume?.(0);
			} else if (currentVol <= .001) internal.mute?.();
			else {
				internal.unMute?.();
				internal.setVolume?.(Math.round(currentVol * 100));
			}
		} catch {}
	}, []);
	(0, import_react.useEffect)(() => {
		engine.setHandlers({
			onMeta: (duration) => {
				const s = useAuraStore.getState();
				if (duration > 0) setFileMeta(s.fileName, duration, s.thumbnail, s.artist);
				setBusy(false);
			},
			onTime: (current) => setCurrentTime(current),
			onEnded: () => {
				if (useAuraStore.getState().queue.length > 1) window.dispatchEvent(new CustomEvent("play-next-track"));
				else setPlaying(false);
			},
			onTabAudioChange: (active) => {
				setTabAudioActive(active);
			},
			onStreamStateChange: (active) => {
				const failed = !active;
				setYtStreamReady(active);
				setYtStreamFailed(failed);
				enforceSingleAudioSource(failed, useAuraStore.getState().volume);
				if (active) setBusy(false);
			}
		});
		return () => engine.destroy();
	}, [
		engine,
		enforceSingleAudioSource,
		setBusy,
		setCurrentTime,
		setFileMeta,
		setPlaying,
		setTabAudioActive
	]);
	(0, import_react.useEffect)(() => {
		engine.setVolume(volume);
		enforceSingleAudioSource(ytStreamFailed, volume);
	}, [
		engine,
		enforceSingleAudioSource,
		volume,
		ytStreamFailed
	]);
	(0, import_react.useEffect)(() => {
		const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
		document.addEventListener("fullscreenchange", onFs);
		return () => document.removeEventListener("fullscreenchange", onFs);
	}, [setFullscreen]);
	(0, import_react.useEffect)(() => {
		if (!isDraggingSplit) return;
		const onPointerMove = (e) => {
			const container = splitContainerRef.current;
			if (!container) return;
			const rect = container.getBoundingClientRect();
			if (window.innerWidth >= 1024) {
				const pct = (e.clientX - rect.left) / Math.max(1, rect.width) * 100;
				setSplitRatio(pct);
			} else {
				const pct = (e.clientY - rect.top) / Math.max(1, rect.height) * 100;
				setSplitRatio(pct);
			}
		};
		const onPointerUp = () => {
			setIsDraggingSplit(false);
		};
		window.addEventListener("pointermove", onPointerMove);
		window.addEventListener("pointerup", onPointerUp);
		window.addEventListener("pointercancel", onPointerUp);
		return () => {
			window.removeEventListener("pointermove", onPointerMove);
			window.removeEventListener("pointerup", onPointerUp);
			window.removeEventListener("pointercancel", onPointerUp);
		};
	}, [isDraggingSplit, setSplitRatio]);
	const startMic = (0, import_react.useCallback)(async () => {
		setBusy(true);
		setError(null);
		try {
			await engine.startMic();
			resetPlayback();
			setFileMeta("Live Microphone", 0, null, "Microphone Input");
			setSource("mic");
			setPlaying(true);
			setPanel("none");
			useAuraStore.getState().setQueue([]);
			useAuraStore.getState().setQueueIndex(0);
		} catch (err) {
			const message = err instanceof DOMException && err.name === "NotAllowedError" ? "Microphone access was blocked by the browser. Please allow microphone permission or open a track." : err instanceof Error ? err.message : "Could not open the microphone.";
			setError(message);
		} finally {
			setBusy(false);
		}
	}, [
		engine,
		resetPlayback,
		setBusy,
		setError,
		setFileMeta,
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
			setFileMeta("Analog Synth Pulse", 0, null, "AURA Synthesizer");
			setSource("demo");
			setPlaying(true);
			setPanel("none");
			useAuraStore.getState().setQueue([{
				id: "demo",
				url: "demo",
				title: "Analog Synth Pulse",
				thumbnail: null,
				artist: "AURA Synthesizer",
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
			setFileMeta(title, engine.audioElement?.duration || 0, null, "Local Media File");
			setSource("file");
			engine.play();
			setPlaying(true);
			setPanel("none");
			useAuraStore.getState().setQueue([{
				id: "file",
				url: "file",
				title,
				thumbnail: null,
				artist: "Local Media File",
				duration: 0
			}]);
			useAuraStore.getState().setQueueIndex(0);
		} catch (err) {
			setError(err instanceof Error ? err.message : "That file could not be read. Try an MP3, WAV, M4A, or MP4 file.");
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
	const loadYoutube = (0, import_react.useCallback)(async (url, linkMode = "auto") => {
		if (!isValidYouTubeUrl(url)) {
			setError("Invalid link. Please paste a valid YouTube or YouTube Music URL (e.g. youtube.com/watch?v=… or youtu.be/…).");
			return;
		}
		setBusy(true);
		setError(null);
		setYtStreamReady(false);
		setYtStreamFailed(!isLocalhostEnv());
		useAuraStore.getState().setQueue([]);
		useAuraStore.getState().setQueueIndex(0);
		try {
			const meta = await resolveYouTubeClientMeta(url, linkMode);
			let targetUrl = meta.canonicalUrl;
			let title = meta.title;
			let thumbnail = meta.thumbnail;
			let artist = meta.artist;
			let loadedPlaylist = false;
			if (isLocalhostEnv() && meta.playlistId && linkMode !== "single" && !meta.playlistId.startsWith("RD")) try {
				const res = await fetch(`/api/youtube-meta?url=${encodeURIComponent(url)}`);
				if (res.ok) {
					const info = await res.json();
					if (info.isPlaylist && Array.isArray(info.entries) && info.entries.length > 1) {
						useAuraStore.getState().setQueue(info.entries);
						useAuraStore.getState().setQueueIndex(0);
						targetUrl = info.entries[0].url;
						title = info.entries[0].title || title;
						thumbnail = info.entries[0].thumbnail || thumbnail;
						artist = info.entries[0].artist || artist;
						loadedPlaylist = true;
					}
				}
			} catch {}
			if (!loadedPlaylist) {
				useAuraStore.getState().setQueue([{
					id: meta.videoId || targetUrl,
					url: targetUrl,
					title,
					thumbnail,
					artist,
					duration: 0
				}]);
				useAuraStore.getState().setQueueIndex(0);
			}
			await engine.loadYoutube(targetUrl);
			engine.setVolume(useAuraStore.getState().volume);
			const preferredMode = useAuraStore.getState().ytMode || "music";
			setYtState(preferredMode, targetUrl);
			setFileMeta(title, engine.audioElement?.duration || 0, thumbnail, artist);
			setSource("youtube");
			engine.play();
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
	const syncFromYouTubeIframe = (0, import_react.useCallback)(() => {
		try {
			const internal = playerRef.current?.getInternalPlayer?.();
			if (!internal) return;
			enforceSingleAudioSource(ytStreamFailed, useAuraStore.getState().volume);
			const videoData = internal.getVideoData?.();
			const dur = Number(internal.getDuration?.() || 0);
			if (videoData?.video_id) {
				const s = useAuraStore.getState();
				const nextTitle = videoData.title || s.fileName || "YouTube Track";
				const nextArtist = videoData.author || s.artist || "YouTube";
				const nextThumb = s.thumbnail || getThumbnailForVideoId(videoData.video_id, true);
				const bestDur = s.duration > 0 ? s.duration : dur > 0 ? dur : engine.audioElement?.duration || 0;
				setFileMeta(nextTitle, bestDur, nextThumb, nextArtist);
			}
			const currentYtUrl = useAuraStore.getState().ytUrl || "";
			const hasExplicitPlaylist = Boolean(extractPlaylistId(currentYtUrl));
			const playlistIds = internal.getPlaylist?.();
			if (hasExplicitPlaylist && Array.isArray(playlistIds) && playlistIds.length > 1) {
				const currentQueue = useAuraStore.getState().queue;
				const currentPlaylistIdx = Number(internal.getPlaylistIndex?.() ?? 0);
				setQueueIndex(Math.max(0, currentPlaylistIdx));
				if (currentQueue.length !== playlistIds.length) {
					const initialItems = playlistIds.map((vid, idx) => ({
						id: vid,
						url: `https://www.youtube.com/watch?v=${vid}`,
						title: idx === currentPlaylistIdx && videoData?.title ? videoData.title : `Track ${idx + 1}`,
						thumbnail: getThumbnailForVideoId(vid, false),
						artist: idx === currentPlaylistIdx && videoData?.author ? videoData.author : "YouTube Playlist",
						duration: 0
					}));
					useAuraStore.getState().setQueue(initialItems);
					playlistIds.slice(0, 25).forEach((vid, idx) => {
						fetchVideoMetaById(vid).then((m) => {
							const latest = useAuraStore.getState().queue;
							if (!latest[idx] || latest[idx].id !== vid) return;
							const updated = [...latest];
							updated[idx] = {
								...updated[idx],
								title: m.title,
								artist: m.artist
							};
							useAuraStore.getState().setQueue(updated);
						});
					});
				}
			}
		} catch {}
	}, [
		engine,
		enforceSingleAudioSource,
		setFileMeta,
		setQueueIndex,
		ytStreamFailed
	]);
	const toggleYtMode = (0, import_react.useCallback)(() => {
		if (!ytUrl) return;
		setYtState(ytMode === "music" ? "video" : "music", ytUrl);
		enforceSingleAudioSource(ytStreamFailed, useAuraStore.getState().volume);
		if (!ytStreamFailed && engine.audioElement && engine.audioElement.currentTime > 0) playerRef.current?.seekTo?.(engine.audioElement.currentTime, "seconds");
	}, [
		ytUrl,
		ytMode,
		setYtState,
		enforceSingleAudioSource,
		ytStreamFailed,
		engine
	]);
	const toggleTabAudio = (0, import_react.useCallback)(async () => {
		if (engine.hasTabAudio) {
			engine.stopTabAudio();
			return;
		}
		try {
			await engine.startTabAudioCapture();
		} catch (err) {
			if (err instanceof DOMException && err.name === "NotAllowedError") return;
			setError(err instanceof Error ? err.message : "Could not capture tab audio. Make sure \"Share tab audio\" is enabled.");
		}
	}, [engine, setError]);
	const resetToHome = (0, import_react.useCallback)(() => {
		engine.stopToIdle();
		resetPlayback();
		setSource("idle");
	}, [
		engine,
		resetPlayback,
		setSource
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
		setYtStreamReady(false);
		setYtStreamFailed(!isLocalhostEnv());
		try {
			setQueueIndex(idx);
			await engine.loadYoutube(item.url);
			engine.setVolume(state.volume);
			const currentMode = state.ytMode || "music";
			setYtState(currentMode, item.url);
			setFileMeta(item.title, engine.audioElement?.duration || item.duration || 0, item.thumbnail, item.artist);
			setSource("youtube");
			engine.play();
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
		setQueueIndex,
		setSource,
		setYtState
	]);
	const onNext = (0, import_react.useCallback)(() => {
		if (queue.length > 1) {
			const nextIdx = (queueIndex + 1) % queue.length;
			playQueueTrack(nextIdx);
		} else if (source === "youtube" || source === "file") {
			playerRef.current?.seekTo?.(0, "fraction");
			engine.seek(0);
		}
	}, [
		queue.length,
		queueIndex,
		playQueueTrack,
		source,
		engine
	]);
	const onPrev = (0, import_react.useCallback)(() => {
		if (queue.length > 1) {
			const prevIdx = (queueIndex - 1 + queue.length) % queue.length;
			playQueueTrack(prevIdx);
		} else if (source === "youtube" || source === "file") {
			playerRef.current?.seekTo?.(0, "fraction");
			engine.seek(0);
		}
	}, [
		queue.length,
		queueIndex,
		playQueueTrack,
		source,
		engine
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
		const clamped = Math.max(0, Math.min(1, ratio));
		if (source === "youtube") {
			engine.seek(clamped);
			if (playerRef.current) playerRef.current.seekTo(clamped, "fraction");
			const dur = useAuraStore.getState().duration;
			if (dur > 0) setCurrentTime(clamped * dur);
			return;
		}
		engine.seek(clamped);
	}, [
		engine,
		setCurrentTime,
		source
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
			} else if (e.key >= "1" && e.key <= "6") {
				const picked = MODES[Number(e.key) - 1];
				if (picked) setMode(picked.id);
			} else if (e.key === "Escape") {
				setPanel("none");
				setSearchOpen(false);
			}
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
	const activePlaylistId = ytUrl ? extractPlaylistId(ytUrl) : null;
	const activeVideoId = ytUrl ? extractVideoId(ytUrl) : null;
	const cleanIframeUrl = activeVideoId ? `https://www.youtube.com/watch?v=${activeVideoId}` : ytUrl || "";
	const renderVisualizerNode = (isFooter) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: cn("relative flex size-full flex-col items-center justify-center overflow-hidden", isFooter ? "" : "bg-bg-elevated/5"),
		children: [
			!isFooter && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between px-6 pt-5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2 rounded-full border border-white/10 bg-black/35 px-3 py-1 backdrop-blur-md",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: cn("size-2 rounded-full", playing ? "animate-ping" : ""),
						style: { backgroundColor: activeTheme.accentHex }
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "font-mono text-[10px] uppercase tracking-[0.2em] text-fg/80",
						children: playing ? "Live Spectrum" : "Standby"
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "rounded-full border border-white/10 bg-black/35 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-muted backdrop-blur-md",
					children: [
						MODES.find((m) => m.id === mode)?.label ?? mode,
						" · ",
						activeTheme.name
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "absolute inset-0 z-10 flex items-center justify-center overflow-hidden",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "relative size-full z-20",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CanvasView, { engine })
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "pointer-events-none absolute inset-0 z-20 viz-vignette" }),
			!isFooter && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: cn("absolute inset-x-4 sm:inset-x-8 z-30 flex flex-col items-center justify-center gap-3 rounded-3xl bg-black/55 px-4 py-3.5 shadow-[0_12px_50px_rgba(0,0,0,0.75)] backdrop-blur-2xl border border-white/10 transition-all", isPlaylistMode ? "bottom-[5.25rem]" : "bottom-6"),
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					role: "tablist",
					"aria-label": "Visualization mode",
					className: "flex flex-wrap items-center justify-center gap-1.5",
					children: MODES.map((m) => {
						const active = mode === m.id;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							role: "tab",
							"aria-selected": active,
							onClick: () => setMode(m.id),
							className: cn("relative rounded-full px-3.5 py-1.5 text-xs font-semibold tracking-wide transition-all", active ? "text-black shadow-md scale-105" : "text-white/65 hover:bg-white/10 hover:text-white"),
							style: active ? {
								backgroundColor: activeTheme.accentHex,
								boxShadow: `0 0 16px rgba(${activeTheme.glow.join(",")}, 0.45)`
							} : void 0,
							children: m.label
						}, m.id);
					})
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center justify-center gap-4 pt-0.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "flex items-center gap-2.5",
							"aria-label": "Color theme",
							children: THEMES.map((theme) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								onClick: () => setThemeId(theme.id),
								title: theme.name,
								"aria-label": theme.name,
								"aria-pressed": themeId === theme.id,
								className: cn("size-5 rounded-full border border-white/25 shadow-md transition-transform hover:scale-115", themeId === theme.id ? "scale-115 ring-2 ring-white ring-offset-2 ring-offset-black" : "scale-100 opacity-80 hover:opacity-100"),
								style: { background: `linear-gradient(135deg, rgb(${theme.low.join()}), rgb(${theme.high.join()}))` }
							}, theme.id))
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "hidden sm:block h-4 w-px bg-white/15" }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SlidersHorizontal, { className: "size-3.5 text-muted" }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-[10px] font-mono uppercase tracking-wider text-muted",
									children: "Gain"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "w-20 sm:w-24",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Slider, {
										min: .4,
										max: 2.4,
										step: .05,
										value: [sensitivity],
										onValueChange: (v) => setSensitivity(v[0] ?? 1.2),
										"aria-label": "Visualizer Sensitivity"
									})
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "w-7 text-right font-mono text-[10px] text-fg/75 tabular-nums",
									children: [sensitivity.toFixed(1), "x"]
								})
							]
						})
					]
				})]
			})
		]
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(TooltipProvider, { children: [
		source === "idle" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "relative flex h-dvh w-full items-center justify-center overflow-hidden bg-bg text-fg",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "absolute inset-0 opacity-35",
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
			ref: splitContainerRef,
			className: cn("relative flex h-dvh w-full flex-col lg:flex-row bg-bg text-fg overflow-hidden", isDraggingSplit && "select-none"),
			children: [
				isDraggingSplit && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: cn("fixed inset-0 z-50", isDesktop ? "cursor-col-resize" : "cursor-row-resize") }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					style: isDesktop ? { width: `${splitRatio}%` } : { height: `${splitRatio}%` },
					className: "relative z-10 flex min-h-0 min-w-0 shrink-0 flex-col overflow-hidden",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PlayerPanel, {
						engine,
						onPlayPause,
						onSeek,
						onSearch: () => setSearchOpen(true),
						onUpload,
						onMic: startMic,
						onDemo: startDemo,
						onFullscreen,
						onNext,
						onPrev,
						onToggleYtMode: toggleYtMode,
						onToggleTabAudio: toggleTabAudio,
						onResetHome: resetToHome,
						renderPlayer: () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "relative size-full overflow-hidden rounded-2xl bg-black",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Player, {
								ref: playerRef,
								url: cleanIframeUrl,
								playing: playing && (ytMode === "video" && ytStreamReady || ytStreamFailed),
								muted: !ytStreamFailed,
								volume: ytStreamFailed ? volume : 0,
								progressInterval: 200,
								width: "100%",
								height: "100%",
								controls: false,
								playsinline: true,
								config: { playerVars: {
									autoplay: 1,
									mute: 1,
									cc_load_policy: 0,
									hl: "en",
									iv_load_policy: 3,
									rel: 0,
									modestbranding: 1,
									disablekb: 1,
									...activePlaylistId && !activeVideoId ? {
										listType: "playlist",
										list: activePlaylistId
									} : {}
								} },
								style: {
									position: "absolute",
									top: 0,
									left: 0
								},
								onReady: () => {
									if (ytStreamFailed) setBusy(false);
									enforceSingleAudioSource(ytStreamFailed, useAuraStore.getState().volume);
									syncFromYouTubeIframe();
								},
								onStart: () => {
									if (ytStreamFailed) setBusy(false);
									enforceSingleAudioSource(ytStreamFailed, useAuraStore.getState().volume);
									syncFromYouTubeIframe();
								},
								onPlay: () => {
									if (ytStreamFailed) setBusy(false);
									enforceSingleAudioSource(ytStreamFailed, useAuraStore.getState().volume);
									if (!ytStreamFailed && engine.audioElement && engine.audioElement.currentTime > 0) {
										const internal = playerRef.current?.getInternalPlayer?.();
										const ytTime = Number(internal?.getCurrentTime?.() || 0);
										if (Math.abs(engine.audioElement.currentTime - ytTime) > .6) playerRef.current?.seekTo?.(engine.audioElement.currentTime, "seconds");
									}
									syncFromYouTubeIframe();
								},
								onBufferEnd: () => {
									if (ytStreamFailed) setBusy(false);
								},
								onProgress: (p) => {
									enforceSingleAudioSource(ytStreamFailed, useAuraStore.getState().volume);
									if (ytStreamFailed) setCurrentTime(p.playedSeconds);
									else if (engine.audioElement && ytMode === "video") {
										if (Math.abs(engine.audioElement.currentTime - p.playedSeconds) > .7 && engine.audioElement.duration > 0) playerRef.current?.seekTo?.(engine.audioElement.currentTime, "seconds");
									}
								},
								onDuration: (d) => {
									const s = useAuraStore.getState();
									if (d > 0 && s.duration === 0) setFileMeta(s.fileName, d, s.thumbnail, s.artist);
								},
								onError: () => {
									setBusy(false);
								},
								onEnded: () => {
									if (ytStreamFailed) {
										if (useAuraStore.getState().queue.length > 1) window.dispatchEvent(new CustomEvent("play-next-track"));
										else setPlaying(false);
									}
								}
							})
						})
					})
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					role: "separator",
					"aria-orientation": isDesktop ? "vertical" : "horizontal",
					"aria-label": "Drag to resize panels (Double-click to reset)",
					title: "Drag to resize Video & Visualizer · Double-click to reset 50/50",
					onPointerDown: (e) => {
						e.preventDefault();
						setIsDraggingSplit(true);
					},
					onDoubleClick: () => setSplitRatio(50),
					className: cn("group relative z-30 flex shrink-0 items-center justify-center transition-colors touch-none", isDesktop ? "h-full w-3 -mx-1.5 cursor-col-resize" : "w-full h-3 -my-1.5 cursor-row-resize"),
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: cn("transition-all duration-200", isDesktop ? "h-full w-[1.5px]" : "w-full h-[1.5px]", isDraggingSplit ? "opacity-100" : "bg-white/10 group-hover:bg-white/35"),
						style: isDraggingSplit ? {
							backgroundColor: activeTheme.accentHex,
							boxShadow: `0 0 14px ${activeTheme.accentHex}`
						} : void 0
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: cn("absolute flex items-center justify-center rounded-full border bg-bg-elevated/95 shadow-xl backdrop-blur-md transition-all duration-200", isDesktop ? "h-12 w-4 flex-col" : "w-12 h-4 flex-row", isDraggingSplit ? "scale-110 border-white/50 text-white" : "border-white/15 text-muted group-hover:scale-105 group-hover:border-white/35 group-hover:text-fg"),
						style: isDraggingSplit ? {
							borderColor: activeTheme.accentHex,
							boxShadow: `0 0 18px rgba(${activeTheme.glow.join(",")}, 0.55)`,
							color: activeTheme.accentHex
						} : void 0,
						children: isDesktop ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GripVertical, { className: "size-3.5" }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GripHorizontal, { className: "size-3.5" })
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					style: isDesktop ? { width: `${100 - splitRatio}%` } : { height: `${100 - splitRatio}%` },
					className: "relative flex min-h-0 min-w-0 flex-1 flex-col items-center justify-center overflow-hidden",
					children: [renderVisualizerNode(false), isPlaylistMode && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PlaylistPanel, {
						onPlayQueueItem: (idx) => {
							playQueueTrack(idx);
						},
						onNext,
						onPrev
					})]
				})
			]
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SearchModal, {
			isOpen: searchOpen,
			onClose: () => setSearchOpen(false),
			onPlay: loadYoutube,
			onUpload,
			onMic: startMic,
			onDemo: startDemo
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
			ref: fileRef,
			type: "file",
			accept: "audio/*,video/*,.mp3,.wav,.m4a,.aac,.ogg,.flac,.mp4,.webm",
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
				children: "Client-Side Audio Studio"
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
