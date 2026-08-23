import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import fs from "node:fs";

const execFileAsync = promisify(execFile);

function getExecutableBinaryPath(): string {
  const isWin = process.platform === "win32";
  const binary = isWin ? "yt-dlp.exe" : "yt-dlp";
  const sourcePath = path.join(process.cwd(), "node_modules", "youtube-dl-exec", "bin", binary);
  
  if (isWin) return sourcePath;
  
  // On Linux (Vercel), file system is read-only except /tmp, and binaries might lose execute permissions
  const tmpPath = path.join("/tmp", "yt-dlp");
  if (!fs.existsSync(tmpPath)) {
    try {
      fs.copyFileSync(sourcePath, tmpPath);
      fs.chmodSync(tmpPath, "755");
    } catch (e) {
      console.error("Failed to copy/chmod yt-dlp to /tmp:", e);
      return sourcePath;
    }
  }
  return tmpPath;
}

function formatFlags(flags: Record<string, any>): string[] {
  const args: string[] = [];
  for (const [key, value] of Object.entries(flags)) {
    // Convert camelCase to kebab-case
    const flagName = key.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
    if (typeof value === "boolean" && value) {
      args.push(`--${flagName}`);
    } else if (typeof value === "string" || typeof value === "number") {
      args.push(`--${flagName}`, String(value));
    }
  }
  return args;
}

export async function youtubedl(url: string, flags: Record<string, any> = {}): Promise<any> {
  const binaryPath = getExecutableBinaryPath();
  
  const args = [url, ...formatFlags(flags)];
  
  try {
    const { stdout } = await execFileAsync(binaryPath, args, { maxBuffer: 1024 * 1024 * 50 });
    
    if (flags.dumpSingleJson) {
      try {
        return JSON.parse(stdout);
      } catch (e) {
        return stdout;
      }
    }
    return stdout;
  } catch (error: any) {
    if (error.stdout && flags.dumpSingleJson) {
      try {
        return JSON.parse(error.stdout);
      } catch (e) {
        // ignore
      }
    }
    throw error;
  }
}
