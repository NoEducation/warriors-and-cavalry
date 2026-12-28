// How high a walker stands on a tile: on the ground, or up on the walk of a wall, a tower or a keep roof. The one
// definition of these heights: the reach of archers is worked out from them, and the castle pieces are drawn to them.
import { Footprint } from './footprint';
import type { GameMap } from './game-map';
import { type KeepStage, keepStage } from './keep-stage';
import type { MapObject } from './map-object';
import type { HitPoints } from './structures';
import { ObjectKind } from './object-kind';
import { isWall } from './wall-kind';
import { isTower } from './tower-kind';

/** Heights of the walks above a building's floor, in world units; frozen, tune by editing the source. */
export const STAND_HEIGHTS = Object.freeze({
  /** The walks of the low wall, the wall and the great wall (stairs climb to them). */
  lowWallWalk: 0.7,
  wallWalk: 1.2,
  greatWallWalk: 1.7,
  /** The top of a tower, inside its parapet. */
  towerTop: 2.55,
  /** The roof of the keep's corner tower: its 2 x 2 tiles at the keep's lowest corner. */
  keepTowerRoof: 3.74,
  /** The roof of the keep's hall: the rest of the keep. */
  keepHallRoof: 2.34,
  /** The roofs of a gothic keep: its great tower, on the same 2 x 2 tiles, and the terraces beside its nave. */
  gothicTowerRoof: 4.5,
  gothicTerrace: 2.7,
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

/** The height of a Keep's roof at `stage`: its corner tower's, else its hall's. */
function keepLift(onTower: boolean, stage: KeepStage): number {
  if (stage === 2) return onTower ? STAND_HEIGHTS.gothicTowerRoof : STAND_HEIGHTS.gothicTerrace;
  return onTower ? STAND_HEIGHTS.keepTowerRoof : STAND_HEIGHTS.keepHallRoof;
}

/** The height of the walk a building of `kind` has on its tile (dx, dy) from its corner, above its floor; 0 for none. */
export function walkLift(kind: ObjectKind, dx: number, dy: number, stage: KeepStage = 0): number {
  if (kind === ObjectKind.LowWall) return STAND_HEIGHTS.lowWallWalk;
  if (kind === ObjectKind.Wall) return STAND_HEIGHTS.wallWalk;
  if (kind === ObjectKind.GreatWall) return STAND_HEIGHTS.greatWallWalk;
  if (isTower(kind)) return STAND_HEIGHTS.towerTop;
  if (kind === ObjectKind.Keep) return keepLift(stage > 0 && dx <= 1 && dy <= 1, stage);
  return 0;
}

/**
 * The height a walker on tile (tx, ty) stands at: on a wall, tower or keep, the building's floor (the highest corner
 * under it) plus its walk; else the tile's mean ground height (stairs and gates included).
 */
export function standHeight(ground: StandGround, tx: number, ty: number): number {
  const object = ground.objectAt(tx, ty);
  const lift = object ? walkLift(object.kind, tx - object.tx, ty - object.ty, keepStage(object)) : 0;
  if (!object || lift === 0) return ground.map.tileHeight(tx, ty);
  const scale = isWall(object.kind) ? wallScale(ground.buildingHitPoints?.(object.id)) : 1;
  return floorOf(ground.map, object) + lift * scale;
}

/** The floor of `object`: the highest corner height under its footprint, ignoring corners off the map. */
export function floorOf(map: GameMap, object: MapObject): number {
  return Footprint.of(object.kind, object.tx, object.ty).cornerHeightRange(map)?.max ?? 0;
}
