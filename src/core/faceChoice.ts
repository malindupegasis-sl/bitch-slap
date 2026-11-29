export interface Pt { x: number; y: number }
export interface Box { x: number; y: number; w: number; h: number }

/** Bounding box of a face's landmarks (normalised 0..1) in image pixels. */
export function faceBox(landmarks: readonly Pt[], imgW: number, imgH: number): Box {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of landmarks) {
    if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x;
    if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y;
  }
  if (!isFinite(x0)) return { x: 0, y: 0, w: 0, h: 0 };
  return { x: x0 * imgW, y: y0 * imgH, w: (x1 - x0) * imgW, h: (y1 - y0) * imgH };
}

/**
 * Order faces for the switcher: largest (by on-image area) first. Ties keep detection order.
 * Returns indices into `faces`.
 */
export function orderFaces(faces: readonly (readonly Pt[])[], imgW: number, imgH: number): number[] {
  const areas = faces.map((f) => { const b = faceBox(f, imgW, imgH); return b.w * b.h; });
  return faces.map((_, i) => i).sort((a, b) => areas[b] - areas[a] || a - b);
}

/** The face we slap by default: the largest. -1 when there are none. */
export function largestFace(faces: readonly (readonly Pt[])[], imgW: number, imgH: number): number {
  return faces.length ? orderFaces(faces, imgW, imgH)[0] : -1;
}

export interface Tile { x: number; y: number; size: number }

/**
 * Overlapping square tiles covering a W×H image, for finding small faces in group photos.
 * The detector is short-range (faces must fill a good part of its input), so we look at pieces.
 * Tile size grows if needed to stay within `maxTiles`.
 */
export function tileGrid(W: number, H: number, size: number, overlap = 0.3, maxTiles = 12): Tile[] {
  let T = Math.min(size, W, H);
  for (;;) {
    const step = Math.max(1, T * (1 - overlap));
    const nx = W <= T ? 1 : Math.ceil((W - T) / step) + 1;
    const ny = H <= T ? 1 : Math.ceil((H - T) / step) + 1;
    if (nx * ny <= maxTiles || T >= Math.min(W, H)) {
      const tiles: Tile[] = [];
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const x = nx === 1 ? (W - T) / 2 : Math.round(((W - T) * i) / (nx - 1));
        const y = ny === 1 ? (H - T) / 2 : Math.round(((H - T) * j) / (ny - 1));
        tiles.push({ x: Math.max(0, x), y: Math.max(0, y), size: T });
      }
      return tiles;
    }
    T = Math.min(Math.min(W, H), T * 1.2);
  }
}

export function iou(a: Box, b: Box): number {
  const x0 = Math.max(a.x, b.x), y0 = Math.max(a.y, b.y);
  const x1 = Math.min(a.x + a.w, b.x + b.w), y1 = Math.min(a.y + a.h, b.y + b.h);
  const inter = Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
  const uni = a.w * a.h + b.w * b.h - inter;
  return uni > 0 ? inter / uni : 0;
}

/** Merge detections of the same face (overlapping boxes): keep the larger box. Returns kept indices. */
export function dedupe(boxes: readonly Box[], threshold = 0.3): number[] {
  const order = boxes.map((_, i) => i).sort((a, b) => boxes[b].w * boxes[b].h - boxes[a].w * boxes[a].h);
  const kept: number[] = [];
  for (const i of order) {
    if (kept.every((k) => iou(boxes[i], boxes[k]) < threshold)) kept.push(i);
  }
  return kept.sort((a, b) => a - b);
}

/** Should we look harder for small faces? (none found, or the biggest is small relative to the photo) */
export function needsTiling(boxes: readonly Box[], W: number, H: number): boolean {
  if (Math.min(W, H) < 360) return false;
  if (!boxes.length) return true;
  const biggest = Math.max(...boxes.map((b) => b.w));
  return biggest < Math.min(W, H) * 0.22;
}
