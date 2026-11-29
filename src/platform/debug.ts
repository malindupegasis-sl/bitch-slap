import type { Application } from 'pixi.js';

/** Counts real WebGL draw calls per frame by wrapping the context's draw functions. */
export class DrawCallCounter {
  frame = 0;
  last = 0;
  max = 0;
  frames = 0;
  private samplesFrom = 0;

  constructor(app: Application) {
    const gl = (app.renderer as unknown as { gl?: WebGL2RenderingContext }).gl;
    if (!gl) return;
    const wrap = (name: 'drawElements' | 'drawArrays' | 'drawElementsInstanced' | 'drawArraysInstanced') => {
      const orig = (gl as unknown as Record<string, (...a: unknown[]) => void>)[name];
      if (typeof orig !== 'function') return;
      (gl as unknown as Record<string, unknown>)[name] = (...args: unknown[]) => {
        this.frame++;
        return orig.apply(gl, args);
      };
    };
    wrap('drawElements'); wrap('drawArrays'); wrap('drawElementsInstanced'); wrap('drawArraysInstanced');
  }

  /** Call once per frame after rendering. */
  endFrame(): void {
    this.last = this.frame;
    this.frames++;
    // ignore the first few frames (texture uploads etc.)
    if (this.frames > 5 + this.samplesFrom) this.max = Math.max(this.max, this.frame);
    this.frame = 0;
  }

  resetMax(): void { this.max = 0; this.samplesFrom = this.frames; }
}

export function debugOverlay(counter: DrawCallCounter, app: Application): void {
  const el = document.createElement('div');
  el.id = 'debug';
  document.body.appendChild(el);
  let acc = 0, n = 0, lastT = performance.now();
  app.ticker.add(() => {
    n++;
    const now = performance.now();
    acc += now - lastT;
    lastT = now;
    if (acc > 500) {
      el.textContent = `${Math.round((n * 1000) / acc)} fps · ${counter.last} draws (max ${counter.max}) · ${app.renderer.width}×${app.renderer.height}px`;
      acc = 0; n = 0;
    }
  });
}
