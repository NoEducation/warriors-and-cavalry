// Where a group sent to one tile spreads out to: on the ground ring after ring round it, on the top level along the
// wall walk joined to it (a keep's roof is its own walk), free tiles before tiles another soldier already holds.
import type { TileCoord } from './tile-coord';
import { isGroundLevel, isTopLevel, joinsOnTop, type WalkClassOf } from './walk-rules';

/** Spread tuning; frozen, tune by editing the source. */
export const SPREAD_CONFIG = Object.freeze({
  /** Rings searched round a ground move target. */
  groundRings: 8,
  /** Most wall walk tiles searched along the run from a top-level move target. */
  topTiles: 96,
});

/** The map a group spreads over: its size, its walk classes, and the tiles other soldiers hold (by `ty*width+tx`). */
export interface SpreadArea {
  readonly width: number;
  readonly height: number;
  readonly walkClass: WalkClassOf;
  readonly held: ReadonlySet<number>;
}

/**
 * `n` tiles round (tx, ty) for a group: nearest first (the tile itself, then ring after ring row by row on the ground,
 * or breadth first along the joined wall walk and towers, or over the keep roof, on the top level), skipping tiles in `held` until
 * the free ones run out. With fewer than `n` tiles found they are handed out again from the first.
 */
export function spreadTiles(area: SpreadArea, tx: number, ty: number, n: number): TileCoord[] {
  const inBounds = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < area.width && y < area.height;
  const found = inBounds(tx, ty) && isTopLevel(area.walkClass(tx, ty)) ? alongTop(area, tx, ty) : rings(area, tx, ty);
  const free = found.filter((t) => !area.held.has(t.ty * area.width + t.tx));
  const tiles = [...free, ...found.filter((t) => area.held.has(t.ty * area.width + t.tx))].slice(0, n);
  if (tiles.length === 0) tiles.push({ tx, ty });
  for (let i = 0; tiles.length < n; i++) tiles.push(tiles[i]);
  return tiles;
}

/** Ground-level tiles round (tx, ty), ring after ring, each row by row. */
function rings(area: SpreadArea, tx: number, ty: number): TileCoord[] {
  const tiles: TileCoord[] = [];
  for (let r = 0; r <= SPREAD_CONFIG.groundRings; r++) {
    for (let y = ty - r; y <= ty + r; y++) {
      for (let x = tx - r; x <= tx + r; x++) {
        if (Math.max(Math.abs(x - tx), Math.abs(y - ty)) !== r) continue;
        if (x >= 0 && y >= 0 && x < area.width && y < area.height && isGroundLevel(area.walkClass(x, y))) tiles.push({ tx: x, ty: y });
      }
    }
  }
  return tiles;
}

/** Top-level tiles joined to (tx, ty), corners included, breadth first, at most `topTiles`. */
function alongTop(area: SpreadArea, tx: number, ty: number): TileCoord[] {
  const seen = new Set<number>([ty * area.width + tx]);
  const tiles: TileCoord[] = [{ tx, ty }];
  for (let i = 0; i < tiles.length && tiles.length < SPREAD_CONFIG.topTiles; i++) {
    const from = area.walkClass(tiles[i].tx, tiles[i].ty);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = tiles[i].tx + dx;
        const y = tiles[i].ty + dy;
        const key = y * area.width + x;
        if (x < 0 || y < 0 || x >= area.width || y >= area.height || seen.has(key)) continue;
        if (!joinsOnTop(from, area.walkClass(x, y))) continue;
        seen.add(key);
        if (tiles.length < SPREAD_CONFIG.topTiles) tiles.push({ tx: x, ty: y });
      }
    }
  }
  return tiles;
}
