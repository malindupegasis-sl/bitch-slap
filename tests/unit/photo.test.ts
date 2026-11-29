import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fitWithin, MAX_PHOTO_SIDE } from '../../src/core/downscale';
import { faceBox, orderFaces, largestFace, type Pt } from '../../src/core/faceChoice';
import { cropLimits, clampCircle, dragCircle, scaleCircle, initialCircle } from '../../src/core/crop';
import { fitSimilarity, fitAffine3, anisotropy, apply, alignToHead, anchorsFromCircle, HEAD_TARGET, MAX_ANISOTROPY } from '../../src/core/faceAlign';
import { sampleSkin, skinShades, type RGB } from '../../src/core/skin';
import { toonify, lumaRange } from '../../src/core/toon';

describe('downscale', () => {
  it('fits a 12MP iPhone photo (4032×3024) to 1024 on the long side', () => {
    expect(fitWithin(4032, 3024)).toEqual({ width: 1024, height: 768, scale: 1024 / 4032 });
  });
  it('handles portrait orientation', () => {
    const s = fitWithin(3024, 4032);
    expect(s.width).toBe(768);
    expect(s.height).toBe(1024);
  });
  it('never upscales small photos', () => {
    expect(fitWithin(640, 480)).toEqual({ width: 640, height: 480, scale: 1 });
  });
  it('exactly max stays put', () => {
    expect(fitWithin(MAX_PHOTO_SIDE, 10).scale).toBe(1);
  });
  it('keeps extreme panoramas at least 1px', () => {
    const s = fitWithin(20000, 10);
    expect(s.width).toBe(1024);
    expect(s.height).toBe(1);
  });
  it('rejects zero/NaN sizes', () => {
    expect(() => fitWithin(0, 100)).toThrow();
    expect(() => fitWithin(NaN, 100)).toThrow();
  });
});

const square = (x: number, y: number, s: number): Pt[] => [
  { x, y }, { x: x + s, y }, { x, y: y + s }, { x: x + s, y: y + s },
];

describe('face choice', () => {
  it('computes a bounding box in pixels', () => {
    const b = faceBox(square(0.1, 0.2, 0.3), 1000, 500);
    expect(b.x).toBeCloseTo(100); expect(b.y).toBeCloseTo(100); expect(b.w).toBeCloseTo(300); expect(b.h).toBeCloseTo(150);
  });
  it('largest face wins', () => {
    const faces = [square(0, 0, 0.1), square(0.5, 0.5, 0.3), square(0.2, 0.2, 0.2)];
    expect(largestFace(faces, 1000, 1000)).toBe(1);
    expect(orderFaces(faces, 1000, 1000)).toEqual([1, 2, 0]);
  });
  it('compares by on-image area, not normalised area', () => {
    // wide image: a face wide in x beats one tall in y once pixels are counted
    const wide = [{ x: 0, y: 0 }, { x: 0.4, y: 0.1 }];
    const tall = [{ x: 0, y: 0 }, { x: 0.1, y: 0.35 }];
    expect(largestFace([tall, wide], 2000, 500)).toBe(1);
  });
  it('ties keep detection order; no faces → -1', () => {
    expect(orderFaces([square(0, 0, 0.2), square(0.5, 0.5, 0.2)], 100, 100)).toEqual([0, 1]);
    expect(largestFace([], 100, 100)).toBe(-1);
  });
});

describe('crop limits', () => {
  const W = 800, H = 600;
  it('limits radius between 8% of the short side (min 24px) and half of it', () => {
    expect(cropLimits(W, H)).toEqual({ rMin: 48, rMax: 300 });
    expect(cropLimits(200, 100).rMin).toBe(24);
    expect(cropLimits(30, 30)).toEqual({ rMin: 15, rMax: 15 }); // tiny image: min never exceeds max
  });
  it('keeps the circle inside the image', () => {
    expect(clampCircle({ cx: -50, cy: 9999, r: 100 }, W, H)).toEqual({ cx: 100, cy: 500, r: 100 });
  });
  it('clamps oversize and undersize radius', () => {
    expect(clampCircle({ cx: 400, cy: 300, r: 9999 }, W, H).r).toBe(300);
    expect(clampCircle({ cx: 400, cy: 300, r: 1 }, W, H).r).toBe(48);
  });
  it('drag moves and clamps', () => {
    const c = initialCircle(W, H);
    expect(dragCircle(c, 10, 0, W, H).cx).toBeCloseTo(c.cx + 10);
    expect(dragCircle(c, 5000, 0, W, H).cx).toBe(W - c.r);
  });
  it('pinch scales around the focus and respects limits', () => {
    const c = { cx: 400, cy: 300, r: 100 };
    const z = scaleCircle(c, 1.5, { x: 400, y: 300 }, W, H);
    expect(z).toEqual({ cx: 400, cy: 300, r: 150 });
    expect(scaleCircle(c, 100, { x: 400, y: 300 }, W, H).r).toBe(300);
    expect(scaleCircle(c, 0.01, { x: 400, y: 300 }, W, H).r).toBe(48);
    expect(scaleCircle(c, -1, { x: 0, y: 0 }, W, H)).toEqual(c);
  });
});

describe('face alignment', () => {
  it('recovers a known similarity transform', () => {
    const a = 2 * Math.cos(0.3), b = 2 * Math.sin(0.3);
    const T = { a, b, c: -b, d: a, tx: 10, ty: -5 };
    const src = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 3, y: 8 }];
    const dst = src.map((p) => apply(T, p));
    const F = fitSimilarity(src, dst);
    for (const k of ['a', 'b', 'tx', 'ty'] as const) expect(F[k]).toBeCloseTo(T[k], 6);
  });
  it('affine through three points is exact; collinear points → null', () => {
    const src = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 9 }];
    const dst = [{ x: 1, y: 2 }, { x: 30, y: 5 }, { x: 12, y: 40 }];
    const A = fitAffine3(src, dst)!;
    src.forEach((p, i) => { const q = apply(A, p); expect(q.x).toBeCloseTo(dst[i].x, 6); expect(q.y).toBeCloseTo(dst[i].y, 6); });
    expect(fitAffine3([{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 }], dst)).toBeNull();
  });
  it('straightens a turned face but caps the stretch', () => {
    // a 3/4 view: eyes squeezed horizontally
    const turned = { ...anchorsFromCircle(300, 300, 100) };
    turned.eyeL = { x: 285, y: 285 }; turned.eyeR = { x: 320, y: 285 }; turned.mouth = { x: 302, y: 353 };
    const T = alignToHead(turned);
    expect(anisotropy(T)).toBeLessThanOrEqual(MAX_ANISOTROPY + 1e-6);
    // eyes end up wider apart than a similarity would put them
    const S = fitSimilarity([turned.eyeL, turned.eyeR, turned.mouth], [HEAD_TARGET.eyeL, HEAD_TARGET.eyeR, HEAD_TARGET.mouth]);
    const gap = (M: typeof T) => apply(M, turned.eyeR).x - apply(M, turned.eyeL).x;
    expect(gap(T)).toBeGreaterThan(gap(S));
  });
  it('maps a manual crop layout onto the head targets', () => {
    const T = alignToHead(anchorsFromCircle(300, 300, 100));
    const e = apply(T, { x: 300 - 30, y: 300 - 15 });
    const m = apply(T, { x: 300, y: 300 + 53.4 });
    expect(e.x).toBeCloseTo(HEAD_TARGET.eyeL.x, 0);
    expect(e.y).toBeCloseTo(HEAD_TARGET.eyeL.y, 0);
    expect(m.y).toBeCloseTo(HEAD_TARGET.mouth.y, 0);
  });
});

describe('skin sampling', () => {
  it('takes the median after throwing out highlights and shadows', () => {
    const skin: RGB = { r: 92, g: 58, b: 40 }; // deep brown
    const samples: RGB[] = [
      ...Array.from({ length: 30 }, (_, i) => ({ r: skin.r + (i % 5) - 2, g: skin.g + (i % 3) - 1, b: skin.b })),
      ...Array.from({ length: 8 }, () => ({ r: 250, g: 245, b: 240 })), // specular highlights
      ...Array.from({ length: 8 }, () => ({ r: 10, g: 8, b: 8 })), // shadow / stubble
    ];
    const s = sampleSkin(samples)!;
    expect(Math.abs(s.r - skin.r)).toBeLessThanOrEqual(2);
    expect(Math.abs(s.g - skin.g)).toBeLessThanOrEqual(1);
    expect(s.b).toBe(skin.b);
  });
  it('returns null with no samples', () => {
    expect(sampleSkin([])).toBeNull();
  });
  it('shades keep the hue of dark skin (no greying)', () => {
    const base = { r: 92, g: 58, b: 40 };
    const { dark, mid, light } = skinShades(base);
    expect(mid).toEqual(base);
    expect(light.r / light.g).toBeCloseTo(base.r / base.g, 1);
    expect(light.r).toBeGreaterThan(base.r);
    // ratios preserved within rounding
    expect(dark.r / dark.g).toBeCloseTo(base.r / base.g, 1);
    expect(dark.r).toBeLessThan(base.r);
  });
});

function patch(c: RGB, n = 400, jitter = 18): Uint8ClampedArray {
  const px = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) {
    const j = ((i * 7919) % (2 * jitter + 1)) - jitter;
    px[i * 4] = c.r + j; px[i * 4 + 1] = c.g + j; px[i * 4 + 2] = c.b + j; px[i * 4 + 3] = 255;
  }
  return px;
}
const stats = (px: Uint8ClampedArray) => {
  let y = 0, ch = 0; const n = px.length / 4;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i], g = px[i + 1], b = px[i + 2];
    y += 0.299 * r + 0.587 * g + 0.114 * b;
    ch += Math.max(r, g, b) - Math.min(r, g, b);
  }
  return { y: y / n, chroma: ch / n };
};

describe('toon pass', () => {
  for (const [name, c] of [['dark', { r: 78, g: 50, b: 36 }], ['medium', { r: 176, g: 124, b: 92 }], ['light', { r: 236, g: 196, b: 172 }]] as const) {
    it(`keeps ${name} skin's brightness and never desaturates it`, () => {
      const px = patch(c);
      const before = stats(px);
      toonify(px);
      const after = stats(px);
      expect(Math.abs(after.y - before.y)).toBeLessThan(before.y * 0.06 + 2);
      expect(after.chroma).toBeGreaterThanOrEqual(before.chroma);
    });
  }
  it('band edges follow the face’s own luma range', () => {
    const r = lumaRange(patch({ r: 78, g: 50, b: 36 }));
    expect(r.hi).toBeLessThan(110);
    expect(r.hi - r.lo).toBeGreaterThanOrEqual(16);
  });
});

describe('bundled MediaPipe files', () => {
  it('committed wasm matches the installed @mediapipe/tasks-vision', () => {
    const h = (p: string) => createHash('sha256').update(readFileSync(p)).digest('hex');
    for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) {
      expect(h(`public/mediapipe/wasm/${f}`)).toBe(h(`node_modules/@mediapipe/tasks-vision/wasm/${f}`));
    }
  });
});

import { tileGrid, iou, dedupe, needsTiling } from '../../src/core/faceChoice';

describe('group photo tiling', () => {
  it('tiles cover the whole image with overlap', () => {
    const W = 1024, H = 422;
    const tiles = tileGrid(W, H, 240);
    expect(tiles.length).toBeGreaterThan(1);
    expect(tiles.length).toBeLessThanOrEqual(12);
    // every pixel column/row is inside some tile
    for (let x = 0; x < W; x += 7) expect(tiles.some((t) => x >= t.x && x < t.x + t.size)).toBe(true);
    for (let y = 0; y < H; y += 7) expect(tiles.some((t) => y >= t.y && y < t.y + t.size)).toBe(true);
    for (const t of tiles) { expect(t.x + t.size).toBeLessThanOrEqual(W); expect(t.y + t.size).toBeLessThanOrEqual(H); }
  });
  it('grows tiles to respect the tile cap', () => {
    expect(tileGrid(4000, 3000, 100, 0.3, 12).length).toBeLessThanOrEqual(12);
  });
  it('dedupe keeps the larger of overlapping detections', () => {
    const a = { x: 0, y: 0, w: 100, h: 100 }, b = { x: 10, y: 10, w: 80, h: 80 }, c = { x: 300, y: 0, w: 50, h: 50 };
    expect(iou(a, b)).toBeCloseTo(0.64);
    expect(dedupe([b, a, c])).toEqual([1, 2]);
  });
  it('only tiles when faces are missing or small', () => {
    expect(needsTiling([], 1024, 768)).toBe(true);
    expect(needsTiling([{ x: 0, y: 0, w: 60, h: 70 }], 1024, 768)).toBe(true);
    expect(needsTiling([{ x: 0, y: 0, w: 400, h: 450 }], 1024, 768)).toBe(false);
    expect(needsTiling([], 300, 300)).toBe(false);
  });
});

import { existsSync, readdirSync as ls } from 'node:fs';
describe('fixtures never ship', () => {
  it('dist/ contains no test fixture files (when built)', () => {
    if (!existsSync('dist')) return;
    const fixtures = new Set(ls('tests/fixtures'));
    const walk = (dir: string): string[] => ls(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : [e.name]));
    expect(walk('dist').filter((f) => fixtures.has(f))).toEqual([]);
  });
});
