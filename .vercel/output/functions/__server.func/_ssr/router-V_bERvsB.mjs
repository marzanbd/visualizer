import { o as __toESM, r as __exportAll } from "../_runtime.mjs";
import { u as require_react } from "../_libs/@floating-ui/react-dom+[...].mjs";
import { _ as useRouter, f as createRouter, g as createRootRoute, h as createFileRoute, l as Scripts, m as lazyRouteComponent, p as Outlet, u as HeadContent } from "../_libs/@tanstack/react-router+[...].mjs";
import { s as require_jsx_runtime } from "../_libs/@radix-ui/react-collection+[...].mjs";
import { o as TriangleAlert } from "../_libs/lucide-react.mjs";
import { a as union, i as string, n as number, r as object, t as literal } from "../_libs/zod.mjs";
import { createRequire } from "node:module";
import nodeHTTPS from "node:https";
import fs from "node:fs";
import path from "node:path";
import { execFile, execSync } from "node:child_process";
import { promisify } from "node:util";
//#region node_modules/.nitro/vite/services/ssr/assets/router-V_bERvsB.js
var router_V_bERvsB_exports = /* @__PURE__ */ __exportAll({ getRouter: () => getRouter });
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var __require = /* #__PURE__ */ (() => createRequire(import.meta.url))();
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
var styles_default = "/assets/styles-BXokYn7-.css";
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
var $$splitComponentImporter = () => import("./routes-2hMe17Ml.mjs");
var Route$3 = createFileRoute("/")({ component: lazyRouteComponent($$splitComponentImporter, "component") });
var execFileAsync = promisify(execFile);
var YT_DLP_PATH = process.platform === "win32" ? path.join(process.cwd(), "bin", "yt-dlp.exe") : "/tmp/yt-dlp";
var YT_DLP_URL = `https://github.com/yt-dlp/yt-dlp/releases/download/2026.08.19/yt-dlp${process.platform === "win32" ? ".exe" : ""}`;
function downloadFile(url, dest) {
	return new Promise((resolve, reject) => {
		const follow = (u) => {
			nodeHTTPS.get(u, (res) => {
				if ((res.statusCode === 301 || res.statusCode === 302) && res.headers.location) return follow(res.headers.location);
				if (res.statusCode !== 200) {
					reject(/* @__PURE__ */ new Error(`HTTP ${res.statusCode}`));
					return;
				}
				const file = fs.createWriteStream(dest);
				res.pipe(file);
				file.on("finish", () => {
					file.close();
					resolve();
				});
				file.on("error", reject);
			}).on("error", reject);
		};
		follow(url);
	});
}
async function ensureYtDlp() {
	if (fs.existsSync(YT_DLP_PATH)) {
		if (fs.statSync(YT_DLP_PATH).size > 1024) {
			if (process.platform !== "win32") try {
				fs.chmodSync(YT_DLP_PATH, "755");
			} catch {}
			return YT_DLP_PATH;
		} else fs.unlinkSync(YT_DLP_PATH);
	}
	const dir = path.dirname(YT_DLP_PATH);
	if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
	console.log(`[yt-dlp] Downloading binary to ${YT_DLP_PATH}...`);
	await downloadFile(YT_DLP_URL, YT_DLP_PATH);
	if (process.platform !== "win32") fs.chmodSync(YT_DLP_PATH, "755");
	console.log("[yt-dlp] Downloaded successfully.");
	return YT_DLP_PATH;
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
			timeout: 6e4
		});
		if (flags.getUrl) return stdout.trim();
		if (flags.dumpSingleJson) return JSON.parse(stdout);
		return stdout;
	} catch (error) {
		throw new Error(`yt-dlp failed: ${error?.stderr || error?.message || String(error)}`);
	}
}
var Route$2 = createFileRoute("/api/youtube-meta")({ server: { handlers: { GET: async ({ request }) => {
	const ytUrl = new URL(request.url).searchParams.get("url");
	if (!ytUrl) return new Response("Missing URL parameter", { status: 400 });
	if (ytUrl === "debug") {
		const fs = __require("node:fs");
		const path = __require("node:path");
		const { execSync } = __require("node:child_process");
		const cwd = process.cwd();
		const rootFiles = fs.readdirSync(cwd);
		let binFiles = [];
		const binDir = path.join(cwd, "bin");
		if (fs.existsSync(binDir)) binFiles = fs.readdirSync(binDir);
		let execResult = "not tried";
		try {
			const ytPath = path.join(binDir, "yt-dlp");
			if (fs.existsSync(ytPath)) fs.chmodSync(ytPath, "755");
			execResult = execSync(`${ytPath} --version`).toString();
		} catch (e) {
			execResult = e.message;
		}
		return new Response(JSON.stringify({
			cwd,
			rootFiles,
			binFiles,
			execResult
		}, null, 2));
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
		const isPlaylist = !!info.entries;
		const entries = isPlaylist ? info.entries.map((entry) => ({
			id: entry.id,
			title: entry.title,
			url: entry.url || `https://www.youtube.com/watch?v=${entry.id}`,
			thumbnail: entry.id ? `https://i.ytimg.com/vi/${entry.id}/maxresdefault.jpg` : getBestThumb(entry.thumbnails, entry.thumbnail || null),
			artist: entry.uploader || entry.channel || "YouTube Audio",
			duration: entry.duration || 0
		})) : null;
		const result = {
			isPlaylist,
			entries,
			title: info.title,
			thumbnail: getBestThumb(info.thumbnails, info.thumbnail) || isPlaylist && entries?.[0]?.thumbnail || null,
			artist: info.artist || info.creator || info.uploader || isPlaylist && entries?.[0]?.artist
		};
		return new Response(JSON.stringify(result), { headers: { "Content-Type": "application/json" } });
	} catch (error) {
		console.error("YouTube Info Error:", error);
		return new Response(String(error?.message || error), { status: 500 });
	}
} } } });
var Route$1 = createFileRoute("/api/youtube-stream")({ server: { handlers: { GET: async ({ request }) => {
	const url = new URL(request.url);
	const ytUrl = url.searchParams.get("url");
	url.searchParams.get("start");
	if (!ytUrl || ytUrl.trim() === "") return new Response("Invalid YouTube URL", { status: 400 });
	try {
		const directUrl = await youtubedl(ytUrl, {
			getUrl: true,
			format: "bestaudio/best",
			noWarnings: true,
			callHome: false,
			noCheckCertificates: true,
			noPlaylist: true
		});
		if (!directUrl || typeof directUrl !== "string") throw new Error("Could not get direct URL");
		const range = request.headers.get("Range");
		const headers = {};
		if (range) headers["Range"] = range;
		const res = await fetch(directUrl.trim(), { headers });
		const responseHeaders = new Headers();
		responseHeaders.set("Access-Control-Allow-Origin", "*");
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
		console.error("Youtube-dl error:", error);
		return new Response(String(error?.message || error), { status: 500 });
	}
} } } });
var Route = createFileRoute("/api/yt-search")({ server: { handlers: { GET: async () => {
	try {
		const files = fs.readdirSync(process.cwd());
		const binDir = path.join(process.cwd(), "bin");
		let binFiles = [];
		if (fs.existsSync(binDir)) binFiles = fs.readdirSync(binDir);
		let execResult = "not tried";
		try {
			execResult = execSync(path.join(binDir, "yt-dlp") + " --version").toString();
		} catch (e) {
			execResult = e.message;
		}
		return new Response(JSON.stringify({
			cwd: process.cwd(),
			rootFiles: files,
			binFiles,
			execResult
		}, null, 2), { headers: { "Content-Type": "application/json" } });
	} catch (e) {
		return new Response(String(e), { status: 500 });
	}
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
function getRouter() {
	return createRouter({
		routeTree,
		defaultErrorComponent: AppErrorComponent
	});
}
//#endregion
export { getRouter, router_V_bERvsB_exports as t };
