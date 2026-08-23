import { createFileRoute } from "@tanstack/react-router";
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

export const Route = createFileRoute("/api/yt-search")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const files = fs.readdirSync(process.cwd());
          const binDir = path.join(process.cwd(), "bin");
          let binFiles = [];
          if (fs.existsSync(binDir)) {
            binFiles = fs.readdirSync(binDir);
          }
          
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
          }, null, 2), {
            headers: { "Content-Type": "application/json" }
          });
        } catch (e) {
          return new Response(String(e), { status: 500 });
        }
      },
    },
  },
});
