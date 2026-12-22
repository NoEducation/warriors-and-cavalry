// The plants of one square block of tiles, ordered so that drawing only the first part of them thins the meadow evenly.
import * as THREE from 'three';
import { ObjectKind } from '../../sim/object-kind';
import { hash2 } from '../../sim/rng';
import { TileType } from '../../sim/tiles';
import type { World } from '../../sim/world';
import { groundAt } from '../ground-height-at';
import { terrainCornerColor } from '../terrain-corner-color';
import { grassCover } from './grass-cover';

/** Meadow tuning, in tiles and world units. */
export const GRASS_CONFIG = Object.freeze({
  /** Tiles per chunk side. */
  chunkSize: 8,
  /** Tufts and flower sprigs tried per tile at full density. */
  tufts: 26,
  sprigs: 2,
  /** Lowest and highest tuft, and how wide it is for its height. */
  height: [0.09, 0.23] as const,
  width: 1.5,
  /** Share of straw-coloured tufts, and how far they turn to straw. */
  strawShare: 0.2,
  straw: 0x8f8048,
  /** Flowers grow where this noise-like hash of a 3-tile block is below the share; pale daisies, dull red and violet. */
  flowerShare: 0.16,
  flowers: Object.freeze([0xb9b39c, 0xb9b39c, 0x8a3428, 0x6b5a86]),
});

const SALT = Object.freeze({ place: 0x3c19, look: 0x71e3, flower: 0x1f0d });
const UP = new THREE.Vector3(0, 1, 0);
const straw = new THREE.Color(GRASS_CONFIG.straw);

/** The instances of one kind of plant: transforms and colours, evenly thinned from the front. */
interface Plants {
  readonly matrices: THREE.Matrix4[];
  readonly colors: THREE.Color[];
}

/** True when tile (tx, ty) of `world` is open grass: no building on it. Trees leave the grass be. */
export function growsGrass(world: World, tx: number, ty: number): boolean {
  if (world.map.tileAt(tx, ty) !== TileType.Grass) return false;
  const object = world.objectAt(tx, ty);
  return object === undefined || object.kind === ObjectKind.Tree;
}

export class GrassChunk {
  /** The tufts and the sprigs, or null where none grow. */
  public readonly meshes: readonly (THREE.InstancedMesh | null)[];

  /** Plants the block whose first tile is (x0, y0); the same world and block always give the same plants. */
  public constructor(world: World, private readonly x0: number, private readonly y0: number, geometries: readonly THREE.BufferGeometry[], material: THREE.Material) {
    const open: boolean[] = [];
    const n = GRASS_CONFIG.chunkSize;
    for (let i = 0; i < n * n; i++) open.push(growsGrass(world, x0 + (i % n), y0 + Math.floor(i / n)));
    const plants = open.includes(true) ? [this.tufts(world, open), this.sprigs(world, open)] : [];
    this.meshes = geometries.map((geometry, k) => (plants[k]?.matrices.length ? this.mesh(plants[k], geometry, material) : null));
  }

  /** Draws the first `tufts` and `sprigs` (shares, 0..1) of the plants. */
  public thin(tufts: number, sprigs: number): void {
    this.meshes.forEach((mesh, k) => {
      if (mesh) mesh.count = Math.ceil((k === 0 ? tufts : sprigs) * mesh.instanceMatrix.count);
    });
  }

  /** Frees the instance buffers. Call after removing the meshes; geometry and material are shared. */
  public dispose(): void {
    for (const mesh of this.meshes) mesh?.dispose();
  }

  private tufts(world: World, open: readonly boolean[]): Plants {
    const c = GRASS_CONFIG;
    const ground = this.groundColors(world);
    return this.plant(world, open, c.tufts, SALT.place, (x, y, cover, random, color) => {
      if (random(2) > cover) return null;
      this.blend(ground, x, y, color);
      if (random(5) < c.strawShare) color.lerp(straw, 0.35 + 0.4 * random(6));
      color.multiplyScalar(0.88 + 0.4 * random(4));
      return (c.height[0] + (c.height[1] - c.height[0]) * random(3) ** 1.5) * (0.6 + 0.4 * cover);
    });
  }

  private sprigs(world: World, open: readonly boolean[]): Plants {
    const c = GRASS_CONFIG;
    const seed = world.map.seed;
    return this.plant(world, open, c.sprigs, SALT.flower, (x, y, cover, random, color) => {
      const [bx, by] = [Math.floor(x / 3), Math.floor(y / 3)];
      if (cover < 0.5 || hash2((seed ^ SALT.flower) | 0, bx, by) > c.flowerShare) return null;
      color.set(c.flowers[Math.floor(hash2((seed ^ SALT.look) | 0, bx, by) * c.flowers.length)]);
      return 0.1 + 0.06 * random(3);
    });
  }

  /** Tries `rounds` plants on every open tile, one round after another; `grow` gives a plant's height and colour, or null. */
  private plant(
    world: World,
    open: readonly boolean[],
    rounds: number,
    salt: number,
    grow: (x: number, y: number, cover: number, random: (k: number) => number, color: THREE.Color) => number | null,
  ): Plants {
    const { map } = world;
    const n = GRASS_CONFIG.chunkSize;
    const out: Plants = { matrices: [], colors: [] };
    const [at, turn, size] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
    for (let round = 0; round < rounds; round++) {
      for (let i = 0; i < n * n; i++) {
        if (!open[i]) continue;
        const [tx, ty] = [this.x0 + (i % n), this.y0 + Math.floor(i / n)];
        const random = (k: number): number => hash2((map.seed ^ (salt + 97 * round + 7919 * k)) | 0, tx, ty);
        const [x, y] = [tx + random(0), ty + random(1)];
        const color = new THREE.Color();
        const height = grow(x, y, grassCover(map.seed, x, y), random, color);
        if (height === null) continue;
        at.set(x, groundAt(map, x, y) - 0.004, y);
        const wide = height * GRASS_CONFIG.width;
        out.matrices.push(new THREE.Matrix4().compose(at, turn.setFromAxisAngle(UP, random(7) * 2 * Math.PI), size.set(wide, height, wide)));
        out.colors.push(color);
      }
    }
    return out;
  }

  /** The ground's own colour at every tile corner of the block. */
  private groundColors({ map }: World): THREE.Color[] {
    const n = GRASS_CONFIG.chunkSize + 1;
    const scratch = new THREE.Color();
    return Array.from({ length: n * n }, (_, i) =>
      terrainCornerColor(map, TileType.Grass, Math.min(map.width, this.x0 + (i % n)), Math.min(map.height, this.y0 + Math.floor(i / n)), new THREE.Color(), scratch));
  }

  private blend(corners: readonly THREE.Color[], x: number, y: number, out: THREE.Color): void {
    const n = GRASS_CONFIG.chunkSize + 1;
    const [cx, cy] = [Math.floor(x) - this.x0, Math.floor(y) - this.y0];
    const [fx, fy] = [x - Math.floor(x), y - Math.floor(y)];
    const i = cy * n + cx;
    out.setRGB(0, 0, 0);
    for (const [k, w] of [[i, (1 - fx) * (1 - fy)], [i + 1, fx * (1 - fy)], [i + n, (1 - fx) * fy], [i + n + 1, fx * fy]]) {
      out.r += corners[k].r * w;
      out.g += corners[k].g * w;
      out.b += corners[k].b * w;
    }
  }

  private mesh(plants: Plants, geometry: THREE.BufferGeometry, material: THREE.Material): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(geometry, material, plants.matrices.length);
    plants.matrices.forEach((matrix, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, plants.colors[i]);
    });
    mesh.computeBoundingSphere();
    return mesh;
  }
}
