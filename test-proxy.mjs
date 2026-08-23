import youtubedl from "youtube-dl-exec";
async function test() {
  const ytUrl = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
  console.log("Getting URL...");
  const directUrl = await youtubedl(ytUrl, { getUrl: true, format: "bestaudio/best" });
  console.log("Direct URL:", directUrl.trim());
  const res = await fetch(directUrl.trim(), { headers: { Range: "bytes=0-100" } });
  console.log("Status:", res.status);
  console.log("Content-Range:", res.headers.get("content-range"));
}
test();
