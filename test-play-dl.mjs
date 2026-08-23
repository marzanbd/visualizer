import youtubedl from "youtube-dl-exec";

async function test() {
  try {
    const url = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
    console.log("Testing stream...");
    
    const subprocess = youtubedl.exec(url, {
      format: "bestaudio/best",
      output: "-",
      noWarnings: true,
      noCallHome: true,
      noCheckCertificate: true,
      youtubeSkipDashManifest: true
    }, {
      stdio: ["ignore", "pipe", "ignore"]
    });

    let bytes = 0;
    subprocess.stdout.on("data", (chunk) => {
      bytes += chunk.length;
      if (bytes > 100000) {
        console.log("Stream is working, got bytes:", bytes);
        subprocess.kill();
        process.exit(0);
      }
    });
    
  } catch (e) {
    console.error("Failed:", e);
    process.exit(1);
  }
}

test();
