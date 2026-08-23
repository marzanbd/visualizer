export type VizMode = "halo" | "spectrum" | "orbit" | "ribbon";
export type VizSource = "idle" | "mic" | "file" | "demo" | "youtube";
export type ThemeId = "tide" | "ember" | "frost" | "noir" | "moss";

export type VizTheme = {
  id: ThemeId;
  name: string;
  swatchClass: string;
  low: [number, number, number];
  mid: [number, number, number];
  high: [number, number, number];
  glow: [number, number, number];
  bg: [number, number, number];
};

export const MODES: { id: VizMode; label: string }[] = [
  { id: "halo", label: "Halo" },
  { id: "spectrum", label: "Bars" },
  { id: "orbit", label: "Orbit" },
  { id: "ribbon", label: "Wave" },
];
