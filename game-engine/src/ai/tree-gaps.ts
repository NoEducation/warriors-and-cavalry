// The trees left on a wall ring: which open ring tiles wait on a tree, and how soon a Woodcutter hut would fell one.
import { OBJECT_KINDS, ObjectKind } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';
import { AI_CONFIG } from './ai-config';
import { ownPiece } from './castle-pieces';
import { TreeTally } from './tree-tally';
import { wallAfterClearing } from './wall-trees';

/** A planned part of the castle whose wall tiles may hold trees. */
export interface WallTiles {
  /** Every tile to be walled (Gates and Towers may be among them). */
  tiles(): readonly TileCoord[];
}

const HUT = OBJECT_KINDS[ObjectKind.WoodcutterHut];

/**
 * The open tiles of `ring` holding a tree, when every open tile of it holds a tree or stump (a stump clears by
 * itself); [] otherwise. Reads the world only.
 */
export function openTrees(world: World, slot: number, ring: WallTiles): TileCoord[] {
  const open = ring.tiles().filter((t) => !ownPiece(world, slot, t.tx, t.ty));
  if (!open.every((t) => wallAfterClearing(world, slot, t.tx, t.ty))) return [];
  return open.filter((t) => world.objectAt(t.tx, t.ty)?.kind === ObjectKind.Tree);
}

/** Tiles from the footprint of a Woodcutter hut with its corner at (tx, ty) to `tile` (max of |dx|, |dy|). */
export function hutDistance(tx: number, ty: number, tile: TileCoord): number {
  const dx = Math.max(tx - tile.tx, 0, tile.tx - (tx + HUT.width - 1));
  const dy = Math.max(ty - tile.ty, 0, tile.ty - (ty + HUT.height - 1));
  return Math.max(dx, dy);
}

/**
 * The trees a Woodcutter hut with its footprint corner at (tx, ty) would fell before one on `tile` (its woodcutter
 * fells the nearest first: those nearer its footprint, max of |dx|, |dy|), not counting the trees right beside `tile`,
 * whose felling clears the way to it; null when `tile` lies farther than `AI_CONFIG.clearingHutReach`.
 */
export function treesBefore(world: World, tx: number, ty: number, tile: TileCoord): number | null {
  const distance = hutDistance(tx, ty, tile);
  if (distance > AI_CONFIG.clearingHutReach) return null;
  const nearer = TreeTally.reach(tx, ty, HUT.width, HUT.height, distance - 1);
  let trees = 0;
  for (let y = nearer.y0; y <= nearer.y1; y++) {
    for (let x = nearer.x0; x <= nearer.x1; x++) {
      const beside = Math.abs(x - tile.tx) <= 1 && Math.abs(y - tile.ty) <= 1;
      if (!beside && world.objectAt(x, y)?.kind === ObjectKind.Tree) trees++;
    }
  }
  return trees;
}

/** True when a Woodcutter hut at (tx, ty) fells a tree on `tile` next: `treesBefore` is 0. */
export function hutClears(world: World, tx: number, ty: number, tile: TileCoord): boolean {
  return treesBefore(world, tx, ty, tile) === 0;
}
