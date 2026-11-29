import type { VizSource } from "./types";
import { extractVideoId, getApiBaseUrl, isExtensionEnv, isStaticHostingEnv } from "../youtube";

const FFT_SIZE = 2048;
const BAND_COUNT = 96;
const WAVE_COUNT = 256;
const MIN_HZ = 32;
const MAX_HZ = 12000;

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

  // Real hardware FFT frames streamed directly from YouTube's <video> element via MV3 yt-audio-tap.js
  private extFreqBytes: Uint8Array | null = null;
  private extTimeBytes: Uint8Array | null = null;
  private extLogIndex0 = new Float32Array(BAND_COUNT);
  private extLogIndex1 = new Float32Array(BAND_COUNT);
  private extSampleRate = 0;
  private extBinCount = 0;
  private extPlaying = false;
  private lastExtFftMs = 0;
  private extSignalActive = false;
  extDebug = {
    tapMode: "none",
    ctxState: "none",
    frames: 0,
    nonZeroFrames: 0,
    lastSum: 0,
  };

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

  get hasExternalFft() {
    return this.extSignalActive && performance.now() - this.lastExtFftMs < 800;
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

  /**
   * Receives bit-exact real hardware FFT data streamed at 60 FPS from our MV3 content script
   * (`yt-audio-tap.js`) attached directly to YouTube's <video> element inside the embed iframe.
   */
  pushExternalFft(
    freq: Uint8Array | null,
    time: Uint8Array | null,
    sampleRate: number,
    playing: boolean,
    meta?: { tapMode?: string; ctxState?: string }
  ) {
    this.extPlaying = playing;
    this.lastExtFftMs = performance.now();
    this.extDebug.frames++;
    if (meta?.tapMode) this.extDebug.tapMode = meta.tapMode;
    if (meta?.ctxState) this.extDebug.ctxState = meta.ctxState;

    if (!playing || !freq || freq.length === 0) {
      this.extDebug.lastSum = 0;
      return;
    }

    if (sampleRate !== this.extSampleRate || freq.length !== this.extBinCount) {
      this.extSampleRate = sampleRate || 48000;
      this.extBinCount = freq.length;
      this.buildLogMapInto(this.extSampleRate, this.extBinCount, this.extLogIndex0, this.extLogIndex1);
    }

    this.extFreqBytes = freq;
    this.extTimeBytes = time;

    // Detect genuine non-silent audio signal to mark Live FFT active
    let sum = 0;
    const lim = Math.min(128, freq.length);
    for (let i = 0; i < lim; i++) sum += freq[i];
    this.extDebug.lastSum = sum;

    if (sum >= 4) {
      this.extDebug.nonZeroFrames++;
      if (!this.extSignalActive) {
        this.extSignalActive = true;
        this.ytStreamActive = true;
        this.onStreamStateChange?.(true);
      }
    }
  }

  clearExternalFft() {
    this.extFreqBytes = null;
    this.extTimeBytes = null;
    this.extPlaying = false;
    this.lastExtFftMs = 0;
    if (this.extSignalActive) {
      this.extSignalActive = false;
      this.ytStreamActive = false;
      this.onStreamStateChange?.(false);
    }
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
      this.buildLogMapInto(
        this.ctx.sampleRate,
        this.analyser.frequencyBinCount,
        this.logIndex0,
        this.logIndex1
      );
      this.bindVisibility();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => { });
    }
    return this.ctx;
  }

  unlock() {
    try {
      const ctx = this.ensureContext();
      if (ctx.state === "suspended") {
        void ctx.resume().catch(() => { });
      }
      if (!isExtensionEnv()) {
        const el = this.ensureMediaElement();
        if (el && this.source === "youtube" && this.wantPlaying && el.paused && el.src) {
          void el.play().catch(() => { });
        }
      }
    } catch { }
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
            } catch { }
          }
        }
      });
      el.addEventListener("loadeddata", () => {
        if (this.source === "youtube") {
          this.clearStreamFallbackTimer();
          this.ytStreamActive = true;
          this.ytStreamFailed = false;
          if (this.ctx?.state === "suspended") void this.ctx.resume().catch(() => { });
          const target = this.getExpectedYtTime();
          if (target > 0.15 && Math.abs(el.currentTime - target) > 0.2) {
            try {
              el.currentTime = target;
            } catch { }
          }
          if (this.wantPlaying && el.paused) void el.play().catch(() => { });
        }
      });
      el.addEventListener("canplay", () => {
        if (this.source === "youtube") {
          this.clearStreamFallbackTimer();
          this.ytStreamActive = true;
          this.ytStreamFailed = false;
          this.onStreamStateChange?.(true);
          if (this.ctx?.state === "suspended") void this.ctx.resume().catch(() => { });
          const target = this.getExpectedYtTime();
          if (target > 0.15 && Math.abs(el.currentTime - target) > 0.2) {
            try {
              el.currentTime = target;
            } catch { }
          }
          if (this.wantPlaying && el.paused) void el.play().catch(() => { });
        }
      });
      el.addEventListener("playing", () => {
        if (this.source === "youtube") {
          this.clearStreamFallbackTimer();
          this.ytStreamActive = true;
          this.ytStreamFailed = false;
          this.onStreamStateChange?.(true);
          if (this.ctx?.state === "suspended") void this.ctx.resume().catch(() => { });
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
        if (el.error && el.error.code === 1) return;
        if (this.source === "youtube") {
          this.clearStreamFallbackTimer();
          this.ytStreamActive = this.extSignalActive;
          this.ytStreamFailed = true;
          if (!this.extSignalActive) this.onStreamStateChange?.(false);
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
    this.clearExternalFft();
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
    this.clearExternalFft();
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
    if (!vid) return;

    const cleanUrl = `https://www.youtube.com/watch?v=${vid}`;
    if (this.source === "youtube" && this.currentYtVideoId === vid) {
      this.wantPlaying = true;
      if (!isExtensionEnv() && this.mediaEl && this.mediaEl.paused && this.mediaEl.src) {
        void this.mediaEl.play().catch(() => { });
      }
      return;
    }

    this.clearStreamFallbackTimer();
    this.stopAllSources({ keepMaster: true, keepTabAudio: true });
    this.reconnectMaster();
    this.source = "youtube";
    this.currentYtVideoId = vid;
    this.wantPlaying = true;
    this.ytStreamFailed = false;
    this.lastYtSeconds = 0;
    this.lastYtUpdateMs = 0;
    this.decayToZero(0.15);

    // Silence master speaker output for YouTube so the YouTube embed iframe is always
    // the single audible source while AnalyserNode processes real FFT data.
    this.master.gain.value = 0;
    this.master.gain.setValueAtTime(0, this.ctx.currentTime);

    // Inside Chrome Extension, real FFT arrives directly from yt-audio-tap.js inside the YouTube iframe
    // (or via tabCapture), so never request /api/youtube-stream.
    if (isExtensionEnv() || isStaticHostingEnv()) {
      this.ytStreamFailed = true;
      return;
    }

    const el = this.ensureMediaElement();
    if (!el) return;

    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }

    const apiBase = getApiBaseUrl();
    el.playbackRate = 1.0;
    el.src = `${apiBase}/api/youtube-stream?url=${encodeURIComponent(cleanUrl)}`;
    this.mediaSource?.connect(this.input);
    void el.play().catch(() => { });
    this.streamFallbackTimer = window.setTimeout(() => {
      this.streamFallbackTimer = null;
      if (
        this.source === "youtube" &&
        !this.ytStreamActive &&
        (!this.mediaEl || this.mediaEl.readyState < 2)
      ) {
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
    if (this.source !== "youtube" || !this.mediaEl || isExtensionEnv()) return;
    if (!playing) {
      if (!this.mediaEl.paused) this.mediaEl.pause();
      return;
    }
    if (this.ctx?.state === "suspended") void this.ctx.resume().catch(() => { });
    if (this.ytStreamFailed && this.mediaEl.readyState < 2) return;
    if (
      typeof currentSeconds === "number" &&
      this.mediaEl.readyState >= 1 &&
      Math.abs(this.mediaEl.currentTime - currentSeconds) > 0.22
    ) {
      try {
        this.mediaEl.currentTime = Math.max(0, currentSeconds);
        this.mediaEl.playbackRate = 1.0;
      } catch { }
    }
    if (this.wantPlaying && this.mediaEl.paused && this.mediaEl.src) {
      void this.mediaEl.play().catch(() => { });
    }
  }

  syncYoutubeClock(seconds: number, isPlaying: boolean) {
    this.lastYtSeconds = seconds;
    this.lastYtUpdateMs = performance.now();
    if (this.source !== "youtube" || !this.mediaEl || isExtensionEnv()) return;
    if (!isPlaying || !this.ytIframePlaying) {
      if (!this.mediaEl.paused) this.mediaEl.pause();
      return;
    }
    if (this.ctx?.state === "suspended") void this.ctx.resume().catch(() => { });
    if (this.mediaEl.paused && this.mediaEl.readyState >= 1) {
      void this.mediaEl.play().catch(() => { });
    }
    if (this.mediaEl.readyState >= 2) {
      const drift = this.mediaEl.currentTime - seconds;
      if (Math.abs(drift) > 0.22) {
        try {
          this.mediaEl.currentTime = Math.max(0, seconds);
          this.mediaEl.playbackRate = 1.0;
        } catch { }
      } else if (Math.abs(drift) > 0.025) {
        try {
          this.mediaEl.playbackRate = Math.max(0.92, Math.min(1.08, 1 - drift * 0.65));
        } catch { }
      } else if (this.mediaEl.playbackRate !== 1.0) {
        try {
          this.mediaEl.playbackRate = 1.0;
        } catch { }
      }
    }
  }

  async attachTabCaptureStreamId(streamId: string): Promise<boolean> {
    await this.ensureContext();
    if (!this.ctx || !this.input) return false;
    this.stopTabAudio();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          mandatory: {
            chromeMediaSource: "tab",
            chromeMediaSourceId: streamId,
          },
        } as any,
        video: false,
      });
      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) return false;

      const audioOnlyStream = new MediaStream(audioTracks);
      audioTracks[0]?.addEventListener("ended", () => {
        this.stopTabAudio();
      });
      this.tabStream = audioOnlyStream;
      this.tabSource = this.ctx.createMediaStreamSource(audioOnlyStream);
      this.tabSource.connect(this.input);
      this.tabSource.connect(this.ctx.destination);
      this.onTabAudioChange?.(true);
      return true;
    } catch {
      return false;
    }
  }

  async startTabAudioCapture(): Promise<boolean> {
    await this.ensureContext();
    if (!this.ctx || !this.input) return false;

    this.stopTabAudio();

    if (typeof chrome !== "undefined" && (chrome as any)?.tabCapture?.capture) {
      try {
        const stream = await new Promise<MediaStream | null>((resolve) => {
          (chrome as any).tabCapture.capture(
            { audio: true, video: false },
            (capturedStream: MediaStream | null) => {
              if ((chrome as any).runtime?.lastError || !capturedStream) {
                resolve(null);
              } else {
                resolve(capturedStream);
              }
            }
          );
        });

        if (stream && stream.getAudioTracks().length > 0) {
          const audioTracks = stream.getAudioTracks();
          const audioOnlyStream = new MediaStream(audioTracks);
          audioTracks[0]?.addEventListener("ended", () => {
            this.stopTabAudio();
          });
          this.tabStream = audioOnlyStream;
          this.tabSource = this.ctx.createMediaStreamSource(audioOnlyStream);
          this.tabSource.connect(this.input);
          this.tabSource.connect(this.ctx.destination);
          this.onTabAudioChange?.(true);
          return true;
        }
      } catch { }
    }

    if (typeof chrome !== "undefined" && (chrome as any)?.runtime?.sendMessage) {
      try {
        const res = await new Promise<{ ok?: boolean; streamId?: string } | null>((resolve) => {
          (chrome as any).runtime.sendMessage(
            { type: "AURA_REQUEST_TAB_CAPTURE" },
            (reply: { ok?: boolean; streamId?: string } | undefined) => {
              if ((chrome as any).runtime?.lastError) resolve(null);
              else resolve(reply ?? null);
            }
          );
        });
        if (res?.ok && res.streamId) {
          const attached = await this.attachTabCaptureStreamId(res.streamId);
          if (attached) return true;
        }
      } catch { }
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      throw new Error("Tab audio capture is not supported in this browser.");
    }

    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
      // @ts-expect-error Chromium hint to preselect current tab
      preferCurrentTab: true,
      selfBrowserSurface: "include",
      systemAudio: "include",
    });

    const audioTracks = stream.getAudioTracks();
    stream.getVideoTracks().forEach((vt) => vt.stop());

    if (audioTracks.length === 0) {
      stream.getTracks().forEach((t) => t.stop());
      throw new Error(
        "No audio track was shared. Enable tab audio sharing in the browser prompt and try again."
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
    } catch { }
    this.tabStream?.getTracks().forEach((t) => t.stop());
    this.tabStream = null;
    this.tabSource = null;
    this.onTabAudioChange?.(false);
  }

  async startDemo() {
    await this.ensureContext();
    this.clearExternalFft();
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
      if (this.ctx?.state === "suspended") void this.ctx.resume();
      void this.mediaEl?.play().catch(() => { });
    } else if (this.source === "youtube") {
      if (this.ctx?.state === "suspended") void this.ctx.resume();
      if (!isExtensionEnv() && this.ytIframePlaying && this.mediaEl && this.mediaEl.readyState >= 2) {
        void this.mediaEl.play().catch(() => { });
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
    this.clearExternalFft();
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

    if (this.source === "idle") {
      this.fillIdle(clock);
      return;
    }

    if (this.source === "demo" && isPlaying) {
      this.tickDemo();
    }

    // YouTube source: strictly drive visuals from 100% REAL hardware FFT audio
    // (tabCapture, in-frame yt-audio-tap.js on YouTube's <video>, or direct stream) — NEVER fake random beats!
    if (this.source === "youtube") {
      if (!isPlaying || volume <= 0.001) {
        this.decayToZero(dt);
        return;
      }

      // Priority 1: Local AnalyserNode from chrome.tabCapture / getDisplayMedia / local backend stream
      if (this.analyser) {
        this.analyser.getByteFrequencyData(this.freqBytes);
        this.analyser.getByteTimeDomainData(this.timeBytes);
        let rawSum = 0;
        for (let k = 0; k < 64 && k < this.freqBytes.length; k++) rawSum += this.freqBytes[k];
        if (rawSum >= 8) {
          this.processRealFft(
            this.freqBytes,
            this.timeBytes,
            this.logIndex0,
            this.logIndex1,
            dt,
            sensitivity
          );
          return;
        }
      }

      // Priority 2: Bit-exact real FFT streamed from YouTube's <video> via MV3 content script (yt-audio-tap.js)
      const extFresh = performance.now() - this.lastExtFftMs < 350;
      if (extFresh && this.extPlaying && this.extFreqBytes) {
        this.processRealFft(
          this.extFreqBytes,
          this.extTimeBytes,
          this.extLogIndex0,
          this.extLogIndex1,
          dt,
          sensitivity
        );
        return;
      }

      // No live audio signal yet: stay calm and zeroed rather than inventing fake beats
      this.decayToZero(dt);
      return;
    }

    if (!this.analyser) {
      this.decayToZero(dt);
      return;
    }

    this.analyser.getByteFrequencyData(this.freqBytes);
    this.analyser.getByteTimeDomainData(this.timeBytes);
    this.processRealFft(
      this.freqBytes,
      this.timeBytes,
      this.logIndex0,
      this.logIndex1,
      dt,
      sensitivity
    );
  }

  private processRealFft(
    freq: Uint8Array,
    time: Uint8Array | null,
    idx0: Float32Array,
    idx1: Float32Array,
    dt: number,
    sensitivity: number
  ) {
    const n = freq.length;
    if (n === 0) {
      this.decayToZero(dt);
      return;
    }

    let bass = 0;
    let mids = 0;
    let treble = 0;
    let energy = 0;

    const attackSmooth = 1 - Math.exp(-dt * 44.0);
    const releaseSmooth = 1 - Math.exp(-dt * 15.0);
    const metaSmooth = 1 - Math.exp(-dt * 18.0);
    const peakFall = Math.exp(-dt * 2.0);

    for (let i = 0; i < BAND_COUNT; i++) {
      const f0 = idx0[i];
      const f1 = idx1[i];
      let avg = 0;
      if (f1 - f0 < 1.5) {
        const idx = Math.min(n - 1, Math.max(0, Math.floor(f0)));
        const nextIdx = Math.min(n - 1, idx + 1);
        const frac = f0 - idx;
        avg = freq[idx] * (1 - frac) + freq[nextIdx] * frac;
      } else {
        const i0 = Math.max(0, Math.floor(f0));
        const i1 = Math.min(n, Math.max(i0 + 1, Math.ceil(f1)));
        let sum = 0;
        let count = 0;
        for (let j = i0; j < i1; j++) {
          sum += freq[j];
          count++;
        }
        avg = sum / Math.max(1, count);
      }

      const norm = Math.max(0, Math.min(1, avg / 255));
      const flux = Math.max(0, norm - this.prevRawBands[i]);
      this.prevRawBands[i] = norm * 0.65 + this.prevRawBands[i] * 0.35;

      const curved = Math.pow(norm, 1.24);
      // Pink-noise psychoacoustic tilt so cymbals/vocals balance naturally with bass
      const tilt = i < 10 ? 1.08 : 1.0 + 0.42 * (i / BAND_COUNT);
      const shaped = Math.min(1, (curved * 0.92 + flux * 1.45) * sensitivity * tilt);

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

    const waveSmooth = 1 - Math.exp(-dt * 24);
    if (time && time.length > 0) {
      const step = Math.max(1, Math.floor(time.length / WAVE_COUNT));
      for (let i = 0; i < WAVE_COUNT; i++) {
        const idx = Math.min(time.length - 1, i * step);
        const centered = (time[idx] - 128) / 128;
        const amplified = Math.tanh(centered * 2.4 * sensitivity) * 0.5 + 0.5;
        this.waveform[i] += (amplified - this.waveform[i]) * waveSmooth;
      }
    } else {
      for (let i = 0; i < WAVE_COUNT; i++) {
        this.waveform[i] += (0.5 - this.waveform[i]) * waveSmooth;
      }
    }
  }

  destroy() {
    this.clearExternalFft();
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
        0.11 +
        0.09 * Math.sin(clock * 0.45 + u * Math.PI * 4) +
        0.05 * Math.sin(clock * 0.85 + u * Math.PI * 10) +
        0.04 * Math.sin(clock * 0.2 + u * 4.8);
      const next = Math.max(0.02, v) * 0.45;
      this.bands[i] += (next - this.bands[i]) * 0.06;
      if (this.bands[i] > this.peaks[i]) this.peaks[i] = this.bands[i];
      else this.peaks[i] *= 0.985;
    }
    this.bass = 0.12 + 0.04 * Math.sin(clock * 0.7);
    this.mids = 0.1 + 0.03 * Math.sin(clock * 0.45 + 1);
    this.treble = 0.07 + 0.03 * Math.sin(clock * 1.1);
    this.rms = 0.1 + 0.03 * Math.sin(clock * 0.35);
    for (let i = 0; i < WAVE_COUNT; i++) {
      const u = i / WAVE_COUNT;
      this.waveform[i] =
        0.5 +
        0.07 * Math.sin(clock * 1.1 + u * Math.PI * 5) +
        0.03 * Math.sin(clock * 2.0 + u * Math.PI * 14);
    }
  }

  private decayToZero(dt: number) {
    const fall = Math.exp(-dt * 12.0);
    for (let i = 0; i < BAND_COUNT; i++) {
      this.bands[i] *= fall;
      this.peaks[i] *= fall;
    }
    this.bass *= fall;
    this.mids *= fall;
    this.treble *= fall;
    this.rms *= fall;
    const waveFall = 1 - Math.exp(-dt * 15.0);
    for (let i = 0; i < WAVE_COUNT; i++) {
      this.waveform[i] += (0.5 - this.waveform[i]) * waveFall;
    }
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
    } catch { }
    try {
      this.micSource?.disconnect();
    } catch { }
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
      } catch { }
    }
    this.demoVoices = [];
    if (!keepMaster) {
      try {
        this.master?.disconnect();
      } catch { }
    } else {
      this.reconnectMaster();
    }
  }

  private reconnectMaster() {
    if (!this.analyser || !this.master || !this.ctx) return;
    try {
      this.master.disconnect();
    } catch { }
    this.analyser.connect(this.master);
    this.master.connect(this.ctx.destination);
  }

  private buildLogMapInto(
    sampleRate: number,
    bins: number,
    out0: Float32Array,
    out1: Float32Array
  ) {
    const nyquist = Math.max(1000, sampleRate / 2);
    for (let i = 0; i < BAND_COUNT; i++) {
      const t0 = i / BAND_COUNT;
      const t1 = (i + 1) / BAND_COUNT;
      const f0 = MIN_HZ * Math.pow(MAX_HZ / MIN_HZ, t0);
      const f1 = MIN_HZ * Math.pow(MAX_HZ / MIN_HZ, t1);
      out0[i] = Math.max(1, (f0 / nyquist) * bins);
      out1[i] = Math.min(bins, (f1 / nyquist) * bins);
    }
  }

  private bindVisibility() {
    const resume = () => {
      if (this.ctx && this.ctx.state === "suspended" && this.source !== "idle") {
        void this.ctx.resume().catch(() => { });
      }
      if (
        !isExtensionEnv() &&
        this.source === "youtube" &&
        this.wantPlaying &&
        this.mediaEl &&
        this.mediaEl.paused &&
        this.mediaEl.src &&
        !this.ytStreamFailed
      ) {
        void this.mediaEl.play().catch(() => { });
      }
    };
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("focus", resume);
    window.addEventListener("pointerdown", resume, { capture: true, passive: true });
    window.addEventListener("click", resume, { capture: true, passive: true });
    window.addEventListener("keydown", resume, { capture: true, passive: true });
  }
}
