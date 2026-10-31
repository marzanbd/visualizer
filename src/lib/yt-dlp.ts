import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import fs from "node:fs";
import https from "node:https";

const execFileAsync = promisify(execFile);
const YT_DLP_PATH =
  process.platform === "win32"
    ? path.join(process.cwd(), "bin", "yt-dlp.exe")
    : "/tmp/yt-dlp";

const YT_DLP_URL = `https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp${
  process.platform === "win32" ? ".exe" : "_linux"
}`;

function downloadFile(url: string, dest: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const follow = (u: string, redirects = 0) => {
      if (redirects > 10) {
        reject(new Error("Too many redirects"));
        return;
      }
      https
        .get(
          u,
          {
            headers: { "User-Agent": "Mozilla/5.0" },
          },
          (res) => {
            if (
              res.statusCode &&
              res.statusCode >= 300 &&
              res.statusCode < 400 &&
              res.headers.location
            ) {
              res.resume();
              return follow(res.headers.location, redirects + 1);
            }
            if (res.statusCode !== 200) {
              res.resume();
              reject(new Error(`HTTP ${res.statusCode}`));
              return;
            }
            const file = fs.createWriteStream(dest);
            res.pipe(file);
            file.on("finish", () => {
              file.close(() => resolve());
            });
            file.on("error", reject);
          }
        )
        .on("error", reject);
    };
    follow(url);
  });
}

let downloadPromise: Promise<string> | null = null;

export async function ensureYtDlp(): Promise<string> {
  if (fs.existsSync(YT_DLP_PATH)) {
    const stats = fs.statSync(YT_DLP_PATH);
    if (stats.size > 5_000_000) {
      if (process.platform !== "win32") {
        try {
          fs.chmodSync(YT_DLP_PATH, "755");
        } catch {}
      }
      return YT_DLP_PATH;
    } else {
      try {
        fs.unlinkSync(YT_DLP_PATH);
      } catch {}
    }
  }

  if (!downloadPromise) {
    downloadPromise = (async () => {
      const dir = path.dirname(YT_DLP_PATH);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

      const tmpPath = `${YT_DLP_PATH}.tmp.${Date.now()}`;
      console.log(`[yt-dlp] Downloading binary from ${YT_DLP_URL} to ${tmpPath}...`);
      await downloadFile(YT_DLP_URL, tmpPath);

      if (process.platform !== "win32") {
        fs.chmodSync(tmpPath, "755");
      }

      if (fs.existsSync(YT_DLP_PATH)) {
        try {
          fs.unlinkSync(YT_DLP_PATH);
        } catch {}
      }
      fs.renameSync(tmpPath, YT_DLP_PATH);
      console.log("[yt-dlp] Downloaded successfully.");
      return YT_DLP_PATH;
    })().finally(() => {
      downloadPromise = null;
    });
  }

  return downloadPromise;
}

function formatFlags(flags: Record<string, any>): string[] {
  const args: string[] = [];
  for (const [key, value] of Object.entries(flags)) {
    const flagName = key.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
    if (typeof value === "boolean" && value) {
      args.push(`--${flagName}`);
    } else if (typeof value === "string" || typeof value === "number") {
      args.push(`--${flagName}`, String(value));
    }
  }
  return args;
}

export async function youtubedl(
  url: string,
  flags: Record<string, any> = {}
): Promise<any> {
  const binaryPath = await ensureYtDlp();
  const args = [url, ...formatFlags(flags)];

  try {
    const { stdout } = await execFileAsync(binaryPath, args, {
      maxBuffer: 50 * 1024 * 1024,
      timeout: 45000,
    });

    if (flags.getUrl) {
      return stdout.trim().split(/\r?\n/)[0]?.trim() || "";
    }
    if (flags.dumpSingleJson) {
      return JSON.parse(stdout);
    }
    return stdout;
  } catch (error: any) {
    throw new Error(
      `yt-dlp failed: ${error?.stderr || error?.message || String(error)}`
    );
  }
}
