import { useEffect, useRef, useState } from "react";
import { AudioEngine } from "@/lib/visualizer/audio-engine";
import { useAuraStore } from "@/lib/visualizer/store";

export function VideoView({ engine }: { engine: AudioEngine }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  const thumbnail = useAuraStore((s) => s.thumbnail);
  const source = useAuraStore((s) => s.source);

  useEffect(() => {
    // Check periodically if source is youtube
    const interval = setInterval(() => {
      setShow(engine.source === "youtube");
    }, 500);
    return () => clearInterval(interval);
  }, [engine]);

  useEffect(() => {
    if (!containerRef.current || !engine.videoElement || !show) return;
    
    const container = containerRef.current;
    const video = engine.videoElement as HTMLVideoElement;
    
    // Style the video
    video.style.width = "100%";
    video.style.height = "100%";
    video.style.objectFit = "cover";
    video.style.position = "absolute";
    video.style.opacity = "0.4"; // Behind visualizer, slightly transparent
    video.style.filter = "blur(4px)"; // Adds a nice aesthetic blur behind the visualizer

    container.appendChild(video);

    return () => {
      if (container.contains(video)) {
        container.removeChild(video);
      }
    };
  }, [engine, show]);

  if (!show) return null;

  return (
    <div 
      ref={containerRef} 
      className="absolute inset-0 size-full overflow-hidden pointer-events-none mix-blend-screen"
    >
      {source === "youtube" && thumbnail && (
        <img 
          src={thumbnail} 
          alt="Thumbnail" 
          className="absolute inset-0 size-full object-cover transition-opacity duration-1000"
        />
      )}
    </div>
  );
}
