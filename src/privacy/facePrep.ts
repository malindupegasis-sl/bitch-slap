import { anchorsFromCircle, anchorsFromLandmarks, LM } from '../core/faceAlign';
import type { Pt } from '../core/faceChoice';
import type { Circle } from '../core/crop';
import { sampleSkin, type RGB } from '../core/skin';
import { toonify } from '../core/toon';
import type { PreparedFace } from './types';

const TEX_MAX = 512;
const FEATHER_STEPS = 14;

interface Rect { x: number; y: number; w: number; h: number }

function cropCanvas(photo: HTMLCanvasElement, r: Rect): { canvas: HTMLCanvasElement; k: number } {
  const k = Math.min(1, TEX_MAX / Math.max(r.w, r.h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(r.w * k));
  c.height = Math.max(1, Math.round(r.h * k));
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(photo, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
  return { canvas: c, k };
}

function toon(c: HTMLCanvasElement): void {
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  const img = ctx.getImageData(0, 0, c.width, c.height);
  toonify(img.data);
  ctx.putImageData(img, 0, 0);
}

/**
 * Feather the edge: draw the outline shrunk towards its centre in many faint steps,
 * then keep the face only where the mask is. (Canvas `filter: blur` isn't reliable in Safari.)
 */
function feather(c: HTMLCanvasElement, outline: Pt[], softness: number): void {
  const m = document.createElement('canvas');
  m.width = c.width; m.height = c.height;
  const mc = m.getContext('2d')!;
  let cx = 0, cy = 0;
  for (const p of outline) { cx += p.x; cy += p.y; }
  cx /= outline.length; cy /= outline.length;
  mc.fillStyle = '#fff';
  mc.globalAlpha = 1 / FEATHER_STEPS * 1.6;
  for (let i = 0; i < FEATHER_STEPS; i++) {
    const s = 1 - softness * (i / (FEATHER_STEPS - 1));
    mc.beginPath();
    outline.forEach((p, j) => {
      const x = cx + (p.x - cx) * s, y = cy + (p.y - cy) * s;
      if (j) mc.lineTo(x, y); else mc.moveTo(x, y);
    });
    mc.closePath();
    mc.fill();
  }
  const ctx = c.getContext('2d')!;
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(m, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  m.width = 0;
}

function sampleAround(c: HTMLCanvasElement, pts: Pt[], radius: number): RGB | null {
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  const out: RGB[] = [];
  for (const p of pts) {
    const x0 = Math.max(0, Math.round(p.x - radius)), y0 = Math.max(0, Math.round(p.y - radius));
    const w = Math.min(c.width - x0, Math.round(radius * 2)), h = Math.min(c.height - y0, Math.round(radius * 2));
    if (w <= 0 || h <= 0) continue;
    const d = ctx.getImageData(x0, y0, w, h).data;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) out.push({ r: d[i], g: d[i + 1], b: d[i + 2] });
  }
  return sampleSkin(out);
}

const FALLBACK_SKIN: RGB = { r: 214, g: 160, b: 124 };

/** Prepare a detected face for the mesh. `lm` is normalised MediaPipe landmarks. */
export function prepareDetected(photo: HTMLCanvasElement, lm: Pt[]): PreparedFace {
  const W = photo.width, H = photo.height;
  const P = (i: number): Pt => ({ x: lm[i].x * W, y: lm[i].y * H });
  const oval = LM.oval.map(P);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of oval) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  const mx = (x1 - x0) * 0.04, my = (y1 - y0) * 0.04;
  const crop: Rect = {
    x: Math.max(0, x0 - mx), y: Math.max(0, y0 - my),
    w: Math.min(W, x1 + mx) - Math.max(0, x0 - mx), h: Math.min(H, y1 + my) - Math.max(0, y0 - my),
  };
  const { canvas, k } = cropCanvas(photo, crop);
  const toLocal = (p: Pt): Pt => ({ x: (p.x - crop.x) * k, y: (p.y - crop.y) * k });
  toon(canvas);
  feather(canvas, oval.map(toLocal), 0.14);

  const cheekL = centroid(LM.cheekL.map(P));
  const cheekR = centroid(LM.cheekR.map(P));
  const faceW = (x1 - x0) * k;
  const skin = sampleAround(canvas, [...LM.cheekL.map(P), ...LM.cheekR.map(P)].map(toLocal), Math.max(3, faceW * 0.025)) ?? FALLBACK_SKIN;
  return { canvas, crop, anchors: anchorsFromLandmarks(lm, W, H), cheekL, cheekR, skin, source: 'detect' };
}

/** Prepare a manual circle crop (no landmarks): standard face layout inside the circle. */
export function prepareCircle(photo: HTMLCanvasElement, c: Circle): PreparedFace {
  const crop: Rect = { x: c.cx - c.r, y: c.cy - c.r, w: c.r * 2, h: c.r * 2 };
  const { canvas, k } = cropCanvas(photo, crop);
  toon(canvas);
  const outline: Pt[] = [];
  const R = c.r * k;
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    outline.push({ x: R + Math.cos(a) * R * 0.98, y: R + Math.sin(a) * R * 1.0 });
  }
  feather(canvas, outline, 0.16);
  const cheekL = { x: c.cx - c.r * 0.38, y: c.cy + c.r * 0.22 };
  const cheekR = { x: c.cx + c.r * 0.38, y: c.cy + c.r * 0.22 };
  const toLocal = (p: Pt): Pt => ({ x: (p.x - crop.x) * k, y: (p.y - crop.y) * k });
  const skin = sampleAround(canvas, [cheekL, cheekR].map(toLocal), Math.max(4, R * 0.12)) ?? FALLBACK_SKIN;
  return { canvas, crop, anchors: anchorsFromCircle(c.cx, c.cy, c.r), cheekL, cheekR, skin, source: 'crop' };
}

/** A round thumbnail of a face for the switcher (drawn straight into a small canvas). */
export function faceThumb(photo: HTMLCanvasElement, box: Rect, size = 88): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const s = Math.max(box.w, box.h) * 1.15;
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  ctx.beginPath(); ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); ctx.clip();
  ctx.drawImage(photo, cx - s / 2, cy - s / 2, s, s, 0, 0, size, size);
  return c;
}

function centroid(ps: Pt[]): Pt {
  let x = 0, y = 0;
  for (const p of ps) { x += p.x; y += p.y; }
  return { x: x / ps.length, y: y / ps.length };
}
