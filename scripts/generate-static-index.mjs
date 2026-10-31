import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

async function generateStaticIndex() {
  const serverEntry = path.resolve(".vercel/output/functions/__server.func/index.mjs");
  const outHtml = path.resolve(".vercel/output/static/index.html");

  if (!fs.existsSync(serverEntry)) {
    throw new Error(`Server entry not found at ${serverEntry}`);
  }

  const mod = await import(pathToFileURL(serverEntry).href);
  const app = mod.default;
  const res = await app.fetch(new Request("https://visualizer-of.web.app/"));
  const html = await res.text();

  fs.mkdirSync(path.dirname(outHtml), { recursive: true });
  fs.writeFileSync(outHtml, html, "utf8");
  console.log(`Generated static index.html (${html.length} bytes) -> ${outHtml}`);
}

generateStaticIndex().catch((err) => {
  console.error("Failed to generate static index.html:", err);
  process.exit(1);
});

