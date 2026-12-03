// How high a walker stands on a tile: on the ground, up on the wall walk of a wall or tower, or on the keep roof.
import { ObjectKind } from '../sim/ObjectKind';
import type { World } from '../sim/World';
import { WALL_SIZES } from './buildings/castleParts';
import { keepRoofAt } from './buildings/KeepShape';
import { TOWER_TOP } from './buildings/TowerShape';
import { floorHeight } from './floorHeight';

/** A point on the ground plane: world x and z. */
export interface GroundPoint {
  x: number;
  z: number;
}

/**
 * The height a walker on tile (tx, ty) of `world` is drawn at: the wall walk on a wall (its floor + `walkHeight`), the
 * parapet on a tower (its floor + `TOWER_TOP`), the roof on a keep (its floor + the roof's height), else the tile's
 * ground height (stairs included: a walker climbs them as it steps between the stair and the wall). Call per peasant
 * per tick.
 */
export function walkHeight(world: World, tx: number, ty: number): number {
  const object = world.objectAt(tx, ty);
  if (object?.kind === ObjectKind.Wall) return floorHeight(world.map, object.kind, object.tx, object.ty) + WALL_SIZES.walkHeight;
  if (object?.kind === ObjectKind.Tower) return floorHeight(world.map, object.kind, object.tx, object.ty) + TOWER_TOP;
  if (object?.kind === ObjectKind.Keep) {
    return floorHeight(world.map, object.kind, object.tx, object.ty) + keepRoofAt(tx - object.tx, ty - object.ty).height;
  }
  return world.map.tileHeight(tx, ty);
}

/**
 * Pulls `point`, where a walker standing on tile (tx, ty) is drawn, onto the keep roof it stands on when the tile is a
 * keep's (its roofs are smaller than its footprint); other tiles leave it as it is. Returns `point`.
 */
export function onRoof(world: World, tx: number, ty: number, point: GroundPoint): GroundPoint {
  const object = world.objectAt(tx, ty);
  if (object?.kind !== ObjectKind.Keep) return point;
  const roof = keepRoofAt(tx - object.tx, ty - object.ty);
  point.x = Math.min(Math.max(point.x, object.tx + roof.x0), object.tx + roof.x1);
  point.z = Math.min(Math.max(point.z, object.ty + roof.z0), object.ty + roof.z1);
  return point;
}
