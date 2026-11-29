import { describe, it, expect } from 'vitest';
import { SlapMachine, type SlapEvent } from '../../src/core/slapMachine';
import type { SlapDefinition } from '../../src/core/types';
import { wetLettuce } from '../../src/slaps/wetLettuce';
import { SLAPS, getSlap } from '../../src/slaps';

const A: SlapDefinition = { ...wetLettuce, id: 'a', windupMs: 100, contactMs: 50, hitStopMs: 20, reactionMs: 200, recoveryMs: 100 };
const B: SlapDefinition = { ...A, id: 'b' };
const C: SlapDefinition = { ...A, id: 'c' };
const SOON: SlapDefinition = { ...A, id: 'soon', comingSoon: true };
const table = new Map([A, B, C, SOON].map((s) => [s.id, s]));
const make = () => new SlapMachine((id) => table.get(id));

const states = (evs: SlapEvent[]) => evs.filter((e) => e.type === 'state').map((e) => (e as { state: string }).state);
const impacts = (evs: SlapEvent[]) => evs.filter((e) => e.type === 'impact');

/** Step in small increments, collecting events. */
function run(m: SlapMachine, ms: number, step = 5): SlapEvent[] {
  const out: SlapEvent[] = [];
  for (let t = 0; t < ms; t += step) out.push(...m.update(step));
  return out;
}

describe('SlapMachine', () => {
  it('starts idle and stays idle without input', () => {
    const m = make();
    expect(m.state).toBe('idle');
    expect(run(m, 1000)).toEqual([]);
    expect(m.state).toBe('idle');
  });

  it('runs the full sequence in order with correct timings', () => {
    const m = make();
    expect(m.press('a')).toBe('started');
    expect(m.state).toBe('windup');
    const evs = [...m.update(0)];
    expect(states(evs)).toEqual(['windup']);

    evs.push(...m.update(99));
    expect(m.state).toBe('windup');
    evs.push(...m.update(1)); // 100
    expect(m.state).toBe('contact');
    evs.push(...m.update(50)); // 150
    expect(m.state).toBe('hitstop');
    evs.push(...m.update(20)); // 170
    expect(m.state).toBe('reaction');
    evs.push(...m.update(200)); // 370
    expect(m.state).toBe('recovery');
    evs.push(...m.update(100)); // 470
    expect(m.state).toBe('idle');
    expect(m.current).toBeNull();
    expect(states(evs)).toEqual(['windup', 'contact', 'hitstop', 'reaction', 'recovery', 'idle']);
  });

  it('fires impact exactly once, on the contact frame (entering hitstop)', () => {
    const m = make();
    m.press('a');
    const evs = run(m, 1000);
    expect(impacts(evs)).toHaveLength(1);
    const i = evs.findIndex((e) => e.type === 'impact');
    expect(evs[i + 1]).toMatchObject({ type: 'state', state: 'hitstop' });
  });

  it('handles one huge dt by carrying through every state', () => {
    const m = make();
    m.press('a');
    const evs = m.update(10_000);
    expect(states(evs)).toEqual(['windup', 'contact', 'hitstop', 'reaction', 'recovery', 'idle']);
    expect(impacts(evs)).toHaveLength(1);
  });

  it('carries leftover time into the next state', () => {
    const m = make();
    m.press('a');
    m.update(130); // 100 windup + 30 into contact
    expect(m.state).toBe('contact');
    expect(m.elapsed).toBeCloseTo(30);
    expect(m.progress()).toBeCloseTo(0.6);
  });

  it('ignores unknown and coming-soon slaps', () => {
    const m = make();
    expect(m.press('nope')).toBe('ignored');
    expect(m.press('soon')).toBe('ignored');
    expect(m.state).toBe('idle');
    m.press('a');
    expect(m.press('soon')).toBe('ignored');
    expect(m.queued).toBeNull();
  });

  describe('input queueing', () => {
    for (const busy of ['windup', 'contact', 'hitstop', 'reaction'] as const) {
      it(`queues a press during ${busy}`, () => {
        const m = make();
        m.press('a');
        let guard = 0;
        while (m.state !== busy && guard++ < 1000) m.update(1);
        expect(m.state).toBe(busy);
        expect(m.press('b')).toBe('queued');
        expect(m.current?.id).toBe('a');
        expect(m.queued?.id).toBe('b');
      });
    }

    it('never drops input: the queued slap runs after the current one', () => {
      const m = make();
      m.press('a');
      m.update(10);
      m.press('b');
      const evs = run(m, 2000);
      expect(impacts(evs).map((e) => (e as { slap: SlapDefinition }).slap.id)).toEqual(['a', 'b']);
      expect(m.state).toBe('idle');
    });

    it('holds only one queued slap; the latest press wins', () => {
      const m = make();
      m.press('a');
      m.update(10);
      expect(m.press('b')).toBe('queued');
      expect(m.press('c')).toBe('replaced');
      expect(m.queued?.id).toBe('c');
      const evs = run(m, 3000);
      expect(impacts(evs).map((e) => (e as { slap: SlapDefinition }).slap.id)).toEqual(['a', 'c']);
    });

    it('starts the queued slap straight after reaction, skipping recovery', () => {
      const m = make();
      m.press('a');
      m.update(10);
      m.press('b');
      const evs = run(m, 370 - 10 + 5, 5);
      expect(states(evs)).not.toContain('recovery');
      expect(m.current?.id).toBe('b');
      expect(m.state).toBe('windup');
      expect(m.queued).toBeNull();
    });

    it('a press during recovery starts immediately (recovery is interruptible)', () => {
      const m = make();
      m.press('a');
      m.update(380);
      expect(m.state).toBe('recovery');
      expect(m.press('b')).toBe('started');
      expect(m.state).toBe('windup');
      expect(m.current?.id).toBe('b');
    });

    it('mashing the same button queues exactly one repeat', () => {
      const m = make();
      m.press('a');
      for (let i = 0; i < 10; i++) { m.update(5); m.press('a'); }
      const evs = run(m, 3000);
      expect(impacts(evs)).toHaveLength(2);
    });
  });
});

describe('slap registry', () => {
  it('has the core four in slots 0..3 with unique ids', () => {
    expect(SLAPS.map((s) => s.slot).sort()).toEqual([0, 1, 2, 3]);
    expect(new Set(SLAPS.map((s) => s.id)).size).toBe(4);
  });
  it('only Wet Lettuce is playable in Phase 1', () => {
    expect(SLAPS.filter((s) => !s.comingSoon).map((s) => s.id)).toEqual(['wet-lettuce']);
    expect(getSlap('wet-lettuce')?.caption.text).toBe('...was that it?');
  });
  it('every definition has sane timings', () => {
    for (const s of SLAPS) {
      for (const k of ['windupMs', 'contactMs', 'hitStopMs', 'reactionMs', 'recoveryMs'] as const) {
        expect(s[k]).toBeGreaterThanOrEqual(0);
      }
      expect(s.sound.impact.layers.length).toBeGreaterThan(0);
    }
  });
});
