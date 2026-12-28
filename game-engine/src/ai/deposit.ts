// The patches of quarry ground and iron ore on a map.
import type { GameMap } from '../sim/game-map';
import type { TileCoord } from '../sim/tile-coord';
import type { TileType } from '../sim/tiles';

/** One patch of mine ground: every tile of it, joined by edges or corners. */
export interface Deposit {
  readonly ground: TileType;
  readonly tiles: readonly TileCoord[];
}

/** Every patch of `ground` on `map`, in the order of their first tiles, row by row. The ground of a map never changes. */
export function depositsOf(map: GameMap, ground: TileType): Deposit[] {
  const { width, height } = map;
  const seen = new Uint8Array(width * height);
  const deposits: Deposit[] = [];
  const visit = (tx: number, ty: number, tiles: TileCoord[]): void => {
    if (!map.inBounds(tx, ty) || seen[ty * width + tx] || map.tileAt(tx, ty) !== ground) return;
    seen[ty * width + tx] = 1;
    tiles.push({ tx, ty });
  };
  for (let ty = 0; ty < height; ty++) {
    for (let tx = 0; tx < width; tx++) {
      const tiles: TileCoord[] = [];
      visit(tx, ty, tiles);
      for (let head = 0; head < tiles.length; head++) {
        const at = tiles[head]!;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) visit(at.tx + dx, at.ty + dy, tiles);
      }
      if (tiles.length > 0) deposits.push({ ground, tiles });
    }
  }
  return deposits;
}
