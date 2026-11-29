import type { ArmPose } from './types';

export const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const easeIn = (t: number) => t * t * t;
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeOutBack = (t: number) => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

export function lerpPose(a: ArmPose, b: ArmPose, t: number, out: ArmPose): ArmPose {
  out.x = lerp(a.x, b.x, t);
  out.y = lerp(a.y, b.y, t);
  out.angle = lerp(a.angle, b.angle, t);
  out.wrist = lerp(a.wrist, b.wrist, t);
  out.scale = lerp(a.scale, b.scale, t);
  return out;
}

export function copyPose(src: ArmPose, out: ArmPose): ArmPose {
  out.x = src.x; out.y = src.y; out.angle = src.angle; out.wrist = src.wrist; out.scale = src.scale;
  return out;
}
