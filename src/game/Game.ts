import { Container } from 'pixi.js';
import { SlapMachine, type SlapEvent } from '../core/slapMachine';
import { copyPose, easeIn, easeInOut, easeOut, lerpPose, clamp01 } from '../core/ease';
import { REACTIONS } from '../core/reactions';
import type { ArmPose, SlapDefinition, SlapState } from '../core/types';
import { getSlap } from '../slaps';
import { Ring } from '../render/ring';
import { Kevin } from '../render/kevin';
import { Arm, REST_POSE } from '../render/arm';
import { Caption } from '../render/caption';
import { audio } from '../audio/audio';

/** The world-space box that must always be visible (Kevin + the arm's strike path). */
const FOCUS = { x: -360, y: -330, w: 720, h: 1000 };

export interface Layout { width: number; height: number; portrait: boolean; bottomInset: number }

/** Glues the state machine to the rigs, sound and caption. One instance per page. */
export class Game {
  readonly stage = new Container();
  readonly world = new Container();
  readonly ui = new Container();
  readonly machine = new SlapMachine(getSlap);
  readonly ring = new Ring();
  readonly kevin = new Kevin();
  readonly arm = new Arm();
  readonly caption = new Caption();

  /** For tests/debug. */
  readonly history: SlapState[] = [];
  impacts = 0;

  private pose: ArmPose = copyPose(REST_POSE, { ...REST_POSE });
  private from: ArmPose = copyPose(REST_POSE, { ...REST_POSE });
  private t = 0;
  private shake = { amp: 0, until: 0, dur: 1, hz: 0 };
  private worldBase = { x: 0, y: 0, s: 1 };

  constructor() {
    this.world.addChild(this.ring.view, this.kevin.view, this.arm.view);
    this.ui.addChild(this.caption.view);
    this.stage.addChild(this.world, this.ui);
  }

  press(id: string) {
    return this.machine.press(id);
  }

  layout(l: Layout): void {
    // keep the buttons clear in portrait; in landscape they sit in the corners
    const availH = l.height - (l.portrait ? l.bottomInset : 0);
    const topPad = l.portrait ? Math.min(90, l.height * 0.09) : Math.min(60, l.height * 0.12);
    const s = Math.min(l.width / FOCUS.w, (availH - topPad) / FOCUS.h);
    const cx = FOCUS.x + FOCUS.w / 2;
    const cy = FOCUS.y + FOCUS.h / 2;
    this.worldBase = { x: l.width / 2 - cx * s, y: topPad + (availH - topPad) / 2 - cy * s, s };
    this.world.scale.set(s);
    this.world.position.set(this.worldBase.x, this.worldBase.y);
    this.ring.layout(-this.worldBase.y / s);
    // caption sits above Kevin's head
    const headTop = this.worldBase.y + (-300) * s;
    this.caption.layout(l.width, Math.max(topPad * 0.55 + 20, headTop - 10));
  }

  /** dtMs from the ticker (clamped). */
  update(dtMs: number): void {
    const dt = Math.min(dtMs, 50) / 1000;
    this.t += dt;
    for (const e of this.machine.update(dt * 1000)) this.onEvent(e);

    const m = this.machine;
    const slap = m.current;
    const p = m.progress();
    const frozen = m.state === 'hitstop';

    if (slap) this.poseFor(slap, m.state, p, m.elapsed / 1000);
    else this.idlePose();

    this.arm.apply(this.pose, dt, frozen);
    this.kevin.update(dt, frozen);
    this.ring.update(dt);
    this.caption.update(dt);
    this.applyShake();
  }

  private onEvent(e: SlapEvent): void {
    if (e.type === 'state') {
      this.history.push(e.state);
      if (this.history.length > 200) this.history.splice(0, 100);
      copyPose(this.pose, this.from);
      const slap = e.slap;
      if (!slap) return;
      if (e.state === 'windup') {
        this.arm.setWristSpring(slap.arm.wristSpring);
        audio.play(slap.sound.windup);
      } else if (e.state === 'contact') {
        audio.play(slap.sound.strike);
      }
    } else {
      this.impacts++;
      const slap = e.slap;
      const preset = REACTIONS[slap.reaction];
      if (preset) this.kevin.react(preset, slap.impact.strength, slap.impact.direction);
      audio.play(slap.sound.impact);
      audio.crowdSwell(slap.impact.strength * 0.4);
      this.ring.cheer(slap.impact.strength * 0.3);
      this.caption.schedule(slap.caption);
      // hand flops on contact: kick the wrist back
      this.arm.wrist.kick(6 * slap.impact.strength);
      const cs = slap.cameraShake;
      if (cs.amplitude > 0) this.shake = { amp: cs.amplitude, until: this.t + cs.durationMs / 1000, dur: cs.durationMs / 1000, hz: cs.hz };
    }
  }

  private poseFor(slap: SlapDefinition, state: SlapState, p: number, elapsedS: number): void {
    const a = slap.arm;
    switch (state) {
      case 'windup': {
        lerpPose(this.from, a.windup, easeInOut(p), this.pose);
        if (a.windupWobble) {
          this.pose.wrist += Math.sin(elapsedS * Math.PI * 2 * a.windupWobble.hz) * a.windupWobble.amplitude * (1 - p * 0.4);
        }
        if (a.windupSpins) this.pose.angle += easeInOut(p) * a.windupSpins * Math.PI * 2;
        break;
      }
      case 'contact':
        lerpPose(this.from, a.contact, easeIn(p), this.pose);
        break;
      case 'hitstop':
        break;
      case 'reaction':
        lerpPose(this.from, a.follow, easeOut(clamp01(p * 2.2)), this.pose);
        break;
      case 'recovery':
        lerpPose(this.from, REST_POSE, easeInOut(p), this.pose);
        break;
      default:
        this.idlePose();
    }
  }

  private idlePose(): void {
    copyPose(REST_POSE, this.pose);
    // the arm breathes a little too
    this.pose.y += Math.sin(this.t * 2.2) * 6;
    this.pose.angle += Math.sin(this.t * 1.3) * 0.015;
  }

  private applyShake(): void {
    let ox = 0, oy = 0;
    if (this.t < this.shake.until) {
      const k = (this.shake.until - this.t) / this.shake.dur;
      const a = this.shake.amp * k * k;
      ox = Math.sin(this.t * this.shake.hz * 6.283) * a;
      oy = Math.cos(this.t * this.shake.hz * 5.1) * a * 0.6;
    }
    this.world.position.set(this.worldBase.x + ox, this.worldBase.y + oy);
  }
}
