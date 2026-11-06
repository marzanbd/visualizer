import { createFileRoute } from "@tanstack/react-router";
import { youtubedl } from "@/lib/yt-dlp";
import { extractPlaylistId, extractVideoId, resolveYouTubeClientMeta } from "@/lib/youtube";

const CORS_JSON_HEADERS: Record<string, string> = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept",
  "Access-Control-Allow-Private-Network": "true",
};

export const Route = createFileRoute("/api/youtube-meta")({
  server: {
    handlers: {
      OPTIONS: async () => {
        return new Response(null, { status: 204, headers: CORS_JSON_HEADERS });
      },
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const ytUrl = url.searchParams.get("url");

        if (!ytUrl) {
          return new Response("Missing URL parameter", {
            status: 400,
            headers: CORS_JSON_HEADERS,
          });
        }

        const listId = extractPlaylistId(ytUrl);
        const videoId = extractVideoId(ytUrl);

        // Fast path for single videos (or YouTube Radio mixes RD... which aren't standard playlists):
        // Resolve in <150ms via oEmbed without spawning yt-dlp
        if (videoId && (!listId || listId.startsWith("RD"))) {
          try {
            const meta = await resolveYouTubeClientMeta(ytUrl, "single");
            return new Response(
              JSON.stringify({
                isPlaylist: false,
                entries: null,
                title: meta.title,
                thumbnail: meta.thumbnail,
                artist: meta.artist,
              }),
              {
                headers: CORS_JSON_HEADERS,
              }
            );
          } catch (err: any) {
            return new Response(String(err?.message || err), {
              status: 400,
              headers: CORS_JSON_HEADERS,
            });
          }
        }

        // Playlist path: try yt-dlp flatPlaylist, fallback to oEmbed
        try {
          const info = await youtubedl(ytUrl, {
            dumpSingleJson: true,
            noCheckCertificates: true,
            noWarnings: true,
            flatPlaylist: true,
            extractorArgs: "youtube:player_client=ios,android",
          });

          const getBestThumb = (thumbArray: any[], fallback: string | null) => {
            if (thumbArray && thumbArray.length > 0) {
              const maxRes = thumbArray.find(
                (t) => t.url && t.url.includes("maxresdefault")
              );
              if (maxRes) return maxRes.url;
              return thumbArray[thumbArray.length - 1].url || fallback;
            }
            return fallback;
          };

          const isPlaylist = Array.isArray((info as any).entries) && (info as any).entries.length > 0;
          const entries = isPlaylist
            ? (info as any).entries.map((entry: any) => ({
                id: entry.id,
                title: entry.title || "YouTube Track",
                url: entry.url?.startsWith("http")
                  ? entry.url
                  : `https://www.youtube.com/watch?v=${entry.id}`,
                thumbnail: entry.id
                  ? `https://i.ytimg.com/vi/${entry.id}/hqdefault.jpg`
                  : getBestThumb(entry.thumbnails, entry.thumbnail || null),
                artist: entry.uploader || entry.channel || "YouTube Audio",
                duration: entry.duration || 0,
              }))
            : null;

          const result = {
            isPlaylist,
            entries,
            title: (info as any).title || entries?.[0]?.title || "YouTube Track",
            thumbnail:
              getBestThumb((info as any).thumbnails, (info as any).thumbnail) ||
              (isPlaylist && entries?.[0]?.thumbnail) ||
              null,
            artist:
              (info as any).artist ||
              (info as any).creator ||
              (info as any).uploader ||
              (isPlaylist && entries?.[0]?.artist) ||
              "YouTube",
          };

          return new Response(JSON.stringify(result), {
            headers: CORS_JSON_HEADERS,
          });
        } catch {
          // Graceful fallback to client-side oEmbed resolver
          const meta = await resolveYouTubeClientMeta(ytUrl);
          return new Response(
            JSON.stringify({
              isPlaylist: false,
              entries: null,
              title: meta.title,
              thumbnail: meta.thumbnail,
              artist: meta.artist,
            }),
            {
              headers: CORS_JSON_HEADERS,
            }
          );
        }
      },
    },
  },
});
