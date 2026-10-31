import type { VizSource } from "./types";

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

  async ensureContext() {
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctx({ latencyHint: "interactive" });
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = FFT_SIZE;
      this.analyser.smoothingTimeConstant = 0.72;
      this.analyser.minDecibels = -85;
      this.analyser.maxDecibels = -10;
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
      try {
        await this.ctx.resume();
      } catch {
        // Ignore if called outside user gesture
      }
    }
    return this.ctx;
  }

  private ensureMediaElement() {
    if (!this.ctx) return null;
    if (!this.mediaEl) {
      const el = document.createElement("video");
      el.preload = "auto";
      el.playsInline = true;
      el.crossOrigin = "anonymous";
      el.addEventListener("loadedmetadata", () => {
        if (el.duration && Number.isFinite(el.duration)) {
          this.onMeta?.(el.duration);
        }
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
        if (el.currentTime > 0) {
          this.onTime?.(el.currentTime, el.duration || 0);
        }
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

  async loadYoutube(ytUrl: string) {
    await this.ensureContext();
    this.stopAllSources({ keepMaster: true, keepTabAudio: true });
    if (!this.ctx || !this.input || !this.master) {
      throw new Error("Audio is not available.");
    }
    this.reconnectMaster();

    let hash = 0;
    for (let i = 0; i < ytUrl.length; i++) {
      hash = (hash * 31 + ytUrl.charCodeAt(i)) | 0;
    }
    this.ytTrackHash = Math.abs(hash) || 128;
    this.ytBpm = 112 + (this.ytTrackHash % 25);
    this.ytStreamActive = false;

    const isLocalhost =
      typeof window !== "undefined" &&
      (window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1");

    if (!isLocalhost) {
      this.ytStreamFailed = true;
      this.source = "youtube";
      this.onStreamStateChange?.(false);
      return;
    }

    // Do NOT fire onStreamStateChange(false) while stream is loading,
    // otherwise the YouTube IFrame will start playing for 2s and then get restarted!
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
    if (this.source === "file" || this.source === "youtube") {
      if (this.ctx?.state === "suspended") {
        void this.ctx.resume();
      }
      void this.mediaEl?.play().catch(() => {
        // Ignore if stream hasn't loaded yet or falls back to iframe
      });
    } else if (this.source === "demo" && this.ctx?.state === "suspended") {
      void this.ctx.resume();
    }
  }

  pause() {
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

    if (this.source === "youtube" && rawSignalSum < 16) {
      // While the direct audio stream is buffering during the first 1-2s, stay smoothly in idle
      // instead of firing the procedural visualizer prematurely!
      if (!this.ytStreamFailed || !isPlaying || volume <= 0.001) {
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

    const smooth = 1 - Math.exp(-dt * 12.0);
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
      const raw = Math.min(1, (sum / Math.max(1, count) / 255) * sensitivity);
      const bassBoost = i < 12 ? 1.28 : i < 32 ? 1.12 : 1.0;
      const shaped = Math.min(1, Math.pow(raw, 0.74) * 1.18 * bassBoost);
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
    this.treble += (treble / Math.max(1, BAND_COUNT - 52) - this.treble) * smooth;
    this.rms += (energy / BAND_COUNT - this.rms) * smooth;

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
    const phraseIntensity = 0.76 + 0.24 * Math.sin(t * 0.35 + (this.ytTrackHash % 7));

    // Tight, musical kick & syncopated ghost kick
    const kickEnv = Math.pow(Math.max(0, 1 - beatFrac * 3.6), 2.6);
    const ghostKick =
      barBeat === 2 && beatFrac > 0.5
        ? Math.pow(Math.max(0, 1 - (beatFrac - 0.5) * 4.5), 2.4) * 0.6
        : 0;
    const kick = Math.max(kickEnv, ghostKick) * phraseIntensity * 1.35;

    // Backbeat snare on beats 2 and 4
    const isBackbeat = barBeat === 1 || barBeat === 3;
    const snareEnv = isBackbeat ? Math.pow(Math.max(0, 1 - beatFrac * 4.4), 2.2) * 1.25 : 0;

    // Smooth eighth/sixteenth hi-hat groove
    const eighthFrac = (beatPos * 2) % 1;
    const hatEnv =
      Math.pow(Math.max(0, 1 - eighthFrac * 3.2), 2.2) *
      (0.4 + 0.35 * Math.sin(beatPos * Math.PI));

    // Three expressive vocal/melody formants that glide smoothly across the spectrum
    const formant1 = 0.22 + 0.1 * Math.sin(t * 1.35 + 0.5);
    const formant2 = 0.46 + 0.13 * Math.cos(t * 1.05 + 1.8);
    const formant3 = 0.72 + 0.1 * Math.sin(t * 1.65 + 3.1);

    const attackSmooth = 1 - Math.exp(-dt * 45.0);
    const releaseSmooth = 1 - Math.exp(-dt * 12.0);
    const peakFall = Math.exp(-dt * 1.4);

    let bassSum = 0;
    let midsSum = 0;
    let trebleSum = 0;
    let energySum = 0;

    for (let i = 0; i < BAND_COUNT; i++) {
      const u = i / BAND_COUNT;

      // 1. Sub-bass & Kick (0.00 - 0.18)
      const subShape = Math.exp(-Math.pow(u / 0.11, 1.8));
      const bassGroove = 0.5 + 0.5 * Math.sin(t * bps * Math.PI - u * 6.0);
      const bassLine = subShape * (0.18 + kick * 0.88 + bassGroove * 0.18);

      // 2. Warm Mids & Vocal/Synth Formants (0.15 - 0.78)
      const d1 = (u - formant1) / 0.085;
      const d2 = (u - formant2) / 0.095;
      const d3 = (u - formant3) / 0.085;
      const f1 = Math.exp(-d1 * d1) * (0.42 + 0.26 * Math.sin(t * 3.2 + i * 0.18));
      const f2 = Math.exp(-d2 * d2) * (0.38 + 0.24 * Math.cos(t * 4.1 - i * 0.15));
      const f3 = Math.exp(-d3 * d3) * (0.3 + 0.2 * Math.sin(t * 2.7 + i * 0.22));
      const harmonic = (f1 + f2 + f3) * phraseIntensity;

      // 3. Snare body punch around upper-mids
      const snareBand = Math.exp(-Math.pow((u - 0.38) / 0.15, 2)) * snareEnv * 0.68;

      // 4. Crisp High-Frequency Air & Shimmer (smooth wave modulation, zero static jitter)
      const highEnv = Math.pow(Math.max(0, (u - 0.45) / 0.55), 1.3) * (1 - u * 0.35);
      const shimmer =
        0.55 +
        0.45 * Math.sin(t * 6.5 + i * 0.45) * Math.cos(t * 4.2 - i * 0.3);
      const highs = highEnv * (hatEnv * 0.58 + snareEnv * 0.32 + 0.14) * shimmer;

      // Gentle valley contour between bars so adjacent bands have organic articulation
      const articulation = 0.9 + 0.1 * Math.sin(i * 0.55 + t * 2.4);

      const combined =
        (bassLine + harmonic + snareBand + highs) *
        articulation *
        (0.92 * Math.max(0.65, sensitivity));
      const target = Math.min(0.98, Math.max(0.03, combined));

      const rate = target > this.bands[i] ? attackSmooth : releaseSmooth;
      this.bands[i] += (target - this.bands[i]) * rate;
      if (this.bands[i] > this.peaks[i]) this.peaks[i] = this.bands[i];
      else this.peaks[i] *= peakFall;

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
      const env = Math.sin(u * Math.PI);
      const lowWave = Math.sin(u * Math.PI * 4 - t * 8.5) * this.bass * 0.48;
      const midWave = Math.sin(u * Math.PI * 10 + t * 13.0) * this.mids * 0.32;
      const highWave =
        Math.sin(u * Math.PI * 24 - t * 21.0) * (this.treble * 0.2 + snareEnv * 0.15);
      const sampleVal = 0.5 + (lowWave + midWave + highWave) * env * Math.min(1.4, sensitivity);
      this.waveform[i] += (Math.max(0.04, Math.min(0.96, sampleVal)) - this.waveform[i]) * waveSmooth;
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
      this.logIndex0[i] = Math.max(0, Math.floor((f0 / nyquist) * bins));
      this.logIndex1[i] = Math.min(bins, Math.floor((f1 / nyquist) * bins));
    }
  }

  private bindVisibility() {
    const resume = () => {
      if (this.ctx && this.ctx.state === "suspended" && this.source !== "idle") {
        void this.ctx.resume();
      }
    };
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("focus", resume);
  }
}
