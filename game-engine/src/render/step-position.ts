// Where a walker stands at the end of a tick: along its step between two tiles, at their walk heights. While it climbs
// inside a tower it is at the foot or the top of the climb, or out of sight in between; into a keep it walks up to the
// door, and is out of sight until it stands on the roof.
import * as THREE from 'three';
import { ObjectKind } from '../sim/object-kind';
import { keepStage } from '../sim/keep-stage';
import type { MapObject } from '../sim/map-object';
import { floorOf } from '../sim/stand-height';
import type { WalkerView } from '../sim/walker';
import { isLookoutClimb } from '../sim/walk-rules';
import type { World } from '../sim/world';
import { keepDoorAt, type KeepRoof, keepRoofAt } from './buildings/keep-shape';
import { onRoundTower } from './round-tower-places';
import { onRoof, walkHeight } from './walk-height';

/** Parts of a climb step; frozen, tune by editing the source. */
export const CLIMB_LOOK = Object.freeze({
  /** Share of the step spent walking to the foot (or edge) of the climb before going out of sight. */
  enter: 0.3,
  /** Share of the step, from its end, spent walking out from the climb after coming back into sight. */
  leave: 0.2,
  /** Share of the way between the tile in front of a keep and its door that is on the door's steps. */
  doorSteps: 0.3,
});

/** The two ends of a step; reused, so a step allocates nothing. */
const here = new THREE.Vector3();
const there = new THREE.Vector3();

/**
 * Sets `out` to where `walker` stands at the end of the latest tick of `world`: its tile centre moved along its step,
 * at the walk height of the tiles it steps between (up on the wall walk on walls and towers, on the roof of a keep).
 * A climb onto or off a lookout is drawn as a walk to the edge between the two tiles, a wait out of sight there, and a
 * walk on from the edge at the other level. A keep is entered and left by its door: outside, the walker goes between the
 * tile's centre and the door; inside, up to its place on the roof or between two roofs, it is never drawn in the air.
 * Returns false while it is out of sight.
 */
export function stepPosition(world: World, walker: WalkerView, out: THREE.Vector3): boolean {
  const { tx, ty, nextTx, nextTy, stepTicks } = walker;
  const t = stepTicks > 0 ? walker.stepProgress / stepTicks : 0;
  const object = world.objectAt(tx, ty);
  const next = world.objectAt(nextTx, nextTy);
  const fromKeep = object?.kind === ObjectKind.Keep;
  if (t > 0 && object !== next) {
    if (next?.kind === ObjectKind.Keep) return doorPosition(world, next, tx, ty, t, out);
    if (fromKeep) return doorPosition(world, object, nextTx, nextTy, 1 - t, out);
  }
  const from = walkHeight(world, tx, ty);
  const to = walkHeight(world, nextTx, nextTy);
  if (t > 0 && isLookoutClimb(world.walkClass(tx, ty), world.walkClass(nextTx, nextTy))) return climbPosition(tx, ty, nextTx, nextTy, t, from, to, out);
  // On a round tower it stands at a place of its own, elsewhere in the middle of its tile.
  onRoundTower(world, walker.id, tx, ty, here.set(tx + 0.5, 0, ty + 0.5));
  onRoundTower(world, walker.id, nextTx, nextTy, there.set(nextTx + 0.5, 0, nextTy + 0.5));
  out.set(here.x + (there.x - here.x) * t, from + (to - from) * t, here.z + (there.z - here.z) * t);
  // Across a keep it walks between its places on the two tiles, inside the keep when they are on different roofs.
  if (fromKeep && object === next) {
    onRoof(world, tx, ty, here.set(tx + 0.5, 0, ty + 0.5));
    onRoof(world, nextTx, nextTy, there.set(nextTx + 0.5, 0, nextTy + 0.5));
    out.x = here.x + (there.x - here.x) * t;
    out.z = here.z + (there.z - here.z) * t;
    return t === 0 || roofUnder(object, tx, ty) === roofUnder(object, nextTx, nextTy);
  }
  return true;
}

/** The roof of `keep` that a walker on its tile (tx, ty) stands on. */
function roofUnder(keep: MapObject, tx: number, ty: number): KeepRoof {
  return keepRoofAt(tx - keep.tx, ty - keep.ty, keepStage(keep));
}

/**
 * `out` on the step between the ground tile (tx, ty) and `keep`, `t` of the way in from that tile: walking to the door
 * and up its steps, then at the door, out of sight (false). A step out of the keep is the same with `t` running down.
 */
function doorPosition(world: World, keep: MapObject, tx: number, ty: number, t: number, out: THREE.Vector3): boolean {
  const { enter, doorSteps } = CLIMB_LOOK;
  const door = keepDoorAt(keepStage(keep));
  const along = Math.min(t / enter, 1);
  const ground = walkHeight(world, tx, ty);
  const climbed = Math.max(0, (along - (1 - doorSteps)) / doorSteps);
  out.x = tx + 0.5 + (keep.tx + door.x - tx - 0.5) * along;
  out.y = ground + (floorOf(world.map, keep) + door.height - ground) * climbed;
  out.z = ty + 0.5 + (keep.ty + door.z - ty - 0.5) * along;
  return t <= enter + 1e-9; // on the way out `t` is a difference, a hair off the exact share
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
