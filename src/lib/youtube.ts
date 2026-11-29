/**
 * Client-Side & Chrome Extension YouTube URL Parser, Single Video Metadata,
 * and Full Playlist Queue Resolver.
 *
 * Inside the Chrome Extension (with host_permissions for *://*.youtube.com/*),
 * playlists resolve 100% locally with zero backend server dependency by parsing
 * YouTube's playlist HTML (ytInitialData), watch playlist panel (for Radio/Mix
 * and YT Music links), and Atom XML feeds.
 */

import type { PlaylistItem } from "./visualizer/store";

export interface YouTubeClientMeta {
  videoId: string | null;
  playlistId: string | null;
  playlistTitle?: string | null;
  canonicalUrl: string;
  title: string;
  artist: string;
  thumbnail: string | null;
  duration?: number;
  playlistEntries?: PlaylistItem[];
  startIndex?: number;
}

export interface YouTubeInputInspection {
  valid: boolean;
  videoId: string | null;
  playlistId: string | null;
  isRadioMix: boolean;
  isMusic: boolean;
  kind: "empty" | "invalid" | "single" | "playlist" | "video-in-playlist";
}

const metaCache = new Map<string, { title: string; artist: string; thumbnail: string | null }>();

export function isExtensionEnv(): boolean {
  if (typeof window === "undefined") return false;
  if (window.location.protocol === "chrome-extension:") return true;
  if (typeof chrome !== "undefined" && Boolean((chrome as any)?.runtime?.id)) return true;
  return false;
}

export function extractVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Direct 11-char ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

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
      if (
        parts.length >= 2 &&
        (parts[0] === "shorts" || parts[0] === "embed" || parts[0] === "live" || parts[0] === "v")
      ) {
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

export function extractPlaylistId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Direct playlist ID pasted directly (e.g. PL..., OLAK5uy_..., RD...)
  if (/^(PL|OLAK5uy_|RD|UU|LL|FL)[a-zA-Z0-9_-]{10,}$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
    const list = parsed.searchParams.get("list");
    return list && list.trim().length > 0 ? list.trim() : null;
  } catch {
    const match = trimmed.match(/[?&]list=([a-zA-Z0-9_-]+)/);
    return match?.[1] ?? null;
  }
}

export function isValidYouTubeUrl(input: string): boolean {
  return Boolean(extractVideoId(input) || extractPlaylistId(input));
}

export function inspectYouTubeInput(input: string): YouTubeInputInspection {
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      valid: false,
      videoId: null,
      playlistId: null,
      isRadioMix: false,
      isMusic: false,
      kind: "empty",
    };
  }
  const videoId = extractVideoId(trimmed);
  const playlistId = extractPlaylistId(trimmed);
  const isRadioMix = Boolean(playlistId && playlistId.startsWith("RD"));
  const isMusic = trimmed.includes("music.youtube.com");

  if (!videoId && !playlistId) {
    return { valid: false, videoId: null, playlistId: null, isRadioMix, isMusic, kind: "invalid" };
  }
  if (videoId && playlistId) {
    return { valid: true, videoId, playlistId, isRadioMix, isMusic, kind: "video-in-playlist" };
  }
  if (playlistId) {
    return { valid: true, videoId: null, playlistId, isRadioMix, isMusic, kind: "playlist" };
  }
  return { valid: true, videoId, playlistId: null, isRadioMix, isMusic, kind: "single" };
}

export function getThumbnailForVideoId(videoId: string, _highRes = false): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

/**
 * Performs a fetch that succeeds across CORS in Chrome Extensions (using host_permissions,
 * with a fallback proxy through the extension background service worker if needed).
 */
async function extensionFetchText(url: string, timeoutMs = 8000): Promise<string | null> {
  // 1. Direct fetch (works cleanly inside chrome-extension:// pages with host_permissions)
  try {
    const res = await fetch(url, {
      credentials: "omit",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.ok) {
      return await res.text();
    }
  } catch {
    // Fall through to service worker relay
  }

  // 2. Fallback via MV3 background service worker message
  if (typeof chrome !== "undefined" && (chrome as any)?.runtime?.sendMessage) {
    try {
      const response = await new Promise<{ ok: boolean; text?: string } | null>((resolve) => {
        (chrome as any).runtime.sendMessage(
          { type: "AURA_FETCH_TEXT", url },
          (res: { ok: boolean; text?: string } | undefined) => {
            if ((chrome as any).runtime?.lastError) {
              resolve(null);
            } else {
              resolve(res ?? null);
            }
          }
        );
      });
      if (response?.ok && response.text) {
        return response.text;
      }
    } catch {
      // Ignore worker relay failure
    }
  }

  return null;
}

async function extensionFetchPostJson(
  url: string,
  payload: unknown,
  timeoutMs = 8000
): Promise<any | null> {
  const bodyStr = JSON.stringify(payload);
  // 1. Direct POST fetch inside chrome-extension:// with host_permissions
  try {
    const res = await fetch(url, {
      method: "POST",
      credentials: "omit",
      headers: { "Content-Type": "application/json" },
      body: bodyStr,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // Fall through to service worker relay
  }

  // 2. Fallback via MV3 background service worker message
  if (typeof chrome !== "undefined" && (chrome as any)?.runtime?.sendMessage) {
    try {
      const response = await new Promise<{ ok: boolean; text?: string } | null>((resolve) => {
        (chrome as any).runtime.sendMessage(
          { type: "AURA_FETCH_POST", url, body: bodyStr },
          (res: { ok: boolean; text?: string } | undefined) => {
            if ((chrome as any).runtime?.lastError) {
              resolve(null);
            } else {
              resolve(res ?? null);
            }
          }
        );
      });
      if (response?.ok && response.text) {
        return JSON.parse(response.text);
      }
    } catch {
      // Ignore worker relay failure
    }
  }

  return null;
}

/**
 * Extracts balanced JSON object assigned to `ytInitialData` in a YouTube HTML page.
 */
function extractJsonAfterMarker(html: string, markers: string[]): any | null {
  for (const marker of markers) {
    const idx = html.indexOf(marker);
    if (idx === -1) continue;
    const start = html.indexOf("{", idx + marker.length);
    if (start === -1) continue;

    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < html.length; i++) {
      const ch = html[i];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === "\\") {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
      } else {
        if (ch === '"') {
          inString = true;
        } else if (ch === "{") {
          depth++;
        } else if (ch === "}") {
          depth--;
          if (depth === 0) {
            try {
              return JSON.parse(html.slice(start, i + 1));
            } catch {
              break;
            }
          }
        }
      }
    }
  }
  return null;
}

function readYtText(node: any): string {
  if (!node) return "";
  if (typeof node === "string") return node;
  if (typeof node.simpleText === "string") return node.simpleText;
  if (Array.isArray(node.runs)) {
    return node.runs.map((r: any) => r?.text ?? "").join("");
  }
  return "";
}

function parseDurationText(text: string): number {
  const clean = text.trim();
  if (!clean) return 0;
  const parts = clean.split(":").map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

function extractDurationFromLockup(vm: any): number {
  const overlays = vm?.contentImage?.thumbnailViewModel?.overlays;
  if (!Array.isArray(overlays)) return 0;
  for (const ov of overlays) {
    const badges =
      ov?.thumbnailBottomOverlayViewModel?.badges ||
      ov?.thumbnailOverlayBadgeViewModel?.thumbnailBadges;
    if (!Array.isArray(badges)) continue;
    for (const b of badges) {
      const txt = b?.thumbnailBadgeViewModel?.text;
      if (typeof txt === "string" && /^\d{1,2}:\d{2}(?::\d{2})?$/.test(txt.trim())) {
        return parseDurationText(txt);
      }
    }
  }
  return 0;
}

function extractContinuationTokenFromNode(node: any): string | null {
  if (!node || typeof node !== "object") return null;
  const tok =
    node.continuationItemViewModel?.continuationCommand?.innertubeCommand?.continuationCommand
      ?.token ||
    node.continuationItemRenderer?.continuationEndpoint?.continuationCommand?.token ||
    null;
  return typeof tok === "string" && tok.length > 0 ? tok : null;
}

function extractItemFromContainerElement(
  item: any,
  seen: Set<string>,
  currentCount: number
): PlaylistItem | null {
  if (!item || typeof item !== "object") return null;

  // Format A: YouTube 2026+ lockupViewModel
  const vm = item.lockupViewModel;
  if (
    vm &&
    typeof vm.contentId === "string" &&
    vm.contentId.length === 11 &&
    (!vm.contentType || vm.contentType === "LOCKUP_CONTENT_TYPE_VIDEO")
  ) {
    const vid = vm.contentId;
    if (seen.has(vid)) return null;
    seen.add(vid);
    const meta = vm.metadata?.lockupMetadataViewModel;
    const title =
      meta?.title?.content ||
      readYtText(meta?.title) ||
      `Track ${currentCount + 1}`;
    const rows = meta?.metadata?.contentMetadataViewModel?.metadataRows;
    const artist =
      rows?.[0]?.metadataParts?.[0]?.text?.content ||
      readYtText(rows?.[0]?.metadataParts?.[0]?.text) ||
      "YouTube";
    const durSec = extractDurationFromLockup(vm);
    return {
      id: vid,
      url: `https://www.youtube.com/watch?v=${vid}`,
      title: String(title),
      artist: String(artist),
      thumbnail: getThumbnailForVideoId(vid),
      duration: Number.isFinite(durSec) ? durSec : 0,
    };
  }

  // Format B: Classic playlistVideoRenderer / playlistPanelVideoRenderer
  const renderer = item.playlistVideoRenderer || item.playlistPanelVideoRenderer;
  if (renderer && typeof renderer.videoId === "string" && renderer.videoId.length === 11) {
    const vid = renderer.videoId;
    if (seen.has(vid)) return null;
    seen.add(vid);
    const title = readYtText(renderer.title) || `Track ${currentCount + 1}`;
    const artist =
      readYtText(renderer.shortBylineText) ||
      readYtText(renderer.longBylineText) ||
      "YouTube";
    const durSec =
      Number(renderer.lengthSeconds) ||
      parseDurationText(readYtText(renderer.lengthText)) ||
      0;
    return {
      id: vid,
      url: `https://www.youtube.com/watch?v=${vid}`,
      title,
      artist,
      thumbnail: getThumbnailForVideoId(vid),
      duration: Number.isFinite(durSec) ? durSec : 0,
    };
  }

  return null;
}

function collectFromPlaylistItemArray(
  items: any[],
  seen: Set<string>,
  entries: PlaylistItem[]
): string | null {
  let continuationToken: string | null = null;
  for (const item of items) {
    const parsed = extractItemFromContainerElement(item, seen, entries.length);
    if (parsed) {
      entries.push(parsed);
      continue;
    }
    const tok = extractContinuationTokenFromNode(item);
    if (tok) {
      continuationToken = tok;
    }
  }
  return continuationToken;
}

function collectPlaylistItemsFromInitialData(root: any): {
  playlistTitle: string | null;
  entries: PlaylistItem[];
  continuationToken: string | null;
} {
  const entries: PlaylistItem[] = [];
  const seen = new Set<string>();
  let playlistTitle: string | null = null;
  let continuationToken: string | null = null;

  if (root?.metadata?.playlistMetadataRenderer?.title) {
    playlistTitle = String(root.metadata.playlistMetadataRenderer.title);
  } else if (root?.header?.playlistHeaderRenderer?.title) {
    playlistTitle = readYtText(root.header.playlistHeaderRenderer.title) || null;
  } else if (root?.header?.pageHeaderRenderer?.pageTitle) {
    playlistTitle = String(root.header.pageHeaderRenderer.pageTitle);
  }

  // 1. Targeted extraction for /playlist?list=... or /youtubei/v1/browse VL responses
  // Walk all sectionListRenderer sections (in case a banner/chip bar occupies section 0)
  const sections =
    root?.contents?.twoColumnBrowseResultsRenderer?.tabs?.[0]?.tabRenderer?.content
      ?.sectionListRenderer?.contents;

  if (Array.isArray(sections)) {
    for (const sec of sections) {
      const secItems = sec?.itemSectionRenderer?.contents;
      if (!Array.isArray(secItems) || secItems.length === 0) continue;

      // Classic wrapper: itemSectionRenderer.contents[0].playlistVideoListRenderer.contents
      const classicList = secItems[0]?.playlistVideoListRenderer?.contents;
      if (Array.isArray(classicList) && classicList.length > 0) {
        const tok = collectFromPlaylistItemArray(classicList, seen, entries);
        if (tok) continuationToken = tok;
      } else {
        // 2026+ direct lockupViewModel list in itemSectionRenderer.contents
        const tok = collectFromPlaylistItemArray(secItems, seen, entries);
        if (tok) continuationToken = tok;
      }
      if (entries.length > 0) {
        return { playlistTitle, entries, continuationToken };
      }
    }
  }

  // 2. Targeted extraction for /watch?v=...&list=... playlist panel (handles RD Mix/Radio & YT Music watch queues)
  const watchPanel = root?.contents?.twoColumnWatchNextResults?.playlist?.playlist;
  if (watchPanel && Array.isArray(watchPanel.contents)) {
    if (!playlistTitle && watchPanel.title) {
      playlistTitle = readYtText(watchPanel.title) || null;
    }
    continuationToken = collectFromPlaylistItemArray(watchPanel.contents, seen, entries);
    if (entries.length > 0) {
      return { playlistTitle, entries, continuationToken };
    }
  }

  // 3. Targeted extraction for /youtubei/v1/browse continuation responses
  const actions = root?.onResponseReceivedActions;
  if (Array.isArray(actions)) {
    for (const act of actions) {
      const contItems = act?.appendContinuationItemsAction?.continuationItems;
      if (Array.isArray(contItems)) {
        const nextTok = collectFromPlaylistItemArray(contItems, seen, entries);
        if (nextTok) continuationToken = nextTok;
      }
    }
    if (entries.length > 0 || continuationToken) {
      return { playlistTitle, entries, continuationToken };
    }
  }

  // 4. Generic recursive fallback for any other YouTube playlist layout
  const stack: any[] = [root];
  while (stack.length > 0) {
    const node = stack.pop();
    if (!node || typeof node !== "object") continue;

    if (Array.isArray(node)) {
      for (let i = node.length - 1; i >= 0; i--) {
        stack.push(node[i]);
      }
      continue;
    }

    if (node.playlistPanelRenderer?.title && !playlistTitle) {
      playlistTitle = readYtText(node.playlistPanelRenderer.title) || null;
    }

    const parsed = extractItemFromContainerElement(node, seen, entries.length);
    if (parsed) {
      entries.push(parsed);
      continue;
    }

    const keys = Object.keys(node);
    for (let i = keys.length - 1; i >= 0; i--) {
      const val = node[keys[i]];
      if (val && typeof val === "object") {
        stack.push(val);
      }
    }
  }

  return { playlistTitle, entries, continuationToken };
}

function parseAtomFeedXml(xml: string): { playlistTitle: string | null; entries: PlaylistItem[] } {
  const entries: PlaylistItem[] = [];
  let playlistTitle: string | null = null;

  if (typeof DOMParser !== "undefined") {
    try {
      const doc = new DOMParser().parseFromString(xml, "application/xml");
      const feedTitle = doc.querySelector("feed > title")?.textContent?.trim();
      if (feedTitle) playlistTitle = feedTitle;

      const entryEls = Array.from(doc.getElementsByTagName("entry"));
      for (const el of entryEls) {
        const vid =
          el.getElementsByTagName("yt:videoId")[0]?.textContent?.trim() ||
          el.getElementsByTagName("videoId")[0]?.textContent?.trim();
        if (!vid || vid.length !== 11) continue;
        const title = el.getElementsByTagName("title")[0]?.textContent?.trim() || `Track ${entries.length + 1}`;
        const artist =
          el.getElementsByTagName("name")[0]?.textContent?.trim() || "YouTube";
        entries.push({
          id: vid,
          url: `https://www.youtube.com/watch?v=${vid}`,
          title,
          artist,
          thumbnail: getThumbnailForVideoId(vid),
          duration: 0,
        });
      }
      if (entries.length > 0) {
        return { playlistTitle, entries };
      }
    } catch {
      // Fall through to regex fallback
    }
  }

  const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
  let match: RegExpExecArray | null;
  while ((match = entryRegex.exec(xml)) !== null) {
    const chunk = match[1];
    const vid = chunk.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1]?.trim();
    if (!vid) continue;
    const title = chunk.match(/<title>([^<]+)<\/title>/)?.[1]?.trim() || `Track ${entries.length + 1}`;
    const artist = chunk.match(/<name>([^<]+)<\/name>/)?.[1]?.trim() || "YouTube";
    entries.push({
      id: vid,
      url: `https://www.youtube.com/watch?v=${vid}`,
      title,
      artist,
      thumbnail: getThumbnailForVideoId(vid),
      duration: 0,
    });
  }

  return { playlistTitle, entries };
}

/**
 * Resolves a YouTube or YouTube Music playlist directly inside the Chrome Extension
 * (CORS-free via host_permissions), supporting standard PL playlists (100+ tracks via
 * automatic continuation pagination), OLAK albums, and RD Mix/Radio queues.
 */
export async function resolvePlaylistDirectlyInExtension(
  playlistId: string,
  seedVideoId: string | null = null
): Promise<{ playlistTitle: string | null; entries: PlaylistItem[] }> {
  const markers = [
    "var ytInitialData = ",
    'window["ytInitialData"] = ',
    "ytInitialData = ",
  ];

  const isRadioMix = playlistId.startsWith("RD");
  const DEFAULT_CLIENT_VER = "2.20261125.00.00";

  const paginateFromFirstPage = async (
    firstPage: {
      playlistTitle: string | null;
      entries: PlaylistItem[];
      continuationToken: string | null;
    },
    opts?: { apiKey?: string | null; clientVer?: string; visitorData?: string }
  ) => {
    const allEntries: PlaylistItem[] = [...firstPage.entries];
    const seen = new Set(allEntries.map((it) => it.id));
    let nextToken = firstPage.continuationToken;
    const browseUrl = opts?.apiKey
      ? `https://www.youtube.com/youtubei/v1/browse?key=${encodeURIComponent(opts.apiKey)}&prettyPrint=false`
      : "https://www.youtube.com/youtubei/v1/browse?prettyPrint=false";
    const clientVer = opts?.clientVer || DEFAULT_CLIENT_VER;

    let pageCount = 1;
    const MAX_PAGES = 10; // Up to ~1,000 tracks
    while (nextToken && pageCount < MAX_PAGES) {
      const nextJson = await extensionFetchPostJson(
        browseUrl,
        {
          context: {
            client: {
              clientName: "WEB",
              clientVersion: clientVer,
              hl: "en",
              gl: "US",
              ...(opts?.visitorData ? { visitorData: opts.visitorData } : {}),
            },
          },
          continuation: nextToken,
        },
        7000
      );
      if (!nextJson) break;

      const actions = nextJson?.onResponseReceivedActions;
      let added = 0;
      let discoveredNext: string | null = null;
      if (Array.isArray(actions)) {
        for (const act of actions) {
          const contItems = act?.appendContinuationItemsAction?.continuationItems;
          if (Array.isArray(contItems)) {
            const before = allEntries.length;
            const tok = collectFromPlaylistItemArray(contItems, seen, allEntries);
            added += allEntries.length - before;
            if (tok) discoveredNext = tok;
          }
        }
      }
      if (added === 0 || !discoveredNext || discoveredNext === nextToken) {
        break;
      }
      nextToken = discoveredNext;
      pageCount++;
    }

    return { playlistTitle: firstPage.playlistTitle, entries: allEntries };
  };

  // 1. Primary (Fastest, Pure JSON, Full Pagination up to 1,000 tracks):
  // Direct YouTube InnerTube /youtubei/v1/browse with browseId = "VL" + playlistId
  if (!isRadioMix) {
    const browseJson = await extensionFetchPostJson(
      "https://www.youtube.com/youtubei/v1/browse?prettyPrint=false",
      {
        context: {
          client: {
            clientName: "WEB",
            clientVersion: DEFAULT_CLIENT_VER,
            hl: "en",
            gl: "US",
          },
        },
        browseId: playlistId.startsWith("VL") ? playlistId : `VL${playlistId}`,
      },
      8000
    );
    if (browseJson) {
      const firstPage = collectPlaylistItemsFromInitialData(browseJson);
      if (firstPage.entries.length > 0) {
        const visitorData =
          browseJson?.responseContext?.visitorData || undefined;
        return await paginateFromFirstPage(firstPage, {
          clientVer: DEFAULT_CLIENT_VER,
          visitorData,
        });
      }
    }
  }

  // 2. Fallback: Fetch playlist/watch HTML ytInitialData + continuation pagination
  const primaryUrl = isRadioMix
    ? seedVideoId
      ? `https://www.youtube.com/watch?v=${encodeURIComponent(seedVideoId)}&list=${encodeURIComponent(playlistId)}&hl=en`
      : `https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}&hl=en`
    : `https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}&hl=en`;

  const parseHtmlWithContinuations = async (html: string) => {
    const data = extractJsonAfterMarker(html, markers);
    if (!data) return { playlistTitle: null as string | null, entries: [] as PlaylistItem[] };

    const firstPage = collectPlaylistItemsFromInitialData(data);
    if (firstPage.entries.length === 0) {
      return { playlistTitle: firstPage.playlistTitle, entries: [] as PlaylistItem[] };
    }

    const apiKey = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/)?.[1] || null;
    const clientVer =
      html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/)?.[1] || DEFAULT_CLIENT_VER;
    const visitorData = html.match(/"VISITOR_DATA":"([^"]+)"/)?.[1] || undefined;

    return await paginateFromFirstPage(firstPage, { apiKey, clientVer, visitorData });
  };

  const primaryHtml = await extensionFetchText(primaryUrl, 9000);
  if (primaryHtml) {
    const parsed = await parseHtmlWithContinuations(primaryHtml);
    if (parsed.entries.length > 0) {
      return parsed;
    }
  }

  // 3. Fallback: Watch page ytInitialData (if standard playlist page was empty and we have a seed videoId)
  if (!isRadioMix && seedVideoId) {
    const watchHtml = await extensionFetchText(
      `https://www.youtube.com/watch?v=${encodeURIComponent(seedVideoId)}&list=${encodeURIComponent(playlistId)}&hl=en`,
      8000
    );
    if (watchHtml) {
      const parsed = await parseHtmlWithContinuations(watchHtml);
      if (parsed.entries.length > 0) {
        return parsed;
      }
    }
  }

  // 4. Last-resort fallback: Atom XML feed (capped by YouTube at 15 items)
  if (!isRadioMix) {
    const feedXml = await extensionFetchText(
      `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(playlistId)}`,
      5000
    );
    if (feedXml) {
      const parsed = parseAtomFeedXml(feedXml);
      if (parsed.entries.length > 0) {
        return parsed;
      }
    }
  }

  return { playlistTitle: null, entries: [] };
}

export async function fetchVideoMetaById(videoId: string): Promise<{
  title: string;
  artist: string;
  thumbnail: string;
}> {
  const cached = metaCache.get(videoId);
  if (cached && cached.thumbnail) {
    return {
      title: cached.title,
      artist: cached.artist,
      thumbnail: cached.thumbnail,
    };
  }

  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const defaultThumb = getThumbnailForVideoId(videoId);

  // 1. Official YouTube oEmbed
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`;
    const res = await fetch(oembedUrl, { signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      const data = (await res.json()) as {
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
      };
      const result = {
        title: data.title || `YouTube Track (${videoId})`,
        artist: data.author_name || "YouTube",
        thumbnail: data.thumbnail_url || defaultThumb,
      };
      metaCache.set(videoId, result);
      return result;
    }
  } catch {
    // Fall through
  }

  // 2. noembed fallback
  try {
    const noembedUrl = `https://noembed.com/embed?url=${encodeURIComponent(watchUrl)}`;
    const res = await fetch(noembedUrl, { signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      const data = (await res.json()) as {
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
      };
      if (data.title) {
        const result = {
          title: data.title,
          artist: data.author_name || "YouTube",
          thumbnail: data.thumbnail_url || defaultThumb,
        };
        metaCache.set(videoId, result);
        return result;
      }
    }
  } catch {
    // Graceful fallback
  }

  return {
    title: "YouTube Audio",
    artist: "YouTube",
    thumbnail: defaultThumb,
  };
}

export async function resolveYouTubeClientMeta(
  rawUrl: string,
  mode: "auto" | "single" | "playlist" = "auto"
): Promise<YouTubeClientMeta> {
  const videoId = extractVideoId(rawUrl);
  const rawListId = extractPlaylistId(rawUrl);

  // Treat auto-generated Radio/Mix lists (RD...) on a watch URL as single track in "auto" mode,
  // unless the user explicitly selected "playlist" mode.
  const isRadioMixOnVideo = Boolean(videoId && rawListId && rawListId.startsWith("RD"));
  const playlistId =
    mode === "single" || (mode === "auto" && isRadioMixOnVideo) ? null : rawListId;

  // Case 1: Playlist mode (with or without an initial videoId)
  if (playlistId) {
    const playlistUrl = `https://www.youtube.com/playlist?list=${playlistId}`;
    let playlistEntries: PlaylistItem[] | undefined = undefined;
    let playlistTitle: string | null = null;

    // 1A. Inside Chrome Extension: parse playlist directly with zero backend dependency!
    if (isExtensionEnv()) {
      try {
        const direct = await resolvePlaylistDirectlyInExtension(playlistId, videoId);
        if (direct.entries.length > 0) {
          playlistEntries = direct.entries;
          playlistTitle = direct.playlistTitle;
        }
      } catch {
        // Fall through to oEmbed + IFrame hydration
      }
    } else if (!isStaticHostingEnv()) {
      // 1B. Local / Web server mode: try /api/youtube-meta
      try {
        const apiBase = getApiBaseUrl();
        const metaRes = await fetch(
          `${apiBase}/api/youtube-meta?url=${encodeURIComponent(
            videoId ? `https://www.youtube.com/watch?v=${videoId}&list=${playlistId}` : playlistUrl
          )}`,
          { signal: AbortSignal.timeout(4000) }
        );
        const contentType = metaRes.headers.get("content-type") || "";
        if (metaRes.ok && contentType.includes("application/json")) {
          const pData = (await metaRes.json()) as any;
          if (Array.isArray(pData?.entries) && pData.entries.length > 0) {
            playlistEntries = pData.entries;
            playlistTitle = pData.title || null;
          }
        }
      } catch {
        // Fall through
      }
    }

    if (playlistEntries && playlistEntries.length > 0) {
      let startIndex = 0;
      if (videoId) {
        const foundIdx = playlistEntries.findIndex((item) => item.id === videoId);
        if (foundIdx >= 0) {
          startIndex = foundIdx;
        }
      }
      const active = playlistEntries[startIndex] || playlistEntries[0];
      return {
        videoId: active.id,
        playlistId,
        playlistTitle,
        canonicalUrl: active.url,
        title: active.title,
        artist: active.artist,
        thumbnail: active.thumbnail || getThumbnailForVideoId(active.id),
        duration: active.duration || 0,
        playlistEntries,
        startIndex,
      };
    }

    // 1C. Fallback if playlist HTML wasn't parsed yet (e.g., web without backend):
    // resolve the starting video metadata (via videoId or playlist oEmbed) and let IFrame hydrate
    if (videoId) {
      const meta = await fetchVideoMetaById(videoId);
      return {
        videoId,
        playlistId,
        playlistTitle,
        canonicalUrl: `https://www.youtube.com/watch?v=${videoId}&list=${playlistId}`,
        title: meta.title,
        artist: meta.artist,
        thumbnail: meta.thumbnail,
      };
    }

    let title = "YouTube Playlist";
    let artist = "YouTube";
    let thumbnail: string | null = null;
    let resolvedVideoId: string | null = null;

    try {
      const res = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(playlistUrl)}&format=json`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          title?: string;
          author_name?: string;
          thumbnail_url?: string;
        };
        if (data.title) {
          title = data.title;
          playlistTitle = data.title;
        }
        if (data.author_name) artist = data.author_name;
        if (data.thumbnail_url) thumbnail = data.thumbnail_url;
      }
    } catch {
      // Ignore oembed error
    }

    if (thumbnail) {
      const m = thumbnail.match(/\/vi(?:_webp)?\/([a-zA-Z0-9_-]{11})\//);
      if (m?.[1]) {
        resolvedVideoId = m[1];
      }
    }

    if (resolvedVideoId) {
      try {
        const firstMeta = await fetchVideoMetaById(resolvedVideoId);
        if (firstMeta.title && firstMeta.title !== "YouTube Audio") {
          title = firstMeta.title;
        }
        if (firstMeta.artist && firstMeta.artist !== "YouTube") {
          artist = firstMeta.artist;
        }
        thumbnail = firstMeta.thumbnail || thumbnail;
      } catch {
        // Keep playlist metadata
      }
    }

    return {
      videoId: resolvedVideoId,
      playlistId,
      playlistTitle,
      canonicalUrl: resolvedVideoId
        ? `https://www.youtube.com/watch?v=${resolvedVideoId}&list=${playlistId}`
        : playlistUrl,
      title,
      artist,
      thumbnail,
    };
  }

  // Case 2: Single video mode
  if (videoId) {
    const meta = await fetchVideoMetaById(videoId);
    return {
      videoId,
      playlistId: null,
      canonicalUrl: `https://www.youtube.com/watch?v=${videoId}`,
      title: meta.title,
      artist: meta.artist,
      thumbnail: meta.thumbnail,
    };
  }

  throw new Error("Invalid YouTube link. Paste a valid YouTube video or playlist URL.");
}

const prewarmedVideoIds = new Set<string>();

export function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    if (isExtensionEnv()) return "";
    const custom = (import.meta.env.VITE_API_URL as string) || "";
    if (custom) return custom.replace(/\/$/, "");
  }
  return "";
}

export function isStaticHostingEnv(): boolean {
  if (typeof window === "undefined") return false;
  if (isExtensionEnv()) return true;
  if (getApiBaseUrl()) return false;
  return (
    window.location.hostname.endsWith(".web.app") ||
    window.location.hostname.endsWith(".firebaseapp.com") ||
    window.location.protocol === "file:"
  );
}

export function prewarmYouTubeStream(url: string) {
  if (typeof window === "undefined" || isStaticHostingEnv() || isExtensionEnv()) return;
  const vid = extractVideoId(url);
  if (!vid || prewarmedVideoIds.has(vid)) return;
  prewarmedVideoIds.add(vid);
  const cleanUrl = `https://www.youtube.com/watch?v=${vid}`;
  const base = getApiBaseUrl();
  void fetch(`${base}/api/youtube-stream?prewarm=1&url=${encodeURIComponent(cleanUrl)}`, {
    signal: AbortSignal.timeout(4000),
  }).catch(() => {
    prewarmedVideoIds.delete(vid);
  });
}
