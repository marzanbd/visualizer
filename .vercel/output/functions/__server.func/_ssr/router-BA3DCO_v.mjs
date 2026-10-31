import { o as __toESM } from "../_runtime.mjs";
import { u as require_react } from "../_libs/@floating-ui/react-dom+[...].mjs";
import { _ as useRouter, f as createRouter, g as createRootRoute, h as createFileRoute, l as Scripts, m as lazyRouteComponent, p as Outlet, u as HeadContent } from "../_libs/@tanstack/react-router+[...].mjs";
import { s as require_jsx_runtime } from "../_libs/@radix-ui/react-collection+[...].mjs";
import { s as TriangleAlert } from "../_libs/lucide-react.mjs";
import { a as union, i as string, n as number, r as object, t as literal } from "../_libs/zod.mjs";
import nodeHTTPS from "node:https";
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
//#region node_modules/.nitro/vite/services/ssr/assets/router-BA3DCO_v.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var __defProp = Object.defineProperty;
var __exportAll = (all, no_symbols) => {
	let target = {};
	for (var name in all) __defProp(target, name, {
		get: all[name],
		enumerable: true
	});
	if (!no_symbols) __defProp(target, Symbol.toStringTag, { value: "Module" });
	return target;
};
function AppErrorComponent({ error }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
		className: "flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "text-red-500",
				"aria-hidden": "true",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, {
					className: "size-10",
					strokeWidth: 2
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "text-lg font-semibold",
				children: "Something went wrong"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "max-w-md text-sm break-words text-zinc-500 dark:text-zinc-400",
				children: error.message || "An unexpected error occurred. Try reloading the page."
			})
		]
	});
}
/**
* App-wide client provider mounted once near the root (in `src/routes/__root.tsx`):
*
*   <AuthProvider><Outlet /></AuthProvider>
*
* Better Auth's React client (`@/lib/auth/client`) needs NO context provider —
* its `useSession()` works standalone — so this is a passthrough today. It's
* kept as the single, stable mount point for any future client-side providers
* (e.g. a toast or theme provider) without churning the root shell.
*/
function AuthProvider({ children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_jsx_runtime.Fragment, { children });
}
function isGrokEmbedderOrigin(origin) {
	try {
		const url = new URL(origin);
		if (url.protocol !== "https:" && url.protocol !== "http:") return false;
		const host = url.hostname.toLowerCase();
		if (host === "grok.com" || host.endsWith(".grok.com")) return true;
		if (host === "localhost" || host === "127.0.0.1" || host === "[::1]") return true;
		return false;
	} catch {
		return false;
	}
}
function isSandboxPreviewGuestHost(hostname) {
	const host = hostname.toLowerCase();
	return host === "grok-sandbox.com" || host.endsWith(".grok-sandbox.com");
}
function isRemintPreviewPair(guestHost, parentHost) {
	const guest = guestHost.toLowerCase();
	const parent = parentHost.toLowerCase();
	const i = guest.indexOf(".preview.");
	if (i <= 0) return false;
	const label = guest.slice(0, i);
	const rest = guest.slice(i + 9);
	if (label.includes(".") || !rest.includes(".")) return false;
	return parent === rest || parent === `grok.${rest}`;
}
function resolveParentEmbedderOrigin(parentIsSelf, referrer, ancestorOrigin, guestHostname = "") {
	if (parentIsSelf) return null;
	for (const candidate of [referrer, ancestorOrigin ?? ""].filter(Boolean)) try {
		const url = new URL(candidate.includes("://") ? candidate : `https://${candidate}`);
		if (url.protocol !== "https:" && url.protocol !== "http:") continue;
		if (isGrokEmbedderOrigin(url.origin)) return url.origin;
		if (isSandboxPreviewGuestHost(guestHostname) || isRemintPreviewPair(guestHostname, url.hostname)) return url.origin;
	} catch {}
	return null;
}
/**
* Guest side of the grok-web ↔ sandbox preview postMessage bridge.
*
* Activates only when this page is framed by an allowlisted Grok embedder.
* Top-level runs (download/export, local `npm run dev`, deployed sites) noop.
*/
var PREVIEW_BRIDGE_CHANNEL = "grok-preview-bridge";
var EnvelopeSchema = object({
	channel: literal(PREVIEW_BRIDGE_CHANNEL),
	version: number().int().positive(),
	type: string().min(1)
});
var HelloSchema = EnvelopeSchema.extend({ type: literal("hello") });
var NavigateSchema = EnvelopeSchema.extend({
	type: literal("navigate"),
	path: string().min(1)
});
var HistorySchema = EnvelopeSchema.extend({
	type: literal("history"),
	delta: union([literal(-1), literal(1)])
});
function isSafeBridgePath(path) {
	if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return false;
	try {
		return new URL(path, "https://preview.invalid").origin === "https://preview.invalid";
	} catch {
		return false;
	}
}
/**
* Install host↔guest messaging. Returns a dispose function.
* Noops (returns a no-op dispose) when not embedded under a Grok parent.
*/
function installPreviewHostBridge(options = {}) {
	if (typeof window === "undefined") return () => {};
	const ancestorOrigin = typeof location.ancestorOrigins !== "undefined" && location.ancestorOrigins.length > 0 ? location.ancestorOrigins[0] : null;
	const parentOrigin = resolveParentEmbedderOrigin(window.parent === window, document.referrer, ancestorOrigin, window.location.hostname);
	if (parentOrigin === null) return () => {};
	const ROOT_STATE_KEY = "__grokPreviewBridgeRoot";
	const originalPushState = window.history.pushState.bind(window.history);
	const originalReplaceState = window.history.replaceState.bind(window.history);
	const isAtHistoryRoot = () => {
		const state = window.history.state;
		return Boolean(state && typeof state === "object" && state[ROOT_STATE_KEY] === true);
	};
	try {
		const current = window.history.state;
		if (!(current !== null && typeof current === "object" && Object.prototype.hasOwnProperty.call(current, ROOT_STATE_KEY))) {
			const isRoot = window.history.length <= 1;
			originalReplaceState(current && typeof current === "object" ? {
				...current,
				[ROOT_STATE_KEY]: isRoot
			} : { [ROOT_STATE_KEY]: isRoot }, "", window.location.href);
		}
	} catch {}
	const post = (message) => {
		window.parent.postMessage(message, parentOrigin);
	};
	const reportLocation = () => {
		post({
			channel: PREVIEW_BRIDGE_CHANNEL,
			version: 1,
			type: "location",
			path: window.location.pathname || "/",
			search: window.location.search,
			hash: window.location.hash
		});
	};
	const reportRoutes = () => {
		const paths = options.getRoutePaths?.() ?? [];
		post({
			channel: PREVIEW_BRIDGE_CHANNEL,
			version: 1,
			type: "routes",
			paths
		});
	};
	const defaultNavigate = (path) => {
		if (!isSafeBridgePath(path)) return;
		try {
			const url = new URL(path, window.location.origin);
			if (url.origin !== window.location.origin) return;
			const next = `${url.pathname}${url.search}${url.hash}`;
			window.history.pushState(window.history.state, "", next);
			window.dispatchEvent(new PopStateEvent("popstate", { state: window.history.state }));
		} catch {}
	};
	const navigate = (path) => {
		if (!isSafeBridgePath(path)) return;
		if (options.navigate) {
			options.navigate(path);
			return;
		}
		defaultNavigate(path);
	};
	const announce = () => {
		reportLocation();
		reportRoutes();
		post({
			channel: PREVIEW_BRIDGE_CHANNEL,
			version: 1,
			type: "ready"
		});
	};
	const onMessage = (event) => {
		if (event.source !== window.parent) return;
		if (event.origin !== parentOrigin) return;
		const envelope = EnvelopeSchema.safeParse(event.data);
		if (!envelope.success || envelope.data.version !== 1) return;
		if (envelope.data.type === "hello") {
			if (!HelloSchema.safeParse(event.data).success) return;
			announce();
			return;
		}
		if (envelope.data.type === "navigate") {
			const parsed = NavigateSchema.safeParse(event.data);
			if (!parsed.success) return;
			navigate(parsed.data.path);
			queueMicrotask(reportLocation);
			return;
		}
		if (envelope.data.type === "history") {
			const parsed = HistorySchema.safeParse(event.data);
			if (!parsed.success) return;
			if (parsed.data.delta === -1 && isAtHistoryRoot()) return;
			window.history.go(parsed.data.delta);
		}
	};
	const onPopState = () => {
		reportLocation();
	};
	const onHashChange = () => {
		reportLocation();
	};
	window.history.pushState = (data, unused, url) => {
		const next = data && typeof data === "object" ? {
			...data,
			[ROOT_STATE_KEY]: false
		} : data;
		originalPushState(next, unused, url);
		reportLocation();
	};
	window.history.replaceState = (data, unused, url) => {
		const next = isAtHistoryRoot() ? {
			...data && typeof data === "object" ? data : {},
			[ROOT_STATE_KEY]: true
		} : data;
		originalReplaceState(next, unused, url);
		reportLocation();
	};
	window.addEventListener("message", onMessage);
	window.addEventListener("popstate", onPopState);
	window.addEventListener("hashchange", onHashChange);
	announce();
	return () => {
		window.removeEventListener("message", onMessage);
		window.removeEventListener("popstate", onPopState);
		window.removeEventListener("hashchange", onHashChange);
		window.history.pushState = originalPushState;
		window.history.replaceState = originalReplaceState;
	};
}
/** Collect static path patterns from a TanStack route tree (best-effort). */
function collectRoutePathsFromTree(routeTree) {
	const paths = /* @__PURE__ */ new Set();
	const walk = (node) => {
		if (!node || typeof node !== "object") return;
		const record = node;
		const full = typeof record.fullPath === "string" ? record.fullPath : typeof record.path === "string" ? record.path : null;
		if (full !== null && full !== "") paths.add(full.startsWith("/") ? full : `/${full}`);
		else if (full === "") paths.add("/");
		const children = record.children;
		if (Array.isArray(children)) for (const child of children) walk(child);
		else if (children && typeof children === "object") for (const child of Object.values(children)) walk(child);
	};
	walk(routeTree);
	return [...paths];
}
/**
* Mount once in `__root.tsx` so the Grok preview chrome can drive navigation
* (and later receive registered routes). Noops when the app is not embedded.
*/
function PreviewHostBridge() {
	const router = useRouter();
	(0, import_react.useEffect)(() => {
		return installPreviewHostBridge({
			navigate: (path) => {
				router.history.push(path);
			},
			getRoutePaths: () => collectRoutePathsFromTree(router.routeTree)
		});
	}, [router]);
	return null;
}
var styles_default = "/assets/styles-DOLfKaUj.css";
var APP_NAME = "AURA";
var Route$4 = createRootRoute({
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{
				name: "viewport",
				content: "width=device-width, initial-scale=1, viewport-fit=cover"
			},
			{ title: APP_NAME },
			{
				name: "description",
				content: "AURA — a music visualizer that reacts to your microphone or a track."
			},
			{
				name: "theme-color",
				content: "#07070a"
			}
		],
		links: [
			{
				rel: "icon",
				type: "image/svg+xml",
				href: "/favicon.svg"
			},
			{
				rel: "preconnect",
				href: "https://fonts.googleapis.com"
			},
			{
				rel: "preconnect",
				href: "https://fonts.gstatic.com",
				crossOrigin: "anonymous"
			},
			{
				rel: "stylesheet",
				href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Outfit:wght@400;500;600&family=Syne:wght@600;700&display=swap"
			},
			{
				rel: "stylesheet",
				href: styles_default
			},
			{
				rel: "manifest",
				href: "/__grok/manifest.webmanifest"
			},
			{
				rel: "apple-touch-icon",
				href: "/__grok/icon-180.png"
			}
		]
	}),
	component: () => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("html", {
		lang: "en",
		className: "antialiased",
		suppressHydrationWarning: true,
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("head", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HeadContent, {}) }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("body", { children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PreviewHostBridge, {}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AuthProvider, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Outlet, {}) }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Scripts, {})
		] })]
	})
});
var $$splitComponentImporter = () => import("./routes-CW4_TGHL.mjs");
var Route$3 = createFileRoute("/")({ component: lazyRouteComponent($$splitComponentImporter, "component") });
var execFileAsync = promisify(execFile);
var YT_DLP_PATH = process.platform === "win32" ? path.join(process.cwd(), "bin", "yt-dlp.exe") : "/tmp/yt-dlp";
var YT_DLP_URL = `https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp${process.platform === "win32" ? ".exe" : "_linux"}`;
function downloadFile(url, dest) {
	return new Promise((resolve, reject) => {
		const follow = (u, redirects = 0) => {
			if (redirects > 10) {
				reject(/* @__PURE__ */ new Error("Too many redirects"));
				return;
			}
			nodeHTTPS.get(u, { headers: { "User-Agent": "Mozilla/5.0" } }, (res) => {
				if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
					res.resume();
					return follow(res.headers.location, redirects + 1);
				}
				if (res.statusCode !== 200) {
					res.resume();
					reject(/* @__PURE__ */ new Error(`HTTP ${res.statusCode}`));
					return;
				}
				const file = fs.createWriteStream(dest);
				res.pipe(file);
				file.on("finish", () => {
					file.close(() => resolve());
				});
				file.on("error", reject);
			}).on("error", reject);
		};
		follow(url);
	});
}
var downloadPromise = null;
async function ensureYtDlp() {
	if (fs.existsSync(YT_DLP_PATH)) {
		if (fs.statSync(YT_DLP_PATH).size > 5e6) {
			if (process.platform !== "win32") try {
				fs.chmodSync(YT_DLP_PATH, "755");
			} catch {}
			return YT_DLP_PATH;
		} else try {
			fs.unlinkSync(YT_DLP_PATH);
		} catch {}
	}
	if (!downloadPromise) downloadPromise = (async () => {
		const dir = path.dirname(YT_DLP_PATH);
		if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
		const tmpPath = `${YT_DLP_PATH}.tmp.${Date.now()}`;
		console.log(`[yt-dlp] Downloading binary from ${YT_DLP_URL} to ${tmpPath}...`);
		await downloadFile(YT_DLP_URL, tmpPath);
		if (process.platform !== "win32") fs.chmodSync(tmpPath, "755");
		if (fs.existsSync(YT_DLP_PATH)) try {
			fs.unlinkSync(YT_DLP_PATH);
		} catch {}
		fs.renameSync(tmpPath, YT_DLP_PATH);
		console.log("[yt-dlp] Downloaded successfully.");
		return YT_DLP_PATH;
	})().finally(() => {
		downloadPromise = null;
	});
	return downloadPromise;
}
function formatFlags(flags) {
	const args = [];
	for (const [key, value] of Object.entries(flags)) {
		const flagName = key.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
		if (typeof value === "boolean" && value) args.push(`--${flagName}`);
		else if (typeof value === "string" || typeof value === "number") args.push(`--${flagName}`, String(value));
	}
	return args;
}
async function youtubedl(url, flags = {}) {
	const binaryPath = await ensureYtDlp();
	const args = [url, ...formatFlags(flags)];
	try {
		const { stdout } = await execFileAsync(binaryPath, args, {
			maxBuffer: 52428800,
			timeout: 45e3
		});
		if (flags.getUrl) return stdout.trim().split(/\r?\n/)[0]?.trim() || "";
		if (flags.dumpSingleJson) return JSON.parse(stdout);
		return stdout;
	} catch (error) {
		throw new Error(`yt-dlp failed: ${error?.stderr || error?.message || String(error)}`);
	}
}
var metaCache = /* @__PURE__ */ new Map();
function extractVideoId(input) {
	const trimmed = input.trim();
	if (!trimmed) return null;
	if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
	try {
		const parsed = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
		const host = parsed.hostname.replace(/^(www\.|m\.|music\.)/, "");
		if (host === "youtu.be") {
			const id = parsed.pathname.slice(1).split("/")[0]?.split("?")[0];
			return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
		}
		if (host === "youtube.com" || host === "youtube-nocookie.com") {
			const v = parsed.searchParams.get("v");
			if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
			const parts = parsed.pathname.split("/").filter(Boolean);
			if (parts.length >= 2 && (parts[0] === "shorts" || parts[0] === "embed" || parts[0] === "live" || parts[0] === "v")) {
				const id = parts[1];
				return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
			}
		}
	} catch {
		const match = trimmed.match(/(?:v=|youtu\.be\/|embed\/|shorts\/|live\/)([a-zA-Z0-9_-]{11})/);
		if (match?.[1]) return match[1];
	}
	return null;
}
function extractPlaylistId(input) {
	const trimmed = input.trim();
	if (!trimmed) return null;
	try {
		const list = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`).searchParams.get("list");
		return list && list.trim().length > 0 ? list.trim() : null;
	} catch {
		return trimmed.match(/[?&]list=([a-zA-Z0-9_-]+)/)?.[1] ?? null;
	}
}
function isValidYouTubeUrl(input) {
	return Boolean(extractVideoId(input) || extractPlaylistId(input));
}
function getThumbnailForVideoId(videoId, highRes = true) {
	return `https://i.ytimg.com/vi/${videoId}/${highRes ? "maxresdefault" : "hqdefault"}.jpg`;
}
async function fetchVideoMetaById(videoId) {
	const cached = metaCache.get(videoId);
	if (cached && cached.thumbnail) return {
		title: cached.title,
		artist: cached.artist,
		thumbnail: cached.thumbnail
	};
	const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
	const defaultThumb = getThumbnailForVideoId(videoId, false);
	try {
		const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`;
		const res = await fetch(oembedUrl);
		if (res.ok) {
			const data = await res.json();
			const result = {
				title: data.title || `YouTube Track (${videoId})`,
				artist: data.author_name || "YouTube",
				thumbnail: getThumbnailForVideoId(videoId, true)
			};
			metaCache.set(videoId, result);
			return result;
		}
	} catch {}
	try {
		const noembedUrl = `https://noembed.com/embed?url=${encodeURIComponent(watchUrl)}`;
		const res = await fetch(noembedUrl);
		if (res.ok) {
			const data = await res.json();
			if (data.title) {
				const result = {
					title: data.title,
					artist: data.author_name || "YouTube",
					thumbnail: data.thumbnail_url || defaultThumb
				};
				metaCache.set(videoId, result);
				return result;
			}
		}
	} catch {}
	return {
		title: "YouTube Audio",
		artist: "YouTube",
		thumbnail: defaultThumb
	};
}
async function resolveYouTubeClientMeta(rawUrl, mode = "auto") {
	const videoId = extractVideoId(rawUrl);
	const rawListId = extractPlaylistId(rawUrl);
	const isRadioMixOnVideo = Boolean(videoId && rawListId && rawListId.startsWith("RD"));
	const playlistId = mode === "single" || mode === "auto" && isRadioMixOnVideo ? null : rawListId;
	if (videoId) {
		const meta = await fetchVideoMetaById(videoId);
		return {
			videoId,
			playlistId,
			canonicalUrl: playlistId ? `https://www.youtube.com/watch?v=${videoId}&list=${playlistId}` : `https://www.youtube.com/watch?v=${videoId}`,
			title: meta.title,
			artist: meta.artist,
			thumbnail: meta.thumbnail
		};
	}
	if (playlistId) {
		const playlistUrl = `https://www.youtube.com/playlist?list=${playlistId}`;
		let title = "YouTube Playlist";
		let artist = "YouTube";
		let thumbnail = null;
		try {
			const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(playlistUrl)}&format=json`);
			if (res.ok) {
				const data = await res.json();
				if (data.title) title = data.title;
				if (data.author_name) artist = data.author_name;
				if (data.thumbnail_url) thumbnail = data.thumbnail_url;
			}
		} catch {}
		return {
			videoId: null,
			playlistId,
			canonicalUrl: playlistUrl,
			title,
			artist,
			thumbnail
		};
	}
	throw new Error("Invalid YouTube link. Please paste a valid video or playlist URL.");
}
var Route$2 = createFileRoute("/api/youtube-meta")({ server: { handlers: { GET: async ({ request }) => {
	const ytUrl = new URL(request.url).searchParams.get("url");
	if (!ytUrl) return new Response("Missing URL parameter", { status: 400 });
	const listId = extractPlaylistId(ytUrl);
	if (extractVideoId(ytUrl) && (!listId || listId.startsWith("RD"))) try {
		const meta = await resolveYouTubeClientMeta(ytUrl, "single");
		return new Response(JSON.stringify({
			isPlaylist: false,
			entries: null,
			title: meta.title,
			thumbnail: meta.thumbnail,
			artist: meta.artist
		}), { headers: { "Content-Type": "application/json" } });
	} catch (err) {
		return new Response(String(err?.message || err), { status: 400 });
	}
	try {
		const info = await youtubedl(ytUrl, {
			dumpSingleJson: true,
			noCheckCertificates: true,
			noWarnings: true,
			flatPlaylist: true
		});
		const getBestThumb = (thumbArray, fallback) => {
			if (thumbArray && thumbArray.length > 0) {
				const maxRes = thumbArray.find((t) => t.url && t.url.includes("maxresdefault"));
				if (maxRes) return maxRes.url;
				return thumbArray[thumbArray.length - 1].url || fallback;
			}
			return fallback;
		};
		const isPlaylist = Array.isArray(info.entries) && info.entries.length > 0;
		const entries = isPlaylist ? info.entries.map((entry) => ({
			id: entry.id,
			title: entry.title || "YouTube Track",
			url: entry.url?.startsWith("http") ? entry.url : `https://www.youtube.com/watch?v=${entry.id}`,
			thumbnail: entry.id ? `https://i.ytimg.com/vi/${entry.id}/hqdefault.jpg` : getBestThumb(entry.thumbnails, entry.thumbnail || null),
			artist: entry.uploader || entry.channel || "YouTube Audio",
			duration: entry.duration || 0
		})) : null;
		const result = {
			isPlaylist,
			entries,
			title: info.title || entries?.[0]?.title || "YouTube Track",
			thumbnail: getBestThumb(info.thumbnails, info.thumbnail) || isPlaylist && entries?.[0]?.thumbnail || null,
			artist: info.artist || info.creator || info.uploader || isPlaylist && entries?.[0]?.artist || "YouTube"
		};
		return new Response(JSON.stringify(result), { headers: { "Content-Type": "application/json" } });
	} catch {
		const meta = await resolveYouTubeClientMeta(ytUrl);
		return new Response(JSON.stringify({
			isPlaylist: false,
			entries: null,
			title: meta.title,
			thumbnail: meta.thumbnail,
			artist: meta.artist
		}), { headers: { "Content-Type": "application/json" } });
	}
} } } });
var streamUrlCache = /* @__PURE__ */ new Map();
var pendingLookups = /* @__PURE__ */ new Map();
async function resolveDirectStreamUrl(ytUrl) {
	const videoId = extractVideoId(ytUrl);
	const cacheKey = videoId || ytUrl.trim();
	const cleanUrl = videoId ? `https://www.youtube.com/watch?v=${videoId}` : ytUrl.trim();
	const cached = streamUrlCache.get(cacheKey);
	if (cached && cached.expiresAt > Date.now()) return cached.directUrl;
	let pending = pendingLookups.get(cacheKey);
	if (!pending) {
		pending = (async () => {
			const directUrl = await youtubedl(cleanUrl, {
				getUrl: true,
				format: "bestaudio/best",
				noWarnings: true,
				noCheckCertificates: true,
				noPlaylist: true
			});
			if (!directUrl || typeof directUrl !== "string") throw new Error("Could not resolve direct audio URL");
			const trimmed = directUrl.trim();
			streamUrlCache.set(cacheKey, {
				directUrl: trimmed,
				expiresAt: Date.now() + 12e5
			});
			return trimmed;
		})().finally(() => {
			pendingLookups.delete(cacheKey);
		});
		pendingLookups.set(cacheKey, pending);
	}
	return pending;
}
var Route$1 = createFileRoute("/api/youtube-stream")({ server: { handlers: { GET: async ({ request }) => {
	const ytUrl = new URL(request.url).searchParams.get("url");
	if (!ytUrl || ytUrl.trim() === "") return new Response("Invalid YouTube URL", { status: 400 });
	try {
		const directUrl = await resolveDirectStreamUrl(ytUrl);
		const range = request.headers.get("Range");
		const headers = { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15" };
		if (range) headers["Range"] = range;
		let res = await fetch(directUrl, { headers });
		if (res.status === 403 || res.status === 404) {
			const videoId = extractVideoId(ytUrl);
			streamUrlCache.delete(videoId || ytUrl.trim());
			const freshUrl = await resolveDirectStreamUrl(ytUrl);
			res = await fetch(freshUrl, { headers });
		}
		const responseHeaders = new Headers();
		responseHeaders.set("Access-Control-Allow-Origin", "*");
		responseHeaders.set("Accept-Ranges", "bytes");
		[
			"content-type",
			"content-length",
			"content-range",
			"accept-ranges"
		].forEach((h) => {
			if (res.headers.has(h)) responseHeaders.set(h, res.headers.get(h));
		});
		return new Response(res.body, {
			status: res.status,
			statusText: res.statusText,
			headers: responseHeaders
		});
	} catch (error) {
		console.error("YouTube stream error:", error);
		return new Response(String(error?.message || error), { status: 500 });
	}
} } } });
var Route = createFileRoute("/api/yt-search")({ server: { handlers: { GET: async () => {
	return new Response(JSON.stringify({
		status: "ok",
		engine: "client-browser-playback"
	}), { headers: { "Content-Type": "application/json" } });
} } } });
var rootRouteChildren = {
	IndexRoute: Route$3.update({
		id: "/",
		path: "/",
		getParentRoute: () => Route$4
	}),
	ApiYoutubeMetaRoute: Route$2.update({
		id: "/api/youtube-meta",
		path: "/api/youtube-meta",
		getParentRoute: () => Route$4
	}),
	ApiYoutubeStreamRoute: Route$1.update({
		id: "/api/youtube-stream",
		path: "/api/youtube-stream",
		getParentRoute: () => Route$4
	}),
	ApiYtSearchRoute: Route.update({
		id: "/api/yt-search",
		path: "/api/yt-search",
		getParentRoute: () => Route$4
	})
};
var routeTree = Route$4._addFileChildren(rootRouteChildren)._addFileTypes();
var router_exports = /* @__PURE__ */ __exportAll({ getRouter: () => getRouter });
function getRouter() {
	return createRouter({
		routeTree,
		defaultErrorComponent: AppErrorComponent
	});
}
//#endregion
export { getThumbnailForVideoId as a, fetchVideoMetaById as i, extractPlaylistId as n, isValidYouTubeUrl as o, extractVideoId as r, resolveYouTubeClientMeta as s, router_exports as t };
