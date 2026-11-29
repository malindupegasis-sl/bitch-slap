import { Container, Text } from 'pixi.js';
import { Spring, SpringStepper } from '../core/spring';
import type { Caption as CaptionDef } from '../core/types';

/** On-screen caption. One Text object, reused; it only re-rasterises when the text changes. */
export class Caption {
  readonly view = new Container();
  private text: Text;
  private pop = new Spring(0, { stiffness: 260, damping: 14 });
  private stepper = new SpringStepper([this.pop]);
  private showAt = -1;
  private hideAt = -1;
  private t = 0;
  private style: CaptionDef['style'] = 'deadpan';
  visible = false;

  constructor() {
    this.text = new Text({
      text: '',
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      style: {
        fontFamily: '"Luckiest Guy", "Arial Black", sans-serif',
        fontSize: 64,
        fill: '#ffffff',
        stroke: { color: '#1a1033', width: 10, join: 'round' },
        dropShadow: { color: '#000000', alpha: 0.35, blur: 0, distance: 6, angle: Math.PI / 2 },
        align: 'center',
        letterSpacing: 2,
      },
    });
    this.text.anchor.set(0.5);
    this.view.addChild(this.text);
    this.view.alpha = 0;
  }

  schedule(c: CaptionDef): void {
    this.showAt = this.t + c.delayMs / 1000;
    this.hideAt = this.showAt + c.holdMs / 1000;
    this.style = c.style;
    if (this.text.text !== c.text) this.text.text = c.text;
    this.text.style.fill = c.style === 'deadpan' ? '#e8e4f4' : '#ffe14d';
  }

  update(dt: number): void {
    this.t += dt;
    this.stepper.advance(dt);
    if (this.showAt > 0 && this.t >= this.showAt) {
      this.showAt = -1;
      this.visible = true;
      this.pop.value = this.style === 'deadpan' ? 0.85 : 0.2;
      this.pop.velocity = 0;
      this.pop.target = 1;
    }
    if (this.visible) {
      const fadeIn = this.style === 'deadpan' ? 4 : 14;
      this.view.alpha = Math.min(1, this.view.alpha + dt * fadeIn);
      if (this.t >= this.hideAt) {
        this.view.alpha = Math.max(0, this.view.alpha - dt * 6);
        if (this.view.alpha === 0) this.visible = false;
      }
    } else {
      this.view.alpha = 0;
    }
    this.text.scale.set(this.pop.value);
  }

  /** Fit the caption width to the screen. */
  layout(width: number, y: number): void {
    this.view.position.set(width / 2, y);
    const s = Math.min(1, (width * 0.86) / 620);
    this.view.scale.set(s);
  }
}
