// How much of each kind of ground lies around a tile corner: the tiles near it, weighted by closeness, so every kind of
// ground fades into its neighbours over a few tiles instead of stopping at a tile's edge. Render-only and pure.
import type { GameMap } from '../sim/game-map';
import { TileType } from '../sim/tiles';
import { beachGrassBlend } from './shore-color';

/** Weight of the tiles from three before a corner to three after it, along each axis; they add up to 1. */
const KERNEL = [1 / 12, 2 / 12, 3 / 12, 3 / 12, 2 / 12, 1 / 12] as const;
const REACH = KERNEL.length / 2;

/** The share of each kind of ground at a corner, indexed by `TileType`; the shares add up to 1. */
export type GroundWeights = Float64Array;

/** Room for the weights of one corner, all zero. */
export function createGroundWeights(): GroundWeights {
  return new Float64Array(Object.keys(TileType).length);
}

/**
 * Writes into `out` the share of each kind of ground around corner (cx, cy) and returns it. Sand and grass share their
 * part by the beach's own fade. It depends only on the corner, so tiles that meet there agree. Pure; call once per corner.
 */
export function groundWeights(map: GameMap, cx: number, cy: number, out: GroundWeights): GroundWeights {
  out.fill(0);
  let total = 0;
  for (let j = 0; j < KERNEL.length; j++) {
    const ty = cy - REACH + j;
    if (ty < 0 || ty >= map.height) continue;
    for (let i = 0; i < KERNEL.length; i++) {
      const tx = cx - REACH + i;
      if (tx < 0 || tx >= map.width) continue;
      const weight = KERNEL[i] * KERNEL[j];
      out[map.tiles[ty * map.width + tx]] += weight;
      total += weight;
    }
  }
  for (let k = 0; k < out.length; k++) out[k] /= total;
  const lowland = out[TileType.Sand] + out[TileType.Grass];
  if (lowland > 0) {
    const grass = beachGrassBlend(map, cx, cy);
    out[TileType.Grass] = lowland * grass;
    out[TileType.Sand] = lowland - lowland * grass;
  }
  return out;
}
