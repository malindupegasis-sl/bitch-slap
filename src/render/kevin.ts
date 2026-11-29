import { Container, Sprite } from 'pixi.js';
import { bake, sprite, setBaked, toyGradient, roundRect, type Baked } from './bake';
import { Spring, SpringStepper } from '../core/spring';
import type { Expression, HeadReactionPreset } from '../core/types';

/**
 * KEVIN — the default opponent. Original design: big round head, small body, crossed arms,
 * half-lidded eyes, one raised brow and a lopsided smirk. Built from baked parts.
 */

const RES = 1.6; // px per world unit for character parts
export const HEAD_R = 190;
const NECK_Y = 176;

const SKIN_L = '#ffe0c4', SKIN = '#f2bd94', SKIN_D = '#c98762';
const HAIR = '#3a2418', HAIR_L = '#6b4530';
const SUIT = '#20b0a6', SUIT_L = '#5fe0d2', SUIT_D = '#137a73';

type EyeKind = 'smug' | 'flat' | 'closed' | 'squeeze' | 'wide';
type MouthKind = 'smirk' | 'flat' | 'ow';

interface ExpressionDef {
  eyes: EyeKind;
  mouth: MouthKind;
  /** screen-left brow, screen-right brow */
  browL: { y: number; rot: number };
  browR: { y: number; rot: number };
}

const EXPRESSIONS: Record<Expression, ExpressionDef> = {
  smug: { eyes: 'smug', mouth: 'smirk', browL: { y: -96, rot: -0.22 }, browR: { y: -74, rot: -0.06 } },
  disappointed: { eyes: 'flat', mouth: 'flat', browL: { y: -70, rot: 0.03 }, browR: { y: -70, rot: -0.03 } },
  ow: { eyes: 'squeeze', mouth: 'ow', browL: { y: -84, rot: 0.3 }, browR: { y: -84, rot: -0.3 } },
  shocked: { eyes: 'wide', mouth: 'ow', browL: { y: -112, rot: -0.1 }, browR: { y: -112, rot: 0.1 } },
};

function drawHead(ctx: CanvasRenderingContext2D) {
  const R = HEAD_R;
  // ears
  for (const sx of [-1, 1]) {
    ctx.fillStyle = toyGradient(ctx, sx * R * 0.98, 10, 46, SKIN_L, SKIN, SKIN_D);
    ctx.beginPath(); ctx.ellipse(sx * R * 0.97, 12, 40, 52, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(160,90,60,0.35)';
    ctx.beginPath(); ctx.ellipse(sx * R * 0.99, 14, 18, 28, 0, 0, Math.PI * 2); ctx.fill();
  }
  // head
  ctx.fillStyle = toyGradient(ctx, 0, 0, R, SKIN_L, SKIN, SKIN_D);
  ctx.beginPath(); ctx.ellipse(0, 0, R, R * 1.02, 0, 0, Math.PI * 2); ctx.fill();
  // stubble on the jaw
  ctx.save();
  ctx.beginPath(); ctx.ellipse(0, 0, R, R * 1.02, 0, 0, Math.PI * 2); ctx.clip();
  const sg = ctx.createRadialGradient(0, 120, 20, 0, 140, 170);
  sg.addColorStop(0, 'rgba(90,60,55,0.20)');
  sg.addColorStop(1, 'rgba(90,60,55,0)');
  ctx.fillStyle = sg;
  ctx.beginPath(); ctx.ellipse(0, 150, 170, 110, 0, 0, Math.PI * 2); ctx.fill();
  // soft cheek blush
  for (const sx of [-1, 1]) {
    const cg = ctx.createRadialGradient(sx * 112, 58, 0, sx * 112, 58, 50);
    cg.addColorStop(0, 'rgba(255,130,120,0.28)');
    cg.addColorStop(1, 'rgba(255,130,120,0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(sx * 112, 58, 50, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // hair: slicked-back quiff, a bit too much product
  const hg = ctx.createLinearGradient(-120, -230, 120, -120);
  hg.addColorStop(0, HAIR_L); hg.addColorStop(0.5, HAIR); hg.addColorStop(1, '#22140c');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.moveTo(-178, -40);
  ctx.bezierCurveTo(-200, -170, -120, -232, -10, -238);
  ctx.bezierCurveTo(90, -250, 170, -215, 172, -120);
  ctx.bezierCurveTo(176, -70, 170, -50, 166, -40);
  ctx.bezierCurveTo(150, -120, 80, -150, 0, -150);
  ctx.bezierCurveTo(-80, -148, -150, -120, -178, -40);
  ctx.closePath();
  ctx.fill();
  // the quiff: a swooping crest with far too much product
  ctx.beginPath();
  ctx.moveTo(-150, -150);
  ctx.bezierCurveTo(-140, -260, -20, -310, 110, -292);
  ctx.bezierCurveTo(60, -280, 150, -262, 172, -226);
  ctx.bezierCurveTo(120, -236, 40, -230, -150, -150);
  ctx.closePath();
  ctx.fill();
  // hair sheen
  ctx.strokeStyle = 'rgba(255,230,200,0.35)';
  ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-110, -190); ctx.quadraticCurveTo(-40, -225, 40, -222); ctx.stroke();
  // nose
  ctx.fillStyle = toyGradient(ctx, 4, 34, 34, SKIN_L, SKIN, SKIN_D);
  ctx.beginPath(); ctx.ellipse(4, 34, 30, 26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.ellipse(-6, 24, 9, 6, -0.4, 0, Math.PI * 2); ctx.fill();
}

function drawEye(kind: EyeKind) {
  return (ctx: CanvasRenderingContext2D) => {
    const rx = 31, ry = 25;
    if (kind === 'closed') {
      ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-28, 2); ctx.quadraticCurveTo(0, 16, 28, 2); ctx.stroke();
      return;
    }
    if (kind === 'squeeze') {
      ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(-26, -14); ctx.lineTo(22, 0); ctx.lineTo(-26, 14); ctx.stroke();
      return;
    }
    const wr = kind === 'wide' ? 1.25 : 1;
    // white
    ctx.save();
    ctx.beginPath(); ctx.ellipse(0, 0, rx * wr, ry * wr, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#fbfbff'; ctx.fill();
    ctx.clip();
    // pupil
    const px = kind === 'smug' ? 6 : 0, py = kind === 'smug' ? 6 : 3;
    const pr = kind === 'wide' ? 8 : 13;
    ctx.fillStyle = '#2a1a12';
    ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(px - 4, py - 5, 4, 0, Math.PI * 2); ctx.fill();
    // eyelid (skin) covering the top
    if (kind === 'smug' || kind === 'flat') {
      const lid = kind === 'smug' ? -2 : 2;
      const tilt = kind === 'smug' ? 6 : 0;
      ctx.fillStyle = SKIN;
      ctx.beginPath();
      ctx.moveTo(-rx - 4, -ry - 10);
      ctx.lineTo(rx + 4, -ry - 10);
      ctx.lineTo(rx + 4, lid + tilt);
      ctx.lineTo(-rx - 4, lid - tilt);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#7a4a34'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-rx - 2, lid - tilt); ctx.lineTo(rx + 2, lid + tilt); ctx.stroke();
      if (kind === 'flat') {
        // a heavy lower lid: deadpan
        ctx.fillStyle = SKIN;
        ctx.fillRect(-rx - 4, 17, rx * 2 + 8, 20);
      }
    }
    ctx.restore();
  };
}

function drawBrow(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = HAIR;
  roundRect(ctx, -38, -9, 76, 18, 9);
  ctx.fill();
}

function drawMouth(kind: MouthKind) {
  return (ctx: CanvasRenderingContext2D) => {
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#7a3428';
    if (kind === 'smirk') {
      ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(-50, 8); ctx.bezierCurveTo(-15, 16, 25, 10, 52, -14); ctx.stroke();
      // dimple
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(58, -24); ctx.quadraticCurveTo(64, -14, 58, -4); ctx.stroke();
    } else if (kind === 'flat') {
      ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(-40, 6); ctx.lineTo(40, 6); ctx.stroke();
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-44, 4); ctx.lineTo(-50, 12); ctx.stroke();
    } else {
      ctx.fillStyle = '#5a1a18';
      ctx.beginPath(); ctx.ellipse(0, 8, 34, 28, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      roundRect(ctx, -22, -16, 44, 12, 5); ctx.fill();
      ctx.fillStyle = '#e46a6a';
      ctx.beginPath(); ctx.ellipse(0, 26, 18, 9, 0, 0, Math.PI * 2); ctx.fill();
    }
  };
}

function drawCheekMark(ctx: CanvasRenderingContext2D) {
  // a (very faint) hand-shaped pink mark
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 62);
  g.addColorStop(0, 'rgba(255,70,80,0.9)');
  g.addColorStop(1, 'rgba(255,70,80,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(0, 0, 48, 60, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,80,90,0.55)';
  for (let i = 0; i < 4; i++) {
    roundRect(ctx, -36 + i * 18, -70 + Math.abs(i - 1.5) * 8, 13, 56, 6.5);
    ctx.fill();
  }
}

function drawBody(ctx: CanvasRenderingContext2D) {
  // shadow on the mat
  const sh = ctx.createRadialGradient(0, 610, 10, 0, 610, 200);
  sh.addColorStop(0, 'rgba(20,20,50,0.35)'); sh.addColorStop(1, 'rgba(20,20,50,0)');
  ctx.fillStyle = sh;
  ctx.beginPath(); ctx.ellipse(0, 610, 220, 46, 0, 0, Math.PI * 2); ctx.fill();
  // stubby legs + trainers
  for (const sx of [-1, 1]) {
    ctx.fillStyle = SUIT_D;
    roundRect(ctx, sx * 62 - 36, 380, 72, 210, 30); ctx.fill();
    ctx.fillStyle = '#fafafa';
    roundRect(ctx, sx * 62 - 52 + sx * 8, 560, 104, 50, 24); ctx.fill();
    ctx.fillStyle = '#e63946';
    ctx.fillRect(sx * 62 - 40 + sx * 8, 586, 80, 7);
  }
  // neck
  ctx.fillStyle = SKIN_D;
  roundRect(ctx, -50, -10, 100, 70, 30); ctx.fill();
  // torso
  ctx.fillStyle = toyGradient(ctx, 0, 220, 210, SUIT_L, SUIT, SUIT_D);
  ctx.beginPath();
  ctx.moveTo(-120, 34);
  ctx.bezierCurveTo(-180, 40, -176, 140, -168, 250);
  ctx.bezierCurveTo(-160, 360, -150, 410, -100, 420);
  ctx.lineTo(100, 420);
  ctx.bezierCurveTo(150, 410, 160, 360, 168, 250);
  ctx.bezierCurveTo(176, 140, 180, 40, 120, 34);
  ctx.closePath();
  ctx.fill();
  // collar + zip
  ctx.fillStyle = SUIT_D;
  ctx.beginPath(); ctx.moveTo(-70, 34); ctx.lineTo(0, 92); ctx.lineTo(70, 34); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(0, 92); ctx.lineTo(0, 410); ctx.stroke();
  // gold chain
  ctx.strokeStyle = '#ffcc33'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(-52, 38); ctx.quadraticCurveTo(0, 128, 52, 38); ctx.stroke();
  ctx.fillStyle = '#ffdd55';
  ctx.beginPath(); ctx.arc(0, 98, 14, 0, Math.PI * 2); ctx.fill();
  // crossed arms (smug)
  const arm = (flip: number) => {
    ctx.save();
    ctx.scale(flip, 1);
    ctx.fillStyle = toyGradient(ctx, -80, 210, 120, SUIT_L, SUIT, SUIT_D);
    roundRect(ctx, -170, 120, 76, 170, 38); ctx.fill(); // upper arm
    ctx.save();
    ctx.translate(-120, 250); ctx.rotate(-0.12);
    roundRect(ctx, 0, -38, 210, 76, 38); ctx.fill(); // forearm across
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(14, -36, 180, 8); // stripe
    ctx.restore();
    ctx.restore();
  };
  arm(1);
  // mitten hand tucked under
  ctx.fillStyle = toyGradient(ctx, 112, 258, 40, SKIN_L, SKIN, SKIN_D);
  ctx.beginPath(); ctx.ellipse(112, 258, 34, 30, 0, 0, Math.PI * 2); ctx.fill();
  arm(-1);
  ctx.fillStyle = toyGradient(ctx, -108, 244, 40, SKIN_L, SKIN, SKIN_D);
  ctx.beginPath(); ctx.ellipse(-108, 244, 34, 30, 0, 0, Math.PI * 2); ctx.fill();
  // shoulder stripes
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 8;
  for (const sx of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(sx * 112, 40); ctx.quadraticCurveTo(sx * 160, 60, sx * 162, 130); ctx.stroke();
  }
}

export class Kevin {
  readonly view = new Container();
  private body: Sprite;
  /** rotates around the neck */
  readonly headPivot = new Container();
  /** squash/stretch around the head centre */
  private headSquash = new Container();
  private eyeL: Sprite;
  private eyeR: Sprite;
  private browL: Sprite;
  private browR: Sprite;
  private mouth: Sprite;
  readonly cheekMark: Sprite;

  private eyes: Record<EyeKind, Baked>;
  private mouths: Record<MouthKind, Baked>;

  // spring-driven head
  readonly offX = new Spring(0);
  readonly offY = new Spring(0);
  readonly rot = new Spring(0);
  readonly squash = new Spring(0);
  private stepper = new SpringStepper([this.offX, this.offY, this.rot, this.squash]);

  private t = 0;
  private expression: Expression = 'smug';
  private expressionUntil = 0;
  private blinkUntil = 0;
  private nextBlink = 2;
  private slowBlinkAt = -1;
  private browTwitchAt = 4;
  private cheekFade = 0;

  constructor() {
    const headB = { x: -260, y: -310, w: 520, h: 560 };
    const eyeB = { x: -44, y: -40, w: 88, h: 80 };
    this.eyes = {
      smug: bake(eyeB, RES, drawEye('smug')),
      flat: bake(eyeB, RES, drawEye('flat')),
      closed: bake(eyeB, RES, drawEye('closed')),
      squeeze: bake(eyeB, RES, drawEye('squeeze')),
      wide: bake(eyeB, RES, drawEye('wide')),
    };
    const mouthB = { x: -70, y: -40, w: 140, h: 80 };
    this.mouths = {
      smirk: bake(mouthB, RES, drawMouth('smirk')),
      flat: bake(mouthB, RES, drawMouth('flat')),
      ow: bake(mouthB, RES, drawMouth('ow')),
    };
    const brow = bake({ x: -42, y: -12, w: 84, h: 24 }, RES, drawBrow);

    this.body = sprite(bake({ x: -240, y: -20, w: 480, h: 680 }, 1.2, drawBody));
    this.body.position.set(0, NECK_Y - 20);

    const head = sprite(bake(headB, RES, drawHead));
    this.eyeL = sprite(this.eyes.smug);
    this.eyeR = sprite(this.eyes.smug);
    this.eyeL.position.set(-70, -22);
    this.eyeR.position.set(70, -22);
    this.browL = sprite(brow);
    this.browR = sprite(brow);
    this.browL.x = -72;
    this.browR.x = 72;
    this.mouth = sprite(this.mouths.smirk);
    this.mouth.position.set(8, 98);
    this.cheekMark = sprite(bake({ x: -70, y: -90, w: 140, h: 170 }, 1, drawCheekMark));
    this.cheekMark.position.set(118, 60);
    this.cheekMark.alpha = 0;

    this.headSquash.addChild(head, this.cheekMark, this.eyeL, this.eyeR, this.browL, this.browR, this.mouth);
    this.headSquash.y = -NECK_Y;
    this.headPivot.y = NECK_Y;
    this.headPivot.addChild(this.headSquash);
    this.view.addChild(this.body, this.headPivot);
    this.applyExpression();
  }

  react(p: HeadReactionPreset, strength: number, dir: { x: number; y: number }): void {
    this.offX.setParams(p.offsetSpring);
    this.offY.setParams(p.offsetSpring);
    this.rot.setParams(p.rotationSpring);
    this.squash.setParams(p.squashSpring);
    this.offX.kick(p.impulse.x * strength * dir.x);
    this.offY.kick(p.impulse.y * strength + p.impulse.x * strength * dir.y);
    this.rot.kick(p.impulse.rotation * strength * Math.sign(dir.x || -1));
    this.squash.kick(p.impulse.squash * strength);
    this.expression = p.expression;
    this.expressionUntil = this.t + p.expressionHoldMs / 1000;
    this.slowBlinkAt = p.slowBlinkAtMs != null ? this.t + p.slowBlinkAtMs / 1000 : -1;
    this.cheekMark.alpha = Math.max(this.cheekMark.alpha, p.cheekMark);
    this.cheekFade = p.cheekMark > 0 ? 2.5 : 0;
    this.applyExpression();
  }

  /** dt in seconds. `frozen` during hit-stop: nothing moves. */
  update(dt: number, frozen: boolean): void {
    if (frozen) return;
    this.t += dt;
    this.stepper.advance(dt);

    // expression timing
    if (this.expression !== 'smug' && this.t > this.expressionUntil) {
      this.expression = 'smug';
    }
    // blinking: random idle blinks, plus the optional slow, disappointed blink
    if (this.slowBlinkAt > 0 && this.t >= this.slowBlinkAt) {
      this.blinkUntil = this.t + 0.42;
      this.slowBlinkAt = -1;
    } else if (this.t >= this.nextBlink) {
      this.blinkUntil = this.t + 0.11;
      this.nextBlink = this.t + 2.2 + Math.random() * 3.2;
    }
    this.applyExpression();

    // smug brow twitch now and then
    let twitch = 0;
    if (this.expression === 'smug') {
      const since = this.t - this.browTwitchAt;
      if (since > 0 && since < 0.5) twitch = Math.sin((since / 0.5) * Math.PI * 2) * -8;
      if (since > 0.5) this.browTwitchAt = this.t + 4 + Math.random() * 4;
    }
    this.browL.y += twitch;

    // idle breathing
    const breath = Math.sin(this.t * 2.2);
    this.body.scale.y = (1 + breath * 0.012) / 1.2;
    const bob = breath * -3.5;

    // springs → head transform
    this.headPivot.x = this.offX.value;
    this.headPivot.y = NECK_Y + bob + this.offY.value;
    this.headPivot.rotation = -0.035 + Math.sin(this.t * 0.9) * 0.012 + this.rot.value;
    const sq = this.squash.value;
    this.headSquash.scale.set(1 + sq, 1 - sq);

    if (this.cheekFade > 0) {
      this.cheekFade -= dt;
      if (this.cheekFade < 1) this.cheekMark.alpha *= Math.pow(0.2, dt);
    }
  }

  private applyExpression(): void {
    const e = EXPRESSIONS[this.expression];
    const blinking = this.t < this.blinkUntil && e.eyes !== 'squeeze';
    const eye = blinking ? this.eyes.closed : this.eyes[e.eyes];
    setBaked(this.eyeL, eye, true);
    setBaked(this.eyeR, eye);
    setBaked(this.mouth, this.mouths[e.mouth]);
    this.browL.y = e.browL.y;
    this.browL.rotation = e.browL.rot;
    this.browR.y = e.browR.y;
    this.browR.rotation = e.browR.rot;
  }

  get currentExpression(): Expression { return this.expression; }
}
