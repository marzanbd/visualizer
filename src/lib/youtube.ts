/**
 * Pure JS YouTube audio extractor using YouTube's internal Innertube API
 * No binaries, no external dependencies - works on any Node.js serverless environment
 */

const INNERTUBE_API_KEY = "AIzaSyAOghZGza2MQSZkY37cYAL85xNiRJSKHYg";

// iOS client bypasses age-gates and sign-in requirements
const IOS_CLIENT = {
  clientName: "IOS",
  clientVersion: "19.09.3",
  deviceMake: "Apple",
  deviceModel: "iPhone16,2",
  osName: "iPhone",
  osVersion: "17.5.1.21F90",
  clientFormFactor: "SMALL_FORM_FACTOR",
};

export async function getYouTubeAudioUrl(videoId: string): Promise<string> {
  const body = {
    videoId,
    context: {
      client: {
        ...IOS_CLIENT,
        hl: "en",
        gl: "US",
        utcOffsetMinutes: 0,
      },
    },
    contentCheckOk: true,
    racyCheckOk: true,
  };

  const res = await fetch(
    `https://www.youtube.com/youtubei/v1/player?key=${INNERTUBE_API_KEY}&prettyPrint=false`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "com.google.ios.youtube/19.09.3 (iPhone16,2; U; CPU iOS 17_5_1 like Mac OS X)",
        "X-YouTube-Client-Name": "5",
        "X-YouTube-Client-Version": IOS_CLIENT.clientVersion,
        "Origin": "https://www.youtube.com",
        "Accept-Language": "en-US,en;q=0.9",
      },
      body: JSON.stringify(body),
    }
  );

  if (!res.ok) {
    throw new Error(`Innertube API failed: ${res.status} ${res.statusText}`);
  }

  const data = await res.json();

  if (data.playabilityStatus?.status !== "OK") {
    throw new Error(
      `Video unavailable: ${data.playabilityStatus?.reason || "Unknown reason"}`
    );
  }

  const formats: any[] = data.streamingData?.adaptiveFormats || [];

  // Prefer audio-only formats, sorted by bitrate
  const audioFormats = formats
    .filter(
      (f) =>
        f.mimeType?.startsWith("audio/") &&
        f.url &&
        !f.mimeType.includes("opus")
    )
    .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));

  if (audioFormats.length === 0) {
    // fallback: try any format with audio
    const fallback = (data.streamingData?.formats || []).find(
      (f: any) => f.url
    );
    if (fallback?.url) return fallback.url;
    throw new Error("No audio stream found");
  }

  return audioFormats[0].url;
}

export async function getYouTubeInfo(videoId: string): Promise<{
  title: string;
  artist: string;
  thumbnail: string | null;
  duration: number;
}> {
  // Use oEmbed for basic info - simpler and more reliable
  const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
  
  try {
    const res = await fetch(oembedUrl, {
      headers: { "User-Agent": "Mozilla/5.0" }
    });
    if (res.ok) {
      const data = await res.json();
      return {
        title: data.title || "Unknown",
        artist: data.author_name || "YouTube",
        thumbnail: `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
        duration: 0,
      };
    }
  } catch {
    // fall through
  }
  
  return {
    title: "YouTube Track",
    artist: "YouTube Audio",
    thumbnail: `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
    duration: 0,
  };
}

function extractVideoId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname === "youtu.be") {
      return parsed.pathname.slice(1).split("?")[0];
    }
    return parsed.searchParams.get("v");
  } catch {
    return null;
  }
}

export { extractVideoId };
