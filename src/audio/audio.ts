import type { SoundLayer, SoundRecipe } from '../core/types';

/**
 * ONE AudioContext for the whole app, created/unlocked on the first user gesture.
 * iPhone Safari only allows audio after a gesture, and juggling several contexts breaks it.
 * All sounds are synthesised from recipes (see SoundRecipe) — no audio files.
 */
class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private crowd: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private hidden = false;

  get state(): AudioContextState | 'none' { return this.ctx?.state ?? 'none'; }

  /** Call from inside a user gesture (pointerdown / keydown). Safe to call repeatedly. */
  unlock(): void {
    if (this.hidden) return;
    if (!this.ctx) {
      // Play even with the iPhone silent switch on (Safari 17+).
      const nav = navigator as Navigator & { audioSession?: { type: string } };
      try { if (nav.audioSession) nav.audioSession.type = 'playback'; } catch { /* unsupported */ }
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC({ latencyHint: 'interactive' });
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 6;
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(comp).connect(this.ctx.destination);
      this.noise = this.makeNoise(2);
      // iOS: playing a buffer inside the gesture is what actually unlocks output
      const b = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
      const s = this.ctx.createBufferSource();
      s.buffer = b; s.connect(this.ctx.destination); s.start(0);
      this.startCrowd();
    }
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
  }

  /** Pause all audio (tab/app hidden). */
  suspend(): void {
    this.hidden = true;
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend().catch(() => {});
  }

  /** Resume on visible. iOS may still need a tap; unlock() on next gesture covers that. */
  resume(): void {
    this.hidden = false;
    if (this.ctx && this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
  }

  play(recipe: SoundRecipe | undefined): void {
    const ctx = this.ctx;
    if (!recipe || !ctx || !this.master || ctx.state !== 'running') return;
    const t0 = ctx.currentTime + 0.005;
    for (const l of recipe.layers) this.layer(l, t0);
  }

  /** A low, breathing crowd murmur. */
  private startCrowd(): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass'; lp.frequency.value = 420; lp.Q.value = 0.6;
    const gain = ctx.createGain();
    gain.gain.value = 0.035;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.23;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.012;
    lfo.connect(lfoGain).connect(gain.gain);
    src.connect(lp).connect(gain).connect(this.master!);
    src.start(); lfo.start();
    this.crowd = { src, gain };
  }

  /** Brief crowd swell (reaction). */
  crowdSwell(amount: number): void {
    if (!this.ctx || !this.crowd) return;
    const g = this.crowd.gain.gain, t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0.035 + 0.08 * amount, t + 0.15);
    g.linearRampToValueAtTime(0.035, t + 1.4);
  }

  private layer(l: SoundLayer, t0: number): void {
    const ctx = this.ctx!;
    const start = t0 + l.at;
    const end = start + l.dur;
    const attack = Math.min(l.attack ?? 0.005, l.dur * 0.5);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, l.gain), start + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, end);

    let src: AudioScheduledSourceNode;
    if (l.kind === 'noise') {
      const n = ctx.createBufferSource();
      n.buffer = this.noise;
      n.playbackRate.value = 0.8 + Math.random() * 0.4;
      src = n;
    } else {
      const o = ctx.createOscillator();
      o.type = l.wave ?? 'sine';
      const f = l.freq ?? 440;
      o.frequency.setValueAtTime(f, start);
      if (l.freqTo) o.frequency.exponentialRampToValueAtTime(l.freqTo, end);
      if (l.vibratoHz && l.vibratoDepth) {
        const v = ctx.createOscillator();
        const vg = ctx.createGain();
        v.frequency.value = l.vibratoHz;
        vg.gain.value = l.vibratoDepth;
        v.connect(vg).connect(o.frequency);
        v.start(start); v.stop(end + 0.05);
      }
      src = o;
    }

    let node: AudioNode = src;
    if (l.filter) {
      const f = ctx.createBiquadFilter();
      f.type = l.filter.type;
      f.Q.value = l.filter.q ?? 1;
      f.frequency.setValueAtTime(l.filter.freq, start);
      if (l.filter.freqTo) f.frequency.exponentialRampToValueAtTime(l.filter.freqTo, end);
      node.connect(f);
      node = f;
    }
    node.connect(env).connect(this.master!);
    src.start(start);
    src.stop(end + 0.05);
  }

  private makeNoise(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }
}

export const audio = new AudioEngine();
