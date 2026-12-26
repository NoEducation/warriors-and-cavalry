// How archers and crossbowmen load for the next shot. The motion fills the time the simulation makes them wait
// between two shots, whatever it is, so a slower weapon is loaded more slowly.
import { ARROW_TIMING } from '../sim/arrow-timing';
import { UnitKind } from '../sim/unit-kind';
import { type ArmPoint, ease, mix, reach, weaponPoint } from './arm-reach';
import { PEASANT_JOINTS } from './figure/figure-joints';
import { CROSSBOW } from './figure/shot-parts';
import type { Pose } from './peasant-pose';

const DEG = Math.PI / 180;

/** Where the next arrow or bolt is: put by (an arrow in the quiver, a bolt on the crossbow), in the left hand, or not taken yet. */
export type ShotPlace = 'ready' | 'hand' | 'none';

/** A soldier's pose, with the state of its bow or crossbow. */
export interface SoldierPose extends Pose {
  shot: ShotPlace;
  /** How far an arrow in the hand has turned from hanging in the quiver (0) to lying across the bow (1). */
  nocked: number;
  /** How far a crossbow's string is drawn: 0 at rest, 1 caught and ready to shoot. */
  string: number;
}

/** When each move ends, as shares of the loading time; `startTicks` is when it begins after the strike. Frozen. */
export const LOADING_CONFIG = Object.freeze({
  bow: Object.freeze({ startTicks: 3.5, atQuiver: 0.26, taken: 0.32, atBow: 0.64, rest: 0.8 }),
  crossbow: Object.freeze({
    startTicks: 5, planted: 0.15, pull: 0.2, caught: 0.48, atBelt: 0.61, taken: 0.64, laid: 0.78, rest: 0.85,
    /** The planted crossbow: how steeply its nose points down and how far ahead of the feet it stands. */
    nose: -85 * DEG,
    ahead: 0.15,
  }),
});

const at: ArmPoint = { x: 0, y: 0, z: 0 };
const BELT: ArmPoint = Object.freeze({ x: 0.17, y: 0.02, z: 0.08 });

/**
 * Loads the weapon of a soldier of `kind`, `age` ticks after a strike that lets it strike again after `reloadTicks`:
 * sets its state in `out` and, unless `marching`, moves the pose already in `out`.
 */
export function load(kind: UnitKind, age: number, reloadTicks: number, marching: boolean, out: SoldierPose): void {
  const share = loadingShare(kind, age, reloadTicks);
  loadState(kind, age, share, out);
  if (marching || share === 0 || share === 1) return;
  if (kind === UnitKind.Archer) loadBow(share, out);
  else loadCrossbow(share, out);
}

/** How far through loading a soldier of `kind` is, 0 to 1, `age` ticks after a strike that lets it strike again after `reloadTicks`. */
function loadingShare(kind: UnitKind, age: number, reloadTicks: number): number {
  const { startTicks } = kind === UnitKind.Archer ? LOADING_CONFIG.bow : LOADING_CONFIG.crossbow;
  if (age <= startTicks) return 0;
  return age >= reloadTicks ? 1 : (age - startTicks) / (reloadTicks - startTicks);
}

/** Sets where the shot and the string are, `age` ticks after a strike and `share` through loading. */
function loadState(kind: UnitKind, age: number, share: number, out: SoldierPose): void {
  if (kind === UnitKind.Archer) {
    const c = LOADING_CONFIG.bow;
    const drawing = age < ARROW_TIMING.releaseTicks;
    out.shot = drawing || (share >= c.taken && share < 1) ? 'hand' : 'ready';
    out.nocked = drawing ? 1 : ease(share, c.taken, c.atBow);
    return;
  }
  const c = LOADING_CONFIG.crossbow;
  const loaded = age < ARROW_TIMING.releaseTicks || share >= c.laid;
  out.shot = loaded ? 'ready' : share >= c.taken ? 'hand' : 'none';
  out.string = loaded ? 1 : ease(share, c.pull, c.caught);
}

/** Moves a standing archer through taking the next arrow and bringing it to the bow. */
function loadBow(share: number, out: Pose): void {
  const c = LOADING_CONFIG.bow;
  const { leftArm, leftElbow = 0, leftYaw = 0 } = out;
  const busy = ease(share, 0, c.atQuiver) * (1 - ease(share, c.rest, 1));
  // The bow comes up in front, a little canted, to meet the arrow.
  const tilt = out.tool + out.rightArm + (out.rightElbow ?? 0) - 8 * DEG * busy;
  out.rightArm = mix(out.rightArm, 40 * DEG, busy);
  out.rightElbow = mix(out.rightElbow ?? 0, 32 * DEG, busy);
  out.rightYaw = mix(out.rightYaw ?? 0, 0.35, busy);
  out.tool = tilt - out.rightArm - out.rightElbow;
  // The elbow goes up and the hand folds back over the shoulder, to the arrows.
  const back = ease(share, 0, c.atQuiver);
  out.leftArm = mix(leftArm, 152 * DEG, back);
  out.leftElbow = mix(leftElbow, 138 * DEG, back);
  reach('left', weaponPoint(out, -0.1, 0, at), ease(share, c.taken, c.atBow), out);
  settleLeft(ease(share, c.rest, 1), leftArm, leftElbow, leftYaw, out);
}

/**
 * Moves a standing crossbowman through spanning: a foot in the stirrup, both hands heave the
 * string up as the back straightens, then a bolt from the belt is laid on the stock.
 */
function loadCrossbow(share: number, out: Pose): void {
  const c = LOADING_CONFIG.crossbow;
  const { leftArm, leftElbow = 0, leftYaw = 0 } = out;
  const plant = ease(share, 0, c.planted) * (1 - ease(share, c.caught, c.atBelt));
  const pull = ease(share, c.pull, c.caught);
  const string = mix(CROSSBOW.stringRest, CROSSBOW.stringCaught, pull);
  const lay = ease(share, c.caught, c.atBelt) * (1 - ease(share, c.rest, 1));
  const level = out.tool + out.rightArm + (out.rightElbow ?? 0) - out.lean;

  out.lean = mix(out.lean, mix(54, 32, pull) * DEG, plant) + 5 * DEG * lay;
  out.bob = mix(out.bob, mix(-0.055, -0.03, pull), plant);
  out.rightLeg = mix(out.rightLeg, 42 * DEG, plant);
  out.rightKnee = mix(out.rightKnee ?? 0, 48 * DEG, plant);
  out.leftLeg = mix(out.leftLeg, mix(22, 12, pull) * DEG, plant);
  out.leftKnee = mix(out.leftKnee ?? 0, mix(52, 38, pull) * DEG, plant);

  // The crossbow stands on its nose; the right hand holds the stock just under the string and rises with it.
  out.grip = (string - 0.06) * plant;
  const up = CROSSBOW.nose - (string - 0.06);
  const y = up * -Math.sin(c.nose) - out.bob - PEASANT_JOINTS.waist;
  const z = c.ahead - up * Math.cos(c.nose);
  at.x = -0.06;
  at.y = y * Math.cos(out.lean) + z * Math.sin(out.lean);
  at.z = z * Math.cos(out.lean) - y * Math.sin(out.lean);
  out.rightYaw = 0.5 * lay;
  reach('right', at, plant, out);
  out.tool = mix(level, c.nose, plant) - 14 * DEG * lay + out.lean - out.rightArm - (out.rightElbow ?? 0);

  reach('left', weaponPoint(out, string, CROSSBOW.groove, at), ease(share, 0.04, c.planted), out);
  reach('left', BELT, ease(share, c.caught, c.atBelt), out);
  reach('left', weaponPoint(out, CROSSBOW.stringCaught, CROSSBOW.groove, at), ease(share, c.taken, c.laid), out);
  settleLeft(ease(share, c.rest, 1), leftArm, leftElbow, leftYaw, out);
}

/** Brings the left arm back by `weight` to the angles it had at rest. */
function settleLeft(weight: number, arm: number, elbow: number, yaw: number, out: Pose): void {
  out.leftArm = mix(out.leftArm, arm, weight);
  out.leftElbow = mix(out.leftElbow ?? 0, elbow, weight);
  out.leftYaw = mix(out.leftYaw ?? 0, yaw, weight);
}
