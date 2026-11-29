/** Largest side allowed before face processing (iPhone photos are huge). */
export const MAX_PHOTO_SIDE = 1024;

export interface Size { width: number; height: number; scale: number }

/** Fit (w, h) inside max×max keeping the aspect ratio. Never upscales. Integer sides ≥ 1. */
export function fitWithin(w: number, h: number, max = MAX_PHOTO_SIDE): Size {
  if (!(w > 0) || !(h > 0)) throw new Error(`bad image size ${w}×${h}`);
  const scale = Math.min(1, max / Math.max(w, h));
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
    scale,
  };
}
