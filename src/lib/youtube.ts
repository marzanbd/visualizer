/**
 * 100% Client-Side YouTube URL Parser & Metadata Resolver.
 * Runs directly in the user's web browser with zero server/database dependencies.
 */

export interface YouTubeClientMeta {
  videoId: string | null;
  playlistId: string | null;
  canonicalUrl: string;
  title: string;
  artist: string;
  thumbnail: string | null;
  playlistEntries?: any[];
}

const metaCache = new Map<string, { title: string; artist: string; thumbnail: string | null }>();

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

      // /shorts/ID, /embed/ID, /live/ID, /v/ID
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
    // Fallback regex
    const match = trimmed.match(/(?:v=|youtu\.be\/|embed\/|shorts\/|live\/)([a-zA-Z0-9_-]{11})/);
    if (match?.[1]) return match[1];
  }

  return null;
}

export function extractPlaylistId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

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

export function getThumbnailForVideoId(videoId: string, _highRes = false): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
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

  // 1. Try YouTube official oEmbed (CORS enabled in modern browsers)
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`;
    const res = await fetch(oembedUrl);
    if (res.ok) {
      const data = (await res.json()) as { title?: string; author_name?: string; thumbnail_url?: string };
      const result = {
        title: data.title || `YouTube Track (${videoId})`,
        artist: data.author_name || "YouTube",
        thumbnail: data.thumbnail_url || defaultThumb,
      };
      metaCache.set(videoId, result);
      return result;
    }
  } catch {
    // Fall through to noembed
  }

  // 2. Fallback to noembed.com (CORS-friendly public oEmbed proxy)
  try {
    const noembedUrl = `https://noembed.com/embed?url=${encodeURIComponent(watchUrl)}`;
    const res = await fetch(noembedUrl);
    if (res.ok) {
      const data = (await res.json()) as { title?: string; author_name?: string; thumbnail_url?: string };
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
    // Ignore network error, return graceful fallback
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

  // If a watch URL has a videoId AND an auto-generated YouTube Radio/Mix list (RD...),
  // treat it as a single song in "auto" mode so normal song links don't trigger unwanted playlists.
  const isRadioMixOnVideo = Boolean(videoId && rawListId && rawListId.startsWith("RD"));
  const playlistId =
    mode === "single" || (mode === "auto" && isRadioMixOnVideo) ? null : rawListId;

  if (videoId) {
    const meta = await fetchVideoMetaById(videoId);
    const canonicalUrl = playlistId
      ? `https://www.youtube.com/watch?v=${videoId}&list=${playlistId}`
      : `https://www.youtube.com/watch?v=${videoId}`;

    return {
      videoId,
      playlistId,
      canonicalUrl,
      title: meta.title,
      artist: meta.artist,
      thumbnail: meta.thumbnail,
    };
  }

  if (playlistId) {
    const playlistUrl = `https://www.youtube.com/playlist?list=${playlistId}`;
    let title = "YouTube Playlist";
    let artist = "YouTube";
    let thumbnail: string | null = null;
    let resolvedVideoId: string | null = null;
    let playlistEntries: any[] | undefined = undefined;

    // Fast attempt via local /api/youtube-meta
    try {
      const apiBase = getApiBaseUrl();
      const metaRes = await fetch(
        `${apiBase}/api/youtube-meta?url=${encodeURIComponent(playlistUrl)}`,
        { signal: AbortSignal.timeout(3000) }
      );
      if (metaRes.ok) {
        const pData = (await metaRes.json()) as any;
        if (pData?.entries && pData.entries.length > 0) {
          return {
            videoId: pData.entries[0].id,
            playlistId,
            canonicalUrl: pData.entries[0].url,
            title: pData.entries[0].title || pData.title || title,
            artist: pData.entries[0].artist || artist,
            thumbnail: pData.entries[0].thumbnail || null,
            playlistEntries: pData.entries,
          };
        }
      }
    } catch {
      // Fall through to fallback
    }

    try {
      const res = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(playlistUrl)}&format=json`
      );
      if (res.ok) {
        const data = (await res.json()) as {
          title?: string;
          author_name?: string;
          thumbnail_url?: string;
        };
        if (data.title) title = data.title;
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
        // Keep playlist-level metadata if first video lookup fails
      }
    }

    const canonicalUrl = resolvedVideoId
      ? `https://www.youtube.com/watch?v=${resolvedVideoId}&list=${playlistId}`
      : playlistUrl;

    return {
      videoId: resolvedVideoId,
      playlistId,
      canonicalUrl,
      title,
      artist,
      thumbnail,
    };
  }

  throw new Error("Invalid YouTube link. Please paste a valid video or playlist URL.");
}

const prewarmedVideoIds = new Set<string>();

export function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    const custom = (import.meta.env.VITE_API_URL as string) || "";
    if (custom) return custom.replace(/\/$/, "");
    if (
      window.location.hostname.endsWith(".web.app") ||
      window.location.hostname.endsWith(".firebaseapp.com")
    ) {
      return "https://staffing-pubmed-src-lloyd.trycloudflare.com";
    }
  }
  return "";
}

export function isStaticHostingEnv(): boolean {
  if (typeof window === "undefined") return false;
  // If an API base is configured/available, we have a live streaming backend
  if (getApiBaseUrl()) return false;
  return (
    window.location.hostname.endsWith(".web.app") ||
    window.location.hostname.endsWith(".firebaseapp.com")
  );
}

export function prewarmYouTubeStream(url: string) {
  if (typeof window === "undefined" || isStaticHostingEnv()) return;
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
