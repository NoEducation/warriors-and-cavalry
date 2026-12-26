// Where a pose puts the hands and the weapon, and the arm angles that bring a hand to a point. Points are in torso
// space, from the waist: x to the figure's left, z forward. For poses in which one hand works on what the other holds.
import { PEASANT_JOINTS as J } from './figure/figure-joints';
import type { Pose } from './peasant-pose';

const BONE = -J.elbow;
const SHOULDER = J.shoulder - J.waist;
/** A little short of the straight arm, so the elbow never locks. */
const MAX_REACH = 1.98 * BONE;

/** A point in torso space. */
export interface ArmPoint {
  x: number;
  y: number;
  z: number;
}

/** 0 before `start`, 1 after `end`, and a smooth change between. */
export function ease(at: number, start: number, end: number): number {
  const t = Math.max(0, Math.min(1, (at - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

/** The value `weight` of the way from `from` to `to`. */
export function mix(from: number, to: number, weight: number): number {
  return from + (to - from) * weight;
}

/** Turns the arm of `side` by `weight` toward the angles that bring its hand to `to` (or as near as it reaches). */
export function reach(side: 'left' | 'right', to: ArmPoint, weight: number, out: Pose): void {
  const dx = to.x - (side === 'left' ? J.shoulderSide : -J.shoulderSide);
  const dy = to.y - SHOULDER;
  const forward = Math.hypot(dx, to.z);
  const bend = 2 * Math.acos(Math.min(MAX_REACH, Math.hypot(forward, dy)) / (2 * BONE));
  const arm = Math.atan2(forward, -dy) - bend / 2;
  const yaw = Math.atan2(dx, to.z);
  if (side === 'left') {
    out.leftArm = mix(out.leftArm, arm, weight);
    out.leftElbow = mix(out.leftElbow ?? 0, bend, weight);
    out.leftYaw = mix(out.leftYaw ?? 0, yaw, weight);
  } else {
    out.rightArm = mix(out.rightArm, arm, weight);
    out.rightElbow = mix(out.rightElbow ?? 0, bend, weight);
    out.rightYaw = mix(out.rightYaw ?? 0, yaw, weight);
  }
}

/** Writes the point `along` the weapon in the right hand (toward its nose) and `above` it into `out`. */
export function weaponPoint(pose: Pose, along: number, above: number, out: ArmPoint): ArmPoint {
  const forearm = pose.rightArm + (pose.rightElbow ?? 0);
  const nose = forearm + pose.tool;
  const ahead = along - (pose.grip ?? 0);
  const forward = BONE * (Math.sin(pose.rightArm) + Math.sin(forearm)) + ahead * Math.cos(nose) - above * Math.sin(nose);
  const yaw = pose.rightYaw ?? 0;
  out.x = -J.shoulderSide + forward * Math.sin(yaw);
  out.y = SHOULDER - BONE * (Math.cos(pose.rightArm) + Math.cos(forearm)) + ahead * Math.sin(nose) + above * Math.cos(nose);
  out.z = forward * Math.cos(yaw);
  return out;
}
