import { createFileRoute } from "@tanstack/react-router";
import ytdl from "@distube/ytdl-core";

export const Route = createFileRoute("/api/youtube-stream")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const ytUrl = url.searchParams.get("url");

        if (!ytUrl || ytUrl.trim() === "") {
          return new Response("Invalid YouTube URL", { status: 400 });
        }

        try {
          const info = await ytdl.getInfo(ytUrl);
          const format = ytdl.chooseFormat(info.formats, { filter: "audioonly", quality: "highestaudio" });

          if (!format || !format.url) {
            throw new Error("Could not get direct URL");
          }

          const range = request.headers.get("Range");
          const headers: Record<string, string> = {};
          if (range) {
            headers["Range"] = range;
          }

          const res = await fetch(format.url, { headers });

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
          console.error("Youtube stream error:", error);
          return new Response(String(error?.message || error), { status: 500 });
        }
      },
    },
  },
});
