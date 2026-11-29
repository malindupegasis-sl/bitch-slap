import type { HeadReactionPreset } from './types';

/** Head reaction presets referenced by name from slap definitions. */
export const REACTIONS: Record<string, HeadReactionPreset> = {
  /** Barely moves. Just... disappointed. */
  disappointed: {
    impulse: { x: 120, y: 0, rotation: 0.3, squash: 0.3 },
    offsetSpring: { stiffness: 140, damping: 16 },
    rotationSpring: { stiffness: 120, damping: 14 },
    squashSpring: { stiffness: 260, damping: 14 },
    expression: 'disappointed',
    expressionHoldMs: 1700,
    slowBlinkAtMs: 650,
    cheekMark: 0.18,
    // a feeble wobble spreads across the cheek, then everything sags
    photo: { ripple: { amplitude: 15, wavelength: 64, speed: 280, decayMs: 1000 }, droop: 15 },
  },
  /** Placeholder for Phase 3: a proper snap. */
  snap: {
    impulse: { x: 2400, y: -200, rotation: 4, squash: 2.2 },
    offsetSpring: { stiffness: 90, damping: 7 },
    rotationSpring: { stiffness: 80, damping: 6 },
    squashSpring: { stiffness: 300, damping: 9 },
    expression: 'ow',
    expressionHoldMs: 1200,
    cheekMark: 0.7,
    photo: { ripple: { amplitude: 26, wavelength: 90, speed: 520, decayMs: 700 }, droop: 4 },
  },
};
