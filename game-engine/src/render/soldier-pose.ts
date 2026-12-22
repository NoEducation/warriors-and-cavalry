// Distance drives marching. The simulation's strike tick starts one attack, including the return to guard.
import { ARROW_TIMING } from '../sim/arrow-timing';
import { UnitKind } from '../sim/unit-kind';
import type { Pose } from './peasant-pose';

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

/** Write the soldier's joint angles and body lift for the current frame. The rig faces +z. */
export function soldierPose(motion: SoldierMotion, out: Pose): void {
  const { kind, distance, time, phase, strikeAge, knife } = motion;
  const c = SOLDIER_POSE_CONFIG;
  const heavy = kind === UnitKind.Knight || kind === UnitKind.Berserker;
  const bow = kind === UnitKind.Archer && !knife;
  const marching = distance !== null;
  const cycle = 2 * Math.PI * (phase + (marching ? distance / (2 * c.strideTiles) : time / c.idleSeconds));
  const swing = Math.sin(cycle);
  const step = marching ? swing : 0;
  const breath = marching ? 0 : swing;
  out.leftLeg = (heavy ? 26 : 33) * DEG * step;
  out.rightLeg = -out.leftLeg;
  out.bob = marching ? (heavy ? 0.024 : 0.032) * Math.abs(Math.cos(cycle)) : 0.006 * (1 + breath);
  out.lean = (marching ? 6 : 1 + breath) * DEG;
  out.leftYaw = out.rightYaw = 0;
  out.leftArm = (bow ? 10 - 23 * step : 28 - 10 * step) * DEG;
  out.rightArm = (20 + 15 * step + 3 * breath) * DEG;
  // Steady the equipment as the hand swings. Each kind has a different resting angle.
  const carry = bow ? -14 : heavy ? 47 : 32;
  out.tool = (carry + 5 * step + 2 * breath) * DEG + out.lean - out.rightArm;
  if (strikeAge === null || strikeAge >= c.strikeTicks) return;

  const age = strikeAge;
  const ready = ease(age, 0, bow ? ARROW_TIMING.releaseTicks : 2);
  const recover = 1 - ease(age, 3.5, c.strikeTicks);
  const weight = ready * recover;
  if (bow) {
    // The bow stays vertical as it comes up. The free hand crosses the chest and recoils on release.
    const draw = ready * (1 - ease(age, ARROW_TIMING.releaseTicks, 3.4));
    out.rightArm += (Math.PI / 2 - out.rightArm) * weight;
    out.rightYaw = c.bowYaw * weight;
    out.leftYaw = -1.05 * draw;
    out.leftArm += (Math.PI / 2 - out.leftArm) * draw - 0.35 * (weight - draw);
    out.tool = out.lean - out.rightArm - 14 * DEG * (1 - weight);
    return;
  }

  const hit = ease(age, 2, 3.4) * recover;
  const windup = weight - hit;
  out.lean += (16 * hit - 6 * windup) * DEG;
  out.leftArm += 22 * DEG * weight;
  out.leftLeg += 13 * DEG * hit;
  out.rightLeg -= 13 * DEG * hit;
  if (heavy) {
    out.rightArm += (87 * windup + 50 * hit) * DEG;
    out.rightYaw = -0.5 * windup + 0.55 * hit;
    out.tool += (-35 * windup - 90 * hit) * DEG;
  } else {
    out.rightArm += (70 * hit - 24 * windup) * DEG;
    out.tool = out.lean - out.rightArm + (carry * (1 - weight) + 10 * windup) * DEG;
  }
}
