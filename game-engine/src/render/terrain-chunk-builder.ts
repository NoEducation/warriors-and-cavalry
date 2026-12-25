// The vertex data of one square block of terrain: shared corners, the finer grid of rugged rock tiles, and per vertex the
// colours, ground shares and baked light that the terrain material draws from.
import * as THREE from 'three';
import type { GameMap } from '../sim/game-map';
import { TileType } from '../sim/tiles';
import { createGroundWeights, groundWeights } from './ground-blend';
import { MountainRelief } from './mountain-relief';
import { terrainVertexColor } from './terrain-color';
import { looseGroundColor } from './terrain-corner-color';
import { TerrainLight } from './terrain-light';
import { terrainTileShade } from './terrain-tile-shade';

/** A rectangle of tiles: first tile (x0, y0) and size in tiles. */
export interface TileRect {
  readonly x0: number;
  readonly y0: number;
  readonly width: number;
  readonly height: number;
}

/** Vertex data of one terrain chunk: plain typed arrays, so it can be built in a worker and transferred. */
export interface TerrainChunkData {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  /** Per vertex, 0..65535 for 0..1: the colour of the ground between the rocks, and the share of sunlight that reaches it. */
  readonly colors: Uint16Array;
  /** Per vertex, 0..65535 for 0..1: the colour of the rock, and the share of sky light that reaches it. */
  readonly rocks: Uint16Array;
  /** Per vertex, 0..255 for 0..1: the shares of grass, rock, quarry ground and iron ore; the rest is sand and seabed. */
  readonly surfaces: Uint8Array;
  readonly indices: Uint16Array;
}

/** The kinds of ground in `TerrainChunkData.surfaces`, in order. */
const SURFACES = [TileType.Grass, TileType.Rock, TileType.Quarry, TileType.IronOre] as const;
/** Values kept per tile corner: ground colour, rock colour, surface shares. */
const CORNER_VALUES = 10;
/** No vertex. */
const NONE = -1;

export class TerrainChunkBuilder {
  private readonly relief: MountainRelief;
  private readonly light: TerrainLight;

  /** Prepares the relief and the light of `map`. Call once per map; does not change it. */
  public constructor(private readonly map: GameMap) {
    this.relief = new MountainRelief(map);
    this.light = new TerrainLight(map);
  }

  /** Builds the vertex data of the tiles of `rect` (at most 32 x 32), in world coordinates. Pure. */
  public build(rect: TileRect): TerrainChunkData {
    const corners = this.cornerValues(rect);
    const [positions, normals, colors, rocks, surfaces, indices]: number[][] = [[], [], [], [], [], []];
    const stride = rect.width * 2 + 1;
    const known = new Int32Array(stride * (rect.height * 2 + 1)).fill(-1);
    const normal = new THREE.Vector3();

    /** The vertex at half-tile point (hx, hy), made on first use; a shade other than 1 gets a vertex of its own. */
    const vertex = (hx: number, hy: number, shade: number): number => {
      const [i, j] = [hx - rect.x0 * 2, hy - rect.y0 * 2];
      const key = j * stride + i;
      if (shade === 1 && known[key] >= 0) return known[key];
      const [x, z, y] = [hx / 2, hy / 2, this.relief.height(hx, hy)];
      const value = (k: number): number => midValue(corners, rect.width + 1, i, j, k);
      positions.push(x, y, z);
      normals.push(...this.relief.normal(hx, hy, normal).toArray());
      for (let k = 0; k < 3; k++) colors.push(share(value(k) * shade, 65535));
      colors.push(share(this.light.sun(x, z, y), 65535));
      for (let k = 3; k < 6; k++) rocks.push(share(value(k), 65535));
      rocks.push(share(this.light.sky(x, z, y), 65535));
      for (let k = 6; k < CORNER_VALUES; k++) surfaces.push(share(value(k), 255));
      const index = positions.length / 3 - 1;
      if (shade === 1) known[key] = index;
      return index;
    };

    for (let ty = rect.y0; ty < rect.y0 + rect.height; ty++) {
      for (let tx = rect.x0; tx < rect.x0 + rect.width; tx++) {
        const shade = terrainTileShade(this.map, this.map.tileAt(tx, ty) ?? TileType.Water, tx, ty);
        const at = (i: number, j: number): number => vertex(tx * 2 + i, ty * 2 + j, shade);
        if (this.relief.isRugged(tx, ty)) this.ruggedTile(tx, ty, at, indices);
        else this.plainTile(tx, ty, at, indices);
      }
    }
    return {
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      colors: new Uint16Array(colors),
      rocks: new Uint16Array(rocks),
      surfaces: new Uint8Array(surfaces),
      indices: new Uint16Array(indices),
    };
  }

  /** Two triangles split along the diagonal that `raycastHeightfield` tests, taking in the middle of every edge shared with a rugged tile. */
  private plainTile(tx: number, ty: number, at: (i: number, j: number) => number, indices: number[]): void {
    const middle = (dx: number, dy: number): number => (this.relief.isRugged(tx + dx, ty + dy) ? at(1 + dx, 1 + dy) : NONE);
    const [a, b, c, d] = [at(0, 0), at(2, 0), at(0, 2), at(2, 2)];
    splitTriangle([a, c, b], middle(-1, 0), middle(0, -1), indices);
    splitTriangle([d, b, c], middle(1, 0), middle(0, 1), indices);
  }

  /** Four quads, each split along its flatter diagonal, so crests stay sharp and unbroken. */
  private ruggedTile(tx: number, ty: number, at: (i: number, j: number) => number, indices: number[]): void {
    const height = (i: number, j: number): number => this.relief.height(tx * 2 + i, ty * 2 + j);
    for (let j = 0; j < 2; j++) {
      for (let i = 0; i < 2; i++) {
        const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)];
        const flatter = Math.abs(height(i, j) - height(i + 1, j + 1)) < Math.abs(height(i + 1, j) - height(i, j + 1));
        if (flatter) indices.push(a, c, d, a, d, b);
        else indices.push(a, c, b, b, c, d);
      }
    }
  }

  /** Colours and ground shares of every corner of `rect`, row by row, `CORNER_VALUES` each. */
  private cornerValues(rect: TileRect): Float32Array {
    const { map } = this;
    const values = new Float32Array((rect.width + 1) * (rect.height + 1) * CORNER_VALUES);
    const [ground, rock, scratch, weights] = [new THREE.Color(), new THREE.Color(), new THREE.Color(), createGroundWeights()];
    let at = 0;
    for (let cy = rect.y0; cy <= rect.y0 + rect.height; cy++) {
      for (let cx = rect.x0; cx <= rect.x0 + rect.width; cx++) {
        groundWeights(map, cx, cy, weights);
        looseGroundColor(map, cx, cy, weights, ground, scratch);
        // Rock can reach one tile past the corners that have a share of it, so it always has a real colour there.
        if (map.heightAt(cx, cy) > 0) terrainVertexColor(map, TileType.Rock, cx, cy, rock, false);
        else rock.copy(ground);
        ground.toArray(values, at);
        rock.toArray(values, at + 3);
        for (const [k, type] of SURFACES.entries()) values[at + 6 + k] = weights[type];
        at += CORNER_VALUES;
      }
    }
    return values;
  }
}

/** Value `k` at half-tile point (i, j) of a grid of corners `stride` wide: the corner's, or the mean of those around it. */
function midValue(values: Float32Array, stride: number, i: number, j: number, k: number): number {
  const [x0, y0, x1, y1] = [i >> 1, j >> 1, (i + 1) >> 1, (j + 1) >> 1];
  const value = (x: number, y: number): number => values[(y * stride + x) * CORNER_VALUES + k];
  return (value(x0, y0) + value(x1, y0) + value(x0, y1) + value(x1, y1)) / 4;
}

/** Adds triangle (p, q, r), split at a vertex in the middle of its edges p-q and r-p where there is one (else `NONE`). */
function splitTriangle([p, q, r]: readonly [number, number, number], pq: number, rp: number, indices: number[]): void {
  if (pq !== NONE && rp !== NONE) indices.push(p, pq, rp, pq, q, r, pq, r, rp);
  else if (pq !== NONE) indices.push(p, pq, r, pq, q, r);
  else if (rp !== NONE) indices.push(p, q, rp, q, r, rp);
  else indices.push(p, q, r);
}

function share(value: number, full: number): number {
  return Math.round(Math.min(1, Math.max(0, value)) * full);
}
