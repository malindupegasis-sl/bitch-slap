/** Manual crop circle, in image pixels. */
export interface Circle { cx: number; cy: number; r: number }

export function cropLimits(w: number, h: number): { rMin: number; rMax: number } {
  const m = Math.min(w, h);
  const rMax = m / 2;
  return { rMin: Math.min(rMax, Math.max(24, m * 0.08)), rMax };
}

/** Keep the circle inside the image and within the size limits. */
export function clampCircle(c: Circle, w: number, h: number): Circle {
  const { rMin, rMax } = cropLimits(w, h);
  const r = Math.min(rMax, Math.max(rMin, c.r));
  return {
    r,
    cx: Math.min(w - r, Math.max(r, c.cx)),
    cy: Math.min(h - r, Math.max(r, c.cy)),
  };
}

export function initialCircle(w: number, h: number): Circle {
  return clampCircle({ cx: w / 2, cy: h * 0.45, r: Math.min(w, h) * 0.3 }, w, h);
}

export function dragCircle(c: Circle, dx: number, dy: number, w: number, h: number): Circle {
  return clampCircle({ ...c, cx: c.cx + dx, cy: c.cy + dy }, w, h);
}

/** Pinch/wheel zoom by `factor` around a focus point (image px). */
export function scaleCircle(c: Circle, factor: number, focus: { x: number; y: number }, w: number, h: number): Circle {
  if (!(factor > 0)) return clampCircle(c, w, h);
  const { rMin, rMax } = cropLimits(w, h);
  const r = Math.min(rMax, Math.max(rMin, c.r * factor));
  const k = r / c.r;
  return clampCircle({ r, cx: focus.x + (c.cx - focus.x) * k, cy: focus.y + (c.cy - focus.y) * k }, w, h);
}
