import type { ThemeId, VizTheme } from "./types";

export const THEMES: VizTheme[] = [
  {
    id: "tide",
    name: "Tide",
    swatchClass: "theme-swatch-tide",
    low: [19, 78, 74],
    mid: [45, 212, 191],
    high: [204, 251, 241],
    glow: [45, 212, 191],
    bg: [7, 7, 10],
  },
  {
    id: "ember",
    name: "Ember",
    swatchClass: "theme-swatch-ember",
    low: [124, 45, 18],
    mid: [251, 113, 133],
    high: [254, 215, 170],
    glow: [251, 113, 133],
    bg: [10, 6, 6],
  },
  {
    id: "frost",
    name: "Frost",
    swatchClass: "theme-swatch-frost",
    low: [30, 58, 95],
    mid: [125, 211, 252],
    high: [240, 249, 255],
    glow: [125, 211, 252],
    bg: [6, 8, 12],
  },
  {
    id: "noir",
    name: "Noir",
    swatchClass: "theme-swatch-noir",
    low: [63, 63, 70],
    mid: [212, 212, 216],
    high: [250, 250, 250],
    glow: [228, 228, 231],
    bg: [7, 7, 10],
  },
  {
    id: "moss",
    name: "Moss",
    swatchClass: "theme-swatch-moss",
    low: [20, 83, 45],
    mid: [134, 239, 172],
    high: [236, 252, 203],
    glow: [134, 239, 172],
    bg: [6, 9, 7],
  },
];

export function themeById(id: ThemeId): VizTheme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}
