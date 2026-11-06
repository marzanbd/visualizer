import { createFileRoute } from "@tanstack/react-router";
import { youtubedl } from "@/lib/yt-dlp";
import { extractVideoId } from "@/lib/youtube";

const streamUrlCache = new Map<string, { directUrl: string; expiresAt: number }>();
const pendingLookups = new Map<string, Promise<string>>();

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Range, Content-Type, Accept",
  "Access-Control-Allow-Private-Network": "true",
  "Cross-Origin-Resource-Policy": "cross-origin",
};

async function resolveDirectStreamUrl(ytUrl: string): Promise<string> {
  const videoId = extractVideoId(ytUrl);
  const cacheKey = videoId || ytUrl.trim();
  const cleanUrl = videoId ? `https://www.youtube.com/watch?v=${videoId}` : ytUrl.trim();

  const cached = streamUrlCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.directUrl;
  }

  let pending = pendingLookups.get(cacheKey);
  if (!pending) {
    pending = (async () => {
      let directUrl = "";
      try {
        directUrl = await youtubedl(cleanUrl, {
          getUrl: true,
          format: "bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio/18/best",
          noWarnings: true,
          noCheckCertificates: true,
          noPlaylist: true,
          extractorArgs:
            "youtube:player_client=android_vr;player_skip=webpage,configs,initial_data",
        });
      } catch {
        directUrl = await youtubedl(cleanUrl, {
          getUrl: true,
          format: "bestaudio[ext=m4a]/bestaudio/18/best",
          noWarnings: true,
          noCheckCertificates: true,
          noPlaylist: true,
        });
      }

      if (!directUrl || typeof directUrl !== "string") {
        throw new Error("Could not resolve direct audio URL");
      }

      const trimmed = directUrl.trim();
      // Cache for 20 minutes so all HTTP Range requests & seeks are instant
      streamUrlCache.set(cacheKey, {
        directUrl: trimmed,
        expiresAt: Date.now() + 20 * 60 * 1000,
      });
      return trimmed;
    })().finally(() => {
      pendingLookups.delete(cacheKey);
    });
    pendingLookups.set(cacheKey, pending);
  }

  return pending;
}

export const Route = createFileRoute("/api/youtube-stream")({
  server: {
    handlers: {
      OPTIONS: async () => {
        return new Response(null, { status: 204, headers: CORS_HEADERS });
      },
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const ytUrl = url.searchParams.get("url");

        if (!ytUrl || ytUrl.trim() === "") {
          return new Response("Invalid YouTube URL", {
            status: 400,
            headers: CORS_HEADERS,
          });
        }

        try {
          const directUrl = await resolveDirectStreamUrl(ytUrl);
          if (url.searchParams.get("prewarm") === "1") {
            return new Response("ok", { status: 200, headers: CORS_HEADERS });
          }

          const range = request.headers.get("Range");
          const headers: Record<string, string> = {
            "User-Agent":
              "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/17.4",
          };
          if (range) {
            headers["Range"] = range;
          }

          let res = await fetch(directUrl, { headers });

          // If cached URL expired or returned 403, evict cache and retry once
          if (res.status === 403 || res.status === 404) {
            const videoId = extractVideoId(ytUrl);
            streamUrlCache.delete(videoId || ytUrl.trim());
            const freshUrl = await resolveDirectStreamUrl(ytUrl);
            res = await fetch(freshUrl, { headers });
          }

          const responseHeaders = new Headers(CORS_HEADERS);
          responseHeaders.set("Accept-Ranges", "bytes");

          const copyHeaders = [
            "content-type",
            "content-length",
            "content-range",
            "accept-ranges",
          ];
          copyHeaders.forEach((h) => {
            if (res.headers.has(h)) {
              responseHeaders.set(h, res.headers.get(h)!);
            }
          });

          return new Response(res.body as any, {
            status: res.status,
            statusText: res.statusText,
            headers: responseHeaders,
          });
        } catch (error: any) {
          console.error("YouTube stream error:", error);
          return new Response(String(error?.message || error), {
            status: 500,
            headers: CORS_HEADERS,
          });
        }
      },
    },
  },
});
