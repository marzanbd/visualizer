import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/yt-search")({
  server: {
    handlers: {
      GET: async () => {
        return new Response(
          JSON.stringify({
            status: "ok",
            engine: "client-browser-playback",
          }),
          {
            headers: { "Content-Type": "application/json" },
          }
        );
      },
    },
  },
});
