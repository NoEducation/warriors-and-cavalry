// Look beyond the local grove without constructing a pathfinding goal for every tree on the map.
import { ObjectKind } from './object-kind';
import { PATH_CONFIG } from './path-config';
import type { PopulationHost } from './population-host';
import type { TileCoord } from './tile-coord';
import type { TreeClaims } from './tree-claims';

const SIDES = [[0, -1], [-1, 0], [1, 0], [0, 1]] as const;

/**
 * Search outwards from a woodcutter, a slice per tick. Ground diagonals require both side tiles to be open,
 * so a four-way flood reaches every possible chopping position. The walker then plans the actual diagonal walk.
 */
export function* findFreeTree(
  world: PopulationHost,
  claims: TreeClaims,
  start: TileCoord,
): Generator<void, number | null> {
  const { width, height } = world.map;
  const seen = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  queue[0] = start.ty * width + start.tx;
  seen[queue[0]] = 1;
  let tail = 1;
  for (let head = 0; head < tail; head++) {
    if (head > 0 && head % PATH_CONFIG.treeSearchMaxExpanded === 0) yield;
    const x = queue[head] % width;
    const y = Math.floor(queue[head] / width);
    const open = world.isWalkable(x, y);
    if (!open && head !== 0) continue;
    for (const [dx, dy] of SIDES) {
      const tx = x + dx;
      const ty = y + dy;
      if (!world.map.inBounds(tx, ty)) continue;
      const tree = world.objectAt(tx, ty);
      if (open && tree?.kind === ObjectKind.Tree && !claims.isClaimed(tree.id)) return tree.id;
      const index = ty * width + tx;
      if (seen[index]) continue;
      seen[index] = 1;
      if (world.isWalkable(tx, ty)) queue[tail++] = index;
    }
  }
  return null;
}
