// How an animal's body is posed this frame: legs swinging as it walks, a deer's head dipping to graze, a wolf sitting.
import { AnimalKind } from '../sim/animal-kind';
import { hash2 } from '../sim/rng';

const DEG = Math.PI / 180;

/** Pose tuning: lengths in tiles, angles in radians, times in seconds. Frozen; tune by editing the source. */
export const ANIMAL_POSE_CONFIG = Object.freeze({
  deerStrideTiles: 0.6,
  wolfStrideTiles: 0.45,
  deerLegSwing: 30 * DEG,
  wolfLegSwing: 38 * DEG,
  /** A still deer grazes for the first part of each cycle; a still wolf sits for the first part of its own. */
  grazeCycle: 9,
  grazeShare: 0.5,
  /** The neck reaches down this far to graze, and the head turns back up by this share of it. */
  grazeDip: 112 * DEG,
  grazeLift: 0.55,
  /** Bend of a knee as its leg swings forward. */
  kneeLift: 58 * DEG,
  sitCycle: 14,
  sitShare: 0.6,
  /** Share of a cycle spent lowering the head or sitting down (and again getting up). */
  transition: 0.06,
});

const PHASE_SEED = 0xa11e;

/** Joint angles in radians (positive tips the nose down) and how far a wolf has sat down, 0 (standing) to 1. */
export interface AnimalPose {
  legSwing: number;
  headDip: number;
  /** Bend of the knees of the two diagonal pairs of legs: front left with hind right, and the other two. */
  kneeA: number;
  kneeB: number;
  sit: number;
}

const STILL: AnimalPose = Object.freeze({ legSwing: 0, headDip: 0, sit: 0, kneeA: 0, kneeB: 0 });

/**
 * The pose of animal `id` of `kind`: while `moving`, legs swing with the `distance` walked; standing still, a deer
 * grazes and a wolf sits for part of a cycle set by `time` (seconds) and `id`.
 */
export function animalPose(kind: AnimalKind, moving: boolean, distance: number, time: number, id: number): AnimalPose {
  const c = ANIMAL_POSE_CONFIG;
  const phase = hash2(PHASE_SEED, id, 0);
  const deer = kind === AnimalKind.Deer;
  if (moving) {
    const stride = deer ? c.deerStrideTiles : c.wolfStrideTiles;
    const swing = deer ? c.deerLegSwing : c.wolfLegSwing;
    const cycle = 2 * Math.PI * (distance / stride + phase);
    const forward = Math.cos(cycle);
    return {
      legSwing: swing * Math.sin(cycle), headDip: 0, sit: 0,
      kneeA: c.kneeLift * Math.max(0, forward), kneeB: c.kneeLift * Math.max(0, -forward),
    };
  }
  const s = time / (deer ? c.grazeCycle : c.sitCycle) + phase;
  const t = s - Math.floor(s);
  const share = deer ? c.grazeShare : c.sitShare;
  const amount = Math.max(0, Math.min(1, t / c.transition, (share - t) / c.transition));
  return deer ? { ...STILL, headDip: c.grazeDip * amount } : { ...STILL, sit: amount };
}
