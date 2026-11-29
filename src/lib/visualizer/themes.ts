import type { ThemeId, VizTheme } from "./types";

export const THEMES: VizTheme[] = [
  {
    id: "amber",
    name: "Amber",
    swatchClass: "swatch-amber",
    accentHex: "#dfc094",
    low: [120, 88, 52],
    mid: [214, 173, 118],
    high: [248, 229, 196],
    glow: [223, 192, 148],
    bg: [7, 10, 17],
  },
  {
    id: "tide",
    name: "Tide",
    swatchClass: "swatch-tide",
    accentHex: "#5ac6ba",
    low: [20, 92, 92],
    mid: [78, 186, 176],
    high: [182, 238, 232],
    glow: [78, 186, 176],
    bg: [4, 15, 16],
  },
  {
    id: "ember",
    name: "Ember",
    swatchClass: "swatch-ember",
    accentHex: "#e48374",
    low: [126, 42, 42],
    mid: [216, 110, 96],
    high: [248, 196, 166],
    glow: [216, 110, 96],
    bg: [18, 8, 9],
  },
  {
    id: "frost",
    name: "Frost",
    swatchClass: "swatch-frost",
    accentHex: "#7bbde6",
    low: [28, 76, 122],
    mid: [104, 174, 224],
    high: [214, 236, 250],
    glow: [104, 174, 224],
    bg: [6, 11, 21],
  },
  {
    id: "moss",
    name: "Moss",
    swatchClass: "swatch-moss",
    accentHex: "#7cc88a",
    low: [30, 94, 52],
    mid: [104, 186, 120],
    high: [208, 240, 188],
    glow: [104, 186, 120],
    bg: [6, 15, 10],
  },
  {
    id: "noir",
    name: "Silver",
    swatchClass: "swatch-noir",
    accentHex: "#d5d8e0",
    low: [78, 84, 98],
    mid: [168, 174, 188],
    high: [236, 238, 244],
    glow: [196, 202, 214],
    bg: [10, 11, 13],
  },
];

export function themeById(id: ThemeId | string): VizTheme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}
