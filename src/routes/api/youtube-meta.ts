import { createFileRoute } from "@tanstack/react-router";
import ytdl from "@distube/ytdl-core";

export const Route = createFileRoute("/api/youtube-meta")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const ytUrl = url.searchParams.get("url");

        if (!ytUrl) {
          return new Response("Missing URL parameter", { status: 400 });
        }
        
        try {
          const info = await ytdl.getInfo(ytUrl);
          
          const getBestThumb = (thumbnails: any[]) => {
            if (!thumbnails || thumbnails.length === 0) return null;
            return thumbnails.sort((a, b) => b.width - a.width)[0].url;
          };

          const result = {
            isPlaylist: false, // ytdl-core only supports single videos
            entries: null,
            title: info.videoDetails.title,
            thumbnail: getBestThumb(info.videoDetails.thumbnails),
            artist: info.videoDetails.author.name,
          };
          
          return new Response(JSON.stringify(result), {
            headers: {
              "Content-Type": "application/json",
            },
          });
        } catch (error: any) {
          console.error("YouTube Info Error:", error);
          return new Response(String(error?.message || error), { status: 500 });
        }
      },
    }
  }
});
