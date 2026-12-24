// Distance drives marching. The simulation's strike tick starts one attack, including the return to guard.
import { ARROW_TIMING } from '../sim/arrow-timing';
import { isMounted, UnitKind } from '../sim/unit-kind';
import { bendKnees, type Pose } from './peasant-pose';

const DEG = Math.PI / 180;
export const SOLDIER_POSE_CONFIG = Object.freeze({
  strideTiles: 0.5,
  idleSeconds: 3.2,
  strikeTicks: 6,
  bowYaw: 0.22,
});

export interface SoldierMotion {
  readonly kind: UnitKind;
  /** Distance walked in tiles, or null when standing. */
  readonly distance: number | null;
  readonly time: number;
  readonly phase: number;
  /** Ticks including the frame fraction since the strike, or null outside the animation. */
  readonly strikeAge: number | null;
  readonly knife: boolean;
}

/** Ease a change between two keyframes, holding the pose outside the interval. */
function ease(age: number, start: number, end: number): number {
  const t = Math.max(0, Math.min(1, (age - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

/** Both hands on a crossbow held low across the front. */
function holdCrossbow(out: Pose): void {
  out.rightArm = 0.6 * out.rightArm;
  out.rightElbow = 78 * DEG;
  out.leftArm = 34 * DEG;
  out.leftYaw = -0.5;
  out.leftElbow = 62 * DEG;
}

/** Levels the crossbow at the shoulder by `weight`, and kicks its nose up as the bolt leaves. */
function aimCrossbow(age: number, weight: number, carry: number, out: Pose): void {
  const kick = ease(age, ARROW_TIMING.releaseTicks, ARROW_TIMING.releaseTicks + 0.5) * (1 - ease(age, ARROW_TIMING.releaseTicks + 0.5, 4));
  out.rightArm += (30 * DEG - out.rightArm) * weight;
  out.rightElbow = (78 + 34 * weight) * DEG;
  out.leftArm += (68 * DEG - out.leftArm) * weight;
  out.leftElbow = (62 - 10 * weight) * DEG;
  out.leftLeg += 12 * DEG * weight;
  out.rightLeg -= 12 * DEG * weight;
  out.lean -= 5 * DEG * kick;
  out.tool = out.lean - out.rightArm - out.rightElbow + (carry * (1 - weight) + 9 * kick) * DEG;
}

/** Write the soldier's joint angles and body lift for the current frame. The rig faces +z. */
export function soldierPose(motion: SoldierMotion, out: Pose): void {
  const { kind, distance, time, phase, strikeAge, knife } = motion;
  const c = SOLDIER_POSE_CONFIG;
  const heavy = kind === UnitKind.Knight || kind === UnitKind.Berserker;
  const mounted = isMounted(kind);
  const bow = kind === UnitKind.Archer && !knife;
  const shield = kind === UnitKind.Spearman || kind === UnitKind.Knight || mounted;
  const marching = distance !== null;
  const cycle = 2 * Math.PI * (phase + (marching ? distance / (2 * c.strideTiles) : time / c.idleSeconds));
  const swing = Math.sin(cycle);
  // In the saddle only the horse's legs march; the rider sways a little.
  const step = marching ? (mounted ? 0.25 * swing : swing) : 0;
  const breath = marching ? 0 : swing;
  out.leftLeg = (heavy ? 26 : 33) * DEG * step;
  out.rightLeg = -out.leftLeg;
  out.bob = mounted ? 0 : marching ? (heavy ? 0.024 : 0.032) * Math.abs(Math.cos(cycle)) : 0.006 * (1 + breath);
  out.lean = (marching ? 6 : 1 + breath) * DEG;
  // A shield is held across the body; an archer's free arm swings.
  out.leftYaw = shield ? -0.75 : 0;
  out.rightYaw = out.leftRoll = 0;
  out.leftArm = (bow ? 4 - 23 * step : 14 - 8 * step) * DEG;
  out.rightArm = (4 + 15 * step + 3 * breath) * DEG;
  out.leftElbow = (bow ? 24 - 12 * step : 66 + 3 * breath) * DEG;
  out.rightElbow = (bow ? 34 : 46 + 5 * step) * DEG;
  if (marching) bendKnees(cycle, (heavy ? 40 : 54) * DEG, 7 * DEG, out);
  else out.leftKnee = out.rightKnee = 5 * DEG;
  // Steady the equipment as the hand swings. Each kind has a different resting angle.
  const crossbow = kind === UnitKind.Crossbowman;
  const carry = bow ? -14 : heavy ? 47 : mounted ? 72 : crossbow ? 24 : 32;
  if (crossbow) holdCrossbow(out);
  out.tool = (carry + 5 * step + 2 * breath) * DEG + out.lean - out.rightArm - out.rightElbow;
  if (strikeAge === null || strikeAge >= c.strikeTicks) return;

  const age = strikeAge;
  const ready = ease(age, 0, bow ? ARROW_TIMING.releaseTicks : 2);
  const recover = 1 - ease(age, 3.5, c.strikeTicks);
  const weight = ready * recover;
  if (crossbow) return aimCrossbow(age, weight, carry, out);
  if (bow) {
    // The bow stays vertical as it comes up. The free hand crosses the chest and recoils on release.
    const draw = ready * (1 - ease(age, ARROW_TIMING.releaseTicks, 3.4));
    out.rightArm += (Math.PI / 2 - out.rightArm) * weight;
    out.rightYaw = c.bowYaw * weight;
    // Bow arm straight out; the other elbow goes out to the side and folds the hand back to the cheek.
    out.rightElbow *= 1 - weight;
    out.leftYaw = 0.7 * draw;
    out.leftArm += (Math.PI / 2 - out.leftArm) * draw - 0.35 * (weight - draw);
    out.leftRoll = -draw;
    out.leftElbow += (137 * DEG - out.leftElbow) * draw;
    out.leftKnee = out.rightKnee = 5 * DEG;
    out.tool = out.lean - out.rightArm - out.rightElbow - 14 * DEG * (1 - weight);
    return;
  }

  const hit = ease(age, 2, 3.4) * recover;
  const windup = weight - hit;
  out.lean += (16 * hit - 6 * windup) * DEG;
  out.leftArm += 22 * DEG * weight;
  out.leftLeg += 13 * DEG * hit;
  out.rightLeg -= 13 * DEG * hit;
  out.leftKnee = (out.leftKnee ?? 0) + 24 * DEG * hit;
  // The arm folds as it winds up and straightens into the blow.
  const elbow = out.rightElbow;
  out.rightElbow = elbow * (1 - 0.85 * hit) + 30 * DEG * windup;
  if (heavy) {
    out.tool += elbow - out.rightElbow;
    out.rightArm += (87 * windup + 62 * hit) * DEG;
    out.rightYaw = -0.5 * windup + 0.55 * hit;
    out.tool += (-35 * windup - 90 * hit) * DEG;
  } else {
    out.rightArm += (80 * hit - 34 * windup) * DEG;
    out.tool = out.lean - out.rightArm - out.rightElbow + (carry * (1 - weight) + 10 * windup) * DEG;
  }
}
