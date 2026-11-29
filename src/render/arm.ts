import { Container, Sprite } from 'pixi.js';
import { bake, sprite, toyGradient, roundRect } from './bake';
import { Spring, SpringStepper } from '../core/spring';
import type { ArmPose, SpringParams } from '../core/types';

/** The player's first-person right arm. Origin = shoulder (off-screen, bottom-right). */
export const ARM_LEN = 660;
const RES = 1.2;

export const REST_POSE: ArmPose = { x: 370, y: 1170, angle: -0.15, wrist: 0.12, scale: 1.0 };

const SKIN_L = '#ffd9b8', SKIN = '#e9ab80', SKIN_D = '#b97650';
const SLEEVE_L = '#ff7a6e', SLEEVE = '#e0443a', SLEEVE_D = '#99261f';

function drawArm(ctx: CanvasRenderingContext2D) {
  const cuffY = -400;
  // forearm (skin), slightly tapered
  const fg = ctx.createLinearGradient(-70, 0, 70, 0);
  fg.addColorStop(0, SKIN_D); fg.addColorStop(0.35, SKIN_L); fg.addColorStop(0.75, SKIN); fg.addColorStop(1, SKIN_D);
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(-68, cuffY + 20);
  ctx.lineTo(-52, -ARM_LEN + 10);
  ctx.quadraticCurveTo(0, -ARM_LEN - 18, 52, -ARM_LEN + 10);
  ctx.lineTo(68, cuffY + 20);
  ctx.closePath();
  ctx.fill();
  // sleeve
  const sg = ctx.createLinearGradient(-130, 0, 130, 0);
  sg.addColorStop(0, SLEEVE_D); sg.addColorStop(0.35, SLEEVE_L); sg.addColorStop(0.7, SLEEVE); sg.addColorStop(1, SLEEVE_D);
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.moveTo(-130, 140);
  ctx.bezierCurveTo(-130, -100, -100, cuffY + 40, -84, cuffY);
  ctx.lineTo(84, cuffY);
  ctx.bezierCurveTo(100, cuffY + 40, 130, -100, 130, 140);
  ctx.closePath();
  ctx.fill();
  // white tracksuit stripes
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(-60, 140); ctx.lineTo(-40, cuffY + 12); ctx.stroke();
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(-28, 140); ctx.lineTo(-18, cuffY + 12); ctx.stroke();
  // cuff
  ctx.fillStyle = SLEEVE_D;
  roundRect(ctx, -90, cuffY - 14, 180, 40, 18);
  ctx.fill();
}

/** Open right hand, seen from behind (thumb on the left). Origin = wrist. */
function drawHand(ctx: CanvasRenderingContext2D) {
  // palm
  ctx.fillStyle = toyGradient(ctx, 0, -80, 90, SKIN_L, SKIN, SKIN_D);
  roundRect(ctx, -62, -130, 124, 150, 50);
  ctx.fill();
  // fingers (together, slightly fanned)
  const fingers = [
    { x: -44, len: 120, rot: -0.1 },
    { x: -15, len: 140, rot: -0.03 },
    { x: 15, len: 132, rot: 0.03 },
    { x: 42, len: 108, rot: 0.1 },
  ];
  for (const f of fingers) {
    ctx.save();
    ctx.translate(f.x, -110);
    ctx.rotate(f.rot);
    ctx.fillStyle = toyGradient(ctx, 0, -f.len / 2, f.len / 2, SKIN_L, SKIN, SKIN_D);
    roundRect(ctx, -15, -f.len, 30, f.len + 10, 15);
    ctx.fill();
    // knuckle crease
    ctx.strokeStyle = 'rgba(150,90,60,0.35)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-8, -f.len * 0.45); ctx.lineTo(8, -f.len * 0.45); ctx.stroke();
    ctx.restore();
  }
  // thumb
  ctx.save();
  ctx.translate(-56, -40);
  ctx.rotate(-0.85);
  ctx.fillStyle = toyGradient(ctx, 0, -40, 40, SKIN_L, SKIN, SKIN_D);
  roundRect(ctx, -17, -92, 34, 100, 17);
  ctx.fill();
  ctx.restore();
}

export class Arm {
  readonly view = new Container();
  private forearm: Sprite;
  readonly hand: Sprite;
  /** Wrist lags behind its target pose — that's where floppiness comes from. */
  readonly wrist = new Spring(REST_POSE.wrist, { stiffness: 200, damping: 20 });
  private stepper = new SpringStepper([this.wrist]);

  constructor() {
    this.forearm = sprite(bake({ x: -140, y: -ARM_LEN - 30, w: 280, h: ARM_LEN + 200 }, RES, drawArm));
    this.hand = sprite(bake({ x: -110, y: -270, w: 210, h: 300 }, RES, drawHand));
    this.hand.y = -ARM_LEN + 20;
    this.view.addChild(this.forearm, this.hand);
  }

  setWristSpring(p: SpringParams): void { this.wrist.setParams(p); }

  /** Apply a pose; wrist follows through its spring unless frozen. */
  apply(pose: ArmPose, dt: number, frozen: boolean): void {
    this.view.position.set(pose.x, pose.y);
    this.view.rotation = pose.angle;
    this.view.scale.set(pose.scale);
    this.wrist.target = pose.wrist;
    if (!frozen) this.stepper.advance(dt);
    this.hand.rotation = this.wrist.value;
  }
}
