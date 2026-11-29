import type { SpringParams } from './types';

/** Fixed simulation step. Springs are stepped in these increments so feel is frame-rate independent. */
export const SPRING_STEP = 1 / 120;

/** A damped 1D spring pulling `value` towards `target`. Semi-implicit Euler. */
export class Spring {
  value: number;
  velocity = 0;
  target: number;
  stiffness: number;
  damping: number;

  constructor(initial = 0, params: SpringParams = { stiffness: 120, damping: 12 }) {
    this.value = initial;
    this.target = initial;
    this.stiffness = params.stiffness;
    this.damping = params.damping;
  }

  setParams(p: SpringParams): void {
    this.stiffness = p.stiffness;
    this.damping = p.damping;
  }

  kick(velocity: number): void {
    this.velocity += velocity;
  }

  /** Advance by exactly one fixed step. */
  step(h = SPRING_STEP): void {
    const accel = -this.stiffness * (this.value - this.target) - this.damping * this.velocity;
    this.velocity += accel * h;
    this.value += this.velocity * h;
  }

  isSettled(eps = 1e-3): boolean {
    return Math.abs(this.value - this.target) < eps && Math.abs(this.velocity) < eps;
  }
}

/**
 * Steps a set of springs at a fixed rate with an accumulator.
 * Call `advance(dtSeconds)`; it runs as many fixed steps as fit.
 */
export class SpringStepper {
  private acc = 0;
  constructor(private readonly springs: Spring[], private readonly maxSteps = 24) {}

  advance(dt: number): number {
    this.acc += dt;
    let n = 0;
    while (this.acc >= SPRING_STEP && n < this.maxSteps) {
      for (const s of this.springs) s.step();
      this.acc -= SPRING_STEP;
      n++;
    }
    if (n === this.maxSteps) this.acc = 0; // drop the backlog rather than spiral
    return n;
  }
}
