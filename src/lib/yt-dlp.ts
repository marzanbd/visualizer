import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import fs from "node:fs";
import https from "node:https";

const execFileAsync = promisify(execFile);
const YT_DLP_PATH = "/tmp/yt-dlp";
// Use a stable pinned version URL - won't expire
const YT_DLP_VERSION = "2026.08.19";
const YT_DLP_URL = `https://github.com/yt-dlp/yt-dlp/releases/download/${YT_DLP_VERSION}/yt-dlp`;

function downloadFile(url: string, dest: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const follow = (u: string) => {
      https
        .get(u, (res) => {
          if (
            (res.statusCode === 301 || res.statusCode === 302) &&
            res.headers.location
          ) {
            return follow(res.headers.location);
          }
          if (res.statusCode !== 200) {
            reject(new Error(`HTTP ${res.statusCode}`));
            return;
          }
          const file = fs.createWriteStream(dest);
          res.pipe(file);
          file.on("finish", () => {
            file.close();
            resolve();
          });
          file.on("error", reject);
        })
        .on("error", reject);
    };
    follow(url);
  });
}

async function ensureYtDlp(): Promise<string> {
  // On Windows, use local binary
  if (process.platform === "win32") {
    // Try local bin/ directory
    const localPath = path.join(process.cwd(), "bin", "yt-dlp.exe");
    if (fs.existsSync(localPath)) return localPath;
    // Try node_modules
    const nmPath = path.join(
      process.cwd(),
      "node_modules",
      "youtube-dl-exec",
      "bin",
      "yt-dlp.exe"
    );
    if (fs.existsSync(nmPath)) return nmPath;
    throw new Error("yt-dlp.exe not found");
  }

  // On Linux (Vercel): use /tmp
  if (fs.existsSync(YT_DLP_PATH)) {
    // Make sure it's executable
    try {
      fs.chmodSync(YT_DLP_PATH, "755");
    } catch {}
    return YT_DLP_PATH;
  }

  // Download yt-dlp to /tmp
  console.log("[yt-dlp] Downloading binary to /tmp...");
  await downloadFile(YT_DLP_URL, YT_DLP_PATH);
  fs.chmodSync(YT_DLP_PATH, "755");
  console.log("[yt-dlp] Downloaded successfully.");
  return YT_DLP_PATH;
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
      timeout: 60000,
    });

    if (flags.getUrl) {
      return stdout.trim();
    }
    if (flags.dumpSingleJson) {
      return JSON.parse(stdout);
    }
    return stdout;
  } catch (error: any) {
    throw new Error(`yt-dlp failed: ${error?.stderr || error?.message || String(error)}`);
  }
}
