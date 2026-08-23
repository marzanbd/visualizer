import fs from "fs";
import https from "https";
import path from "path";
import { execSync } from "child_process";

const isWin = process.platform === "win32";
const binName = isWin ? "yt-dlp.exe" : "yt-dlp";
const url = "https://github.com/yt-dlp/yt-dlp/releases/latest/download/" + binName;
const destDir = path.join(process.cwd(), "bin");
const dest = path.join(destDir, binName);

if (!fs.existsSync(destDir)) {
  fs.mkdirSync(destDir, { recursive: true });
}

console.log(`Downloading yt-dlp from ${url}...`);

const file = fs.createWriteStream(dest);

https.get(url, (res) => {
  if (res.statusCode === 301 || res.statusCode === 302) {
    https.get(res.headers.location, (res2) => {
      res2.pipe(file);
      file.on("finish", () => {
        file.close();
        console.log("Downloaded yt-dlp to bin/");
        if (!isWin) fs.chmodSync(dest, "755");
      });
    });
  } else {
    res.pipe(file);
    file.on("finish", () => {
      file.close();
      console.log("Downloaded yt-dlp to bin/");
      if (!isWin) fs.chmodSync(dest, "755");
    });
  }
}).on("error", (err) => {
  fs.unlinkSync(dest);
  console.error(err);
  process.exit(1);
});
