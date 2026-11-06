import type { VizSource } from "./types";
import { extractVideoId, getApiBaseUrl, isStaticHostingEnv } from "../youtube";

const FFT_SIZE = 2048;
const BAND_COUNT = 96;
const WAVE_COUNT = 256;
const MIN_HZ = 30;
const MAX_HZ = 16000;

type DemoVoice = {
  stop: (when: number) => void;
};

export class AudioEngine {
  ctx: AudioContext | null = null;
  analyser: AnalyserNode | null = null;
  bands = new Float32Array(BAND_COUNT);
  peaks = new Float32Array(BAND_COUNT);
  waveform = new Float32Array(WAVE_COUNT);
  bass = 0;
  mids = 0;
  treble = 0;
  rms = 0;
  source: VizSource = "idle";
  clock = 0;
  ytStreamActive = false;

  private freqBytes: Uint8Array<ArrayBuffer> = new Uint8Array(0);
  private timeBytes: Uint8Array<ArrayBuffer> = new Uint8Array(0);
  private logIndex0 = new Float32Array(BAND_COUNT);
  private logIndex1 = new Float32Array(BAND_COUNT);
  private prevRawBands = new Float32Array(BAND_COUNT);
  private input: GainNode | null = null;
  private master: GainNode | null = null;
  private mediaEl: HTMLVideoElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private tabStream: MediaStream | null = null;
  private tabSource: MediaStreamAudioSourceNode | null = null;
  private demoVoices: DemoVoice[] = [];
  private nextKick = 0;
  private objectUrl: string | null = null;
  private ytTrackHash = 128;
  private ytBpm = 124;
  private reactiveClock = 0;
  private ytStreamFailed = false;
  private currentYtVideoId: string | null = null;
  private wantPlaying = false;
  private ytIframePlaying = false;
  private lastYtSeconds = 0;
  private lastYtUpdateMs = 0;
  private streamFallbackTimer: number | null = null;
  private onMeta: ((duration: number) => void) | null = null;
  private onTime: ((current: number, duration: number) => void) | null = null;
  private onEnded: (() => void) | null = null;
  private onTabAudioChange: ((active: boolean) => void) | null = null;
  private onStreamStateChange: ((active: boolean) => void) | null = null;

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

  setHandlers(handlers: {
    onMeta?: (duration: number) => void;
    onTime?: (current: number, duration: number) => void;
    onEnded?: () => void;
    onTabAudioChange?: (active: boolean) => void;
    onStreamStateChange?: (active: boolean) => void;
  }) {
    this.onMeta = handlers.onMeta ?? null;
    this.onTime = handlers.onTime ?? null;
    this.onEnded = handlers.onEnded ?? null;
    this.onTabAudioChange = handlers.onTabAudioChange ?? null;
    this.onStreamStateChange = handlers.onStreamStateChange ?? null;
  }

  ensureContext() {
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctx({ latencyHint: "interactive" });
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = FFT_SIZE;
      this.analyser.smoothingTimeConstant = 0.5;
      this.analyser.minDecibels = -74;
      this.analyser.maxDecibels = -12;
      this.freqBytes = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      this.timeBytes = new Uint8Array(new ArrayBuffer(this.analyser.fftSize));
      this.input = this.ctx.createGain();
      this.input.gain.value = 1;
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.78;
      this.input.connect(this.analyser);
      this.analyser.connect(this.master);
      this.buildLogMap();
      this.bindVisibility();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {
        // Ignore if called outside user gesture
      });
    }
    return this.ctx;
  }

  unlock() {
    try {
      const ctx = this.ensureContext();
      if (ctx.state === "suspended") {
        void ctx.resume().catch(() => {});
      }
      const el = this.ensureMediaElement();
      if (el && this.source === "youtube" && this.wantPlaying && el.paused && el.src) {
        void el.play().catch(() => {});
      }
    } catch {
      // Ignore if AudioContext is unavailable
    }
  }

  private getExpectedYtTime(): number {
    if (!this.ytIframePlaying || this.lastYtUpdateMs <= 0) {
      return this.lastYtSeconds;
    }
    const elapsed = Math.max(0, (performance.now() - this.lastYtUpdateMs) / 1000);
    return this.lastYtSeconds + Math.min(1.0, elapsed);
  }

  private clearStreamFallbackTimer() {
    if (this.streamFallbackTimer !== null) {
      window.clearTimeout(this.streamFallbackTimer);
      this.streamFallbackTimer = null;
    }
  }

  private ensureMediaElement() {
    if (!this.ctx) return null;
    if (!this.mediaEl) {
      const el = document.createElement("video");
      el.preload = "auto";
      el.playsInline = true;
      el.crossOrigin = "anonymous";
      el.addEventListener("loadedmetadata", () => {
        if (this.source === "file" && el.duration && Number.isFinite(el.duration)) {
          this.onMeta?.(el.duration);
        } else if (this.source === "youtube") {
          const target = this.getExpectedYtTime();
          if (target > 0.15) {
            try {
              el.currentTime = target;
            } catch {}
          }
        }
      });
      el.addEventListener("loadeddata", () => {
        if (this.source === "youtube") {
          this.clearStreamFallbackTimer();
          this.ytStreamActive = true;
          this.ytStreamFailed = false;
          if (this.ctx?.state === "suspended") {
            void this.ctx.resume().catch(() => {});
          }
          const target = this.getExpectedYtTime();
          if (target > 0.15 && Math.abs(el.currentTime - target) > 0.2) {
            try {
              el.currentTime = target;
            } catch {}
          }
          if (this.wantPlaying && el.paused) {
            void el.play().catch(() => {});
          }
        }
      });
      el.addEventListener("canplay", () => {
        if (this.source === "youtube") {
          this.clearStreamFallbackTimer();
          this.ytStreamActive = true;
          this.ytStreamFailed = false;
          this.onStreamStateChange?.(true);
          if (this.ctx?.state === "suspended") {
            void this.ctx.resume().catch(() => {});
          }
          const target = this.getExpectedYtTime();
          if (target > 0.15 && Math.abs(el.currentTime - target) > 0.2) {
            try {
              el.currentTime = target;
            } catch {}
          }
          if (this.wantPlaying && el.paused) {
            void el.play().catch(() => {});
          }
        }
      });
      el.addEventListener("playing", () => {
        if (this.source === "youtube") {
          this.clearStreamFallbackTimer();
          this.ytStreamActive = true;
          this.ytStreamFailed = false;
          this.onStreamStateChange?.(true);
          if (this.ctx?.state === "suspended") {
            void this.ctx.resume().catch(() => {});
          }
        }
      });
      el.addEventListener("timeupdate", () => {
        if (this.source === "file" && el.currentTime > 0) {
          this.onTime?.(el.currentTime, el.duration || 0);
        }
      });
      el.addEventListener("ended", () => {
        if (this.source === "file") {
          this.onEnded?.();
        }
      });
      el.addEventListener("error", () => {
        if (this.source === "youtube") {
          this.clearStreamFallbackTimer();
          this.ytStreamActive = false;
          this.ytStreamFailed = true;
          try {
            el.pause();
            el.removeAttribute("src");
          } catch {
            // Ignore cleanup errors
          }
          this.onStreamStateChange?.(false);
        }
      });
      this.mediaEl = el;
      this.mediaSource = this.ctx.createMediaElementSource(el);
    }
    return this.mediaEl;
  }

  setVolume(value: number) {
    if (!this.master || !this.ctx) return;
    if (this.source === "youtube" || this.source === "mic") {
      this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
      return;
    }
    const gain = value * value;
    this.master.gain.setTargetAtTime(gain, this.ctx.currentTime, 0.03);
  }

  async startMic() {
    await this.ensureContext();
    this.stopAllSources({ keepMaster: false });
    if (!this.ctx || !this.input) throw new Error("Audio context is not available.");
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("This browser does not support microphone capture.");
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });
    this.micStream = stream;
    this.micSource = this.ctx.createMediaStreamSource(stream);
    this.micSource.connect(this.input);
    this.master?.disconnect();
    this.source = "mic";
  }

  async loadFile(file: File) {
    await this.ensureContext();
    this.stopAllSources({ keepMaster: true });
    if (!this.ctx || !this.input || !this.master) {
      throw new Error("Audio engine is not available.");
    }
    this.reconnectMaster();
    const el = this.ensureMediaElement();
    if (!el) throw new Error("Could not create media element.");
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = URL.createObjectURL(file);
    el.src = this.objectUrl;
    this.mediaSource?.connect(this.input);
    this.source = "file";
  }

  loadYoutube(ytUrl: string): void {
    this.ensureContext();
    if (!this.ctx || !this.input || !this.master) {
      throw new Error("Audio is not available.");
    }

    const vid = extractVideoId(ytUrl);
    const cacheKey = vid || ytUrl.trim();
    const cleanUrl = vid ? `https://www.youtube.com/watch?v=${vid}` : ytUrl.trim();

    if (
      this.source === "youtube" &&
      this.currentYtVideoId === cacheKey &&
      !this.ytStreamFailed &&
      this.mediaEl?.src
    ) {
      this.reconnectMaster();
      this.master.gain.setValueAtTime(0, this.ctx.currentTime);
      this.mediaSource?.connect(this.input);
      if (this.wantPlaying && this.mediaEl.paused) {
        void this.mediaEl.play().catch(() => {});
      }
      return;
    }

    this.clearStreamFallbackTimer();
    this.stopAllSources({ keepMaster: true, keepTabAudio: true });
    this.reconnectMaster();
    this.source = "youtube";
    this.currentYtVideoId = cacheKey;
    this.wantPlaying = true;
    this.lastYtSeconds = 0;
    this.lastYtUpdateMs = 0;
    this.bands.fill(0);
    this.peaks.fill(0);
    this.prevRawBands.fill(0);
    this.bass = 0;
    this.mids = 0;
    this.treble = 0;
    this.rms = 0;

    // Silence master speaker output for YouTube so the YouTube IFrame is the single audible source
    // while AnalyserNode (before master) still receives 100% of any FFT stream or tab audio.
    this.master.gain.value = 0;
    this.master.gain.setValueAtTime(0, this.ctx.currentTime);

    let hash = 0;
    for (let i = 0; i < cleanUrl.length; i++) {
      hash = (hash * 31 + cleanUrl.charCodeAt(i)) | 0;
    }
    this.ytTrackHash = Math.abs(hash) || 128;
    this.ytBpm = 112 + (this.ytTrackHash % 25);
    this.ytStreamActive = false;

    const el = this.ensureMediaElement();
    if (!el) return;

    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }

    const apiBase = getApiBaseUrl();

    if (isStaticHostingEnv()) {
      // On Firebase Hosting (.web.app), immediately enable reactive visualizer so there is zero delay,
      // and probe local backend non-blockingly to upgrade to real FFT if localhost:8080 is reachable.
      this.ytStreamFailed = true;
      void fetch(`${apiBase}/api/youtube-stream?prewarm=1&url=${encodeURIComponent(cleanUrl)}`, {
        signal: AbortSignal.timeout(900),
      })
        .then((res) => {
          if (
            res.ok &&
            this.source === "youtube" &&
            this.currentYtVideoId === cacheKey &&
            this.mediaEl &&
            this.input
          ) {
            this.ytStreamFailed = false;
            this.mediaEl.playbackRate = 1.0;
            this.mediaEl.src = `${apiBase}/api/youtube-stream?url=${encodeURIComponent(cleanUrl)}`;
            this.mediaSource?.connect(this.input);
            void this.mediaEl.play().catch(() => {});
          }
        })
        .catch(() => {
          // Local backend not running on visitor's machine; reactive engine stays active
        });
      return;
    }

    this.ytStreamFailed = false;
    el.playbackRate = 1.0;
    el.src = `${apiBase}/api/youtube-stream?url=${encodeURIComponent(cleanUrl)}`;
    this.mediaSource?.connect(this.input);
    void el.play().catch(() => {});
    this.streamFallbackTimer = window.setTimeout(() => {
      this.streamFallbackTimer = null;
      if (this.source === "youtube" && !this.ytStreamActive && (!this.mediaEl || this.mediaEl.readyState < 2)) {
        this.ytStreamFailed = true;
      }
    }, 8000);
  }

  setYoutubeIframePlaying(playing: boolean, currentSeconds?: number) {
    this.ytIframePlaying = playing;
    if (typeof currentSeconds === "number" && currentSeconds >= 0) {
      this.lastYtSeconds = currentSeconds;
      this.lastYtUpdateMs = performance.now();
    }
    if (this.source !== "youtube" || !this.mediaEl) return;
    if (!playing) {
      if (!this.mediaEl.paused) {
        this.mediaEl.pause();
      }
      return;
    }
    if (this.ctx?.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }
    if (this.ytStreamFailed && this.mediaEl.readyState < 2) return;
    if (
      typeof currentSeconds === "number" &&
      this.mediaEl.readyState >= 1 &&
      Math.abs(this.mediaEl.currentTime - currentSeconds) > 0.22
    ) {
      try {
        this.mediaEl.currentTime = Math.max(0, currentSeconds);
        this.mediaEl.playbackRate = 1.0;
      } catch {
        // Ignore seek error while buffering
      }
    }
    if (this.wantPlaying && this.mediaEl.paused && this.mediaEl.src) {
      void this.mediaEl.play().catch(() => {});
    }
  }

  syncYoutubeClock(seconds: number, isPlaying: boolean) {
    this.lastYtSeconds = seconds;
    this.lastYtUpdateMs = performance.now();
    if (this.source !== "youtube" || !this.mediaEl || this.ytStreamFailed) return;
    if (!isPlaying || !this.ytIframePlaying) {
      if (!this.mediaEl.paused) {
        this.mediaEl.pause();
      }
      return;
    }
    if (this.ctx?.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }
    if (this.mediaEl.paused && this.mediaEl.readyState >= 1) {
      void this.mediaEl.play().catch(() => {});
    }
    if (this.mediaEl.readyState >= 2) {
      const drift = this.mediaEl.currentTime - seconds;
      if (Math.abs(drift) > 0.22) {
        try {
          this.mediaEl.currentTime = Math.max(0, seconds);
          this.mediaEl.playbackRate = 1.0;
        } catch {
          // Ignore seek error while buffering
        }
      } else if (Math.abs(drift) > 0.025) {
        try {
          this.mediaEl.playbackRate = Math.max(0.92, Math.min(1.08, 1 - drift * 0.65));
        } catch {}
      } else if (this.mediaEl.playbackRate !== 1.0) {
        try {
          this.mediaEl.playbackRate = 1.0;
        } catch {}
      }
    }
  }

  startYoutubeStreamFallback(ytUrl: string) {
    const el = this.ensureMediaElement();
    if (el && this.input) {
      el.src = `/api/youtube-stream?url=${encodeURIComponent(ytUrl)}`;
      this.mediaSource?.connect(this.input);
      void el.play().catch(() => {});
    }
  }

  async startTabAudioCapture(): Promise<boolean> {
    await this.ensureContext();
    if (!this.ctx || !this.input) return false;
    if (!navigator.mediaDevices?.getDisplayMedia) {
      throw new Error("Tab audio capture is not supported in this browser.");
    }

    this.stopTabAudio();

    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
      // @ts-expect-error Chromium-specific hint to preselect current tab
      preferCurrentTab: true,
      selfBrowserSurface: "include",
      systemAudio: "include",
    });

    const audioTracks = stream.getAudioTracks();
    stream.getVideoTracks().forEach((vt) => vt.stop());

    if (audioTracks.length === 0) {
      stream.getTracks().forEach((t) => t.stop());
      throw new Error(
        'No audio track shared. Make sure "Also share tab audio" is checked in the browser prompt.'
      );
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
    } catch {
      /* ignore */
    }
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
    padGain.gain.value = 0.16;

    const lfo = this.ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 0.16;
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

    this.demoVoices.push(
      { stop: (when) => pad.stop(when) },
      { stop: (when) => pad2.stop(when) },
      { stop: (when) => sub.stop(when) },
      { stop: (when) => lfo.stop(when) }
    );
    this.nextKick = this.ctx.currentTime + 0.05;
    this.source = "demo";
  }

  play() {
    this.wantPlaying = true;
    if (this.source === "file") {
      if (this.ctx?.state === "suspended") {
        void this.ctx.resume();
      }
      void this.mediaEl?.play().catch(() => {});
    } else if (this.source === "youtube") {
      if (this.ctx?.state === "suspended") {
        void this.ctx.resume();
      }
      if (this.ytIframePlaying && this.mediaEl && this.mediaEl.readyState >= 2) {
        void this.mediaEl.play().catch(() => {});
      }
    } else if (this.source === "demo" && this.ctx?.state === "suspended") {
      void this.ctx.resume();
    }
  }

  pause() {
    this.wantPlaying = false;
    if (this.source === "file" || this.source === "youtube") {
      this.mediaEl?.pause();
    } else if (this.source === "demo" && this.ctx) {
      void this.ctx.suspend();
    }
  }

  seek(ratio: number) {
    if (!this.mediaEl) return;
    if (Number.isFinite(this.mediaEl.duration) && this.mediaEl.duration > 0) {
      this.mediaEl.currentTime = Math.max(
        0,
        Math.min(this.mediaEl.duration * ratio, this.mediaEl.duration)
      );
    }
  }

  stopToIdle() {
    this.wantPlaying = false;
    this.ytIframePlaying = false;
    this.currentYtVideoId = null;
    this.clearStreamFallbackTimer();
    this.stopAllSources({ keepMaster: false });
    this.source = "idle";
    this.ytStreamActive = false;
    this.bass = 0;
    this.mids = 0;
    this.treble = 0;
    this.rms = 0;
  }

  sample(
    dt: number,
    sensitivity: number,
    clock: number,
    isPlaying = true,
    _mediaTime = 0,
    volume = 0.8
  ) {
    this.clock = clock;
    if (this.source === "demo" && isPlaying) {
      this.tickDemo();
    }

    if (this.source === "idle" || !this.analyser) {
      this.fillIdle(clock);
      this.decayPeaks(dt);
      return;
    }

    this.analyser.getByteFrequencyData(this.freqBytes);
    this.analyser.getByteTimeDomainData(this.timeBytes);

    // Check if hardware AnalyserNode has live signal (from local file, mic, demo, tab audio, or fallback stream)
    let rawSignalSum = 0;
    for (let k = 0; k < 64 && k < this.freqBytes.length; k++) {
      rawSignalSum += this.freqBytes[k];
    }

    if (this.source === "youtube") {
      if (!isPlaying || volume <= 0.001) {
        this.fillIdle(clock);
        this.decayPeaks(dt);
        return;
      }
      if (!this.ytIframePlaying && !this.hasTabAudio) {
        if (this.mediaEl && !this.mediaEl.paused && this.mediaEl.currentTime > 0.08) {
          try {
            this.mediaEl.currentTime = 0;
          } catch {}
        }
        this.fillIdle(clock);
        this.decayPeaks(dt);
        return;
      }
      if (rawSignalSum < 16) {
        this.reactiveClock += dt;
        this.fillYouTubeReactive(dt, sensitivity, this.reactiveClock);
        return;
      }
    }

    const n = this.freqBytes.length;
    let bass = 0;
    let mids = 0;
    let treble = 0;
    let energy = 0;

    const attackSmooth = 1 - Math.exp(-dt * 42.0);
    const releaseSmooth = 1 - Math.exp(-dt * 14.5);
    const metaSmooth = 1 - Math.exp(-dt * 18.0);
    const peakFall = Math.exp(-dt * 2.0);

    for (let i = 0; i < BAND_COUNT; i++) {
      const f0 = this.logIndex0[i];
      const f1 = this.logIndex1[i];
      let avg = 0;
      if (f1 - f0 < 1.5) {
        const idx = Math.min(n - 1, Math.max(0, Math.floor(f0)));
        const nextIdx = Math.min(n - 1, idx + 1);
        const frac = f0 - idx;
        avg = this.freqBytes[idx] * (1 - frac) + this.freqBytes[nextIdx] * frac;
      } else {
        const i0 = Math.max(0, Math.floor(f0));
        const i1 = Math.min(n, Math.max(i0 + 1, Math.ceil(f1)));
        let sum = 0;
        let count = 0;
        for (let j = i0; j < i1; j++) {
          sum += this.freqBytes[j];
          count++;
        }
        avg = sum / Math.max(1, count);
      }

      const norm = Math.max(0, Math.min(1, avg / 255));
      const flux = Math.max(0, norm - this.prevRawBands[i]);
      this.prevRawBands[i] = norm * 0.65 + this.prevRawBands[i] * 0.35;

      const curved = Math.pow(norm, 1.35);
      const bassBoost = i < 10 ? 1.15 : i < 28 ? 1.06 : 1.0;
      const shaped = Math.min(
        1,
        (curved * 0.92 + flux * 1.35) * sensitivity * bassBoost
      );

      const rate = shaped > this.bands[i] ? attackSmooth : releaseSmooth;
      this.bands[i] += (shaped - this.bands[i]) * rate;
      if (this.bands[i] > this.peaks[i]) this.peaks[i] = this.bands[i];
      else this.peaks[i] *= peakFall;
      energy += this.bands[i];
      if (i < 12) bass += this.bands[i];
      else if (i < 52) mids += this.bands[i];
      else treble += this.bands[i];
    }

    this.bass += (bass / 12 - this.bass) * metaSmooth;
    this.mids += (mids / 40 - this.mids) * metaSmooth;
    this.treble += (treble / Math.max(1, BAND_COUNT - 52) - this.treble) * metaSmooth;
    this.rms += (energy / BAND_COUNT - this.rms) * metaSmooth;

    const step = Math.max(1, Math.floor(this.timeBytes.length / WAVE_COUNT));
    const waveSmooth = 1 - Math.exp(-dt * 24);
    for (let i = 0; i < WAVE_COUNT; i++) {
      const centered = (this.timeBytes[i * step] - 128) / 128;
      const amplified = Math.tanh(centered * 2.4 * sensitivity) * 0.5 + 0.5;
      this.waveform[i] += (amplified - this.waveform[i]) * waveSmooth;
    }
  }

  private fillYouTubeReactive(
    dt: number,
    sensitivity: number,
    t: number
  ) {
    const bps = this.ytBpm / 60;
    const beatPos = t * bps;
    const beatFrac = beatPos - Math.floor(beatPos);
    const barBeat = Math.floor(beatPos) % 4;
    const phraseIntensity = 0.82 + 0.18 * Math.sin(t * 0.4 + (this.ytTrackHash % 7));

    // Sharp, punchy kick that drops right back down between beats
    const kickCurve = Math.max(0, 1 - beatFrac * 3.4);
    const kick = Math.pow(kickCurve, 2.8) * 1.15 * phraseIntensity;

    // Snare punch on beats 2 and 4
    const isBackbeat = barBeat === 1 || barBeat === 3;
    const snareCurve = isBackbeat ? Math.max(0, 1 - beatFrac * 3.8) : 0;
    const snare = Math.pow(snareCurve, 2.4) * 1.1 * phraseIntensity;

    // Crisp 8th / 16th note hi-hat
    const eighthFrac = (beatPos * 2) % 1;
    const hat =
      Math.pow(Math.max(0, 1 - eighthFrac * 3.2), 2.2) *
      (0.35 + 0.3 * Math.sin(beatPos * Math.PI));

    // Expressive vocal/synth melody ripples that travel across bands
    const formant1 = 0.22 + 0.12 * Math.sin(t * 1.6 + 0.4);
    const formant2 = 0.5 + 0.14 * Math.cos(t * 1.2 + 1.8);
    const formant3 = 0.78 + 0.1 * Math.sin(t * 1.9 + 2.7);

    // Fast snappy attack and elastic bouncy release
    const attackSmooth = 1 - Math.exp(-dt * 38.0);
    const releaseSmooth = 1 - Math.exp(-dt * 13.5);
    const peakFall = Math.exp(-dt * 1.8);

    let bassSum = 0;
    let midsSum = 0;
    let trebleSum = 0;
    let energySum = 0;

    for (let i = 0; i < BAND_COUNT; i++) {
      const u = i / BAND_COUNT;

      // 1. Bass punch (smooth bell curve centered at low frequencies)
      const bassEnv = Math.exp(-Math.pow((u - 0.05) / 0.14, 2));
      const bassGroove = 0.5 + 0.5 * Math.sin(t * bps * Math.PI * 0.5 - u * 5.0);
      const bassEnergy = bassEnv * (0.08 + kick * 0.78 + bassGroove * 0.14);

      // 2. Mids & Vocal/Lead Formants (0.18 - 0.65)
      const d1 = (u - formant1) / 0.08;
      const d2 = (u - formant2) / 0.09;
      const d3 = (u - formant3) / 0.08;
      const f1 = Math.exp(-d1 * d1) * (0.32 + 0.22 * Math.sin(t * 3.5 + i * 0.2));
      const f2 = Math.exp(-d2 * d2) * (0.28 + 0.2 * Math.cos(t * 4.2 - i * 0.16));
      const f3 = Math.exp(-d3 * d3) * (0.24 + 0.18 * Math.sin(t * 2.8 + i * 0.24));
      const midEnergy = (f1 + f2 + f3) * phraseIntensity;

      // 3. Snare body punch around band 20-35
      const snareBody = Math.exp(-Math.pow((u - 0.4) / 0.16, 2)) * snare * 0.72;

      // 4. Sparkling Highs (0.60 - 1.0)
      const highEnv = Math.pow(Math.max(0, (u - 0.5) / 0.5), 1.2);
      const highShimmer = 0.6 + 0.4 * Math.sin(t * 7.0 + i * 0.5);
      const highEnergy = highEnv * (hat * 0.62 + snare * 0.28 + 0.12) * highShimmer;

      // Organic wave ripples between neighboring bars
      const ripple = 0.88 + 0.12 * Math.sin(i * 0.65 + t * 2.8);

      const combined =
        (bassEnergy + midEnergy + snareBody + highEnergy) *
        ripple *
        (0.95 * Math.max(0.65, sensitivity));

      // Dynamic bounce: quiet drops to 0.04, beats bounce up to 0.88
      const target = Math.min(0.92, Math.max(0.04, combined));

      const rate = target > this.bands[i] ? attackSmooth : releaseSmooth;
      this.bands[i] += (target - this.bands[i]) * rate;

      if (this.bands[i] > this.peaks[i]) {
        this.peaks[i] = this.bands[i];
      } else {
        this.peaks[i] *= peakFall;
      }

      energySum += this.bands[i];
      if (i < 12) bassSum += this.bands[i];
      else if (i < 52) midsSum += this.bands[i];
      else trebleSum += this.bands[i];
    }

    const metaSmooth = 1 - Math.exp(-dt * 12.0);
    this.bass += (bassSum / 12 - this.bass) * metaSmooth;
    this.mids += (midsSum / 40 - this.mids) * metaSmooth;
    this.treble += (trebleSum / Math.max(1, BAND_COUNT - 52) - this.treble) * metaSmooth;
    this.rms += (energySum / BAND_COUNT - this.rms) * metaSmooth;

    const waveSmooth = 1 - Math.exp(-dt * 20);
    for (let i = 0; i < WAVE_COUNT; i++) {
      const u = i / WAVE_COUNT;
      const lowWave = Math.sin(u * Math.PI * 4 - t * 8.5) * this.bass * 0.48;
      const midWave = Math.sin(u * Math.PI * 10 + t * 13.0) * this.mids * 0.32;
      this.waveform[i] += (0.5 + lowWave + midWave - this.waveform[i]) * waveSmooth;
    }
  }

  destroy() {
    this.stopAllSources({ keepMaster: false });
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = null;
    void this.ctx?.close();
    this.ctx = null;
    this.analyser = null;
  }

  private fillIdle(clock: number) {
    for (let i = 0; i < BAND_COUNT; i++) {
      const u = i / BAND_COUNT;
      const v =
        0.16 +
        0.14 * Math.sin(clock * 0.55 + u * Math.PI * 4) +
        0.08 * Math.sin(clock * 1.05 + u * Math.PI * 11) +
        0.06 * Math.sin(clock * 0.22 + u * 5.2);
      const next = Math.max(0.03, v) * 0.5;
      this.bands[i] += (next - this.bands[i]) * 0.08;
      if (this.bands[i] > this.peaks[i]) this.peaks[i] = this.bands[i];
      else this.peaks[i] *= 0.985;
    }
    this.bass = 0.18 + 0.06 * Math.sin(clock * 0.8);
    this.mids = 0.15 + 0.05 * Math.sin(clock * 0.5 + 1);
    this.treble = 0.1 + 0.04 * Math.sin(clock * 1.3);
    this.rms = 0.14 + 0.04 * Math.sin(clock * 0.4);
    for (let i = 0; i < WAVE_COUNT; i++) {
      const u = i / WAVE_COUNT;
      this.waveform[i] =
        0.5 +
        0.1 * Math.sin(clock * 1.4 + u * Math.PI * 6) +
        0.04 * Math.sin(clock * 2.6 + u * Math.PI * 18);
    }
  }

  private decayPeaks(dt: number) {
    const peakFall = Math.exp(-dt * 0.9);
    for (let i = 0; i < BAND_COUNT; i++) this.peaks[i] *= peakFall;
  }

  private tickDemo() {
    if (!this.ctx || !this.input) return;
    const now = this.ctx.currentTime;
    while (this.nextKick < now + 0.12) {
      this.scheduleKick(this.nextKick);
      this.scheduleHat(this.nextKick + 0.3);
      this.scheduleHat(this.nextKick + 0.45);
      this.nextKick += 0.6;
    }
  }

  private scheduleKick(time: number) {
    if (!this.ctx || !this.input) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(122, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.16);
    gain.gain.setValueAtTime(0.92, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.28);
    osc.connect(gain);
    gain.connect(this.input);
    osc.start(time);
    osc.stop(time + 0.3);
  }

  private scheduleHat(time: number) {
    if (!this.ctx || !this.input) return;
    const buffer = this.ctx.createBuffer(
      1,
      Math.floor(this.ctx.sampleRate * 0.08),
      this.ctx.sampleRate
    );
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 7000;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.07);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.input);
    src.start(time);
    src.stop(time + 0.08);
  }

  private stopAllSources({
    keepMaster,
    keepTabAudio = false,
  }: {
    keepMaster: boolean;
    keepTabAudio?: boolean;
  }) {
    this.currentYtVideoId = null;
    this.mediaEl?.pause();
    try {
      this.mediaSource?.disconnect();
    } catch {
      /* already disconnected */
    }
    try {
      this.micSource?.disconnect();
    } catch {
      /* already disconnected */
    }
    this.micStream?.getTracks().forEach((t) => t.stop());
    this.micStream = null;
    this.micSource = null;

    if (!keepTabAudio) {
      this.stopTabAudio();
    }

    const when = this.ctx?.currentTime ?? 0;
    for (const voice of this.demoVoices) {
      try {
        voice.stop(when + 0.02);
      } catch {
        /* already stopped */
      }
    }
    this.demoVoices = [];
    if (!keepMaster) {
      try {
        this.master?.disconnect();
      } catch {
        /* already disconnected */
      }
    } else {
      this.reconnectMaster();
    }
  }

  private reconnectMaster() {
    if (!this.analyser || !this.master || !this.ctx) return;
    try {
      this.master.disconnect();
    } catch {
      /* ok */
    }
    this.analyser.connect(this.master);
    this.master.connect(this.ctx.destination);
  }

  private buildLogMap() {
    if (!this.ctx || !this.analyser) return;
    const nyquist = this.ctx.sampleRate / 2;
    const bins = this.analyser.frequencyBinCount;
    for (let i = 0; i < BAND_COUNT; i++) {
      const t0 = i / BAND_COUNT;
      const t1 = (i + 1) / BAND_COUNT;
      const f0 = MIN_HZ * Math.pow(MAX_HZ / MIN_HZ, t0);
      const f1 = MIN_HZ * Math.pow(MAX_HZ / MIN_HZ, t1);
      this.logIndex0[i] = Math.max(1, (f0 / nyquist) * bins);
      this.logIndex1[i] = Math.min(bins, (f1 / nyquist) * bins);
    }
  }

  private bindVisibility() {
    const resume = () => {
      if (this.ctx && this.ctx.state === "suspended" && this.source !== "idle") {
        void this.ctx.resume().catch(() => {});
      }
      if (
        this.source === "youtube" &&
        this.wantPlaying &&
        this.mediaEl &&
        this.mediaEl.paused &&
        this.mediaEl.src &&
        !this.ytStreamFailed
      ) {
        void this.mediaEl.play().catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("focus", resume);
    window.addEventListener("pointerdown", resume, { capture: true, passive: true });
    window.addEventListener("click", resume, { capture: true, passive: true });
    window.addEventListener("keydown", resume, { capture: true, passive: true });
  }
}
