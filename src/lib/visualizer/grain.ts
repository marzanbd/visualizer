/**
 * Generates a subtle 160x160 procedural canvas grain tile and attaches it to `--grain`
 * on the document root, following the Ribbon nocturnal surface recipe.
 */
let applied = false;

export function applyStudioGrain(): void {
  if (applied || typeof document === "undefined") return;
  applied = true;
  try {
    const size = 160;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = ctx.createImageData(size, size);
    const data = img.data;
    let seed = 0x51a7c3;
    for (let i = 0; i < data.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const v = (seed >>> 24) & 0xff;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 28;
    }
    ctx.putImageData(img, 0, 0);
    const dataUrl = canvas.toDataURL("image/png");
    document.documentElement.style.setProperty("--grain", `url("${dataUrl}")`);
  } catch {
    // Non-critical visual texture
  }
}
