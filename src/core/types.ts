/**
 * The slap schema. Every slap is ONE file in src/slaps/ exporting a SlapDefinition.
 * Nothing in here may import Pixi or touch the DOM.
 */

export type SlapState = 'idle' | 'windup' | 'contact' | 'hitstop' | 'reaction' | 'recovery';

/** Arm pose in world units. Root = shoulder pivot. angle 0 = arm pointing straight up, +ve = clockwise. */
export interface ArmPose {
  x: number;
  y: number;
  angle: number;
  /** Hand rotation relative to the forearm (radians). */
  wrist: number;
  /** Uniform scale; < 1 reads as "reaching away from the camera". */
  scale: number;
}

export interface SpringParams {
  /** Angular frequency-ish stiffness (higher = snappier). */
  stiffness: number;
  /** Damping coefficient (higher = settles faster, less wobble). */
  damping: number;
}

export interface ArmMotion {
  windup: ArmPose;
  /** Pose at the moment of contact (end of the `contact` state). */
  contact: ArmPose;
  /** Pose the arm drifts to during `reaction`. */
  follow: ArmPose;
  /** Wrist lags behind its target through this spring. Loose = floppy. */
  wristSpring: SpringParams;
  /** Extra wrist wiggle during wind-up. */
  windupWobble?: { amplitude: number; hz: number };
  /** How many full arm spins during wind-up (Windmill). */
  windupSpins?: number;
}

export interface HeadImpulse {
  /** Horizontal kick, world units/sec. Sign comes from impact.direction. */
  x: number;
  y: number;
  /** Rotation kick, rad/sec. */
  rotation: number;
  /** Squash kick (+ve = squash wide). */
  squash: number;
}

export type Expression = 'smug' | 'disappointed' | 'ow' | 'shocked';

export interface HeadReactionPreset {
  impulse: HeadImpulse;
  offsetSpring: SpringParams;
  rotationSpring: SpringParams;
  squashSpring: SpringParams;
  expression: Expression;
  /** How long the expression holds after impact before returning to smug. */
  expressionHoldMs: number;
  /** Optional slow blink this many ms after impact. */
  slowBlinkAtMs?: number;
  /** Opacity of the cheek mark left behind (0 = none). */
  cheekMark: number;
  /** Extra deformation for photo faces (mesh). */
  photo?: PhotoFaceReaction;
}

export interface PhotoFaceReaction {
  /** Radial ripple spreading out from the impact point on the cheek (head units). */
  ripple: { amplitude: number; wavelength: number; speed: number; decayMs: number };
  /** How far cheeks and mouth corners sag while the expression holds (head units). */
  droop: number;
}

export interface CameraShake {
  amplitude: number;
  durationMs: number;
  hz: number;
}

export interface SoundLayer {
  kind: 'noise' | 'tone';
  /** Start offset in seconds from the trigger. */
  at: number;
  /** Duration in seconds. */
  dur: number;
  /** Peak gain 0..1. */
  gain: number;
  attack?: number;
  wave?: OscillatorType;
  freq?: number;
  freqTo?: number;
  vibratoHz?: number;
  vibratoDepth?: number;
  filter?: { type: BiquadFilterType; freq: number; freqTo?: number; q?: number };
}

export interface SoundRecipe {
  layers: SoundLayer[];
}

export interface SlapSounds {
  windup?: SoundRecipe;
  strike?: SoundRecipe;
  impact: SoundRecipe;
}

export interface Caption {
  text: string;
  /** Delay after impact. */
  delayMs: number;
  holdMs: number;
  style: 'deadpan' | 'shout';
}

export interface SlapDefinition {
  id: string;
  name: string;
  /** Button label / key slot 0..3 for the core four. */
  slot: number;
  comingSoon?: boolean;
  /** Time to wind up. */
  windupMs: number;
  /** Time from end of wind-up to the contact frame (the strike). */
  contactMs: number;
  /** Freeze after contact. */
  hitStopMs: number;
  /** Head reacts; arm follows through. */
  reactionMs: number;
  /** Arm returns to rest. Interruptible by a new slap. */
  recoveryMs: number;
  impact: {
    /** 0..1 multiplier on the reaction impulse. */
    strength: number;
    /** Unit-ish vector in screen space. x < 0 = head goes screen-left. */
    direction: { x: number; y: number };
  };
  reaction: string;
  cameraShake: CameraShake;
  sound: SlapSounds;
  caption: Caption;
  arm: ArmMotion;
}
