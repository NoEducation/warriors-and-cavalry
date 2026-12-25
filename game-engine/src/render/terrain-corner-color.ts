// The colour of the ground at a tile corner: the colours of the kinds of ground around it, mixed by their shares, so
// tiles that meet at a corner always agree on its colour.
import type * as THREE from 'three';
import type { GameMap } from '../sim/game-map';
import { TileType } from '../sim/tiles';
import { createGroundWeights, type GroundWeights, groundWeights } from './ground-blend';
import { terrainVertexColor } from './terrain-color';

const LOOSE = [TileType.Water, TileType.Grass, TileType.Quarry, TileType.IronOre] as const;
const shared = createGroundWeights();

/** Writes into `out` the colour of corner (cx, cy), rock included, and returns it; `scratch` is overwritten. Pure. */
export function terrainCornerColor(map: GameMap, cx: number, cy: number, out: THREE.Color, scratch: THREE.Color): THREE.Color {
  const weights = groundWeights(map, cx, cy, shared);
  const rock = weights[TileType.Rock];
  looseGroundColor(map, cx, cy, weights, out, scratch);
  if (rock > 0) out.lerp(terrainVertexColor(map, TileType.Rock, cx, cy, scratch), rock);
  return out;
}

/**
 * Writes into `out` the colour of everything but the rock at corner (cx, cy), whose `weights` are given, and returns it:
 * what shows between the rocks. Where there is only rock it is the grass that would grow there. `scratch` is overwritten. Pure.
 */
export function looseGroundColor(
  map: GameMap,
  cx: number,
  cy: number,
  weights: GroundWeights,
  out: THREE.Color,
  scratch: THREE.Color,
): THREE.Color {
  const loose = 1 - weights[TileType.Rock];
  if (loose < 1e-6) return terrainVertexColor(map, TileType.Grass, cx, cy, out);
  out.setRGB(0, 0, 0);
  for (const type of LOOSE) {
    // Sand and Grass have one colour at a corner (the beach's fade), so their shares go together.
    const weight = type === TileType.Grass ? weights[TileType.Grass] + weights[TileType.Sand] : weights[type];
    if (weight <= 0) continue;
    terrainVertexColor(map, type, cx, cy, scratch);
    out.r += (scratch.r * weight) / loose;
    out.g += (scratch.g * weight) / loose;
    out.b += (scratch.b * weight) / loose;
  }
  return out;
}
