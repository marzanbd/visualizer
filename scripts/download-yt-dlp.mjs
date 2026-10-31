import fs from "node:fs";
import https from "node:https";
import path from "node:path";

const isWin = process.platform === "win32";
const binName = isWin ? "yt-dlp.exe" : "yt-dlp_linux";
const url = "https://github.com/yt-dlp/yt-dlp/releases/latest/download/" + binName;
const destDir = path.join(process.cwd(), "bin");
const dest = path.join(destDir, isWin ? "yt-dlp.exe" : "yt-dlp");

if (!fs.existsSync(destDir)) {
  fs.mkdirSync(destDir, { recursive: true });
}

if (fs.existsSync(dest) && fs.statSync(dest).size > 5_000_000) {
  console.log("yt-dlp already exists in bin/ (" + fs.statSync(dest).size + " bytes)");
  process.exit(0);
}

console.log(`Downloading yt-dlp from ${url}...`);

function download(u, redirects = 0) {
  if (redirects > 10) {
    console.error("Too many redirects");
    process.exit(1);
  }
  https
    .get(u, { headers: { "User-Agent": "Mozilla/5.0" } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return download(res.headers.location, redirects + 1);
      }
      if (res.statusCode !== 200) {
        console.error(`HTTP ${res.statusCode}`);
        process.exit(1);
      }
      const file = fs.createWriteStream(dest);
      res.pipe(file);
      file.on("finish", () => {
        file.close(() => {
          console.log("Downloaded yt-dlp to bin/ (" + fs.statSync(dest).size + " bytes)");
          if (!isWin) fs.chmodSync(dest, "755");
        });
      });
    })
    .on("error", (err) => {
      try {
        fs.unlinkSync(dest);
      } catch {}
      console.error(err);
      process.exit(1);
    });
}

download(url);
