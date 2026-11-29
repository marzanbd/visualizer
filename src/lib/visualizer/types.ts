export type VizMode = "spectrum" | "halo" | "ribbon" | "orbit" | "cyber" | "nebula";
export type VizSource = "idle" | "mic" | "file" | "demo" | "youtube";
export type ThemeId = "amber" | "tide" | "ember" | "frost" | "moss" | "noir";

export type VizTheme = {
  id: ThemeId;
  name: string;
  swatchClass: string;
  accentHex: string;
  low: [number, number, number];
  mid: [number, number, number];
  high: [number, number, number];
  glow: [number, number, number];
  bg: [number, number, number];
};

export const MODES: { id: VizMode; label: string }[] = [
  { id: "spectrum", label: "Bars" },
  { id: "halo", label: "Halo" },
  { id: "ribbon", label: "Wave" },
  { id: "orbit", label: "Orbit" },
  { id: "cyber", label: "Grid" },
  { id: "nebula", label: "Nebula" },
];
