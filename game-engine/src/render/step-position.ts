// Where a walker stands at the end of a tick: along its step between two tiles, at their walk heights, and, while it
// climbs up or down inside a tower or the keep, at the foot or the top of the climb or out of sight in between.
import * as THREE from 'three';
import { ObjectKind } from '../sim/object-kind';
import type { WalkerView } from '../sim/walker';
import { isLookoutClimb } from '../sim/walk-rules';
import type { World } from '../sim/world';
import { onRoof, walkHeight } from './walk-height';

/** Parts of a climb step; frozen, tune by editing the source. */
export const CLIMB_LOOK = Object.freeze({
  /** Share of the step spent walking to the foot (or edge) of the climb before going out of sight. */
  enter: 0.3,
  /** Share of the step, from its end, spent walking out from the climb after coming back into sight. */
  leave: 0.2,
});

/** The two ends of a step across a keep; reused, so a step allocates nothing. */
const here = new THREE.Vector3();
const there = new THREE.Vector3();

/**
 * Sets `out` to where `walker` stands at the end of the latest tick of `world`: its tile centre moved along its step,
 * at the walk height of the tiles it steps between (up on the wall walk on walls and towers, on the roof of a keep).
 * A climb onto or off a lookout is drawn as a walk to the edge between the two tiles, a wait out of sight there, and a
 * walk on from the edge at the other level. Returns false while it is out of sight.
 */
export function stepPosition(world: World, walker: WalkerView, out: THREE.Vector3): boolean {
  const { tx, ty, nextTx, nextTy, stepTicks } = walker;
  const t = stepTicks > 0 ? walker.stepProgress / stepTicks : 0;
  const from = walkHeight(world, tx, ty);
  const to = walkHeight(world, nextTx, nextTy);
  if (t > 0 && isLookoutClimb(world.walkClass(tx, ty), world.walkClass(nextTx, nextTy))) return climbPosition(tx, ty, nextTx, nextTy, t, from, to, out);
  out.set(tx + 0.5 + (nextTx - tx) * t, from + (to - from) * t, ty + 0.5 + (nextTy - ty) * t);
  // Across a keep it walks between its places on the roofs of the two tiles; climbing on or off, it goes from or to the tile's centre.
  const object = world.objectAt(tx, ty);
  if (object?.kind === ObjectKind.Keep && object === world.objectAt(nextTx, nextTy)) {
    onRoof(world, tx, ty, here.set(tx + 0.5, 0, ty + 0.5));
    onRoof(world, nextTx, nextTy, there.set(nextTx + 0.5, 0, nextTy + 0.5));
    out.x = here.x + (there.x - here.x) * t;
    out.z = here.z + (there.z - here.z) * t;
  }
  return true;
}

/** `out` on a climb step `t` of the way from tile (tx, ty) at height `from` to (nx, ny) at `to`; false out of sight. */
function climbPosition(tx: number, ty: number, nx: number, ny: number, t: number, from: number, to: number, out: THREE.Vector3): boolean {
  const { enter, leave } = CLIMB_LOOK;
  // How far along the straight line between the two tile centres it stands: 0.5 is the edge between them.
  let along = 0.5;
  if (t < enter) along = (t / enter) * 0.5;
  else if (t > 1 - leave) along = 1 - ((1 - t) / leave) * 0.5;
  out.set(tx + 0.5 + (nx - tx) * along, t < 0.5 ? from : to, ty + 0.5 + (ny - ty) * along);
  return t <= enter || t >= 1 - leave;
}
