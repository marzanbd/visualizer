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

        // Fast path for playlists via YouTube RSS/Atom feed:
        // Fetches all tracks, titles, IDs, and artists in <300ms without yt-dlp binary
        if (listId && !listId.startsWith("RD")) {
          try {
            const feedRes = await fetch(
              `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(listId)}`
            );
            if (feedRes.ok) {
              const xml = await feedRes.text();
              const titleMatch = xml.match(/<title>([^<]+)<\/title>/);
              const playlistTitle = titleMatch ? titleMatch[1] : "YouTube Playlist";
              const entries: any[] = [];
              const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
              let match;
              while ((match = entryRegex.exec(xml)) !== null) {
                const entryXml = match[1];
                const vidMatch = entryXml.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
                const tMatch = entryXml.match(/<title>([^<]+)<\/title>/);
                const authMatch = entryXml.match(/<name>([^<]+)<\/name>/);
                if (vidMatch) {
                  entries.push({
                    id: vidMatch[1],
                    title: tMatch ? tMatch[1] : `Track ${entries.length + 1}`,
                    url: `https://www.youtube.com/watch?v=${vidMatch[1]}`,
                    thumbnail: `https://i.ytimg.com/vi/${vidMatch[1]}/hqdefault.jpg`,
                    artist: authMatch ? authMatch[1] : "YouTube Audio",
                    duration: 0,
                  });
                }
              }
              if (entries.length > 0) {
                return new Response(
                  JSON.stringify({
                    isPlaylist: true,
                    entries,
                    title: playlistTitle,
                    thumbnail: entries[0].thumbnail,
                    artist: entries[0].artist,
                  }),
                  { headers: CORS_JSON_HEADERS }
                );
              }
            }
          } catch {
            // Fall through to yt-dlp / oEmbed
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
              const hq = thumbArray.find(
                (t) => t.url && t.url.includes("hqdefault")
              );
              if (hq) return hq.url;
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
              (isPlaylist && entries?.[0]?.thumbnail) ||
              getBestThumb((info as any).thumbnails, (info as any).thumbnail) ||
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
