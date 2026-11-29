import { CanvasSource, Sprite, Texture } from 'pixi.js';

/**
 * Bake a drawing into a texture ONCE. Everything on screen is a sprite made from one of these;
 * animation only changes transforms. No per-frame Graphics, no per-frame allocation.
 *
 * Coordinates passed to `draw` are world units with the origin at the anchor point.
 */
export interface Baked {
  texture: Texture;
  /** px per world unit */
  res: number;
  /** anchor (0..1) */
  ax: number;
  ay: number;
}

export interface Bounds { x: number; y: number; w: number; h: number }

export function bake(bounds: Bounds, res: number, draw: (ctx: CanvasRenderingContext2D) => void): Baked {
  const cw = Math.max(1, Math.ceil(bounds.w * res));
  const ch = Math.max(1, Math.ceil(bounds.h * res));
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(res, res);
  ctx.translate(-bounds.x, -bounds.y);
  draw(ctx);
  const texture = canvasTexture(canvas);
  return { texture, res, ax: -bounds.x / bounds.w, ay: -bounds.y / bounds.h };
}

/** A sprite sized in world units, positioned by its baked anchor. */
export function sprite(b: Baked): Sprite {
  const s = new Sprite(b.texture);
  s.anchor.set(b.ax, b.ay);
  s.scale.set(1 / b.res);
  return s;
}

/** Swap a sprite's texture to another bake of the same bounds/res. */
export function setBaked(s: Sprite, b: Baked, flipX = false): void {
  if (s.texture !== b.texture) s.texture = b.texture;
  s.anchor.set(b.ax, b.ay);
  s.scale.set((flipX ? -1 : 1) / b.res, 1 / b.res);
}

/** Deterministic RNG so the crowd looks the same every load. */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A soft round "toy" shading: radial gradient lit from upper-left. */
export function toyGradient(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, light: string, mid: string, dark: string): CanvasGradient {
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.45, r * 0.05, cx, cy, r * 1.05);
  g.addColorStop(0, light);
  g.addColorStop(0.55, mid);
  g.addColorStop(1, dark);
  return g;
}

/**
 * A texture from a canvas that is NOT put in Pixi's global cache, so destroying it really frees
 * the GPU copy and the canvas (important for photo textures — see src/privacy).
 */
export function canvasTexture(canvas: HTMLCanvasElement): Texture {
  return new Texture({ source: new CanvasSource({ resource: canvas, autoGenerateMipmaps: false }) });
}

/** Destroy a baked texture and blank its canvas. */
export function destroyBaked(b: Baked | null | undefined): void {
  if (!b) return;
  const res = b.texture.source.resource as HTMLCanvasElement | undefined;
  b.texture.destroy(true);
  if (res && 'width' in res) { res.width = 0; res.height = 0; }
}
