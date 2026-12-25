import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createGroundWeights, groundWeights } from '../src/render/ground-blend';
import { terrainVertexColor } from '../src/render/terrain-color';
import { terrainCornerColor } from '../src/render/terrain-corner-color';
import { GameMap } from '../src/sim/game-map';
import { TileType } from '../src/sim/tiles';

/** A 6 x 6 map: grass on the left half, quarry ground on the right half. */
function halfQuarry(): GameMap {
  const tiles = new Uint8Array(36).fill(TileType.Grass);
  for (let y = 0; y < 6; y++) for (let x = 3; x < 6; x++) tiles[y * 6 + x] = TileType.Quarry;
  return new GameMap(6, 6, 2, new Float32Array(49).fill(2), tiles);
}

const color = (map: GameMap, cx: number, cy: number): THREE.Color => terrainCornerColor(map, cx, cy, new THREE.Color(), new THREE.Color());

describe('terrainCornerColor', () => {
  const map = halfQuarry();

  it('mixes the colours of the tiles around a border corner', () => {
    const grass = terrainVertexColor(map, TileType.Grass, 3, 3, new THREE.Color());
    const quarry = terrainVertexColor(map, TileType.Quarry, 3, 3, new THREE.Color());
    const mixed = color(map, 3, 3);
    expect(mixed.r).toBeCloseTo((grass.r + quarry.r) / 2, 5);
    expect(mixed.g).toBeCloseTo((grass.g + quarry.g) / 2, 5);
  });

  it('draws iron ore much darker than quarry ground', () => {
    const quarry = terrainVertexColor(map, TileType.Quarry, 4, 3, new THREE.Color());
    const ore = terrainVertexColor(map, TileType.IronOre, 4, 3, new THREE.Color());
    expect(ore.getHSL({ h: 0, s: 0, l: 0 }).l).toBeLessThan(quarry.getHSL({ h: 0, s: 0, l: 0 }).l / 2);
  });

  it('draws iron ore as a rust-brown bog, not grey rock', () => {
    const ore = terrainVertexColor(map, TileType.IronOre, 4, 3, new THREE.Color());
    expect(ore.r).toBeGreaterThan(ore.g);
    expect(ore.g).toBeGreaterThanOrEqual(ore.b);
    const { h, s } = ore.getHSL({ h: 0, s: 0, l: 0 });
    expect(h).toBeLessThanOrEqual(0.12);
    expect(s).toBeGreaterThan(0.2);
  });

  it('turns from one ground to the other in small steps', () => {
    const wide = new Uint8Array(400).fill(TileType.Grass);
    for (let y = 0; y < 20; y++) for (let x = 10; x < 20; x++) wide[y * 20 + x] = TileType.Rock;
    const cliff = new GameMap(20, 20, 2, new Float32Array(441).fill(2), wide);
    const share = [6, 7, 8, 9, 10, 11, 12, 13, 14].map((cx) => groundWeights(cliff, cx, 10, createGroundWeights())[TileType.Rock]);
    expect(share[0]).toBe(0);
    expect(share[4]).toBeCloseTo(0.5, 5);
    expect(share[8]).toBeCloseTo(1, 5);
    for (let i = 1; i < share.length; i++) expect(share[i] - share[i - 1]).toBeLessThanOrEqual(0.2501);
  });

  it('has shares that add up to one, at the map edge too', () => {
    for (const [cx, cy] of [[0, 0], [3, 3], [6, 6], [6, 2]]) {
      expect(groundWeights(map, cx, cy, createGroundWeights()).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    }
  });

  it('leaves corners away from other ground unchanged', () => {
    const plain = terrainVertexColor(map, TileType.Grass, 0, 3, new THREE.Color());
    const corner = color(map, 0, 3);
    for (const k of ['r', 'g', 'b'] as const) expect(corner[k]).toBeCloseTo(plain[k], 6);
  });
});
