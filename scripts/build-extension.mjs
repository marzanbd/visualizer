import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const rootDir = process.cwd();
const extDir = path.join(rootDir, "extension");
const iconsDir = path.join(extDir, "icons");
const staticDir = path.join(rootDir, ".vercel", "output", "static");

console.log("=== Building AURA Chrome Extension (Manifest V3) ===");

// 1. Ensure folders exist
if (fs.existsSync(extDir)) {
  fs.rmSync(extDir, { recursive: true, force: true });
}
fs.mkdirSync(extDir, { recursive: true });
fs.mkdirSync(iconsDir, { recursive: true });

// 2. Generate Extension Icons from public icon
console.log("Generating extension icons...");
execSync(
  `python3 -c '
from PIL import Image
im = Image.open("public/__grok/icon-180.png")
for sz in [16, 32, 48, 128]:
    resized = im.resize((sz, sz), Image.Resampling.LANCZOS)
    resized.save(f"extension/icons/icon{sz}.png")
'`,
  { stdio: "inherit" }
);

// 3. Write manifest.json
console.log("Writing manifest.json (Manifest V3)...");
const manifest = {
  manifest_version: 3,
  name: "AURA - Audio Visualizer Studio",
  version: "1.0.0",
  description:
    "Full-screen real-time YouTube & audio visualizer studio with bit-exact FFT spectrum and responsive design.",
  action: {
    default_title: "Open AURA Visualizer",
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
  permissions: ["tabs", "tabCapture"],
  host_permissions: [
    "*://*.youtube.com/*",
    "*://*.googlevideo.com/*",
  ],
  content_security_policy: {
    extension_pages:
      "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'; frame-src https://www.youtube.com https://www.youtube-nocookie.com;",
  },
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

// 4. Write background.js
console.log("Writing background.js service worker...");
const backgroundJs = `// AURA Chrome Extension Service Worker
chrome.runtime.onInstalled.addListener((details) => {
  // When installed, immediately open visualizer in a new full tab!
  chrome.tabs.create({
    url: chrome.runtime.getURL("index.html"),
  });
});

chrome.action.onClicked.addListener(() => {
  // When toolbar icon is clicked, open visualizer in a new tab!
  chrome.tabs.create({
    url: chrome.runtime.getURL("index.html"),
  });
});
`;

fs.writeFileSync(path.join(extDir, "background.js"), backgroundJs);

// 5. Copy built assets from .vercel/output/static
console.log("Copying built web assets to extension...");
const assetsDir = path.join(staticDir, "assets");
const targetAssetsDir = path.join(extDir, "assets");
fs.cpSync(assetsDir, targetAssetsDir, { recursive: true });

// Copy static index.html and sanitize for Chrome extension CSP
let indexHtml = fs.readFileSync(path.join(staticDir, "index.html"), "utf-8");

// Remove external grok extension.js script which violates Chrome extension CSP
indexHtml = indexHtml.replace(/<script[^>]*src="https:\/\/grok\.com[^>]*><\/script>/g, "");
indexHtml = indexHtml.replace(/<script[^>]*src="https:\/\/grok\.com[^>]*>/g, "");
indexHtml = indexHtml.replace(/<link rel="manifest"[^>]*>/g, "");
indexHtml = indexHtml.replace(/<link rel="apple-touch-icon"[^>]*>/g, "");

// In Manifest V3, no inline scripts are allowed. Extract inline scripts into external files!
const inlineScriptRegex = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
let scriptCounter = 0;
indexHtml = indexHtml.replace(inlineScriptRegex, (match, attrs, content) => {
  // If script already has a src, keep it
  if (/src\s*=/i.test(attrs)) {
    return match;
  }
  const trimmed = content.trim();
  if (!trimmed) {
    return match;
  }

  // Extract inline script to external file in assets/
  const scriptName = `inline-script-${++scriptCounter}.js`;
  fs.writeFileSync(path.join(targetAssetsDir, scriptName), trimmed);
  return `<script ${attrs} src="./assets/${scriptName}"></script>`;
});

// Convert root-absolute paths to relative paths for extension compatibility
indexHtml = indexHtml.replace(/href="\/assets\//g, 'href="./assets/');
indexHtml = indexHtml.replace(/src="\/assets\//g, 'src="./assets/');
indexHtml = indexHtml.replace(/href="\/favicon\.svg"/g, 'href="./favicon.svg"');
indexHtml = indexHtml.replace(/href="\/__grok\/[^"]*"/g, "");

// Write sanitized index.html into extension folder
fs.writeFileSync(path.join(extDir, "index.html"), indexHtml);

// Also copy favicon if present
if (fs.existsSync(path.join(rootDir, "public", "favicon.svg"))) {
  fs.copyFileSync(
    path.join(rootDir, "public", "favicon.svg"),
    path.join(extDir, "favicon.svg")
  );
}

// Generate ready-to-distribute aura-extension.zip archive
const zipPath = path.join(rootDir, "aura-extension.zip");
if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);
execSync(`zip -r "${zipPath}" .`, { cwd: extDir, stdio: "ignore" });

console.log("Extension build completed successfully in: " + extDir);
console.log("Packaged zip archive created at: " + zipPath);
