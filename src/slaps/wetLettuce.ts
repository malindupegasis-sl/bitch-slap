import type { SlapDefinition } from '../core/types';

/**
 * WET LETTUCE — a limp, floppy wrist that barely connects.
 * Kevin's face doesn't move. He's just disappointed.
 */
export const wetLettuce: SlapDefinition = {
  id: 'wet-lettuce',
  name: 'Wet Lettuce',
  slot: 0,

  windupMs: 620,
  contactMs: 260,
  hitStopMs: 40,
  reactionMs: 1500,
  recoveryMs: 420,

  impact: { strength: 1, direction: { x: -1, y: 0 } },
  reaction: 'disappointed',
  cameraShake: { amplitude: 0, durationMs: 0, hz: 0 },

  sound: {
    // a feeble swish as the arm comes in
    strike: {
      layers: [
        { kind: 'noise', at: 0, dur: 0.22, gain: 0.05, attack: 0.12, filter: { type: 'bandpass', freq: 500, freqTo: 900, q: 0.8 } },
      ],
    },
    // a damp "pthap", then a sad trombone "womp... womp"
    impact: {
      layers: [
        { kind: 'noise', at: 0, dur: 0.07, gain: 0.35, attack: 0.003, filter: { type: 'bandpass', freq: 1400, freqTo: 500, q: 1.2 } },
        { kind: 'tone', at: 0, dur: 0.06, gain: 0.2, attack: 0.002, wave: 'sine', freq: 180, freqTo: 90 },
        { kind: 'tone', at: 0.42, dur: 0.32, gain: 0.13, attack: 0.03, wave: 'sawtooth', freq: 233, freqTo: 228, filter: { type: 'lowpass', freq: 1100, q: 0.7 } },
        { kind: 'tone', at: 0.8, dur: 0.85, gain: 0.13, attack: 0.03, wave: 'sawtooth', freq: 220, freqTo: 196, vibratoHz: 5.5, vibratoDepth: 4, filter: { type: 'lowpass', freq: 1000, freqTo: 600, q: 0.7 } },
      ],
    },
  },

  caption: { text: '...was that it?', delayMs: 750, holdMs: 1600, style: 'deadpan' },

  arm: {
    // pulled back and up to the right, wrist dangling
    windup: { x: 600, y: 880, angle: 0.42, wrist: 0.9, scale: 1.04 },
    // barely reaches the cheek
    contact: { x: 430, y: 800, angle: -0.34, wrist: -0.15, scale: 0.94 },
    // limp droop after contact
    follow: { x: 420, y: 860, angle: -0.28, wrist: 0.75, scale: 0.95 },
    wristSpring: { stiffness: 55, damping: 3.5 },
    windupWobble: { amplitude: 0.55, hz: 3.2 },
  },
};
