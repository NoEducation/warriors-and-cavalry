// How archers and crossbowmen hold, aim and shoot their weapons. Loading them again is in `loading-pose.ts`.
import { ARROW_TIMING } from '../sim/arrow-timing';
import { ease } from './arm-reach';
import type { Pose } from './peasant-pose';

const DEG = Math.PI / 180;
/** How far across the body the bow arm turns at full draw. */
export const BOW_YAW = 0.22;

/** Both hands on a crossbow held low across the front. */
export function holdCrossbow(out: Pose): void {
  out.rightArm = 0.6 * out.rightArm;
  out.rightElbow = 78 * DEG;
  out.leftArm = 34 * DEG;
  out.leftYaw = -0.5;
  out.leftElbow = 62 * DEG;
}

/** Levels the crossbow at the shoulder by `weight`, and kicks its nose up as the bolt leaves. */
export function aimCrossbow(age: number, weight: number, carry: number, out: Pose): void {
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

/** Raises the bow upright by `weight` while the free hand crosses the chest to the cheek, and recoils on release. */
export function drawBow(age: number, weight: number, carry: number, out: Pose): void {
  const draw = ease(age, 0, ARROW_TIMING.releaseTicks) * (1 - ease(age, ARROW_TIMING.releaseTicks, 3.4));
  out.rightArm += (Math.PI / 2 - out.rightArm) * weight;
  out.rightYaw = BOW_YAW * weight;
  // Bow arm straight out; the other elbow goes out to the side and folds the hand back to the cheek.
  out.rightElbow = (out.rightElbow ?? 0) * (1 - weight);
  out.leftYaw = 0.7 * draw;
  out.leftArm += (Math.PI / 2 - out.leftArm) * draw - 0.35 * (weight - draw);
  out.leftRoll = -draw;
  out.leftElbow = (out.leftElbow ?? 0) * (1 - draw) + 137 * DEG * draw;
  out.leftKnee = out.rightKnee = 5 * DEG;
  out.tool = out.lean - out.rightArm - out.rightElbow + carry * DEG * (1 - weight);
}
