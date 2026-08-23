import { createFileRoute } from "@tanstack/react-router";
import { youtubedl } from "@/lib/yt-dlp";

export const Route = createFileRoute("/api/youtube-stream")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const ytUrl = url.searchParams.get("url");
        const startStr = url.searchParams.get("start");

        if (!ytUrl || ytUrl.trim() === "") {
          return new Response("Invalid YouTube URL", { status: 400 });
        }

        try {
          const directUrl = await youtubedl(ytUrl, {
            getUrl: true,
            format: "bestaudio/best",
            noWarnings: true,
            callHome: false,
            noCheckCertificates: true,
            noPlaylist: true,
            extractorArgs: "youtube:player_client=ios,android", // Bypasses Vercel bot blocking and supports more tracks
          });

          if (!directUrl || typeof directUrl !== 'string') {
            throw new Error("Could not get direct URL");
          }

          const range = request.headers.get("Range");
          const headers: Record<string, string> = {};
          if (range) {
            headers["Range"] = range;
          }

          const res = await fetch(directUrl.trim(), { headers });

          // Forward all relevant headers
          const responseHeaders = new Headers();
          responseHeaders.set("Access-Control-Allow-Origin", "*");
          
          const copyHeaders = ["content-type", "content-length", "content-range", "accept-ranges"];
          copyHeaders.forEach(h => {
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
          console.error("Youtube-dl error:", error);
          return new Response(String(error?.message || error), { status: 500 });
        }
      },
    },
  },
});
