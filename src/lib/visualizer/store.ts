import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ThemeId, VizMode, VizSource } from "./types";

export type PlaylistItem = {
  id: string;
  url: string;
  title: string;
  thumbnail: string | null;
  artist: string;
  duration: number;
};

export type RepeatMode = "off" | "all" | "one";

export type AuraState = {
  source: VizSource;
  playing: boolean;
  mode: VizMode;
  themeId: ThemeId;
  sensitivity: number;
  volume: number;
  fileName: string;
  duration: number;
  currentTime: number;
  thumbnail: string | null;
  artist: string | null;
  error: string | null;
  busy: boolean;
  playlistLoading: boolean;
  playlistTitle: string | null;
  uiPinned: boolean;
  fullscreen: boolean;
  panel: "none" | "more";
  queue: PlaylistItem[];
  queueIndex: number;
  shuffle: boolean;
  repeat: RepeatMode;
  ytMode: "music" | "video" | null;
  ytUrl: string | null;
  ytPlaylistId: string | null;
  tabAudioActive: boolean;
  realAudioActive: boolean;
  splitRatio: number;
  setQueue: (queue: PlaylistItem[]) => void;
  setQueueIndex: (index: number) => void;
  enqueue: (item: PlaylistItem) => void;
  setPlaylistLoading: (loading: boolean) => void;
  setPlaylistTitle: (title: string | null) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setSource: (source: VizSource) => void;
  setYtState: (mode: "music" | "video" | null, url: string | null) => void;
  setYtPlaylistId: (playlistId: string | null) => void;
  setRealAudioActive: (active: boolean) => void;
  setPlaying: (playing: boolean) => void;
  setMode: (mode: VizMode) => void;
  setThemeId: (themeId: ThemeId) => void;
  setSensitivity: (sensitivity: number) => void;
  setVolume: (volume: number) => void;
  setFileMeta: (
    name: string,
    duration: number,
    thumbnail?: string | null,
    artist?: string | null
  ) => void;
  setCurrentTime: (time: number) => void;
  setError: (error: string | null) => void;
  setBusy: (busy: boolean) => void;
  setUiPinned: (uiPinned: boolean) => void;
  setFullscreen: (fullscreen: boolean) => void;
  setPanel: (panel: "none" | "more") => void;
  setTabAudioActive: (active: boolean) => void;
  setSplitRatio: (ratio: number) => void;
  resetPlayback: () => void;
};

const VALID_THEMES = new Set<string>(["amber", "tide", "ember", "frost", "moss", "noir"]);

export const useAuraStore = create<AuraState>()(
  persist(
    (set) => ({
      source: "idle",
      playing: false,
      mode: "spectrum",
      themeId: "amber",
      sensitivity: 1.2,
      volume: 0.78,
      fileName: "",
      duration: 0,
      currentTime: 0,
      thumbnail: null,
      artist: null,
      error: null,
      busy: false,
      playlistLoading: false,
      playlistTitle: null,
      uiPinned: false,
      fullscreen: false,
      panel: "none",
      queue: [],
      queueIndex: 0,
      shuffle: false,
      repeat: "all",
      ytMode: null,
      ytUrl: null,
      ytPlaylistId: null,
      tabAudioActive: false,
      realAudioActive: false,
      splitRatio: 46,
      setQueue: (queue) => set({ queue }),
      setQueueIndex: (queueIndex) => set({ queueIndex }),
      enqueue: (item) => set((s) => ({ queue: [...s.queue, item] })),
      setPlaylistLoading: (playlistLoading) => set({ playlistLoading }),
      setPlaylistTitle: (playlistTitle) => set({ playlistTitle }),
      toggleShuffle: () => set((s) => ({ shuffle: !s.shuffle })),
      cycleRepeat: () =>
        set((s) => ({
          repeat: s.repeat === "all" ? "one" : s.repeat === "one" ? "off" : "all",
        })),
      setSource: (source) => set({ source, error: null }),
      setYtState: (ytMode, ytUrl) => set({ ytMode, ytUrl }),
      setYtPlaylistId: (ytPlaylistId) => set({ ytPlaylistId }),
      setRealAudioActive: (realAudioActive) => set({ realAudioActive }),
      setPlaying: (playing) => set({ playing }),
      setMode: (mode) => set({ mode }),
      setThemeId: (themeId) => set({ themeId }),
      setSensitivity: (sensitivity) => set({ sensitivity }),
      setVolume: (volume) => set({ volume }),
      setFileMeta: (name, duration, thumbnail = null, artist = null) =>
        set({ fileName: name, duration, thumbnail, artist }),
      setCurrentTime: (time) => set({ currentTime: time }),
      setError: (error) => set({ error }),
      setBusy: (busy) => set({ busy }),
      setUiPinned: (uiPinned) => set({ uiPinned }),
      setFullscreen: (fullscreen) => set({ fullscreen }),
      setPanel: (panel) => set({ panel }),
      setTabAudioActive: (tabAudioActive) => set({ tabAudioActive }),
      setSplitRatio: (splitRatio) =>
        set({ splitRatio: Math.max(28, Math.min(72, splitRatio)) }),
      resetPlayback: () =>
        set({
          playing: false,
          busy: false,
          playlistLoading: false,
          playlistTitle: null,
          fileName: "",
          duration: 0,
          currentTime: 0,
          thumbnail: null,
          artist: null,
          queue: [],
          queueIndex: 0,
          ytUrl: null,
          ytMode: null,
          ytPlaylistId: null,
        }),
    }),
    {
      name: "aura-viz",
      version: 6,
      migrate: (persistedState: unknown) => {
        const raw = (persistedState || {}) as Partial<AuraState>;
        const safeTheme: ThemeId =
          raw.themeId && VALID_THEMES.has(raw.themeId) ? raw.themeId : "amber";
        return {
          mode: raw.mode ?? "spectrum",
          themeId: safeTheme,
          sensitivity: raw.sensitivity ?? 1.2,
          volume: raw.volume ?? 0.78,
          splitRatio: raw.splitRatio ?? 46,
          shuffle: raw.shuffle ?? false,
          repeat: raw.repeat ?? "all",
        };
      },
      partialize: (s) => ({
        mode: s.mode,
        themeId: s.themeId,
        sensitivity: s.sensitivity,
        volume: s.volume,
        splitRatio: s.splitRatio,
        shuffle: s.shuffle,
        repeat: s.repeat,
      }),
    }
  )
);
