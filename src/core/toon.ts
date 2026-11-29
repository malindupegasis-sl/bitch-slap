/**
 * Light cartoon pass for the face, in place on RGBA pixels.
 * - Posterises LUMA only (not RGB), with band edges spread across this face's own luma range,
 *   so darker skin gets as many bands as lighter skin and never flattens into grey.
 * - Boosts chroma a little in YCbCr, which keeps hue and never desaturates.
 * - Blends with the original so the person stays recognisable.
 */
export interface ToonOptions { levels: number; mix: number; chroma: number }
export const TOON: ToonOptions = { levels: 6, mix: 0.45, chroma: 1.18 };

export function lumaRange(px: Uint8ClampedArray, alphaMin = 128): { lo: number; hi: number } {
  const hist = new Uint32Array(256);
  let n = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < alphaMin) continue;
    const y = Math.round(0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]);
    hist[y]++; n++;
  }
  if (!n) return { lo: 0, hi: 255 };
  const pick = (q: number) => { let acc = 0; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= q * n) return v; } return 255; };
  const lo = pick(0.04), hi = pick(0.96);
  return hi - lo < 16 ? { lo: Math.max(0, lo - 8), hi: Math.min(255, hi + 8) } : { lo, hi };
}

export function toonify(px: Uint8ClampedArray, opt: ToonOptions = TOON): void {
  const { lo, hi } = lumaRange(px);
  const span = Math.max(1, hi - lo);
  const L = Math.max(2, opt.levels);
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i], g = px[i + 1], b = px[i + 2];
    const y = 0.299 * r + 0.587 * g + 0.114 * b;
    const cb = -0.168736 * r - 0.331264 * g + 0.5 * b;
    const cr = 0.5 * r - 0.418688 * g - 0.081312 * b;
    // quantise luma within the face's own range (centre of each band)
    const t = Math.min(1, Math.max(0, (y - lo) / span));
    const q = lo + ((Math.min(L - 1, Math.floor(t * L)) + 0.5) / L) * span;
    const y2 = y + (q - y) * opt.mix;
    const cb2 = cb * opt.chroma, cr2 = cr * opt.chroma;
    px[i] = y2 + 1.402 * cr2;
    px[i + 1] = y2 - 0.344136 * cb2 - 0.714136 * cr2;
    px[i + 2] = y2 + 1.772 * cb2;
  }
}
