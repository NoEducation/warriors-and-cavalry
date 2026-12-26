// The cheap checks the site finder makes before spending a canPlace try on a tile.
import { OBJECT_KINDS, type ObjectKind } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';
import { AI_CONFIG } from './ai-config';
import type { CastleGround } from './castle-ground';

/** False for a tile of the wrong ground, or for a Woodcutter hut with fewer than `hutMinTrees` trees (`trees`). */
export function worthTrying(world: World, kind: ObjectKind, tile: TileCoord, trees: number | null): boolean {
  const ground = OBJECT_KINDS[kind].ground;
  if (ground !== null) return world.map.tileAt(tile.tx, tile.ty) === ground;
  return trees === null || trees >= AI_CONFIG.hutMinTrees;
}

/**
 * True when `kind` at `tile` would cover a tile the planned castle `ring` keeps clear: the inner ring's box (the walls and everything inside them), a
 * Tower tile, or the corridor outside the Gate, and what an outer ward adds. Elsewhere buildings may stand flush against the outer walls, so the
 * ring takes no more land than it needs, while the inside stays free to walk and the way out stays open.
 */
export function touchesRing(ring: CastleGround | null, kind: ObjectKind, tile: TileCoord): boolean {
  if (ring === null) return false;
  const info = OBJECT_KINDS[kind];
  for (let ty = tile.ty; ty < tile.ty + info.height; ty++) {
    for (let tx = tile.tx; tx < tile.tx + info.width; tx++) if (ring.keepsClear(tx, ty)) return true;
  }
  return false;
}
