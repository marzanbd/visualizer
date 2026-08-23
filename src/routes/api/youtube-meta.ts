import { createFileRoute } from "@tanstack/react-router";
import { youtubedl } from "@/lib/yt-dlp";

export const Route = createFileRoute("/api/youtube-meta")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const ytUrl = url.searchParams.get("url");

        if (!ytUrl) {
          return new Response("Missing URL parameter", { status: 400 });
        }
        
        if (ytUrl === "debug") {
          const fs = require("node:fs");
          const path = require("node:path");
          const { execSync } = require("node:child_process");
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
          } catch (e: any) {
             execResult = e.message;
          }
          return new Response(JSON.stringify({ cwd, rootFiles, binFiles, execResult }, null, 2));
        }

        try {
          const info = await youtubedl(ytUrl, {
            dumpSingleJson: true,
            noCheckCertificates: true,
            noWarnings: true,
            flatPlaylist: true, // Enables fetching playlist entries without downloading them
          });
          
          const getBestThumb = (thumbArray: any[], fallback: string | null) => {
            if (thumbArray && thumbArray.length > 0) {
              const maxRes = thumbArray.find(t => t.url && t.url.includes('maxresdefault'));
              if (maxRes) return maxRes.url;
              return thumbArray[thumbArray.length - 1].url || fallback;
            }
            return fallback;
          };

          const isPlaylist = !!(info as any).entries;
          const entries = isPlaylist ? (info as any).entries.map((entry: any) => ({
             id: entry.id,
             title: entry.title,
             url: entry.url || `https://www.youtube.com/watch?v=${entry.id}`,
             thumbnail: entry.id ? `https://i.ytimg.com/vi/${entry.id}/maxresdefault.jpg` : getBestThumb(entry.thumbnails, entry.thumbnail || null),
             artist: entry.uploader || entry.channel || "YouTube Audio",
             duration: entry.duration || 0,
          })) : null;

          const result = {
            isPlaylist,
            entries,
            title: (info as any).title,
            thumbnail: getBestThumb((info as any).thumbnails, (info as any).thumbnail) || (isPlaylist && entries?.[0]?.thumbnail) || null,
            artist: (info as any).artist || (info as any).creator || (info as any).uploader || (isPlaylist && entries?.[0]?.artist),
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
