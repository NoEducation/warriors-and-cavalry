// How a peasant's body is posed this frame: joint angles for walking, carrying, working and standing idle.

import { hash2 } from '../sim/rng';

const DEG = Math.PI / 180;
/** Seeds each peasant's work phase, so peasants do not swing in lockstep. */
const PHASE_SEED = 0x9a5e;

/** Pose tuning: lengths in tiles, angles in radians, times in seconds. Frozen; tune by editing the source. */
export const PEASANT_POSE_CONFIG = Object.freeze({
  /** Tiles walked per stride (one leg forward); a full walk cycle is two strides. */
  strideTiles: 0.5,
  legSwing: 30 * DEG,
  armSwing: 25 * DEG,
  /** Bend of the knee of the leg swinging forward and of the one bearing weight, and of a walker's elbows. */
  kneeLift: 52 * DEG,
  kneeGive: 6 * DEG,
  walkElbow: 24 * DEG,
  /** Body lift at the middle of each stride. */
  bob: 0.02,
  carryLean: 15 * DEG,
  /** Both arms held back to steady the load; they swing `carrySwing` about it. */
  carryArm: -40 * DEG,
  carrySwing: 8 * DEG,
  /** One raise-and-strike of the tool. */
  workPeriod: 1,
  workRaise: 120 * DEG,
  /** Share of the work period spent raising the tool; the rest is the strike. */
  workRaiseShare: 0.7,
  /** Bend of the elbows with the tool raised, and of the knees and elbows of a peasant standing still. */
  workElbow: 62 * DEG,
  idleKnee: 4 * DEG,
  idleElbow: 14 * DEG,
  /** Forward dip of the torso as the tool comes down. */
  workDip: 10 * DEG,
  idlePeriod: 4,
  idleSway: 2 * DEG,
});

/** What a peasant's body is doing. */
export type PoseActivity = 'idle' | 'walk' | 'carry' | 'work';

/** What a pose is computed from. */
export interface PoseInput {
  readonly activity: PoseActivity;
  /** Tiles walked so far (render-side), which drives the steps, so feet keep pace with the ground. */
  readonly distance: number;
  /** Seconds of game time, which drives working and idling. */
  readonly time: number;
  /** 0..1 from the peasant's id, so peasants do not move in lockstep. */
  readonly phase: number;
}

/**
 * Joint angles in radians about each joint's x axis (positive swings forward), the torso's forward `lean` and the
 * body's upward `bob` in tiles.
 */
export interface Pose {
  bob: number;
  lean: number;
  leftLeg: number;
  rightLeg: number;
  leftArm: number;
  rightArm: number;
  /** Sideways shoulder turns for soldiers. */
  leftYaw?: number;
  rightYaw?: number;
  /** How far the knees and elbows bend, in radians; 0 or left out for a straight limb. */
  leftKnee?: number;
  rightKnee?: number;
  leftElbow?: number;
  rightElbow?: number;
  /** Turns the left forearm's bend about the upper arm: 0 folds it forward and up. */
  leftRoll?: number;
  tool: number;
  /** How far along the tool toward its nose the right hand holds it, in tiles; 0 or left out at its grip. */
  grip?: number;
}

/** Writes the pose for `input` into `out` and returns it. Allocation-free; call per peasant per frame. */
export function peasantPose(input: PoseInput, out: Pose): Pose {
  const c = PEASANT_POSE_CONFIG;
  out.bob = 0;
  out.lean = 0;
  out.leftLeg = 0;
  out.rightLeg = 0;
  out.tool = 0;
  out.leftRoll = 0;
  out.leftKnee = out.rightKnee = c.idleKnee;
  out.leftElbow = out.rightElbow = c.idleElbow;
  if (input.activity === 'walk' || input.activity === 'carry') {
    const cycle = 2 * Math.PI * (input.distance / (2 * c.strideTiles) + input.phase);
    const swing = Math.sin(cycle);
    out.leftLeg = c.legSwing * swing;
    out.rightLeg = -out.leftLeg;
    out.bob = c.bob * Math.abs(Math.cos(cycle));
    bendKnees(cycle, c.kneeLift, c.kneeGive, out);
    if (input.activity === 'walk') {
      out.leftArm = -c.armSwing * swing;
      out.rightArm = -out.leftArm;
      out.leftElbow = c.walkElbow * (1 - 0.6 * swing);
      out.rightElbow = c.walkElbow * (1 + 0.6 * swing);
    } else {
      out.lean = c.carryLean;
      out.leftArm = c.carryArm - c.carrySwing * swing;
      out.rightArm = c.carryArm + c.carrySwing * swing;
    }
  } else if (input.activity === 'work') {
    const s = fraction(input.time / c.workPeriod + input.phase);
    const raised = s < c.workRaiseShare ? s / c.workRaiseShare : (1 - s) / (1 - c.workRaiseShare);
    out.rightArm = c.workRaise * raised;
    out.leftArm = 0.8 * out.rightArm;
    out.rightElbow = c.idleElbow + (c.workElbow - c.idleElbow) * raised;
    out.leftElbow = 1.3 * out.rightElbow;
    out.leftKnee = out.rightKnee = c.kneeGive + c.workDip * (1 - raised);
    out.lean = s < c.workRaiseShare ? 0 : c.workDip * (1 - raised);
  } else {
    const sway = c.idleSway * Math.sin(2 * Math.PI * (input.time / c.idlePeriod + input.phase));
    out.leftArm = sway;
    out.rightArm = -sway;
  }
  return out;
}

/** Bends the knee of the leg swinging forward in a walk `cycle` (radians) by `lift`, and the other by `give`. */
export function bendKnees(cycle: number, lift: number, give: number, out: Pose): void {
  const forward = Math.cos(cycle);
  out.leftKnee = give + lift * Math.max(0, forward);
  out.rightKnee = give + lift * Math.max(0, -forward);
}

/** The peasant `peasantId`'s phase in [0, 1): where in its work and idle cycles it starts. Same id, same phase. */
export function workPhase(peasantId: number): number {
  return hash2(PHASE_SEED, peasantId, 0);
}

/**
 * How many times a worker with `phase` brings its tool down (the moment the raise ends and the strike begins)
 * between `fromSeconds` (excluded) and `toSeconds` (included) of game time. Sound uses it to knock in time with the
 * drawn swing.
 */
export function workStrikesBetween(fromSeconds: number, toSeconds: number, phase: number): number {
  const c = PEASANT_POSE_CONFIG;
  const shift = phase - c.workRaiseShare;
  return Math.max(0, Math.floor(toSeconds / c.workPeriod + shift) - Math.floor(fromSeconds / c.workPeriod + shift));
}

function fraction(x: number): number {
  return x - Math.floor(x);
}
