// Builds the outer ward one step per think, leaving stone for the rest of the realm; lost pieces are built again.
import type { EconomyView } from '../sim/economy';
import { OBJECT_KINDS } from '../sim/object-kind';
import { ResourceKind } from '../sim/resource-kind';
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';
import type { WorldCommand } from '../sim/world-command';
import { AI_CONFIG } from './ai-config';
import { ownPiece } from './castle-pieces';
import type { OuterWard, WardPiece } from './outer-ward';
import { knownWall } from './wall-upgrade';

/** What the ward does this think: a command, waiting for stone or for an enemy to leave, or nothing left that can be built. */
export type WardWork = WorldCommand | 'waiting' | 'done';

/** The next step of `ward` for `slot`. Steps whose ground is taken are passed over. Call once per think. */
export function wardWork(world: World, slot: number, economy: EconomyView, ward: OuterWard): WardWork {
  const stone = economy.amount(ResourceKind.Stone) - AI_CONFIG.wardStoneReserve;
  for (const step of ward.steps) {
    const work = step.type === 'piece' ? pieceWork(world, slot, stone, step) : runWork(world, slot, stone, step.tiles);
    if (work !== 'done') return work;
  }
  return 'done';
}

/** The placing of `piece`, or why there is nothing to do for it now. */
function pieceWork(world: World, slot: number, stone: number, piece: WardPiece): WardWork {
  const { kind, tx, ty, facing } = piece;
  const object = world.objectAt(tx, ty);
  if (object?.kind === kind && object.owner === slot) return 'done';
  const check = world.canPlace(kind, tx, ty, slot);
  if (!check.ok) return check.reason === 'EnemyNearby' ? 'waiting' : 'done';
  if (stone < OBJECT_KINDS[kind].cost[ResourceKind.Stone]) return 'waiting';
  return facing === undefined ? { type: 'placeBuilding', kind, tx, ty } : { type: 'placeBuilding', kind, tx, ty, facing };
}

/**
 * A wall line over the first missing stretch of `tiles`, at most `AI_CONFIG.wardLineTiles` long, once all of it can be paid;
 * trees and other taken tiles are passed over.
 */
function runWork(world: World, slot: number, stone: number, tiles: readonly TileCoord[]): WardWork {
  const kind = knownWall(world, slot);
  const line: TileCoord[] = [];
  for (const tile of tiles) {
    const check = ownPiece(world, slot, tile.tx, tile.ty) ? null : world.canPlace(kind, tile.tx, tile.ty, slot);
    if (check?.ok) line.push(tile);
    else if (line.length > 0) break;
    else if (check?.reason === 'EnemyNearby') return 'waiting';
    if (line.length === AI_CONFIG.wardLineTiles) break;
  }
  const [from, to] = [line[0], line.at(-1)];
  if (from === undefined || to === undefined) return 'done';
  if (stone < line.length * OBJECT_KINDS[kind].cost[ResourceKind.Stone]) return 'waiting';
  return { type: 'placeWallLine', kind, fromTx: from.tx, fromTy: from.ty, toTx: to.tx, toTy: to.ty };
}
