import type { FaceLandmarker } from '@mediapipe/tasks-vision';
import type { Pt } from '../core/faceChoice';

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

/** Landmarks (normalised 0..1) for every face found. */
export async function detectFaces(canvas: HTMLCanvasElement): Promise<Pt[][]> {
  const lm = await warmUp();
  const res = await quietly(() => lm.detect(canvas));
  return (res.faceLandmarks ?? []).map((f) => f.map((p) => ({ x: p.x, y: p.y })));
}
