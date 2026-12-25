import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MountainRelief, RELIEF_CONFIG } from '../src/render/mountain-relief';
import { GameMap } from '../src/sim/game-map';
import { canCrossTerrain } from '../src/sim/terrain-slope';
import { TileType } from '../src/sim/tiles';

/** A 24 x 24 map: a flat meadow up to x = 8, then a rock slope that rises 1.5 per tile. */
function slopeMap(): GameMap {
  const heights = new Float32Array(25 * 25).map((_, i) => 1 + 1.5 * Math.max(0, (i % 25) - 8));
  const tiles = new Uint8Array(24 * 24).map((_, i) => (i % 24 >= 8 ? TileType.Rock : TileType.Grass));
  return new GameMap(24, 24, 7, heights, tiles);
}

describe('MountainRelief', () => {
  const map = slopeMap();
  const relief = new MountainRelief(map);

  it('makes only rock that nobody can cross rugged', () => {
    for (let ty = 0; ty < 24; ty++) {
      for (let tx = 0; tx < 24; tx++) expect(relief.isRugged(tx, ty)).toBe(map.tileAt(tx, ty) === TileType.Rock && !canCrossTerrain(map, tx, ty));
    }
    expect(relief.isRugged(3, 3)).toBe(false);
    expect(relief.isRugged(12, 12)).toBe(true);
    expect(relief.isRugged(-1, 0)).toBe(false);
  });

  it('keeps the height of every corner that touches ground one can stand on', () => {
    for (let cy = 0; cy <= 24; cy++) for (let cx = 0; cx <= 8; cx++) expect(relief.height(cx * 2, cy * 2)).toBe(map.heightAt(cx, cy));
  });

  it('moves the rock into crags, but never far', () => {
    const most = RELIEF_CONFIG.ledgeDepth + RELIEF_CONFIG.crags.reduce((sum, [, depth]) => sum + depth, 0);
    let moved = 0;
    for (let cy = 1; cy < 24; cy++) {
      for (let cx = 10; cx < 23; cx++) {
        const off = Math.abs(relief.height(cx * 2, cy * 2) - map.heightAt(cx, cy));
        expect(off).toBeLessThanOrEqual(most + 1e-5);
        if (off > 0.05) moved++;
      }
    }
    expect(moved).toBeGreaterThan(100);
  });

  it('reads the height between points, and at them', () => {
    expect(relief.heightAt(12.5, 12)).toBeCloseTo(relief.height(25, 24), 5);
    expect(relief.heightAt(24, 24)).toBeCloseTo(map.heightAt(24, 24), 5);
  });

  it('gives level ground a normal straight up and a slope one that leans away from it', () => {
    expect(relief.normal(6, 20, new THREE.Vector3()).toArray()).toEqual([0, 1, 0].map((v) => expect.closeTo(v, 6)));
    expect(relief.normal(30, 24, new THREE.Vector3()).x).toBeLessThan(0);
  });
});
