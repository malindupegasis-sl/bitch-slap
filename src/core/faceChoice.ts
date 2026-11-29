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
