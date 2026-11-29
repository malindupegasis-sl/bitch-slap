import type { Pt } from './faceChoice';

/** 2D affine transform: x' = a·x + c·y + tx, y' = b·x + d·y + ty. A similarity has c = −b, d = a. */
export interface Affine { a: number; b: number; c: number; d: number; tx: number; ty: number }
/** Kept for readability where only rotation + uniform scale is meant. */
export type Similarity = Affine;

export function apply(T: Affine, p: Pt): Pt {
  return { x: T.a * p.x + T.c * p.y + T.tx, y: T.b * p.x + T.d * p.y + T.ty };
}

/** Least-squares similarity mapping src points onto dst points (needs ≥ 2 distinct points). */
export function fitSimilarity(src: readonly Pt[], dst: readonly Pt[]): Similarity {
  const n = Math.min(src.length, dst.length);
  let sx = 0, sy = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) { sx += src[i].x; sy += src[i].y; dx += dst[i].x; dy += dst[i].y; }
  sx /= n; sy /= n; dx /= n; dy /= n;
  let num1 = 0, num2 = 0, den = 0;
  for (let i = 0; i < n; i++) {
    const px = src[i].x - sx, py = src[i].y - sy;
    const qx = dst[i].x - dx, qy = dst[i].y - dy;
    num1 += px * qx + py * qy;
    num2 += px * qy - py * qx;
    den += px * px + py * py;
  }
  if (den < 1e-9) return { a: 1, b: 0, c: 0, d: 1, tx: dx - sx, ty: dy - sy };
  const a = num1 / den, b = num2 / den;
  return { a, b, c: -b, d: a, tx: dx - (a * sx - b * sy), ty: dy - (b * sx + a * sy) };
}

/** Exact affine through three point pairs; null if the source points are (nearly) collinear. */
export function fitAffine3(src: readonly Pt[], dst: readonly Pt[]): Affine | null {
  const [p0, p1, p2] = src, [q0, q1, q2] = dst;
  const ux = p1.x - p0.x, uy = p1.y - p0.y, vx = p2.x - p0.x, vy = p2.y - p0.y;
  const det = ux * vy - uy * vx;
  if (Math.abs(det) < 1e-6 * (ux * ux + uy * uy + vx * vx + vy * vy)) return null;
  const Ux = q1.x - q0.x, Uy = q1.y - q0.y, Vx = q2.x - q0.x, Vy = q2.y - q0.y;
  const a = (Ux * vy - Vx * uy) / det, c = (Vx * ux - Ux * vx) / det;
  const b = (Uy * vy - Vy * uy) / det, d = (Vy * ux - Uy * vx) / det;
  return { a, b, c, d, tx: q0.x - (a * p0.x + c * p0.y), ty: q0.y - (b * p0.x + d * p0.y) };
}

/** Ratio of the largest to smallest stretch (1 = no distortion). */
export function anisotropy(T: Affine): number {
  const e = (T.a * T.a + T.b * T.b + T.c * T.c + T.d * T.d) / 2;
  const det = Math.abs(T.a * T.d - T.b * T.c);
  const disc = Math.sqrt(Math.max(0, e * e - det * det));
  const s1 = Math.sqrt(e + disc), s2 = Math.sqrt(Math.max(1e-12, e - disc));
  return s1 / s2;
}

const mix = (S: Affine, A: Affine, t: number): Affine => ({
  a: S.a + (A.a - S.a) * t, b: S.b + (A.b - S.b) * t, c: S.c + (A.c - S.c) * t,
  d: S.d + (A.d - S.d) * t, tx: S.tx + (A.tx - S.tx) * t, ty: S.ty + (A.ty - S.ty) * t,
});

export const scaleOf = (T: Affine) => Math.sqrt(Math.abs(T.a * T.d - T.b * T.c));
export const angleOf = (T: Affine) => Math.atan2(T.b, T.a);

/**
 * MediaPipe Face Mesh landmark indices we use. "L"/"R" are as seen in the image
 * (image-left = the person's right).
 */
export const LM = {
  eyeL: [33, 133, 159, 145] as const,   // outer, inner, upper, lower (image-left eye)
  eyeR: [263, 362, 386, 374] as const,  // image-right eye
  mouthL: 61,
  mouthR: 291,
  lipTop: 13,
  lipBottom: 14,
  nose: 1,
  forehead: 10,
  chin: 152,
  cheekL: [50, 117, 118, 101, 205, 187] as const,
  cheekR: [280, 346, 347, 330, 425, 411] as const,
  oval: [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109] as const,
};

/** Key face anchors in image px. */
export interface Anchors {
  eyeL: Pt; eyeR: Pt; mouth: Pt; mouthL: Pt; mouthR: Pt; nose: Pt;
  eyeWidthL: number; eyeWidthR: number;
}

const mid = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

export function anchorsFromLandmarks(lm: readonly Pt[], w: number, h: number): Anchors {
  const P = (i: number): Pt => ({ x: lm[i].x * w, y: lm[i].y * h });
  const eyeL = mid(P(LM.eyeL[0]), P(LM.eyeL[1]));
  const eyeR = mid(P(LM.eyeR[0]), P(LM.eyeR[1]));
  return {
    eyeL, eyeR,
    mouth: mid(P(LM.lipTop), P(LM.lipBottom)),
    mouthL: P(LM.mouthL), mouthR: P(LM.mouthR),
    nose: P(LM.nose),
    eyeWidthL: Math.hypot(P(LM.eyeL[0]).x - P(LM.eyeL[1]).x, P(LM.eyeL[0]).y - P(LM.eyeL[1]).y),
    eyeWidthR: Math.hypot(P(LM.eyeR[0]).x - P(LM.eyeR[1]).x, P(LM.eyeR[0]).y - P(LM.eyeR[1]).y),
  };
}

/** A standard face layout inside a manual crop circle (no landmarks available). */
export function anchorsFromCircle(cx: number, cy: number, r: number): Anchors {
  // same proportions as HEAD_TARGET (eye gap : eye→mouth = 114 : 130)
  const eyeL = { x: cx - r * 0.3, y: cy - r * 0.15 };
  const eyeR = { x: cx + r * 0.3, y: cy - r * 0.15 }; // mouth y: -0.15 + 0.6 × 130/114
  return {
    eyeL, eyeR,
    mouth: { x: cx, y: cy + r * 0.534 },
    mouthL: { x: cx - r * 0.25, y: cy + r * 0.534 },
    mouthR: { x: cx + r * 0.25, y: cy + r * 0.534 },
    nose: { x: cx, y: cy + r * 0.2 },
    eyeWidthL: r * 0.26, eyeWidthR: r * 0.26,
  };
}

/** Where the photo's eyes and mouth land on Kevin's head (head-local units, head radius 190). */
export const HEAD_TARGET = {
  eyeL: { x: -57, y: -26 },
  eyeR: { x: 57, y: -26 },
  mouth: { x: 0, y: 104 },
};

/** A manual crop is a whole circle (background included), so it sits smaller to stay inside the head. */
export const CROP_SCALE = 0.8;

/** Max stretch we allow when straightening a turned face. */
export const MAX_ANISOTROPY = 1.6;

/**
 * Map the photo onto the head. An exact affine through eyes + mouth straightens turned (side-angle)
 * faces; if that would distort more than MAX_ANISOTROPY, back off towards a plain similarity.
 */
export function alignToHead(a: Anchors, scale = 1): Affine {
  const src = [a.eyeL, a.eyeR, a.mouth];
  const sc = (p: Pt): Pt => ({ x: p.x * scale, y: p.y * scale + (1 - scale) * 20 });
  const dst = [sc(HEAD_TARGET.eyeL), sc(HEAD_TARGET.eyeR), sc(HEAD_TARGET.mouth)];
  const S = fitSimilarity(src, dst);
  const A = fitAffine3(src, dst);
  if (!A) return S;
  if (anisotropy(A) <= MAX_ANISOTROPY) return A;
  let lo = 0, hi = 1;
  for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (anisotropy(mix(S, A, m)) <= MAX_ANISOTROPY) lo = m; else hi = m; }
  return mix(S, A, lo);
}
