import { faceBox, orderFaces, type Box, type Pt } from '../core/faceChoice';
import { clampCircle, dragCircle, initialCircle, scaleCircle, type Circle } from '../core/crop';
import { decodePhoto, wipe } from './photo';
import { detectFaces, isReady, warmUp } from './detector';
import { faceThumb, prepareCircle, prepareDetected } from './facePrep';
import type { PreparedFace } from './types';

/**
 * The photo flow: start screen → (decode, detect) → play, with the face switcher, manual crop and
 * "New face". Everything here is in memory; nothing is uploaded, logged or stored.
 */
export type Screen = 'start' | 'busy' | 'crop' | 'play';

export interface FlowHooks {
  setFace(face: PreparedFace | null): void;
  onScreen(s: Screen): void;
}

export interface FaceInfo {
  mode: 'kevin' | 'photo';
  source: 'detect' | 'crop' | null;
  faces: number;
  selected: number;
  /** ms from choosing the photo to the face being on screen */
  ms: number;
  photoSize: [number, number] | null;
}

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;

export class PhotoFlow {
  screen: Screen = 'start';
  private photo: HTMLCanvasElement | null = null;
  private faces: Pt[][] = [];
  private order: number[] = [];
  private boxes: Box[] = [];
  private selected = -1;
  private thumbs: HTMLCanvasElement[] = [];
  private info: FaceInfo = { mode: 'kevin', source: null, faces: 0, selected: -1, ms: 0, photoSize: null };
  private input: HTMLInputElement;
  private crop = { circle: { cx: 0, cy: 0, r: 0 } as Circle, scale: 1, ox: 0, oy: 0 };
  private busyToken = 0;

  constructor(private hooks: FlowHooks) {
    this.input = $('#photo-input');
    $('#btn-upload').addEventListener('click', () => {
      warmUp().catch(() => {}); // start fetching the model + wasm now, from our own origin
      this.input.click();
    });
    $('#btn-skip').addEventListener('click', () => { this.clearPhoto(); this.go('play'); });
    $('#btn-newface').addEventListener('click', () => { this.clearPhoto(); this.go('start'); });
    $('#btn-adjust').addEventListener('click', () => this.openCrop(null));
    $('#btn-crop-use').addEventListener('click', () => this.useCrop());
    $('#btn-crop-back').addEventListener('click', () => (this.info.mode === 'photo' ? this.go('play') : (this.clearPhoto(), this.go('start'))));
    this.input.addEventListener('change', () => {
      const f = this.input.files?.[0];
      this.input.value = ''; // don't keep a reference to the file around
      if (f) void this.handleFile(f);
    });
    this.bindCropGestures();
    this.go('start');
  }

  faceInfo(): FaceInfo { return { ...this.info }; }

  private go(s: Screen): void {
    this.screen = s;
    document.body.dataset.screen = s;
    $('#hud-faces').hidden = !(s === 'play' && this.order.length > 1);
    $('#btn-adjust').hidden = !(s === 'play' && this.info.mode === 'photo');
    this.hooks.onScreen(s);
  }

  private busy(text: string): void {
    $('#busy-text').textContent = text;
    if (this.screen !== 'busy') this.go('busy');
  }

  private async handleFile(file: File): Promise<void> {
    const t0 = performance.now();
    this.clearPhoto();
    const token = ++this.busyToken;
    this.busy('Reading photo…');
    let photo: HTMLCanvasElement;
    try {
      photo = await decodePhoto(file);
    } catch {
      this.go('start');
      this.toast("Couldn't open that photo. Try another one?");
      return;
    }
    if (token !== this.busyToken) { wipe(photo); return; }
    this.photo = photo;
    this.info.photoSize = [photo.width, photo.height];

    let faces: Pt[][] = [];
    try {
      if (!isReady()) this.busy('Warming up the slap…');
      await warmUp();
      if (token !== this.busyToken) return;
      this.busy('Finding the face…');
      faces = await detectFaces(photo);
    } catch (e) {
      console.warn('face detection unavailable', e);
    }
    if (token !== this.busyToken) return;

    this.faces = faces;
    this.order = orderFaces(faces, photo.width, photo.height);
    this.boxes = faces.map((f) => faceBox(f, photo.width, photo.height));
    this.info.faces = faces.length;
    if (!faces.length) {
      this.openCrop("Couldn't find a face. Drag and pinch the circle onto it.");
      return;
    }
    this.buildThumbs();
    this.select(this.order[0]);
    this.info.ms = Math.round(performance.now() - t0);
    this.go('play');
  }

  private select(i: number): void {
    if (!this.photo) return;
    this.selected = i;
    this.info.selected = i;
    this.hooks.setFace(prepareDetected(this.photo, this.faces[i]));
    this.info.mode = 'photo';
    this.info.source = 'detect';
    this.thumbs.forEach((t, k) => t.parentElement!.classList.toggle('on', this.order[k] === i));
  }

  private buildThumbs(): void {
    const strip = $('#hud-faces');
    strip.replaceChildren();
    this.thumbs = this.order.map((idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'face-thumb';
      b.setAttribute('aria-label', `Face ${idx + 1}`);
      b.dataset.face = String(idx);
      const c = faceThumb(this.photo!, this.boxes[idx]);
      b.appendChild(c);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.select(idx); });
      strip.appendChild(b);
      return c;
    });
  }

  /** Forget the photo entirely: pixels wiped, references dropped, Kevin back. */
  private clearPhoto(): void {
    this.busyToken++;
    wipe(this.photo);
    this.photo = null;
    this.faces = [];
    this.order = [];
    this.boxes = [];
    this.selected = -1;
    this.thumbs.forEach(wipe);
    this.thumbs = [];
    $('#hud-faces').replaceChildren();
    const cc = $<HTMLCanvasElement>('#crop-canvas');
    cc.getContext('2d')?.clearRect(0, 0, cc.width, cc.height);
    this.info = { mode: 'kevin', source: null, faces: 0, selected: -1, ms: 0, photoSize: null };
    this.hooks.setFace(null);
  }

  // ---------- manual crop ----------

  private openCrop(message: string | null): void {
    if (!this.photo) return;
    const W = this.photo.width, H = this.photo.height;
    let c = initialCircle(W, H);
    if (this.selected >= 0) {
      const b = this.boxes[this.selected];
      c = clampCircle({ cx: b.x + b.w / 2, cy: b.y + b.h / 2, r: Math.max(b.w, b.h) * 0.55 }, W, H);
    }
    this.crop.circle = c;
    $('#crop-msg').textContent = message ?? 'Drag and pinch the circle to fit the face.';
    this.go('crop');
    requestAnimationFrame(() => this.drawCrop());
  }

  private useCrop(): void {
    if (!this.photo) return;
    this.hooks.setFace(prepareCircle(this.photo, this.crop.circle));
    this.info.mode = 'photo';
    this.info.source = 'crop';
    this.go('play');
  }

  /** Expose for tests: set the crop circle directly (image px). */
  setCropCircle(c: Circle): void {
    if (!this.photo) return;
    this.crop.circle = clampCircle(c, this.photo.width, this.photo.height);
    this.drawCrop();
  }
  cropCircle(): Circle { return { ...this.crop.circle }; }

  private drawCrop(): void {
    const photo = this.photo;
    const cv = $<HTMLCanvasElement>('#crop-canvas');
    if (!photo) return;
    const box = cv.parentElement!.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const s = Math.min(box.width / photo.width, box.height / photo.height);
    const cssW = photo.width * s, cssH = photo.height * s;
    cv.style.width = `${cssW}px`;
    cv.style.height = `${cssH}px`;
    cv.width = Math.round(cssW * dpr);
    cv.height = Math.round(cssH * dpr);
    this.crop.scale = s;
    const ctx = cv.getContext('2d')!;
    ctx.setTransform(dpr * s, 0, 0, dpr * s, 0, 0);
    ctx.drawImage(photo, 0, 0);
    const { cx, cy, r } = this.crop.circle;
    ctx.fillStyle = 'rgba(10,6,24,0.6)';
    ctx.beginPath();
    ctx.rect(0, 0, photo.width, photo.height);
    ctx.arc(cx, cy, r, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    ctx.strokeStyle = '#ffcf33';
    ctx.lineWidth = 3 / s;
    ctx.setLineDash([10 / s, 7 / s]);
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }

  private bindCropGestures(): void {
    const cv = $<HTMLCanvasElement>('#crop-canvas');
    const pts = new Map<number, { x: number; y: number }>();
    let last: { d: number; mx: number; my: number } | null = null;
    const toImg = (x: number, y: number) => {
      const r = cv.getBoundingClientRect();
      return { x: (x - r.left) / this.crop.scale, y: (y - r.top) / this.crop.scale };
    };
    const metrics = () => {
      const [a, b] = [...pts.values()];
      return { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
    };
    cv.addEventListener('pointerdown', (e) => {
      cv.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      last = pts.size === 2 ? metrics() : null;
    });
    cv.addEventListener('pointermove', (e) => {
      const prev = pts.get(e.pointerId);
      if (!prev || !this.photo) return;
      const W = this.photo.width, H = this.photo.height;
      if (pts.size === 1) {
        this.crop.circle = dragCircle(this.crop.circle, (e.clientX - prev.x) / this.crop.scale, (e.clientY - prev.y) / this.crop.scale, W, H);
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      } else if (pts.size === 2 && last) {
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const m = metrics();
        const f = toImg(m.mx, m.my);
        let c = scaleCircle(this.crop.circle, m.d / Math.max(1, last.d), f, W, H);
        c = dragCircle(c, (m.mx - last.mx) / this.crop.scale, (m.my - last.my) / this.crop.scale, W, H);
        this.crop.circle = c;
        last = m;
      }
      this.drawCrop();
    });
    const up = (e: PointerEvent) => { pts.delete(e.pointerId); last = pts.size === 2 ? metrics() : null; };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', (e) => {
      if (!this.photo) return;
      e.preventDefault();
      const f = toImg(e.clientX, e.clientY);
      this.crop.circle = scaleCircle(this.crop.circle, Math.exp(-e.deltaY * 0.0015), f, this.photo.width, this.photo.height);
      this.drawCrop();
    }, { passive: false });
    window.addEventListener('resize', () => { if (this.screen === 'crop') this.drawCrop(); });
  }

  private toast(text: string): void {
    const t = $('#toast');
    t.textContent = text;
    t.hidden = false;
    setTimeout(() => { t.hidden = true; }, 2600);
  }
}
