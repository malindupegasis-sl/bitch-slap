import type { FaceLandmarker } from '@mediapipe/tasks-vision';
import { dedupe, faceBox, needsTiling, tileGrid, type Pt } from '../core/faceChoice';

/**
 * In-browser face landmarks with MediaPipe. The model and WASM are served from OUR origin
 * (public/mediapipe/), never a CDN. Loading starts when the player taps Upload.
 */
const BASE = import.meta.env.BASE_URL;
let loading: Promise<FaceLandmarker> | null = null;
let ready: FaceLandmarker | null = null;

/** MediaPipe's wasm prints INFO/W0000 lines through console.error; they are not errors. */
async function quietly<T>(fn: () => Promise<T> | T): Promise<T> {
  const { error, warn } = console;
  const filter = (orig: (...a: unknown[]) => void) => (...args: unknown[]) => {
    const first = String(args[0] ?? '');
    if (/^(INFO:|[IWE]\d{4} |WARNING: All log messages before absl)/.test(first) || first.includes('TensorFlow Lite XNNPACK')) {
      console.debug(...args);
    } else orig(...args);
  };
  console.error = filter(error);
  console.warn = filter(warn);
  try { return await fn(); } finally { console.error = error; console.warn = warn; }
}

/**
 * Starts the moment Upload is tapped (the file picker takes a few seconds, which hides most of the
 * download). All requests go to our own origin. Choosing the photo itself never triggers a request.
 */
export function warmUp(): Promise<FaceLandmarker> {
  if (!loading) {
    loading = quietly(async () => {
      const { FaceLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
      const fileset = await FilesetResolver.forVisionTasks(`${BASE}mediapipe/wasm`);
      const lm = await FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: `${BASE}mediapipe/face_landmarker.task`, delegate: 'CPU' },
        runningMode: 'IMAGE',
        numFaces: 6,
        minFaceDetectionConfidence: 0.35,
        minFacePresenceConfidence: 0.35,
      });
      ready = lm;
      return lm;
    });
    loading.catch(() => { loading = null; });
  }
  return loading;
}

export const isReady = () => ready !== null;

/**
 * Landmarks (normalised 0..1 of the whole photo) for every face found.
 * Pass 1 looks at the whole photo. If that finds nothing, or only small faces (group shots),
 * pass 2 looks at overlapping tiles so small faces fill enough of the detector's view.
 */
export async function detectFaces(canvas: HTMLCanvasElement): Promise<Pt[][]> {
  const lm = await warmUp();
  const W = canvas.width, H = canvas.height;
  const whole = await quietly(() => lm.detect(canvas));
  let faces: Pt[][] = (whole.faceLandmarks ?? []).map((f) => f.map((p) => ({ x: p.x, y: p.y })));
  if (!needsTiling(faces.map((f) => faceBox(f, W, H)), W, H)) return faces;

  const tiles = tileGrid(W, H, Math.max(240, Math.min(W, H) * 0.5));
  const tc = document.createElement('canvas');
  try {
    for (const t of tiles) {
      tc.width = tc.height = t.size;
      const ctx = tc.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(canvas, t.x, t.y, t.size, t.size, 0, 0, t.size, t.size);
      const res = await quietly(() => lm.detect(tc));
      for (const f of res.faceLandmarks ?? []) {
        // ignore faces cut off by a tile edge (unless that edge is the photo's edge)
        let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
        for (const p of f) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
        const m = 0.01;
        if ((x0 < m && t.x > 0) || (y0 < m && t.y > 0) || (x1 > 1 - m && t.x + t.size < W) || (y1 > 1 - m && t.y + t.size < H)) continue;
        faces.push(f.map((p) => ({ x: (t.x + p.x * t.size) / W, y: (t.y + p.y * t.size) / H })));
      }
    }
  } finally {
    tc.width = tc.height = 0;
  }
  const keep = dedupe(faces.map((f) => faceBox(f, W, H)));
  faces = keep.map((i) => faces[i]);
  return faces;
}
