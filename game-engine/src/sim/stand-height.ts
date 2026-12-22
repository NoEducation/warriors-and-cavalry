// How high a walker stands on a tile: on the ground, or up on the walk of a wall, a tower or a keep roof. The one
// definition of these heights: the reach of archers is worked out from them, and the castle pieces are drawn to them.
import { Footprint } from './footprint';
import type { GameMap } from './game-map';
import type { MapObject } from './map-object';
import type { HitPoints } from './structures';
import { ObjectKind } from './object-kind';

/** Heights of the walks above a building's floor, in world units; frozen, tune by editing the source. */
export const STAND_HEIGHTS = Object.freeze({
  /** The wall walk of a wall (stairs climb to it). */
  wallWalk: 1.2,
  /** The top of a tower, inside its parapet. */
  towerTop: 2.55,
  /** The roof of the keep's corner tower: its 2 x 2 tiles at the keep's lowest corner. */
  keepTowerRoof: 3.74,
  /** The roof of the keep's hall: the rest of the keep. */
  keepHallRoof: 2.34,
});

/** What `standHeight` reads of the world. */
export interface StandGround {
  readonly map: GameMap;
  buildingHitPoints?(id: number): HitPoints | null;
  objectAt(tx: number, ty: number): MapObject | undefined;
}

/** Damaged masonry retains a low barrier until the final breach. */
export function wallScale(hp: HitPoints | null | undefined): number {
  return hp ? 0.3 + 0.7 * (hp.current / hp.max) : 1;
}

/** The height of the walk a building of `kind` has on its tile (dx, dy) from its corner, above its floor; 0 for none. */
export function walkLift(kind: ObjectKind, dx: number, dy: number, upgraded = false): number {
  if (kind === ObjectKind.Wall) return STAND_HEIGHTS.wallWalk;
  if (kind === ObjectKind.Tower) return STAND_HEIGHTS.towerTop;
  if (kind === ObjectKind.Keep) return upgraded && dx <= 1 && dy <= 1 ? STAND_HEIGHTS.keepTowerRoof : STAND_HEIGHTS.keepHallRoof;
  return 0;
}

/**
 * The height a walker on tile (tx, ty) stands at: on a wall, tower or keep, the building's floor (the highest corner
 * under it) plus its walk; else the tile's mean ground height (stairs and gates included).
 */
export function standHeight(ground: StandGround, tx: number, ty: number): number {
  const object = ground.objectAt(tx, ty);
  const lift = object ? walkLift(object.kind, tx - object.tx, ty - object.ty, object.upgraded) : 0;
  if (!object || lift === 0) return ground.map.tileHeight(tx, ty);
  const scale = object.kind === ObjectKind.Wall ? wallScale(ground.buildingHitPoints?.(object.id)) : 1;
  return floorOf(ground.map, object) + lift * scale;
}

/** The floor of `object`: the highest corner height under its footprint, ignoring corners off the map. */
export function floorOf(map: GameMap, object: MapObject): number {
  return Footprint.of(object.kind, object.tx, object.ty).cornerHeightRange(map)?.max ?? 0;
}
