// AURA Audio Studio — Real Hardware Audio FFT Tap for YouTube Embed Iframes
(() => {
  if (window === window.top) return;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("aura_ext") !== "1") return;
  } catch {
    return;
  }

  const FFT_SIZE = 2048;
  const WAVE_OUT = 256;

  let ctx = null;
  let analyser = null;
  let silentSink = null;
  let freqBytes = null;
  let timeBytes = null;
  let activeVideo = null;
  let tapMode = "none"; // "captureStream" | "elementSource"
  let streamSource = null;
  let captureStreamRef = null;
  let zeroFramesWhilePlaying = 0;
  let rafId = 0;

  const elementSourceMap = new WeakMap();

  function ensureAudioContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx({ latencyHint: "interactive" });
      analyser = ctx.createAnalyser();
      analyser.fftSize = FFT_SIZE;
      analyser.smoothingTimeConstant = 0.46;
      analyser.minDecibels = -82;
      analyser.maxDecibels = -14;
      silentSink = ctx.createGain();
      silentSink.gain.value = 0;
      silentSink.connect(ctx.destination);
      freqBytes = new Uint8Array(analyser.frequencyBinCount);
      timeBytes = new Uint8Array(analyser.fftSize);
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function disconnectStreamSource() {
    try {
      if (streamSource) streamSource.disconnect();
    } catch {}
    streamSource = null;
    captureStreamRef = null;
  }

  function routeAnalyserForCaptureStream() {
    if (!analyser || !silentSink) return;
    try {
      analyser.disconnect();
    } catch {}
    // Pull the MediaStreamAudioSourceNode graph in Chromium without doubling audio output
    analyser.connect(silentSink);
  }

  function attachCaptureStream(video) {
    const audioCtx = ensureAudioContext();
    if (!audioCtx || !analyser) return false;

    const getStream = video.captureStream || video.mozCaptureStream;
    if (typeof getStream !== "function") return false;

    try {
      const stream = getStream.call(video);
      if (!stream) return false;
      captureStreamRef = stream;

      const connectTracks = () => {
        const audioTracks = stream.getAudioTracks().filter((t) => t.readyState !== "ended");
        if (audioTracks.length === 0) return false;
        try {
          if (streamSource) streamSource.disconnect();
        } catch {}
        const audioOnly = new MediaStream(audioTracks);
        streamSource = audioCtx.createMediaStreamSource(audioOnly);
        streamSource.connect(analyser);
        routeAnalyserForCaptureStream();
        tapMode = "captureStream";
        zeroFramesWhilePlaying = 0;
        return true;
      };

      stream.addEventListener("addtrack", (ev) => {
        if (ev.track && ev.track.kind === "audio" && tapMode !== "elementSource") {
          connectTracks();
        }
      });

      return connectTracks();
    } catch {
      return false;
    }
  }

  function attachElementSource(video) {
    const audioCtx = ensureAudioContext();
    if (!audioCtx || !analyser) return false;
    // Only take over routing when AudioContext is running so playback is never muted
    if (audioCtx.state !== "running") return false;

    try {
      disconnectStreamSource();
      let src = elementSourceMap.get(video);
      if (!src) {
        src = audioCtx.createMediaElementSource(video);
        elementSourceMap.set(video, src);
      }
      try {
        src.disconnect();
      } catch {}
      try {
        analyser.disconnect();
      } catch {}
      src.connect(analyser);
      analyser.connect(audioCtx.destination);
      tapMode = "elementSource";
      zeroFramesWhilePlaying = 0;
      return true;
    } catch {
      return false;
    }
  }

  function bindVideo(video) {
    if (!video || video === activeVideo) return;
    activeVideo = video;
    tapMode = "none";
    zeroFramesWhilePlaying = 0;
    disconnectStreamSource();

    const tryAttach = () => {
      ensureAudioContext();
      if (tapMode === "elementSource") {
        // Re-ensure destination connection if needed
        return;
      }
      attachCaptureStream(video);
    };

    video.addEventListener("play", tryAttach);
    video.addEventListener("playing", tryAttach);
    video.addEventListener("loadeddata", tryAttach);
    video.addEventListener("canplay", tryAttach);

    if (video.readyState >= 2) {
      tryAttach();
    }
  }

  function findVideo() {
    const v = document.querySelector("video.html5-main-video") || document.querySelector("video");
    if (v && v !== activeVideo) {
      bindVideo(v);
    }
  }

  // Resume AudioContext on any gesture inside iframe or message from AURA parent tab
  const unlock = () => {
    ensureAudioContext();
    if (activeVideo && tapMode === "none") {
      attachCaptureStream(activeVideo);
    }
  };
  window.addEventListener("pointerdown", unlock, { capture: true, passive: true });
  window.addEventListener("keydown", unlock, { capture: true, passive: true });
  window.addEventListener("message", (event) => {
    try {
      const msg = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
      if (msg && msg.type === "AURA_UNLOCK_AUDIO") {
        unlock();
      }
    } catch {}
  });

  function sendFrame() {
    rafId = requestAnimationFrame(sendFrame);

    if (!activeVideo || !document.contains(activeVideo)) {
      findVideo();
    }
    const video = activeVideo;
    if (!video) return;

    const isPlaying = !video.paused && !video.ended && video.readyState >= 2;
    if (!isPlaying) {
      zeroFramesWhilePlaying = 0;
      window.parent.postMessage(
        { type: "AURA_YT_FFT", playing: false, tapMode },
        "*"
      );
      return;
    }

    ensureAudioContext();
    if (!ctx || !analyser || !freqBytes || !timeBytes) return;

    if (tapMode === "none") {
      attachCaptureStream(video);
    } else if (tapMode === "captureStream" && captureStreamRef) {
      const liveAudio = captureStreamRef.getAudioTracks().some((t) => t.readyState === "live");
      if (!liveAudio) {
        attachCaptureStream(video);
      }
    }

    analyser.getByteFrequencyData(freqBytes);
    analyser.getByteTimeDomainData(timeBytes);

    let sum = 0;
    for (let i = 0; i < 128 && i < freqBytes.length; i++) {
      sum += freqBytes[i];
    }

    // If captureStream returned silence for ~25 frames (~0.4s) while video is actively playing & unmuted,
    // upgrade seamlessly to MediaElementAudioSourceNode (guaranteed bit-exact PCM on MSE blob streams).
    if (sum < 4 && !video.muted && video.volume > 0.01) {
      zeroFramesWhilePlaying++;
      if (zeroFramesWhilePlaying === 25 && tapMode !== "elementSource") {
        attachElementSource(video);
      } else if (zeroFramesWhilePlaying === 60 && tapMode === "captureStream") {
        attachCaptureStream(video);
      }
    } else {
      zeroFramesWhilePlaying = 0;
    }

    const freqCopy = new Uint8Array(freqBytes.length);
    freqCopy.set(freqBytes);

    const waveCopy = new Uint8Array(WAVE_OUT);
    const step = Math.max(1, Math.floor(timeBytes.length / WAVE_OUT));
    for (let i = 0; i < WAVE_OUT; i++) {
      waveCopy[i] = timeBytes[i * step];
    }

    window.parent.postMessage(
      {
        type: "AURA_YT_FFT",
        playing: true,
        tapMode,
        ctxState: ctx.state,
        sampleRate: ctx.sampleRate || 48000,
        freq: freqCopy,
        time: waveCopy,
      },
      "*",
      [freqCopy.buffer, waveCopy.buffer]
    );
  }

  findVideo();
  const observer = new MutationObserver(findVideo);
  if (document.documentElement) {
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }
  rafId = requestAnimationFrame(sendFrame);

  window.addEventListener("unload", () => {
    cancelAnimationFrame(rafId);
    observer.disconnect();
    disconnectStreamSource();
  });
})();
