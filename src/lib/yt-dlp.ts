import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";

const execFileAsync = promisify(execFile);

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
  const isWin = process.platform === "win32";
  const binary = isWin ? "yt-dlp.exe" : "yt-dlp";
  
  // In Vercel, process.cwd() is /var/task. The binary is copied there by Nitro includeFiles.
  const binaryPath = path.join(process.cwd(), "node_modules", "youtube-dl-exec", "bin", binary);
  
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
