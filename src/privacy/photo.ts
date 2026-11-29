import { fitWithin } from '../core/downscale';

/**
 * Decode a picked photo and downscale it to ≤ 1024px, in memory only.
 * The File is read locally; nothing is uploaded or stored.
 */
export async function decodePhoto(file: Blob): Promise<HTMLCanvasElement> {
  let src: ImageBitmap | HTMLImageElement;
  let cleanup = () => {};
  try {
    // honours EXIF orientation; handles HEIC where the browser can
    src = await createImageBitmap(file);
    cleanup = () => (src as ImageBitmap).close();
  } catch {
    // older WebKit fallback: a local blob: URL (allowed by our CSP, never leaves the device)
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    try { await img.decode(); } finally { URL.revokeObjectURL(url); }
    src = img;
  }
  const w = 'naturalWidth' in src ? src.naturalWidth : src.width;
  const h = 'naturalHeight' in src ? src.naturalHeight : src.height;
  const size = fitWithin(w, h);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, size.width, size.height);
  cleanup();
  return canvas;
}

/** Blank a canvas so its pixels are released. */
export function wipe(canvas: HTMLCanvasElement | null | undefined): void {
  if (canvas) { canvas.width = 0; canvas.height = 0; }
}
