import { Container, MeshPlane, Sprite } from 'pixi.js';
import { alignToHead, apply, angleOf, scaleOf, CROP_SCALE, type Similarity } from '../core/faceAlign';
import type { Pt } from '../core/faceChoice';
import type { PhotoFaceReaction } from '../core/types';
import { Spring, SpringStepper } from '../core/spring';
import { canvasTexture, type Baked } from './bake';
import type { PreparedFace } from '../privacy/types';

const GRID = 18;

/**
 * The photo face: a MeshPlane warped onto the front of Kevin's head.
 * - Base vertex positions come from a similarity fit of the photo's eyes + mouth onto the head.
 * - Ripple: a damped radial wave from the impact point.
 * - Droop: cheeks and mouth corners sag (spring) while the expression holds.
 * - Blink: skin-tinted lids over the eye landmarks.
 * Forced into the main sprite batch, so it costs no extra draw call.
 */
export class PhotoFace {
  readonly view = new Container();
  readonly mesh: MeshPlane;
  readonly lidL: Sprite;
  readonly lidR: Sprite;
  /** Where the hand lands (screen-right cheek), head-local. */
  readonly impact: Pt;

  private base: Float32Array;
  private droopW: Float32Array;
  private T: Similarity;
  private droop = new Spring(0, { stiffness: 60, damping: 11 });
  private stepper = new SpringStepper([this.droop]);
  private ripple: (PhotoFaceReaction['ripple'] & { t: number; amp: number }) | null = null;
  private lidOpen = 1;

  constructor(face: PreparedFace, lid: Baked) {
    this.T = alignToHead(face.anchors, face.source === 'crop' ? CROP_SCALE : 1);
    const tex = canvasTexture(face.canvas);
    this.mesh = new MeshPlane({ texture: tex, verticesX: GRID, verticesY: GRID });
    this.mesh.autoResize = false;
    this.mesh.geometry.batchMode = 'batch';

    const uvs = this.mesh.geometry.uvs;
    const n = uvs.length / 2;
    this.base = new Float32Array(n * 2);
    this.droopW = new Float32Array(n);
    const { crop } = face;
    const A = face.anchors;
    // cheeks sag, mouth corners drop hard, the middle of the mouth stays put → the smile bends into a frown
    const droopCentres = [
      { p: apply(this.T, face.cheekL), w: 0.7, s: 44 },
      { p: apply(this.T, face.cheekR), w: 0.7, s: 44 },
      { p: apply(this.T, A.mouthL), w: 1.7, s: 24 },
      { p: apply(this.T, A.mouthR), w: 1.7, s: 24 },
      { p: apply(this.T, A.mouth), w: -1.2, s: 18 },
    ];
    for (let i = 0; i < n; i++) {
      const q = apply(this.T, { x: crop.x + uvs[i * 2] * crop.w, y: crop.y + uvs[i * 2 + 1] * crop.h });
      this.base[i * 2] = q.x;
      this.base[i * 2 + 1] = q.y;
      let w = 0;
      for (const c of droopCentres) {
        const d2 = (q.x - c.p.x) ** 2 + (q.y - c.p.y) ** 2;
        w += c.w * Math.exp(-d2 / (2 * c.s * c.s));
      }
      this.droopW[i] = Math.max(-0.2, Math.min(1.7, w));
    }
    this.mesh.geometry.positions = new Float32Array(this.base);

    this.impact = apply(this.T, face.cheekR);

    // lids sized to each eye, rotated with the face
    const s = scaleOf(this.T);
    const eyeAngle = Math.atan2(A.eyeR.y - A.eyeL.y, A.eyeR.x - A.eyeL.x) + angleOf(this.T);
    const mk = (eye: Pt, width: number) => {
      const sp = new Sprite(lid.texture);
      sp.anchor.set(lid.ax, lid.ay);
      const px = width * s * 1.7; // lid covers the whole eye opening plus a margin
      sp.scale.set(px / (lid.texture.width), (px * 0.62) / lid.texture.height);
      const p = apply(this.T, eye);
      sp.position.set(p.x, p.y);
      sp.rotation = eyeAngle;
      sp.alpha = 0;
      return sp;
    };
    this.lidL = mk(A.eyeL, A.eyeWidthL);
    this.lidR = mk(A.eyeR, A.eyeWidthR);
    this.view.addChild(this.mesh, this.lidL, this.lidR);
  }

  hit(r: PhotoFaceReaction | undefined, strength: number): void {
    if (!r) return;
    this.ripple = { ...r.ripple, t: 0, amp: r.ripple.amplitude * strength };
  }

  /**
   * @param closed 0 = eyes open, 1 = shut (blink)
   * @param droop target droop amount in head units (0 = none)
   */
  update(dt: number, closed: number, droop: number): void {
    this.droop.target = droop;
    this.stepper.advance(dt);

    const pos = this.mesh.geometry.positions;
    const base = this.base;
    const dW = this.droopW;
    const dv = this.droop.value;
    const rp = this.ripple;
    let k = 0, front = 0, decay = 0, w = 0;
    if (rp) {
      rp.t += dt;
      decay = Math.exp(-(rp.t * 1000) / rp.decayMs);
      if (decay < 0.02) this.ripple = null;
      k = (Math.PI * 2) / rp.wavelength;
      front = rp.speed * rp.t;
      w = k * rp.speed;
    }
    const ix = this.impact.x, iy = this.impact.y;
    for (let i = 0, n = dW.length; i < n; i++) {
      let x = base[i * 2], y = base[i * 2 + 1] + dv * dW[i];
      if (rp && decay >= 0.02) {
        const dx = base[i * 2] - ix, dy = base[i * 2 + 1] - iy;
        const r = Math.sqrt(dx * dx + dy * dy) + 1e-3;
        if (r < front) {
          const a = rp.amp * decay * Math.exp(-r / (rp.wavelength * 2.2)) * Math.sin(k * r - w * rp.t);
          x += (dx / r) * a;
          y += (dy / r) * a;
        }
      }
      pos[i * 2] = x;
      pos[i * 2 + 1] = y;
    }
    this.mesh.geometry.getBuffer('aPosition').update();

    // lids: close fast, open a touch slower
    const target = 1 - closed;
    this.lidOpen += (target - this.lidOpen) * Math.min(1, dt * (target < this.lidOpen ? 30 : 16));
    const shut = 1 - this.lidOpen;
    for (const l of [this.lidL, this.lidR]) l.alpha = shut > 0.03 ? Math.min(1, shut * 1.4) : 0;
  }

  destroy(): void {
    const tex = this.mesh.texture;
    const res = tex.source.resource as HTMLCanvasElement | undefined;
    this.view.destroy({ children: true });
    tex.destroy(true);
    if (res && 'width' in res) { res.width = 0; res.height = 0; } // drop the pixels
  }
}
