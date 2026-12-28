import * as THREE from 'three';
import type { StrikeAim } from '../sim/unit-view';
import type { World } from '../sim/world';
import { PEASANT_JOINTS } from './peasant-parts';
import { BOW_YAW } from './shooting-pose';
import { onRoundTower } from './round-tower-places';
import { unitSpreadOffset } from './unit-render-config';
import { onRoof, walkHeight } from './walk-height';

/** Place a strike at the victim's feet, using the same roof bounds and soldier spacing as the figures. */
export function strikeTarget(world: World, aim: StrikeAim, out: THREE.Vector3): THREE.Vector3 {
  const { tx, ty, width, height, unitId } = aim;
  out.set(tx + width / 2, walkHeight(world, tx, ty), ty + height / 2);
  if (unitId !== null) {
    onRoof(world, tx, ty, out);
    onRoundTower(world, unitId, tx, ty, out);
    out.x += unitSpreadOffset(unitId, 0);
    out.z += unitSpreadOffset(unitId, 1);
  }
  return out;
}

/** The bow hand at full extension, relative to the archer's facing direction at the instant of the shot. */
export function bowPosition(world: World, aim: StrikeAim, id: number, target: THREE.Vector3): THREE.Vector3 {
  const { fromTx: tx, fromTy: ty } = aim;
  const j = PEASANT_JOINTS;
  const out = new THREE.Vector3(tx + 0.5, walkHeight(world, tx, ty) + j.shoulder, ty + 0.5);
  onRoof(world, tx, ty, out);
  onRoundTower(world, id, tx, ty, out);
  out.x += unitSpreadOffset(id, 0);
  out.z += unitSpreadOffset(id, 1);
  const heading = Math.atan2(target.x - out.x, target.z - out.z);
  const arm = heading + BOW_YAW;
  out.x -= j.shoulderSide * Math.cos(heading) + j.hand * Math.sin(arm);
  out.z += j.shoulderSide * Math.sin(heading) - j.hand * Math.cos(arm);
  return out;
}
