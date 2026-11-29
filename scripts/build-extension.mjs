import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { execSync } from "node:child_process";

const rootDir = process.cwd();
const extDir = path.join(rootDir, "extension");
const iconsDir = path.join(extDir, "icons");

console.log("=== Building AURA Audio Studio Chrome Extension (Manifest V3) ===");

// 1. Run dedicated Vite SPA build directly into extension/
console.log("1/6 Building standalone client bundle via Vite...");
execSync("npx vite build --config vite.extension.config.ts", {
  cwd: rootDir,
  stdio: "inherit",
});

// 2. Generate crisp Ribbon-themed PNG icons in pure Node.js (zero Python/OS dependencies)
console.log("2/6 Generating extension PNG icons...");
fs.mkdirSync(iconsDir, { recursive: true });
for (const sz of [16, 32, 48, 128]) {
  const pngBuf = renderStudioIconPng(sz);
  fs.writeFileSync(path.join(iconsDir, `icon${sz}.png`), pngBuf);
}

// 3. Copy favicon.svg
if (fs.existsSync(path.join(rootDir, "public", "favicon.svg"))) {
  fs.copyFileSync(
    path.join(rootDir, "public", "favicon.svg"),
    path.join(extDir, "favicon.svg")
  );
}

// 4. Write declarativeNetRequest ruleset (sets valid HTTPS embedder Referer on YouTube embed sub_frames only)
console.log("3/6 Writing declarativeNetRequest rules.json...");
const dnrRules = [
  {
    id: 1,
    priority: 1,
    action: {
      type: "modifyHeaders",
      requestHeaders: [
        {
          header: "Referer",
          operation: "set",
          value: "https://visualizer-of.web.app/",
        },
      ],
    },
    condition: {
      urlFilter: "||youtube.com/embed/",
      resourceTypes: ["sub_frame"],
    },
  },
  {
    id: 2,
    priority: 1,
    action: {
      type: "modifyHeaders",
      requestHeaders: [
        {
          header: "Referer",
          operation: "set",
          value: "https://visualizer-of.web.app/",
        },
      ],
    },
    condition: {
      urlFilter: "||youtube-nocookie.com/embed/",
      resourceTypes: ["sub_frame"],
    },
  },
  {
    id: 3,
    priority: 1,
    action: {
      type: "modifyHeaders",
      requestHeaders: [
        {
          header: "Origin",
          operation: "set",
          value: "https://www.youtube.com",
        },
        {
          header: "Referer",
          operation: "set",
          value: "https://www.youtube.com/",
        },
      ],
    },
    condition: {
      urlFilter: "||youtube.com/youtubei/v1/browse",
      excludedInitiatorDomains: ["youtube.com", "www.youtube.com", "music.youtube.com"],
      resourceTypes: ["xmlhttprequest", "other"],
    },
  },
];

fs.writeFileSync(
  path.join(extDir, "rules.json"),
  JSON.stringify(dnrRules, null, 2)
);

// 5. Write Manifest V3 manifest.json
console.log("4/6 Writing manifest.json (Manifest V3)...");
const manifest = {
  manifest_version: 3,
  name: "AURA Audio Studio",
  version: "2.0.0",
  description:
    "Nocturnal audio visualizer studio for YouTube single tracks, playlists, local media files, and real-time FFT spectrum scopes.",
  action: {
    default_title: "Open AURA Audio Studio",
    default_icon: {
      "16": "icons/icon16.png",
      "32": "icons/icon32.png",
      "48": "icons/icon48.png",
      "128": "icons/icon128.png",
    },
  },
  background: {
    service_worker: "background.js",
  },
  permissions: [
    "tabs",
    "tabCapture",
    "declarativeNetRequest",
    "declarativeNetRequestWithHostAccess",
    "storage",
  ],
  host_permissions: [
    "*://*.youtube.com/*",
    "*://*.youtube-nocookie.com/*",
    "*://*.googlevideo.com/*",
    "*://*.ytimg.com/*",
    "https://noembed.com/*",
  ],
  declarative_net_request: {
    rule_resources: [
      {
        id: "youtube_embed_headers",
        enabled: true,
        path: "rules.json",
      },
    ],
  },
  content_security_policy: {
    extension_pages:
      "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'; frame-src https://www.youtube.com https://www.youtube-nocookie.com;",
  },
  content_scripts: [
    {
      matches: [
        "https://www.youtube.com/embed/*",
        "https://www.youtube-nocookie.com/embed/*",
      ],
      js: ["yt-audio-tap.js"],
      all_frames: true,
      run_at: "document_idle",
    },
  ],
  icons: {
    "16": "icons/icon16.png",
    "32": "icons/icon32.png",
    "48": "icons/icon48.png",
    "128": "icons/icon128.png",
  },
};

fs.writeFileSync(
  path.join(extDir, "manifest.json"),
  JSON.stringify(manifest, null, 2)
);

// 6. Write background.js service worker
console.log("5/6 Writing background.js service worker...");
const backgroundJs = `// AURA Audio Studio MV3 Service Worker
const STUDIO_URL = chrome.runtime.getURL("index.html");

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "install") {
    chrome.tabs.create({ url: STUDIO_URL });
  }
});

chrome.action.onClicked.addListener(async (activeTab) => {
  // If user clicked the extension toolbar icon while already on an AURA Studio tab,
  // grant zero-prompt hardware tab audio capture directly to that tab!
  if (activeTab?.id && activeTab.url && activeTab.url.startsWith(STUDIO_URL)) {
    try {
      if (chrome.tabCapture && typeof chrome.tabCapture.getMediaStreamId === "function") {
        chrome.tabCapture.getMediaStreamId({ targetTabId: activeTab.id }, (streamId) => {
          if (!chrome.runtime.lastError && streamId) {
            chrome.tabs.sendMessage(activeTab.id, {
              type: "AURA_TAB_CAPTURE_STREAM_ID",
              streamId,
            }).catch(() => {});
          }
        });
      }
    } catch {}
    return;
  }

  // Otherwise focus an existing AURA tab if open, or open a new one
  try {
    const tabs = await chrome.tabs.query({ url: STUDIO_URL + "*" });
    if (tabs.length > 0 && tabs[0].id) {
      await chrome.tabs.update(tabs[0].id, { active: true });
      if (typeof tabs[0].windowId === "number") {
        await chrome.windows.update(tabs[0].windowId, { focused: true });
      }
      return;
    }
  } catch {}

  chrome.tabs.create({ url: STUDIO_URL });
});

const ALLOWED_FETCH_HOSTS = new Set([
  "www.youtube.com",
  "youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "noembed.com",
]);

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message !== "object") return false;

  if (message.type === "AURA_FETCH_TEXT" && typeof message.url === "string") {
    let parsed;
    try {
      parsed = new URL(message.url);
    } catch {
      sendResponse({ ok: false, error: "Invalid URL" });
      return false;
    }
    if (!ALLOWED_FETCH_HOSTS.has(parsed.hostname)) {
      sendResponse({ ok: false, error: "Host not permitted" });
      return false;
    }

    fetch(message.url, { credentials: "omit" })
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error("HTTP " + res.status))))
      .then((text) => sendResponse({ ok: true, text }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  if (message.type === "AURA_FETCH_POST" && typeof message.url === "string") {
    let parsed;
    try {
      parsed = new URL(message.url);
    } catch {
      sendResponse({ ok: false, error: "Invalid URL" });
      return false;
    }
    if (!ALLOWED_FETCH_HOSTS.has(parsed.hostname)) {
      sendResponse({ ok: false, error: "Host not permitted" });
      return false;
    }

    fetch(message.url, {
      method: "POST",
      credentials: "omit",
      headers: { "Content-Type": "application/json" },
      body: typeof message.body === "string" ? message.body : "",
    })
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error("HTTP " + res.status))))
      .then((text) => sendResponse({ ok: true, text }))
      .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
    return true;
  }

  if (message.type === "AURA_REQUEST_TAB_CAPTURE") {
    const tabId = sender?.tab?.id;
    if (
      typeof tabId === "number" &&
      chrome.tabCapture &&
      typeof chrome.tabCapture.getMediaStreamId === "function"
    ) {
      chrome.tabCapture.getMediaStreamId({ targetTabId: tabId }, (streamId) => {
        if (chrome.runtime.lastError || !streamId) {
          sendResponse({
            ok: false,
            error: chrome.runtime.lastError?.message || "Tab capture not active yet",
          });
        } else {
          sendResponse({ ok: true, streamId });
        }
      });
      return true;
    }
    sendResponse({ ok: false, error: "tabCapture unavailable" });
    return false;
  }

  return false;
});
`;

fs.writeFileSync(path.join(extDir, "background.js"), backgroundJs);

// 6b. Write yt-audio-tap.js content script (bit-exact real Web Audio FFT tap inside YouTube embed iframe)
console.log("5b/6 Writing yt-audio-tap.js real-audio FFT tap...");
const ytAudioTapJs = `// AURA Audio Studio — Real Hardware Audio FFT Tap for YouTube Embed Iframes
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
`;

fs.writeFileSync(path.join(extDir, "yt-audio-tap.js"), ytAudioTapJs);

// Verify zero inline scripts in extension/index.html (MV3 CSP requirement)
const indexPath = path.join(extDir, "index.html");
let indexHtml = fs.readFileSync(indexPath, "utf-8");
let inlineCounter = 0;
indexHtml = indexHtml.replace(
  /<script\b([^>]*)>([\s\S]*?)<\/script>/gi,
  (match, attrs, body) => {
    if (/\bsrc\s*=/i.test(attrs) || !body.trim()) return match;
    const fileName = `inline-${++inlineCounter}.js`;
    fs.writeFileSync(path.join(extDir, "assets", fileName), body.trim());
    return `<script ${attrs} src="./assets/${fileName}"></script>`;
  }
);
fs.writeFileSync(indexPath, indexHtml);

// 7. Create cross-platform aura-extension.zip archive
console.log("6/6 Packaging aura-extension.zip...");
const zipPath = path.join(rootDir, "aura-extension.zip");
if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);

if (process.platform === "win32") {
  execSync(
    `powershell -NoProfile -Command "Compress-Archive -Path '${extDir}\\*' -DestinationPath '${zipPath}' -Force"`,
    { stdio: "inherit" }
  );
} else {
  execSync(`zip -r "${zipPath}" .`, { cwd: extDir, stdio: "ignore" });
}

console.log("Extension build completed cleanly in: " + extDir);
console.log("Distributable archive created at: " + zipPath);

/**
 * Pure-Node RGBA PNG encoder rendering the AURA Ribbon emblem
 * (blue-black machined square + warm amber acoustic aperture ring + center node).
 */
function renderStudioIconPng(size) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const half = (size - 1) / 2;
  const cornerR = size * 0.24;

  for (let y = 0; y < size; y++) {
    const rowOff = y * (1 + size * 4);
    raw[rowOff] = 0; // PNG filter type 0
    for (let x = 0; x < size; x++) {
      const px = rowOff + 1 + x * 4;
      const dx = x - half;
      const dy = y - half;
      const dist = Math.hypot(dx, dy);

      // Rounded rect SDF
      const qx = Math.abs(dx) - (half - cornerR);
      const qy = Math.abs(dy) - (half - cornerR);
      const boxSdf =
        Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - cornerR;

      if (boxSdf > 0.6) {
        raw[px] = 0;
        raw[px + 1] = 0;
        raw[px + 2] = 0;
        raw[px + 3] = 0;
        continue;
      }

      const edgeAlpha = clamp01(0.6 - boxSdf);
      // Base nocturnal blue-black surface
      let r = 13;
      let g = 17;
      let b = 29;

      // Subtle top-lit metallic gradient
      const topMix = clamp01(1 - y / size) * 0.14;
      r += topMix * 40;
      g += topMix * 46;
      b += topMix * 64;

      // Hairline metallic border
      if (boxSdf > -Math.max(1.2, size * 0.055)) {
        r = 46;
        g = 56;
        b = 78;
      }

      // Outer amber acoustic ring
      const outerR = size * 0.29;
      const ringHalfW = Math.max(0.85, size * 0.055);
      const ringDist = Math.abs(dist - outerR);
      if (ringDist < ringHalfW + 0.7) {
        const cov = clamp01((ringHalfW + 0.7 - ringDist) / 1.1);
        r = mix(r, 223, cov);
        g = mix(g, 192, cov);
        b = mix(b, 148, cov);
      }

      // Center lit amber core
      const coreR = Math.max(1.1, size * 0.095);
      if (dist < coreR + 0.7) {
        const cov = clamp01((coreR + 0.7 - dist) / 1.1);
        r = mix(r, 245, cov);
        g = mix(g, 220, cov);
        b = mix(b, 180, cov);
      }

      raw[px] = Math.round(r);
      raw[px + 1] = Math.round(g);
      raw[px + 2] = Math.round(b);
      raw[px + 3] = Math.round(edgeAlpha * 255);
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 9 });
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])) >>> 0, 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function mix(a, b, t) {
  return a + (b - a) * t;
}
