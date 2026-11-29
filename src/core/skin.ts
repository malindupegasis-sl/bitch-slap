export interface RGB { r: number; g: number; b: number }

const luma = (c: RGB) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/**
 * The actual cheek colour: drop the brightest and darkest `trim` fraction (highlights, shadows,
 * stray hair/background), then take the per-channel median of what's left. No bucketing.
 */
export function sampleSkin(samples: readonly RGB[], trim = 0.2): RGB | null {
  if (!samples.length) return null;
  const sorted = [...samples].sort((a, b) => luma(a) - luma(b));
  const cut = Math.floor(sorted.length * trim);
  const kept = sorted.slice(cut, sorted.length - cut);
  const use = kept.length ? kept : sorted;
  return {
    r: Math.round(median(use.map((c) => c.r))),
    g: Math.round(median(use.map((c) => c.g))),
    b: Math.round(median(use.map((c) => c.b))),
  };
}

/** Scale a colour's brightness while keeping its hue and chroma ratio (no greying). */
function shade(c: RGB, k: number): RGB {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return { r: f(c.r), g: f(c.g), b: f(c.b) };
}

/** Lighten towards a warm white by t (0..1) — used for the highlight. */
function lighten(c: RGB, t: number): RGB {
  return { r: Math.round(c.r + (255 - c.r) * t), g: Math.round(c.g + (244 - c.g) * t), b: Math.round(c.b + (232 - c.b) * t) };
}

export const toCss = (c: RGB) => `rgb(${c.r},${c.g},${c.b})`;

/** Highlight / base / shadow for the toy shading, all derived from the one sampled colour. */
export function skinShades(base: RGB): { light: RGB; mid: RGB; dark: RGB } {
  return { light: lighten(base, 0.22), mid: base, dark: shade(base, 0.74) };
}
