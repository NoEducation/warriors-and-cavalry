// The keep's main entrance: the arched door in the middle of its south side, the only way in and out of it.
import type { Footprint } from './footprint';
import type { MapObject } from './map-object';
import { isGate, ObjectKind } from './object-kind';
import type { TileCoord } from './tile-coord';

/** The Keep's tiles behind its door, from its lowest corner: the middle two of its south row; frozen, the keep models are drawn to it. */
const KEEP_DOOR = Object.freeze({ firstColumn: 1, lastColumn: 2, row: 3 });

/** True when the Keep tile (dx, dy) from its corner is one of the two behind the door. */
export function isKeepDoor(dx: number, dy: number): boolean {
  return dy === KEEP_DOOR.row && dx >= KEEP_DOOR.firstColumn && dx <= KEEP_DOOR.lastColumn;
}

/** The two tiles in front of the door of a Keep whose corner is (tx, ty); they may lie outside the map. */
export function keepDoorstep(tx: number, ty: number): TileCoord[] {
  const { firstColumn, lastColumn, row } = KEEP_DOOR;
  return [firstColumn, lastColumn].map((dx) => ({ tx: tx + dx, ty: ty + row + 1 }));
}

/** True when a building of `kind` on `footprint` would shut a Keep's door; gates and stairs can be walked through. */
export function blocksKeepDoor(kind: ObjectKind, footprint: Footprint, objectAt: (tx: number, ty: number) => MapObject | undefined): boolean {
  if (kind === ObjectKind.Stairs || isGate(kind)) return false;
  for (const { tx, ty } of footprint.tiles()) {
    const behind = objectAt(tx, ty - 1);
    if (behind?.kind === ObjectKind.Keep && isKeepDoor(tx - behind.tx, ty - 1 - behind.ty)) return true;
  }
  return false;
}
