import { Container, Sprite } from 'pixi.js';
import { bake, sprite, rng, roundRect } from './bake';

/** World layout: origin = Kevin's head centre. */
export const FLOOR_Y = 230;
export const BG_COLOR = 0x1a1033;

const W = { x: -1900, w: 3800 };

function drawBack(ctx: CanvasRenderingContext2D) {
  // arena backdrop
  const g = ctx.createLinearGradient(0, -1300, 0, 400);
  g.addColorStop(0, '#0c0820');
  g.addColorStop(0.55, '#2a1650');
  g.addColorStop(1, '#3b1d5e');
  ctx.fillStyle = g;
  ctx.fillRect(W.x, -1300, W.w, 1700);

}

const TRUSS = 0;

/** Lamps, truss and beams. Origin = truss line; positioned to the top of the screen at layout. */
function drawLights(ctx: CanvasRenderingContext2D) {
  // light beams
  const beams = [-1250, -620, 0, 620, 1250];
  for (const bx of beams) {
    const bg = ctx.createLinearGradient(0, TRUSS, 0, TRUSS + 1250);
    bg.addColorStop(0, 'rgba(255,245,220,0.30)');
    bg.addColorStop(1, 'rgba(255,245,220,0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(bx - 40, TRUSS);
    ctx.lineTo(bx + 40, TRUSS);
    ctx.lineTo(bx * 0.45 + 260, TRUSS + 1250);
    ctx.lineTo(bx * 0.45 - 260, TRUSS + 1250);
    ctx.closePath();
    ctx.fill();
  }
  // lighting rig truss
  ctx.fillStyle = '#120c26';
  ctx.fillRect(W.x, (TRUSS - 60), W.w, 46);
  // lamps
  for (const bx of beams) {
    const lg = ctx.createRadialGradient(bx, (TRUSS + 5), 0, bx, (TRUSS + 5), 170);
    lg.addColorStop(0, 'rgba(255,255,240,1)');
    lg.addColorStop(0.18, 'rgba(255,248,215,0.95)');
    lg.addColorStop(0.45, 'rgba(255,230,170,0.25)');
    lg.addColorStop(1, 'rgba(255,230,170,0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(bx, (TRUSS + 5), 170, 0, Math.PI * 2);
    ctx.fill();
  }
  // small twinkle lights along the truss
  for (let x = W.x + 40; x < W.x + W.w; x += 120) {
    ctx.fillStyle = 'rgba(255,220,140,0.8)';
    ctx.beginPath();
    ctx.arc(x, (TRUSS - 37), 8, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** One row of crowd silhouettes. */
function drawCrowdRow(ctx: CanvasRenderingContext2D, y: number, scale: number, color: string, rim: string, seed: number) {
  const r = rng(seed);
  const step = 92 * scale;
  for (let x = W.x - 40; x < W.x + W.w + 40; x += step * (0.8 + r() * 0.4)) {
    const hy = y - r() * 30 * scale;
    const hr = (34 + r() * 12) * scale;
    const sw = (80 + r() * 30) * scale;
    // shoulders
    ctx.fillStyle = color;
    roundRect(ctx, x - sw / 2, hy + hr * 0.75, sw, 260 * scale, 40 * scale);
    ctx.fill();
    // head
    ctx.beginPath();
    ctx.arc(x, hy, hr, 0, Math.PI * 2);
    ctx.fill();
    // rim light from the stage lights
    ctx.strokeStyle = rim;
    ctx.lineWidth = 4 * scale;
    ctx.beginPath();
    ctx.arc(x, hy, hr - 2 * scale, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    // the odd raised arm
    if (r() < 0.12) {
      ctx.fillStyle = color;
      roundRect(ctx, x + sw * 0.3, hy - 120 * scale, 26 * scale, 170 * scale, 13 * scale);
      ctx.fill();
    }
  }
}

function drawFront(ctx: CanvasRenderingContext2D) {
  const fy = FLOOR_Y;
  // apron (side of the ring platform), visible behind
  ctx.fillStyle = '#1d3f8f';
  ctx.fillRect(W.x, fy - 70, W.w, 70);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(W.x, fy - 70, W.w, 8);

  // mat
  const mg = ctx.createLinearGradient(0, fy, 0, 1500);
  mg.addColorStop(0, '#cfd8e6');
  mg.addColorStop(0.35, '#e9eef5');
  mg.addColorStop(1, '#aeb9cc');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.moveTo(-1150, fy);
  ctx.lineTo(1150, fy);
  ctx.lineTo(2600, 1500);
  ctx.lineTo(-2600, 1500);
  ctx.closePath();
  ctx.fill();
  // mat centre circle (perspective ellipse)
  ctx.strokeStyle = 'rgba(40,70,140,0.18)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.ellipse(0, 640, 620, 170, 0, 0, Math.PI * 2);
  ctx.stroke();
  // spotlight pool
  const pg = ctx.createRadialGradient(0, 600, 0, 0, 600, 900);
  pg.addColorStop(0, 'rgba(255,250,230,0.45)');
  pg.addColorStop(1, 'rgba(255,250,230,0)');
  ctx.fillStyle = pg;
  ctx.fillRect(-1200, fy, 2400, 1300);

  // ropes: back ropes, then side ropes coming towards the camera
  const ropeYs = [-70, 25, 120];
  const ropeColors = ['#e63946', '#f1f1f1', '#3a6ff7'];
  const postX = 1150;
  ropeYs.forEach((ry, i) => {
    rope(ctx, -postX, ry + 40, postX, ry + 40, 22, ropeColors[i], 26);
    rope(ctx, -postX, ry + 40, -2400, ry + 40 + 900 + i * 160, 30, ropeColors[i], 0);
    rope(ctx, postX, ry + 40, 2400, ry + 40 + 900 + i * 160, 30, ropeColors[i], 0);
  });
  // corner posts
  for (const px of [-postX, postX]) {
    const pg2 = ctx.createLinearGradient(px - 24, 0, px + 24, 0);
    pg2.addColorStop(0, '#9aa4b5');
    pg2.addColorStop(0.4, '#f4f6fa');
    pg2.addColorStop(1, '#6b7489');
    ctx.fillStyle = pg2;
    roundRect(ctx, px - 24, -120, 48, fy + 120, 14);
    ctx.fill();
    // turnbuckle pad
    ctx.fillStyle = '#ffcf33';
    roundRect(ctx, px - 40, -110, 80, 230, 28);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    roundRect(ctx, px - 28, -100, 22, 200, 11);
    ctx.fill();
  }
}

function rope(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, width: number, color: string, sag: number) {
  ctx.lineCap = 'round';
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + sag;
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = width + 6;
  ctx.beginPath(); ctx.moveTo(x1, y1 + 4); ctx.quadraticCurveTo(mx, my + 4, x2, y2 + 4); ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(mx, my, x2, y2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = width * 0.28;
  ctx.beginPath(); ctx.moveTo(x1, y1 - width * 0.22); ctx.quadraticCurveTo(mx, my - width * 0.22, x2, y2 - width * 0.22); ctx.stroke();
}

export class Ring {
  readonly view = new Container();
  private crowdBack: Sprite;
  private crowdFront: Sprite;
  private lights: Sprite;
  private t = 0;

  constructor() {
    const back = bake({ x: W.x, y: -1300, w: W.w, h: 1700 }, 0.4, drawBack);
    this.crowdBack = sprite(bake({ x: W.x - 60, y: -720, w: W.w + 120, h: 700 }, 0.4, (c) =>
      drawCrowdRow(c, -520, 0.8, '#1c1236', 'rgba(255,214,150,0.35)', 7)));
    this.crowdFront = sprite(bake({ x: W.x - 60, y: -560, w: W.w + 120, h: 700 }, 0.45, (c) =>
      drawCrowdRow(c, -330, 1.1, '#120b24', 'rgba(255,214,150,0.5)', 21)));
    const front = bake({ x: W.x - 700, y: -140, w: W.w + 1400, h: 1640 }, 0.5, drawFront);
    this.lights = sprite(bake({ x: W.x, y: -240, w: W.w, h: 1500 }, 0.35, drawLights));
    this.view.addChild(sprite(back), this.crowdBack, this.crowdFront, this.lights, sprite(front));
  }

  update(dt: number): void {
    this.t += dt;
    // crowd bobs gently, out of phase
    this.crowdBack.y = Math.sin(this.t * 2.1) * 4;
    this.crowdFront.y = Math.sin(this.t * 2.6 + 1.3) * 6;
  }

  /** Keep the lighting rig just inside the top of the screen. `topY` = world y at the top edge. */
  layout(topY: number): void {
    this.lights.y = Math.min(topY + 70, -420);
  }

  /** A little crowd bounce on impact. */
  cheer(amount: number): void {
    this.crowdFront.y -= 18 * amount;
  }
}
