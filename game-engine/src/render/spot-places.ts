// Where to draw the ring of each place a group of soldiers will take up.
import { ObjectKind } from '../sim/object-kind';
import type { MoveSpot } from '../sim/move-spot';
import type { TileCoord } from '../sim/tile-coord';
import { roomPerTile } from '../sim/tower-kind';
import type { World } from '../sim/world';
import { roundTowerPlace } from './round-tower-places';
import { onRoof, walkHeight } from './walk-height';

/** A point in the world. */
export interface SpotPlace {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/**
 * The places of `spots` in `world`, at most `most`: the middle of each tile, once however many share it; on a round
 * tower one for every soldier the tile has room for, after those already standing there. Call per frame.
 */
export function spotPlaces(world: World, spots: readonly (TileCoord & Partial<MoveSpot>)[], most: number): SpotPlace[] {
  const places: SpotPlace[] = [];
  const used = new Map<number, number>();
  for (const { tx, ty } of spots) {
    if (places.length >= most) break;
    const key = ty * world.map.width + tx;
    const object = world.objectAt(tx, ty);
    const round = object?.kind === ObjectKind.RoundTower;
    const order = used.get(key) ?? (round ? othersOn(world, tx, ty, spots) : 0);
    if (order >= roomPerTile(object?.kind)) continue;
    used.set(key, order + 1);
    const at = { x: tx + 0.5, z: ty + 0.5 };
    const { x, z } = round ? roundTowerPlace(object.tx, object.ty, tx - object.tx, ty - object.ty, order, at) : onRoof(world, tx, ty, at);
    places.push({ x, y: walkHeight(world, tx, ty), z });
  }
  return places;
}

/** How many soldiers stand on tile (tx, ty) who are not among those `spots` are for. */
function othersOn(world: World, tx: number, ty: number, spots: readonly Partial<MoveSpot>[]): number {
  let count = 0;
  for (const unit of world.units()) {
    if (unit.tx === tx && unit.ty === ty && unit.hitPoints > 0 && !spots.some(({ unitId }) => unitId === unit.id)) count++;
  }
  return count;
}
