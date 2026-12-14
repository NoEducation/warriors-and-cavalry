// The slope of a single tile, independent of anyone or anything standing on it.
import type { GameMap } from './game-map';
import { isPeak } from './mountain-lift';
import { TileType } from './tiles';

export const SLOPE_CONFIG = Object.freeze({
  /** Largest corner height difference walkers and stone defences can cross on a single tile. */
  maxRise: 0.8,
  /** An exact limit can read slightly higher after storage as float32. */
  tolerance: 1e-5,
});

/** Whether an in-bounds tile is a cliff, even if its mean height is well below the peaks. */
export function isCliff(map: GameMap, tx: number, ty: number): boolean {
  const stride = map.width + 1;
  const i = ty * stride + tx;
  const h = map.heights;
  const a = h[i], b = h[i + 1], c = h[i + stride], d = h[i + stride + 1];
  return Math.max(a, b, c, d) - Math.min(a, b, c, d) > SLOPE_CONFIG.maxRise + SLOPE_CONFIG.tolerance;
}

/** Whether a walker could stand here if every object were removed. */
export function canCrossTerrain(map: GameMap, tx: number, ty: number): boolean {
  const tile = map.tileAt(tx, ty);
  return tile !== undefined && tile !== TileType.Water && !isPeak(map, tx, ty) && !isCliff(map, tx, ty);
}
