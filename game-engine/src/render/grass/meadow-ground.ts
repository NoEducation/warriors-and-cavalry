// The ground under one block of meadow, read between its corners: its colour as lit there, and how much rock is in it.
import * as THREE from 'three';
import type { GameMap } from '../../sim/game-map';
import { TileType } from '../../sim/tiles';
import { createGroundWeights, groundWeights } from '../ground-blend';
import { terrainCornerColor } from '../terrain-corner-color';
import type { TerrainLight } from '../terrain-light';

/** The part of a tuft's light that comes from the sun; the rest is sky. */
const SUN_PART = 0.45;
/** Red, green, blue and the share of rock, per corner. */
const VALUES = 4;

export class MeadowGround {
  private readonly corners: Float32Array;

  /** Reads the corners of the `size` x `size` tiles from (x0, y0) of `map`, lit by `light`. */
  public constructor(map: GameMap, light: TerrainLight, private readonly x0: number, private readonly y0: number, private readonly size: number) {
    const n = size + 1;
    this.corners = new Float32Array(n * n * VALUES);
    const [color, scratch, weights] = [new THREE.Color(), new THREE.Color(), createGroundWeights()];
    for (let i = 0; i < n * n; i++) {
      const [cx, cy] = [Math.min(map.width, x0 + (i % n)), Math.min(map.height, y0 + Math.floor(i / n))];
      const h = map.heightAt(cx, cy);
      const lit = SUN_PART * light.sun(cx, cy, h) + (1 - SUN_PART) * light.sky(cx, cy, h);
      terrainCornerColor(map, cx, cy, color, scratch).multiplyScalar(lit).toArray(this.corners, i * VALUES);
      this.corners[i * VALUES + 3] = groundWeights(map, cx, cy, weights)[TileType.Rock];
    }
  }

  /** Writes the lit ground colour at world (x, y), inside the block, into `out`. */
  public color(x: number, y: number, out: THREE.Color): void {
    out.setRGB(this.at(x, y, 0), this.at(x, y, 1), this.at(x, y, 2));
  }

  /** The share of rock in the ground at world (x, y), inside the block: 0 for open meadow, 1 for bare rock. */
  public rock(x: number, y: number): number {
    return this.at(x, y, 3);
  }

  private at(x: number, y: number, k: number): number {
    const n = this.size + 1;
    const [cx, cy] = [Math.floor(x) - this.x0, Math.floor(y) - this.y0];
    const [fx, fy] = [x - Math.floor(x), y - Math.floor(y)];
    const value = (i: number): number => this.corners[i * VALUES + k];
    const i = cy * n + cx;
    return (value(i) * (1 - fx) + value(i + 1) * fx) * (1 - fy) + (value(i + n) * (1 - fx) + value(i + n + 1) * fx) * fy;
  }
}
