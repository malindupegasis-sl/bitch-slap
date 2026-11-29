import type { Pt } from './faceChoice';

/** 2D similarity transform: p' = s·R(θ)·p + t, stored as [a, b, tx, ty] with a = s·cosθ, b = s·sinθ. */
export interface Similarity { a: number; b: number; tx: number; ty: number }

export function apply(T: Similarity, p: Pt): Pt {
  return { x: T.a * p.x - T.b * p.y + T.tx, y: T.b * p.x + T.a * p.y + T.ty };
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
  if (den < 1e-9) return { a: 1, b: 0, tx: dx - sx, ty: dy - sy };
  const a = num1 / den, b = num2 / den;
  return { a, b, tx: dx - (a * sx - b * sy), ty: dy - (b * sx + a * sy) };
}

export const scaleOf = (T: Similarity) => Math.hypot(T.a, T.b);
export const angleOf = (T: Similarity) => Math.atan2(T.b, T.a);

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
  eyeL: { x: -57, y: -14 },
  eyeR: { x: 57, y: -14 },
  mouth: { x: 0, y: 116 },
};

export function alignToHead(a: Anchors): Similarity {
  return fitSimilarity([a.eyeL, a.eyeR, a.mouth], [HEAD_TARGET.eyeL, HEAD_TARGET.eyeR, HEAD_TARGET.mouth]);
}
