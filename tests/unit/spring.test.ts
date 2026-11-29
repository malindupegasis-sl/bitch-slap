import { describe, it, expect } from 'vitest';
import { Spring, SpringStepper, SPRING_STEP } from '../../src/core/spring';

describe('Spring', () => {
  it('settles at its target after a kick', () => {
    const s = new Spring(0, { stiffness: 140, damping: 16 });
    s.kick(300);
    for (let i = 0; i < 600; i++) s.step();
    expect(s.isSettled(0.01)).toBe(true);
  });

  it('a lightly damped spring overshoots (wobble)', () => {
    const s = new Spring(1, { stiffness: 80, damping: 2 });
    s.target = 0;
    let min = 1;
    for (let i = 0; i < 240; i++) { s.step(); min = Math.min(min, s.value); }
    expect(min).toBeLessThan(-0.3);
  });

  it('stepper is frame-rate independent', () => {
    const a = new Spring(0, { stiffness: 120, damping: 10 });
    const b = new Spring(0, { stiffness: 120, damping: 10 });
    a.kick(100); b.kick(100);
    const sa = new SpringStepper([a]);
    const sb = new SpringStepper([b]);
    for (let i = 0; i < 60; i++) sa.advance(1 / 60);       // 1s at 60fps
    for (let i = 0; i < 30; i++) sb.advance(1 / 30);       // 1s at 30fps
    expect(a.value).toBeCloseTo(b.value, 6);
  });

  it('stepper drops backlog instead of spiralling after a long pause', () => {
    const s = new Spring(0);
    const st = new SpringStepper([s], 24);
    expect(st.advance(10)).toBe(24);
    expect(st.advance(SPRING_STEP)).toBe(1);
  });
});
