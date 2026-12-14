import type * as THREE from 'three';
import type { StrikeAim } from '../sim/unit-view';
import type { World } from '../sim/world';
import { unitSpreadOffset } from './unit-render-config';
import { onRoof, walkHeight } from './walk-height';

/** Place a strike at the victim's feet, using the same roof bounds and soldier spacing as the figures. */
export function strikeTarget(world: World, aim: StrikeAim, out: THREE.Vector3): THREE.Vector3 {
  const { tx, ty, width, height, unitId } = aim;
  out.set(tx + width / 2, walkHeight(world, tx, ty), ty + height / 2);
  if (unitId !== null) {
    onRoof(world, tx, ty, out);
    out.x += unitSpreadOffset(unitId, 0);
    out.z += unitSpreadOffset(unitId, 1);
  }
  return out;
}
