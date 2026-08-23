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

  private freqBytes: Uint8Array<ArrayBuffer> = new Uint8Array(0);
  private timeBytes: Uint8Array<ArrayBuffer> = new Uint8Array(0);
  private logIndex0 = new Float32Array(BAND_COUNT);
  private logIndex1 = new Float32Array(BAND_COUNT);
  private input: GainNode | null = null;
  private master: GainNode | null = null;
  private mediaEl: HTMLMediaElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private demoVoices: DemoVoice[] = [];
  private nextKick = 0;
  private objectUrl: string | null = null;
  private onMeta: ((duration: number) => void) | null = null;
  private onTime: ((current: number, duration: number) => void) | null = null;
  private onEnded: (() => void) | null = null;

  get bandCount() {
    return BAND_COUNT;
  }

  get audioElement() {
    return this.mediaEl;
  }
  
  get videoElement() {
    return this.mediaEl;
  }

  setHandlers(handlers: {
    onMeta?: (duration: number) => void;
    onTime?: (current: number, duration: number) => void;
    onEnded?: () => void;
  }) {
    this.onMeta = handlers.onMeta ?? null;
    this.onTime = handlers.onTime ?? null;
    this.onEnded = handlers.onEnded ?? null;
  }

  async ensureContext() {
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.ctx = new Ctx({ latencyHint: "interactive" });
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = FFT_SIZE;
      this.analyser.smoothingTimeConstant = 0.70;
      this.analyser.minDecibels = -85;
      this.analyser.maxDecibels = -10;
      this.freqBytes = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
      this.timeBytes = new Uint8Array(new ArrayBuffer(this.analyser.fftSize));
      this.input = this.ctx.createGain();
      this.input.gain.value = 1;
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.72;
      this.input.connect(this.analyser);
      this.analyser.connect(this.master);
      this.buildLogMap();
      this.bindVisibility();
    }
    if (this.ctx.state === "suspended") {
      await this.ctx.resume();
    }
    return this.ctx;
  }

  setVolume(value: number) {
    if (!this.master || !this.ctx) return;
    const gain = value * value;
    this.master.gain.setTargetAtTime(gain, this.ctx.currentTime, 0.03);
  }

  async startMic() {
    await this.ensureContext();
    this.stopAllSources({ keepMaster: true });
    if (!this.ctx || !this.input) throw new Error("Audio is not available.");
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
      throw new Error("Audio is not available.");
    }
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

  async loadYoutube(ytUrl: string) {
    await this.ensureContext();
    this.stopAllSources({ keepMaster: true });
    if (!this.ctx || !this.input || !this.master) {
      throw new Error("Audio is not available.");
    }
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
    filter.Q.value = 0.9;
    filter.frequency.value = 520;
    const padGain = this.ctx.createGain();
    padGain.gain.value = 0.16;
    const lfo = this.ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 0.12;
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
    this.demoVoices.push(
      { stop: (when) => pad.stop(when) },
      { stop: (when) => pad2.stop(when) },
      { stop: (when) => lfo.stop(when) },
    );
    this.nextKick = this.ctx.currentTime + 0.05;
    this.source = "demo";
  }

  play() {
    if (this.source === "file" || this.source === "youtube") {
      void this.mediaEl?.play();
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
    if (Number.isFinite(this.mediaEl.duration)) {
      this.mediaEl.currentTime = Math.max(0, Math.min(this.mediaEl.duration * ratio, this.mediaEl.duration));
    }
  }

  stopToIdle() {
    this.stopAllSources({ keepMaster: false });
    this.source = "idle";
    this.bass = 0;
    this.rms = 0;
  }

  sample(dt: number, sensitivity: number, clock: number) {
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

    const smooth = 1 - Math.exp(-dt * 8.0); // Fast attack for instant spike
    const peakFall = Math.exp(-dt * 2.0); // Moderate peak decay

    for (let i = 0; i < BAND_COUNT; i++) {
      const i0 = this.logIndex0[i] | 0;
      const i1 = Math.max(i0 + 1, this.logIndex1[i] | 0);
      let sum = 0;
      let count = 0;
      for (let j = i0; j < i1 && j < n; j++) {
        sum += this.freqBytes[j];
        count++;
      }
      const raw = Math.min(1, ((sum / Math.max(1, count)) / 255) * sensitivity);
      // Bass bands get a moderate boost (not so aggressive to fill the canvas)
      const bassBoost = i < 12 ? 1.3 : i < 30 ? 1.1 : 1.0;
      const shaped = Math.min(1, Math.pow(raw, 0.72) * 1.2 * bassBoost);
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
    this.treble += (treble / Math.max(1, BAND_COUNT - 48) - this.treble) * smooth;
    this.rms += (energy / BAND_COUNT - this.rms) * smooth;

    const step = Math.max(1, Math.floor(this.timeBytes.length / WAVE_COUNT));
    const waveSmooth = 1 - Math.exp(-dt * 22);
    for (let i = 0; i < WAVE_COUNT; i++) {
      const centered = (this.timeBytes[i * step] - 128) / 128;
      const amplified = Math.tanh(centered * 2.4) * 0.5 + 0.5;
      this.waveform[i] += (amplified - this.waveform[i]) * waveSmooth;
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
        0.18 +
        0.16 * Math.sin(clock * 0.55 + u * Math.PI * 4) +
        0.1 * Math.sin(clock * 1.05 + u * Math.PI * 11) +
        0.07 * Math.sin(clock * 0.22 + u * 5.2);
      const next = Math.max(0.04, v) * 0.55;
      this.bands[i] += (next - this.bands[i]) * 0.08;
      if (this.bands[i] > this.peaks[i]) this.peaks[i] = this.bands[i];
      else this.peaks[i] *= 0.985;
    }
    this.bass = 0.22 + 0.08 * Math.sin(clock * 0.8);
    this.mids = 0.18 + 0.06 * Math.sin(clock * 0.5 + 1);
    this.treble = 0.12 + 0.05 * Math.sin(clock * 1.3);
    this.rms = 0.16 + 0.04 * Math.sin(clock * 0.4);
    for (let i = 0; i < WAVE_COUNT; i++) {
      const u = i / WAVE_COUNT;
      this.waveform[i] =
        0.5 +
        0.12 * Math.sin(clock * 1.4 + u * Math.PI * 6) +
        0.05 * Math.sin(clock * 2.6 + u * Math.PI * 18);
    }
  }

  private decayPeaks(dt: number) {
    const peakFall = Math.exp(-dt * 0.8);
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
    osc.frequency.setValueAtTime(118, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.16);
    gain.gain.setValueAtTime(0.9, time);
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
      this.ctx.sampleRate,
    );
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 7000;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.12, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.07);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.input);
    src.start(time);
    src.stop(time + 0.08);
  }

  private stopAllSources({ keepMaster }: { keepMaster: boolean }) {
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
