// The drawn shape of the ground on a grid of half tiles. Rugged tiles (rock nobody can stand on: cliffs and peaks) get
// rounded slopes with crags and ledges; every point that touches any other tile keeps the map's own height, so
// whatever walks or stands there still meets the ground. Render-only and pure.
import type * as THREE from 'three';
import type { GameMap } from '../sim/game-map';
import { valueNoise2 } from '../sim/noise';
import { canCrossTerrain } from '../sim/terrain-slope';
import { TileType } from '../sim/tiles';

/** Relief tuning, in world units and per-tile frequencies. Tune by editing these values. */
export const RELIEF_CONFIG = Object.freeze({
  /** Crags: noise frequencies per tile and how far each moves the ground up or down. */
  crags: [[0.42, 0.34], [0.93, 0.2]] as readonly (readonly [number, number])[],
  /** Ledges: the height between them, how far they push the slope in and out, and how much noise bends them. */
  ledgeSpacing: 2.3,
  ledgeDepth: 0.24,
  ledgeBend: 1.6,
  salt: 0x2c6b,
});

/** Cubic weights that find the middle of the inner two of four evenly spaced values. */
const MIDDLE = [-1 / 16, 9 / 16, 9 / 16, -1 / 16] as const;
/** Weights that keep the second of four values: the point lies on a grid line. */
const ON_LINE = [0, 1, 0, 0] as const;

export class MountainRelief {
  private readonly rugged: Uint8Array;
  /** Heights found so far, NaN where not yet asked for. */
  private readonly heights: Float32Array;
  private readonly stride: number;

  /** Finds the rugged tiles of `map`. Call once per map; does not change it. */
  public constructor(public readonly map: GameMap) {
    this.stride = map.width * 2 + 1;
    this.heights = new Float32Array(this.stride * (map.height * 2 + 1)).fill(NaN);
    this.rugged = new Uint8Array(map.width * map.height);
    for (let ty = 0; ty < map.height; ty++) {
      for (let tx = 0; tx < map.width; tx++) {
        const i = ty * map.width + tx;
        if (map.tiles[i] === TileType.Rock && !canCrossTerrain(map, tx, ty)) this.rugged[i] = 1;
      }
    }
  }

  /** True when tile (tx, ty) is drawn with crags; false outside the map. */
  public isRugged(tx: number, ty: number): boolean {
    return tx >= 0 && ty >= 0 && tx < this.map.width && ty < this.map.height && this.rugged[ty * this.map.width + tx] === 1;
  }

  /** The drawn height of the point `hx`, `hy` half tiles from the map's corner, clamped to the map. */
  public height(hx: number, hy: number): number {
    const x = Math.min(this.map.width * 2, Math.max(0, hx));
    const y = Math.min(this.map.height * 2, Math.max(0, hy));
    const i = y * this.stride + x;
    if (Number.isNaN(this.heights[i])) this.heights[i] = this.touching(x, y, true) ? this.cragHeight(x, y) : this.plainHeight(x, y);
    return this.heights[i];
  }

  /** The drawn height under world point (x, z), read between half-tile points; for bands that lie on the ground. */
  public heightAt(x: number, z: number): number {
    const [hx, hy] = [Math.floor(x * 2), Math.floor(z * 2)];
    const [fx, fy] = [x * 2 - hx, z * 2 - hy];
    const near = this.height(hx, hy) * (1 - fx) + this.height(hx + 1, hy) * fx;
    return near * (1 - fy) + (this.height(hx, hy + 1) * (1 - fx) + this.height(hx + 1, hy + 1) * fx) * fy;
  }

  /** Writes into `out` the ground's normal at half-tile point (hx, hy) and returns it; finer beside rugged tiles. */
  public normal(hx: number, hy: number, out: THREE.Vector3): THREE.Vector3 {
    const step = this.touching(hx, hy, false) ? 1 : 2;
    return out
      .set((this.height(hx - step, hy) - this.height(hx + step, hy)) / step, 1, (this.height(hx, hy - step) - this.height(hx, hy + step)) / step)
      .normalize();
  }

  /** Whether all (or, without `all`, any) of the tiles that touch half-tile point (hx, hy) are rugged. */
  private touching(hx: number, hy: number, all: boolean): boolean {
    for (let ty = Math.ceil(hy / 2) - 1; ty <= Math.floor(hy / 2); ty++) {
      for (let tx = Math.ceil(hx / 2) - 1; tx <= Math.floor(hx / 2); tx++) {
        if (this.isRugged(tx, ty) !== all) return !all;
      }
    }
    return all;
  }

  /** The map's own height, halfway between corners where the point lies between them. */
  private plainHeight(hx: number, hy: number): number {
    const [x0, y0, x1, y1] = [Math.floor(hx / 2), Math.floor(hy / 2), Math.ceil(hx / 2), Math.ceil(hy / 2)];
    const { map } = this;
    return (map.heightAt(x0, y0) + map.heightAt(x1, y0) + map.heightAt(x0, y1) + map.heightAt(x1, y1)) / 4;
  }

  /** A smooth slope through the corners, moved by crags and ledges. */
  private cragHeight(hx: number, hy: number): number {
    const c = RELIEF_CONFIG;
    const { map } = this;
    const [wx, wy] = [hx % 2 ? MIDDLE : ON_LINE, hy % 2 ? MIDDLE : ON_LINE];
    const [x0, y0] = [Math.floor(hx / 2) - 1, Math.floor(hy / 2) - 1];
    let h = 0;
    for (let j = 0; j < 4; j++) {
      if (wy[j] === 0) continue;
      const cy = Math.min(map.height, Math.max(0, y0 + j));
      for (let i = 0; i < 4; i++) {
        if (wx[i] !== 0) h += wx[i] * wy[j] * map.heightAt(Math.min(map.width, Math.max(0, x0 + i)), cy);
      }
    }
    let crag = 0;
    let bend = 0;
    for (const [k, [scale, depth]] of c.crags.entries()) {
      const n = valueNoise2((map.seed ^ (c.salt + k)) | 0, (hx / 2) * scale, (hy / 2) * scale);
      crag += depth * (1 - 2 * Math.abs(2 * n - 1));
      if (k === 0) bend = n;
    }
    return h + crag - c.ledgeDepth * Math.sin(((h + c.ledgeBend * bend) / c.ledgeSpacing) * 2 * Math.PI);
  }
}
