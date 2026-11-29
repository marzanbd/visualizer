import { useEffect, useRef, useState } from "react";
import {
  AudioLines,
  ChevronDown,
  ChevronUp,
  ListMusic,
  Repeat,
  Repeat1,
  Shuffle,
  Trash2,
} from "lucide-react";
import { cn, formatTime } from "@/lib/utils";
import { useAuraStore } from "@/lib/visualizer/store";

export function PlaylistPanel({
  onPlayQueueItem,
  isOpen,
  onToggleOpen,
  onClearToSingle,
}: {
  onPlayQueueItem: (idx: number) => void;
  onNext: () => void;
  onPrev: () => void;
  isOpen?: boolean;
  onToggleOpen?: (open: boolean) => void;
  onClearToSingle?: () => void;
  hintTrigger?: number;
}) {
  const queue = useAuraStore((s) => s.queue);
  const queueIndex = useAuraStore((s) => s.queueIndex);
  const playing = useAuraStore((s) => s.playing);
  const playlistLoading = useAuraStore((s) => s.playlistLoading);
  const playlistTitle = useAuraStore((s) => s.playlistTitle);
  const shuffle = useAuraStore((s) => s.shuffle);
  const repeat = useAuraStore((s) => s.repeat);
  const toggleShuffle = useAuraStore((s) => s.toggleShuffle);
  const cycleRepeat = useAuraStore((s) => s.cycleRepeat);
  const setQueue = useAuraStore((s) => s.setQueue);
  const setQueueIndex = useAuraStore((s) => s.setQueueIndex);
  const setYtPlaylistId = useAuraStore((s) => s.setYtPlaylistId);
  const setPlaylistTitle = useAuraStore((s) => s.setPlaylistTitle);

  const [internalCollapsed, setInternalCollapsed] = useState(true);
  const collapsed = isOpen !== undefined ? !isOpen : internalCollapsed;
  const activeTrackRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!collapsed && activeTrackRef.current) {
      activeTrackRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [queueIndex, collapsed]);

  const togglePlaylist = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const nextCollapsed = !collapsed;
    if (onToggleOpen) {
      onToggleOpen(!nextCollapsed);
    } else {
      setInternalCollapsed(nextCollapsed);
    }
  };

  const clearPlaylistToSingle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onClearToSingle) {
      onClearToSingle();
      return;
    }
    const activeItem = queue[queueIndex];
    setQueue(activeItem ? [activeItem] : []);
    setQueueIndex(0);
    setYtPlaylistId(null);
    setPlaylistTitle(null);
  };

  const currentTrack = queue[queueIndex];
  const repeatLabel =
    repeat === "one" ? "Repeat one" : repeat === "all" ? "Repeat" : "No repeat";

  return (
    <section
      aria-label="Playlist queue"
      className={cn(
        "queue-drawer absolute inset-x-0 bottom-0 z-30 flex h-[58%] max-h-[64%] w-full flex-col border-t border-rule bg-paper-2 shadow-panel",
        collapsed ? "queue-drawer--collapsed" : "queue-drawer--open"
      )}
    >
      {/* Persistent 56px Queue Header Bar */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-rule-2 px-4 sm:px-5">
        <button
          type="button"
          onClick={togglePlaylist}
          aria-expanded={!collapsed}
          className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2 rounded-part py-1"
        >
          <span
            className="flex size-8 shrink-0 items-center justify-center rounded-part border border-rule bg-well text-accent"
            aria-hidden="true"
          >
            <ListMusic className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-ink">
              {playlistTitle || "Playlist queue"}
            </p>
            <p className="truncate text-xs text-muted">
              {currentTrack ? currentTrack.title : "Loading tracks…"}
            </p>
          </div>
        </button>

        {/* Compact Primary Queue Controls (never squeezes title on 375px phones) */}
        <div className="flex shrink-0 items-center gap-2">
          <span className="num rounded-pill border border-rule bg-well px-2.5 py-1 font-outlier text-xs text-ink-2">
            {queue.length > 0 ? `${queueIndex + 1} / ${queue.length}` : "0 / 0"}
          </span>

          <button
            type="button"
            onClick={togglePlaylist}
            title={collapsed ? "Open queue" : "Close queue"}
            aria-label={collapsed ? "Open playlist queue" : "Close playlist queue"}
            className="btn-machined min-h-9 px-3 text-xs"
          >
            <span>{collapsed ? "Queue" : "Hide"}</span>
            {collapsed ? (
              <ChevronUp className="size-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="size-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Expanded Queue Utility Strip (Shuffle, Repeat, Clear to Single) */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-rule-2 bg-paper px-4 py-1.5 sm:px-5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleShuffle();
            }}
            aria-label={shuffle ? "Disable shuffle" : "Enable shuffle"}
            aria-pressed={shuffle}
            className={cn(
              "btn-quiet min-h-8 px-2.5 text-xs",
              shuffle && "text-accent bg-accent-soft border-rule"
            )}
          >
            <Shuffle className="size-3.5" aria-hidden="true" />
            <span>Shuffle</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              cycleRepeat();
            }}
            aria-label={repeatLabel}
            aria-pressed={repeat !== "off"}
            className={cn(
              "btn-quiet min-h-8 px-2.5 text-xs",
              repeat !== "off" && "text-accent bg-accent-soft border-rule"
            )}
          >
            {repeat === "one" ? (
              <Repeat1 className="size-3.5" aria-hidden="true" />
            ) : (
              <Repeat className="size-3.5" aria-hidden="true" />
            )}
            <span>{repeatLabel}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={clearPlaylistToSingle}
          aria-label="Clear playlist queue and keep current track"
          className="btn-quiet min-h-8 px-2.5 text-xs hover:text-error"
        >
          <Trash2 className="size-3.5" aria-hidden="true" />
          <span>Clear</span>
        </button>
      </div>

      {/* Scrollable Track List */}
      <div className="studio-scroll flex-1 overflow-y-auto bg-paper px-2 py-2">
        {playlistLoading && queue.length <= 1 ? (
          <div className="flex flex-col gap-2 p-3" aria-busy="true" aria-label="Loading playlist tracks">
            {[0, 1, 2, 3].map((row) => (
              <div
                key={row}
                className="flex items-center gap-3 rounded-part px-3 py-2"
              >
                <div className="studio-skeleton size-10 shrink-0" />
                <div className="flex flex-1 flex-col gap-2">
                  <div className="studio-skeleton h-3.5 w-3/5" />
                  <div className="studio-skeleton h-3 w-2/5" />
                </div>
              </div>
            ))}
          </div>
        ) : queue.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-sm text-muted">
            <p>No tracks in queue yet.</p>
            <p className="text-xs">Paste a YouTube playlist URL from the source menu to fill this queue.</p>
          </div>
        ) : (
          <ul className="flex flex-col divide-y divide-rule-2" role="list">
            {queue.map((item, idx) => {
              const isActive = idx === queueIndex;
              return (
                <li key={`${item.id}-${idx}`}>
                  <button
                    ref={isActive ? activeTrackRef : undefined}
                    type="button"
                    onClick={() => onPlayQueueItem(idx)}
                    aria-current={isActive ? "true" : undefined}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-part px-3 py-2.5 text-left transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2",
                      isActive ? "bg-paper-2" : "hover:bg-paper-2"
                    )}
                  >
                    {/* Active machined vertical index bar or track number */}
                    <span className="flex w-6 shrink-0 items-center justify-center">
                      {isActive ? (
                        <span
                          className="h-5 w-1 rounded-pill bg-accent"
                          aria-hidden="true"
                        />
                      ) : (
                        <span className="num font-outlier text-xs text-muted">
                          {idx + 1}
                        </span>
                      )}
                    </span>

                    {/* Artwork */}
                    <span className="relative size-10 shrink-0 overflow-hidden rounded-part border border-rule-2 bg-well">
                      {item.thumbnail ? (
                        <img
                          src={item.thumbnail}
                          referrerPolicy="no-referrer"
                          loading={idx < 8 ? "eager" : "lazy"}
                          alt=""
                          width={40}
                          height={40}
                          onError={(e) => {
                            const target = e.currentTarget;
                            if (target.src.includes("maxresdefault")) {
                              target.src = target.src.replace("maxresdefault", "hqdefault");
                            } else if (target.src.includes("hqdefault")) {
                              target.src = target.src.replace("hqdefault", "mqdefault");
                            }
                          }}
                          className="size-full object-cover"
                        />
                      ) : (
                        <span className="flex size-full items-center justify-center text-muted">
                          <AudioLines className="size-4" aria-hidden="true" />
                        </span>
                      )}
                    </span>

                    {/* Track metadata */}
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block truncate text-sm font-medium leading-snug",
                          isActive ? "text-accent" : "text-ink"
                        )}
                      >
                        {item.title}
                      </span>
                      <span className="block truncate text-xs text-muted">
                        {item.artist}
                      </span>
                    </span>

                    {/* Status or Duration */}
                    <span className="shrink-0 text-right">
                      {isActive ? (
                        <span className="rounded-pill border border-rule bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent">
                          {playing ? "Playing" : "Paused"}
                        </span>
                      ) : item.duration > 0 ? (
                        <span className="num font-outlier text-xs text-muted">
                          {formatTime(item.duration)}
                        </span>
                      ) : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
