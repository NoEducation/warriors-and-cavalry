// What the population needs to know about the world it lives in.
import type { GameMap } from './game-map';
import type { MapObject } from './map-object';
import type { IsWalkable } from './path-finder';
import type { Allied } from './owner';
import type { TileCoord } from './tile-coord';
import type { UnitView } from './unit-view';
import type { WalkClassOf } from './walk-rules';

/** The world as `Population` and its helpers see it. `World` is one. */
export interface PopulationHost {
  readonly map: GameMap;
  isWalkable: IsWalkable;
  /** What a tile is to a walker; see `World.walkClass`. */
  walkClass: WalkClassOf;
  accessTiles(objectId: number): TileCoord[];
  objectById(id: number): MapObject | undefined;
  objectAt(tx: number, ty: number): MapObject | undefined;
  objects(): Iterable<MapObject>;
  /** Rounds of wood already taken from the standing tree `objectId`; 0 for an untouched tree. */
  treeChopsTaken(objectId: number): number;
  /** Whether two owners are the same or on one team; see `Teams.allied`. */
  allied: Allied;
  /** Every soldier and raider; new workers fear the enemies near the Keep. */
  units(): Iterable<UnitView>;
}
