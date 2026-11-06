import { useState, useEffect, useRef } from "react";
import { ArrowDown, AudioLines, ListMusic, Music2, ChevronDown, ChevronUp, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuraStore } from "@/lib/visualizer/store";

export function PlaylistPanel({
  onPlayQueueItem,
  onNext,
  onPrev,
  isOpen,
  onToggleOpen,
  hintTrigger = 0,
}: {
  onPlayQueueItem: (idx: number) => void;
  onNext: () => void;
  onPrev: () => void;
  isOpen?: boolean;
  onToggleOpen?: (open: boolean) => void;
  hintTrigger?: number;
}) {
  const queue = useAuraStore((s) => s.queue);
  const queueIndex = useAuraStore((s) => s.queueIndex);
  const playing = useAuraStore((s) => s.playing);
  const setQueue = useAuraStore((s) => s.setQueue);
  const setQueueIndex = useAuraStore((s) => s.setQueueIndex);
  const setYtPlaylistId = useAuraStore((s) => s.setYtPlaylistId);
  const [internalCollapsed, setInternalCollapsed] = useState(true);
  const [hintDismissed, setHintDismissed] = useState(false);

  const collapsed = isOpen !== undefined ? !isOpen : internalCollapsed;

  // Show the animated arrow hint each time a new playlist link is loaded
  useEffect(() => {
    setHintDismissed(false);
  }, [hintTrigger]);

  // Dismiss hint automatically once the drawer is expanded
  useEffect(() => {
    if (!collapsed) {
      setHintDismissed(true);
    }
  }, [collapsed]);

  const activeTrackRef = useRef<HTMLButtonElement | null>(null);

  // Automatically scroll the currently playing track into view when drawer opens or track changes
  useEffect(() => {
    if (!collapsed && activeTrackRef.current) {
      activeTrackRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [queueIndex, collapsed]);

  const togglePlaylist = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!hintDismissed) {
      setHintDismissed(true);
    }
    const nextCollapsed = !collapsed;
    if (onToggleOpen) {
      onToggleOpen(!nextCollapsed);
    } else {
      setInternalCollapsed(nextCollapsed);
    }
  };

  const clearPlaylistToSingle = (e: React.MouseEvent) => {
    e.stopPropagation();
    const activeItem = queue[queueIndex];
    setQueue(activeItem ? [activeItem] : []);
    setQueueIndex(0);
    setYtPlaylistId(null);
  };

  const currentTrack = queue[queueIndex];

  return (
    <div
      className={cn(
        "absolute inset-x-0 bottom-0 z-40 flex w-full flex-col bg-bg/95 backdrop-blur-2xl border-t border-white/15 shadow-[0_-15px_50px_rgba(0,0,0,0.8)] transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]",
        "h-[62%] max-h-[70%]",
        collapsed ? "translate-y-[calc(100%-4rem)]" : "translate-y-0"
      )}
    >
      {/* Animated Arrow & Callout Indicator pointing down to the Playlist bar when a playlist link is loaded */}
      {!hintDismissed && collapsed && (
        <div
          onClick={togglePlaylist}
          className="absolute bottom-full mb-1.5 right-4 sm:right-6 z-50 flex cursor-pointer flex-col items-end animate-bounce select-none"
        >
          <div className="relative rounded-2xl border border-accent/40 bg-black/90 px-4 py-3 text-xs sm:text-sm font-medium text-white shadow-[0_12px_40px_rgba(0,0,0,0.85),0_0_24px_rgba(var(--accent),0.25)] backdrop-blur-2xl max-w-[270px] text-right leading-snug transition-transform hover:scale-[1.02]">
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-accent/15 to-transparent opacity-70" />
            <span className="relative z-10 block">
              <strong className="text-accent">
                Playlist Ready {queue.length > 1 ? `(${queue.length} Songs)` : ""}:
              </strong>{" "}
              Click here to open your playlist and play any song.
            </span>
          </div>
          <div className="mr-12 mt-0.5 flex flex-col items-center">
            <ArrowDown className="size-6 text-accent drop-shadow-[0_0_10px_rgba(var(--accent),0.8)]" />
            <ChevronDown className="-mt-3 size-5 text-accent/80 drop-shadow-[0_0_8px_rgba(var(--accent),0.6)]" />
          </div>
        </div>
      )}

      {/* Header (Always Visible) */}
      <div
        className="relative z-20 flex h-16 shrink-0 items-center justify-between px-5 sm:px-6 cursor-pointer hover:bg-white/[0.03] transition-colors"
        onClick={togglePlaylist}
      >
        <div className="flex items-center gap-3.5 flex-1 min-w-0">
          <div className="flex size-9 items-center justify-center rounded-lg bg-accent/10 shrink-0">
            <ListMusic className="size-4 text-accent" />
          </div>
          <div className="min-w-0">
            <h3 className="text-[11px] font-medium tracking-widest text-accent uppercase opacity-80">
              Up Next
            </h3>
            <p className="truncate text-sm font-semibold text-fg">
              {currentTrack ? currentTrack.title : "No Track"}
            </p>
          </div>
        </div>

        {/* Header Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 mr-0.5">
            <span className="text-xs font-mono font-medium text-accent">{queueIndex + 1}</span>
            <span className="text-[10px] text-muted/50">/</span>
            <span className="text-[10px] font-mono text-muted">{queue.length}</span>
          </div>

          <button
            type="button"
            onClick={clearPlaylistToSingle}
            title="Clear Queue & Keep Current Song"
            aria-label="Clear Queue"
            className="flex size-8 items-center justify-center rounded-full bg-white/5 text-muted/60 transition-all hover:bg-danger/20 hover:text-danger hover:scale-105 active:scale-95"
          >
            <Trash2 className="size-3.5" />
          </button>

          <button
            type="button"
            onClick={togglePlaylist}
            title={collapsed ? "Expand Playlist" : "Collapse Playlist"}
            aria-label={collapsed ? "Expand Playlist" : "Collapse Playlist"}
            className={cn(
              "flex size-8 items-center justify-center rounded-full transition-all hover:scale-105 active:scale-95",
              collapsed && !hintDismissed
                ? "bg-accent text-bg shadow-[0_0_20px_rgba(var(--accent),0.5)] animate-pulse"
                : "bg-white/5 text-muted hover:bg-white/15 hover:text-fg"
            )}
          >
            {collapsed ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          </button>

          {!collapsed && (
            <button
              type="button"
              onClick={togglePlaylist}
              title="Close Playlist View"
              aria-label="Close Playlist View"
              className="flex size-8 items-center justify-center rounded-full bg-white/5 text-muted transition-all hover:bg-white/15 hover:text-fg hover:scale-105 active:scale-95"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>

      {/* Track List (Drawer Content) */}
      <div className="relative z-10 flex-1 overflow-y-auto py-2 [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.25)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-white/20 hover:[&::-webkit-scrollbar-thumb]:bg-white/40 px-1">
        {queue.length <= 1 && (
          <div className="flex flex-col items-center justify-center py-10 gap-3 text-muted">
            <div className="size-6 animate-spin rounded-full border-2 border-accent border-t-transparent" />
            <p className="text-xs font-mono tracking-wide">Syncing YouTube playlist tracks...</p>
          </div>
        )}
        {queue.map((item, idx) => {
          const isActive = idx === queueIndex;
          const isPast = idx < queueIndex;

          return (
            <button
              key={idx}
              ref={isActive ? activeTrackRef : undefined}
              type="button"
              onClick={() => onPlayQueueItem(idx)}
              className={cn(
                "group flex w-full items-center gap-3 px-4 py-2.5 text-left transition-all duration-200",
                isActive
                  ? "bg-white/[0.06]"
                  : isPast
                    ? "opacity-40 hover:opacity-70"
                    : "hover:bg-white/[0.04]"
              )}
            >
              {/* Track Number / Playing Indicator */}
              <div className="flex w-5 shrink-0 items-center justify-center">
                {isActive ? (
                  <div className="flex items-end justify-center gap-[3px] h-4">
                    {playing ? (
                      <>
                        <span
                          className="w-1 rounded-full bg-accent origin-bottom animate-[eq-bar_0.7s_ease-in-out_infinite]"
                          style={{ height: "14px" }}
                        />
                        <span
                          className="w-1 rounded-full bg-accent origin-bottom animate-[eq-bar_0.5s_ease-in-out_infinite_0.1s]"
                          style={{ height: "16px" }}
                        />
                        <span
                          className="w-1 rounded-full bg-accent origin-bottom animate-[eq-bar_0.8s_ease-in-out_infinite_0.2s]"
                          style={{ height: "12px" }}
                        />
                        <span
                          className="w-1 rounded-full bg-accent origin-bottom animate-[eq-bar_0.6s_ease-in-out_infinite_0.3s]"
                          style={{ height: "15px" }}
                        />
                      </>
                    ) : (
                      <Music2 className="size-3.5 text-accent" />
                    )}
                  </div>
                ) : (
                  <span className="text-[11px] font-mono text-muted/40 group-hover:hidden">
                    {idx + 1}
                  </span>
                )}
              </div>

              {/* Thumbnail */}
              <div className="relative size-10 shrink-0 overflow-hidden rounded-lg bg-white/5">
                {item.thumbnail ? (
                  <img
                    src={item.thumbnail}
                    referrerPolicy="no-referrer"
                    alt={item.title}
                    onError={(e) => {
                      const target = e.currentTarget;
                      if (target.src.includes("maxresdefault")) {
                        target.src = target.src.replace("maxresdefault", "hqdefault");
                      } else if (target.src.includes("hqdefault")) {
                        target.src = target.src.replace("hqdefault", "mqdefault");
                      }
                    }}
                    className={cn(
                      "size-full object-cover transition-all duration-300",
                      isActive ? "brightness-110 saturate-110" : "brightness-75 group-hover:brightness-100"
                    )}
                  />
                ) : (
                  <div className="flex size-full items-center justify-center">
                    <AudioLines className="size-4 text-muted/40" />
                  </div>
                )}
                {isActive && <div className="absolute inset-0 rounded-lg ring-1 ring-accent/60" />}
              </div>

              {/* Text */}
              <div className="flex-1 min-w-0">
                <p
                  className={cn(
                    "truncate text-[13px] font-medium leading-snug transition-colors",
                    isActive ? "text-accent" : "text-fg/80 group-hover:text-fg"
                  )}
                >
                  {item.title}
                </p>
                <p className="truncate text-[11px] text-muted/50 mt-0.5 leading-none">
                  {item.artist}
                </p>
              </div>

              {/* Active pill */}
              {isActive && (
                <div className="shrink-0 rounded-full bg-accent/15 px-2 py-0.5">
                  <span className="text-[9px] font-bold uppercase tracking-widest text-accent">
                    {playing ? "Playing" : "Paused"}
                  </span>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
