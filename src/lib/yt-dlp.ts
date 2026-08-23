import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import fs from "node:fs";
import https from "node:https";

const execFileAsync = promisify(execFile);
const YT_DLP_PATH = process.platform === "win32" ? path.join(process.cwd(), "bin", "yt-dlp.exe") : "/tmp/yt-dlp";
// Use a stable pinned version URL - won't expire
const YT_DLP_VERSION = "2026.08.19";
const YT_DLP_URL = `https://github.com/yt-dlp/yt-dlp/releases/download/${YT_DLP_VERSION}/yt-dlp${process.platform === "win32" ? ".exe" : "_linux"}`;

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
  // Check if binary already exists at target path
  if (fs.existsSync(YT_DLP_PATH)) {
    const stats = fs.statSync(YT_DLP_PATH);
    if (stats.size > 10000000) { // yt-dlp_linux is ~30MB, only accept if it's a fully downloaded binary
      if (process.platform !== "win32") {
        try { fs.chmodSync(YT_DLP_PATH, "755"); } catch {}
      }
      return YT_DLP_PATH;
    } else {
      try { fs.unlinkSync(YT_DLP_PATH); } catch {} // Remove corrupt/partial file
    }
  }

  // Ensure directory exists (important for Windows local bin folder)
  const dir = path.dirname(YT_DLP_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  // Download yt-dlp to a temporary file first
  const tmpPath = `${YT_DLP_PATH}.tmp.${Date.now()}`;
  console.log(`[yt-dlp] Downloading binary to ${tmpPath}...`);
  await downloadFile(YT_DLP_URL, tmpPath);
  
  if (process.platform !== "win32") {
    fs.chmodSync(tmpPath, "755");
  }
  
  // Atomically rename to the final path
  fs.renameSync(tmpPath, YT_DLP_PATH);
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
