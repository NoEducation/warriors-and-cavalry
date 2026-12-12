// The cheap checks the site finder makes before spending a canPlace try on a tile.
import type { Facing } from '../sim/facing';
import { OBJECT_KINDS, type ObjectKind } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';
import { AI_CONFIG } from './ai-config';
import type { WallRing } from './wall-ring';

/** False for a tile of the wrong ground, or for a Woodcutter hut with fewer than `hutMinTrees` trees (`trees`). */
export function worthTrying(world: World, kind: ObjectKind, tile: TileCoord, trees: number | null): boolean {
  const ground = OBJECT_KINDS[kind].ground;
  if (ground !== null) return world.map.tileAt(tile.tx, tile.ty) === ground;
  return trees === null || trees >= AI_CONFIG.hutMinTrees;
}

/** The step from the Gate to the tile in front of it, per enemy-facing side. */
const OUTWARD: Readonly<Record<Facing, readonly [number, number]>> = {
  north: [0, -1],
  east: [1, 0],
  south: [0, 1],
  west: [-1, 0],
};

/**
 * True when `kind` at `tile` would cover a tile of `ring`'s box (its walls or anything inside them), a Tower tile, or
 * the tile in front of the Gate. Outside the walls buildings may stand flush against them, so the ring takes no more
 * land than it needs; the box's inside stays free to walk, and the way out through the Gate stays open.
 */
export function touchesRing(ring: WallRing | null, kind: ObjectKind, tile: TileCoord): boolean {
  if (ring === null) return false;
  const info = OBJECT_KINDS[kind];
  const [dx, dy] = OUTWARD[ring.side];
  const front = { tx: ring.gate.tx + dx, ty: ring.gate.ty + dy };
  for (let ty = tile.ty; ty < tile.ty + info.height; ty++) {
    for (let tx = tile.tx; tx < tile.tx + info.width; tx++) {
      const inBox = tx >= ring.x0 && tx <= ring.x1 && ty >= ring.y0 && ty <= ring.y1;
      if (inBox || ring.holds(tx, ty) || (tx === front.tx && ty === front.ty)) return true;
    }
  }
  return false;
}
