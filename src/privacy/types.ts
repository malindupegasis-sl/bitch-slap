import type { Anchors } from '../core/faceAlign';
import type { Pt } from '../core/faceChoice';
import type { RGB } from '../core/skin';

/**
 * What the privacy layer hands to the renderer: a small, cartoon-filtered, feathered face crop
 * plus where its features are. The original photo never leaves src/privacy.
 */
export interface PreparedFace {
  /** Feathered, toon-filtered face crop (≤ 512px). The renderer owns and destroys it. */
  canvas: HTMLCanvasElement;
  /** Crop rectangle in downscaled-photo pixels (the canvas covers exactly this). */
  crop: { x: number; y: number; w: number; h: number };
  /** Feature anchors in downscaled-photo pixels. */
  anchors: Anchors;
  /** Cheek centres in photo px (image-left, image-right). The slap lands on image-right. */
  cheekL: Pt;
  cheekR: Pt;
  /** Median cheek colour (after the toon pass, so the head tint matches what's on screen). */
  skin: RGB;
  source: 'detect' | 'crop';
}
