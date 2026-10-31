export type VizMode = "halo" | "spectrum" | "orbit" | "ribbon" | "cyber" | "nebula";
export type VizSource = "idle" | "mic" | "file" | "demo" | "youtube";
export type ThemeId = "tide" | "ember" | "frost" | "noir" | "moss" | "cyberpunk" | "amethyst";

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

export const MODES: { id: VizMode; label: string; badge?: string }[] = [
  { id: "spectrum", label: "Bars" },
  { id: "halo", label: "Halo" },
  { id: "ribbon", label: "Wave" },
  { id: "orbit", label: "Orbit" },
  { id: "cyber", label: "Cyber Grid", badge: "NEW" },
  { id: "nebula", label: "Nebula", badge: "NEW" },
];
