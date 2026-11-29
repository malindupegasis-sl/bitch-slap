import type { SlapDefinition, SlapState } from './types';

export type SlapEvent =
  | { type: 'state'; state: SlapState; slap: SlapDefinition | null }
  | { type: 'impact'; slap: SlapDefinition };

export type PressResult = 'started' | 'queued' | 'replaced' | 'ignored';

/** States during which a press is queued rather than starting a new slap. */
const BUSY: ReadonlySet<SlapState> = new Set(['windup', 'contact', 'hitstop', 'reaction']);

/**
 * The slap state machine.
 *
 *   idle → windup → contact → hitstop → reaction → recovery → idle
 *
 * - The `impact` event fires once, on the contact frame (end of `contact`, entering `hitstop`).
 * - A press while busy (windup..reaction) is queued. Only one is held; a newer press replaces it.
 * - When reaction ends with a slap queued, recovery is skipped and the queued slap starts.
 * - A press during recovery or idle starts immediately (recovery is interruptible).
 * - Presses for unknown or coming-soon slaps are ignored.
 *
 * Time-driven: call update(dtMs). Large dt carries over through several states in one call.
 */
export class SlapMachine {
  state: SlapState = 'idle';
  current: SlapDefinition | null = null;
  queued: SlapDefinition | null = null;
  /** Milliseconds spent in the current state. */
  elapsed = 0;

  private pending: SlapEvent[] = [];

  constructor(private readonly lookup: (id: string) => SlapDefinition | undefined) {}

  press(id: string): PressResult {
    const slap = this.lookup(id);
    if (!slap || slap.comingSoon) return 'ignored';
    if (BUSY.has(this.state)) {
      const had = this.queued !== null;
      this.queued = slap;
      return had ? 'replaced' : 'queued';
    }
    this.start(slap);
    return 'started';
  }

  /** Duration of the current state in ms (Infinity for idle). */
  duration(): number {
    const s = this.current;
    if (!s) return Infinity;
    switch (this.state) {
      case 'windup': return s.windupMs;
      case 'contact': return s.contactMs;
      case 'hitstop': return s.hitStopMs;
      case 'reaction': return s.reactionMs;
      case 'recovery': return s.recoveryMs;
      default: return Infinity;
    }
  }

  /** 0..1 progress through the current state. */
  progress(): number {
    const d = this.duration();
    if (!isFinite(d)) return 0;
    if (d <= 0) return 1;
    return Math.min(1, this.elapsed / d);
  }

  update(dtMs: number): SlapEvent[] {
    if (!this.isIdle()) {
      this.elapsed += Math.max(0, dtMs);
      let guard = 0;
      while (!this.isIdle() && this.elapsed >= this.duration() && guard++ < 16) {
        const over = this.elapsed - this.duration();
        this.advance();
        this.elapsed = this.isIdle() ? 0 : this.elapsed + over;
      }
    }
    const out = this.pending;
    this.pending = [];
    return out;
  }

  isIdle(): boolean {
    return this.state === 'idle';
  }

  private start(slap: SlapDefinition): void {
    this.current = slap;
    this.enter('windup');
  }

  private enter(state: SlapState): void {
    this.state = state;
    this.elapsed = 0;
    this.pending.push({ type: 'state', state, slap: this.current });
  }

  private advance(): void {
    const slap = this.current!;
    switch (this.state) {
      case 'windup':
        this.enter('contact');
        break;
      case 'contact':
        this.pending.push({ type: 'impact', slap });
        this.enter('hitstop');
        break;
      case 'hitstop':
        this.enter('reaction');
        break;
      case 'reaction':
        if (this.queued) {
          const next = this.queued;
          this.queued = null;
          this.start(next);
        } else {
          this.enter('recovery');
        }
        break;
      case 'recovery':
        this.current = null;
        this.enter('idle');
        break;
    }
  }
}
