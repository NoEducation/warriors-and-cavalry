// How high a walker stands on a tile: on the ground, up on the wall walk of a wall or tower, or on the keep roof.
import { keepStage } from '../sim/keep-stage';
import { ObjectKind } from '../sim/object-kind';
import { standHeight } from '../sim/stand-height';
import type { World } from '../sim/world';
import { keepRoofAt } from './buildings/keep-shape';
import { insideRoundTower } from './round-tower-places';

/** A point on the ground plane: world x and z. */
export interface GroundPoint {
  x: number;
  z: number;
}

/**
 * The height a walker on tile (tx, ty) of `world` is drawn at: the simulation's `standHeight` (the wall walk on a
 * wall, the top of a tower, a roof of the keep, else the tile's ground height; a walker climbs stairs as it steps
 * between the stair and the wall). Call per walker per tick.
 */
export function walkHeight(world: World, tx: number, ty: number): number {
  return standHeight(world, tx, ty);
}

/**
 * Pulls `point`, where a walker standing on tile (tx, ty) is drawn, onto the keep roof it stands on when the tile is a
 * keep's, or inside the battlements of a round tower (both are smaller than their footprints); other tiles leave it as it is. Returns `point`.
 */
export function onRoof(world: World, tx: number, ty: number, point: GroundPoint): GroundPoint {
  const object = world.objectAt(tx, ty);
  if (object?.kind === ObjectKind.RoundTower) return insideRoundTower(object.tx, object.ty, point);
  if (object?.kind !== ObjectKind.Keep) return point;
  const roof = keepRoofAt(tx - object.tx, ty - object.ty, keepStage(object));
  point.x = Math.min(Math.max(point.x, object.tx + roof.x0), object.tx + roof.x1);
  point.z = Math.min(Math.max(point.z, object.ty + roof.z0), object.ty + roof.z1);
  return point;
}
