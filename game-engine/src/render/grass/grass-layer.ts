// The meadows round the point the camera looks at: blocks of tufts and flowers planted as the camera comes near and
// cleared as it leaves. None are drawn from far away, where the ground's own pattern takes over.
import * as THREE from 'three';
import { TICKS_PER_SECOND } from '../../sim/game-time';
import { ObjectKind } from '../../sim/object-kind';
import type { World } from '../../sim/world';
import { TerrainLight } from '../terrain-light';
import { WorldChangeQueue } from '../world-change-queue';
import type { WorldLayer } from '../world-layer';
import { GRASS_CONFIG, GrassChunk } from './grass-chunk';
import { sprigGeometry, tuftGeometry } from './grass-geometry';
import { createGrassMaterial, createGrassUniforms } from './grass-material';

/** How the meadow follows the camera; distances in world units. */
export const GRASS_VIEW_CONFIG = Object.freeze({
  /** Camera distance up to which plants stand full height, and beyond which there are none. */
  fullDistance: 24,
  maxDistance: 38,
  /** Plants reach this far from the focus: a share of the camera distance plus a margin, at most `maxReach`. */
  reachPerDistance: 1,
  reachMargin: 6,
  maxReach: 36,
  /** Camera distance up to which the meadow is at full density; it thins beyond. */
  denseDistance: 11,
  /** Most blocks planted in one frame, so a fast pan never stalls. */
  plantPerFrame: 6,
});
/** The wind repeats after this many seconds; every gust fits it a whole number of times. */
const WIND_LOOP = 20 * Math.PI;

export class GrassLayer implements WorldLayer {
  /** Add this to the scene; holds the meshes of the planted blocks. */
  public readonly object = new THREE.Group();
  private readonly geometries = [tuftGeometry(), sprigGeometry()];
  private readonly uniforms = createGrassUniforms();
  private readonly material = createGrassMaterial(this.uniforms);
  private readonly chunks = new Map<number, GrassChunk>();
  private readonly light: TerrainLight;
  private readonly changes: WorldChangeQueue;
  private distance = Infinity;

  /** Follows the buildings placed and demolished in `world` until `dispose`. Nothing grows until `look`. */
  public constructor(world: World) {
    this.changes = new WorldChangeQueue(world);
    this.light = new TerrainLight(world.map);
  }

  /** Says where the camera looks (x, z) and from how far. Call before `update` whenever the camera may have moved. */
  public look(x: number, z: number, distance: number): void {
    this.uniforms.focus.value.set(x, z);
    this.distance = distance;
  }

  /** Plants and clears blocks for the camera's place, and moves the wind on. Call once per frame. */
  public update(world: World, tickFraction: number): void {
    this.changes.drain(({ type, object }) => {
      if (type === 'chopped' || object.kind === ObjectKind.Tree) return;
      this.clearUnder(world, object.tx, object.ty);
    });
    const v = GRASS_VIEW_CONFIG;
    const u = this.uniforms;
    u.wind.value = ((world.tickCount + tickFraction) / TICKS_PER_SECOND) % WIND_LOOP;
    u.grow.value = Math.min(1, Math.max(0, (v.maxDistance - this.distance) / (v.maxDistance - v.fullDistance)));
    this.object.visible = u.grow.value > 0;
    if (!this.object.visible) return;
    u.reach.value = Math.min(v.maxReach, v.reachPerDistance * this.distance + v.reachMargin);
    const density = Math.min(1, (v.denseDistance / this.distance) ** 1.4);
    this.plantNear(world);
    for (const chunk of this.chunks.values()) chunk.thin(density, density * density);
  }

  /** Stops following the world and frees everything. Call once, after removing `object`. */
  public dispose(): void {
    this.changes.dispose();
    for (const key of [...this.chunks.keys()]) this.clear(key);
    for (const geometry of this.geometries) geometry.dispose();
    this.material.dispose();
  }

  /** Clears blocks out of reach and plants the nearest missing ones. */
  private plantNear(world: World): void {
    const size = GRASS_CONFIG.chunkSize;
    const [columns, rows] = [Math.ceil(world.map.width / size), Math.ceil(world.map.height / size)];
    const { x, y } = this.uniforms.focus.value;
    const reach = this.uniforms.reach.value;
    /** Distance from the focus to the nearest point of block (cx, cy). */
    const gap = (cx: number, cy: number): number =>
      Math.hypot(Math.max(cx * size - x, 0, x - (cx + 1) * size), Math.max(cy * size - y, 0, y - (cy + 1) * size));
    for (const key of [...this.chunks.keys()]) if (gap(key % columns, Math.floor(key / columns)) > reach + size) this.clear(key);
    const missing: { key: number; gap: number }[] = [];
    for (let cy = Math.max(0, Math.floor((y - reach) / size)); cy <= Math.min(rows - 1, Math.floor((y + reach) / size)); cy++) {
      for (let cx = Math.max(0, Math.floor((x - reach) / size)); cx <= Math.min(columns - 1, Math.floor((x + reach) / size)); cx++) {
        const key = cy * columns + cx;
        if (!this.chunks.has(key) && gap(cx, cy) <= reach) missing.push({ key, gap: gap(cx, cy) });
      }
    }
    missing.sort((a, b) => a.gap - b.gap);
    for (const { key } of missing.slice(0, GRASS_VIEW_CONFIG.plantPerFrame)) {
      const chunk = new GrassChunk(world, this.light, (key % columns) * size, Math.floor(key / columns) * size, this.geometries, this.material);
      this.chunks.set(key, chunk);
      for (const mesh of chunk.meshes) if (mesh) this.object.add(mesh);
    }
  }

  /** Clears the blocks a building at (tx, ty) may touch; the next frames plant them anew without the tiles it covers. */
  private clearUnder(world: World, tx: number, ty: number): void {
    const size = GRASS_CONFIG.chunkSize;
    const columns = Math.ceil(world.map.width / size);
    const [cx, cy] = [Math.floor(tx / size), Math.floor(ty / size)];
    // No footprint is wider than a block, so it reaches at most the next one along each axis.
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (cx + dx < columns) this.clear((cy + dy) * columns + cx + dx);
  }

  private clear(key: number): void {
    const chunk = this.chunks.get(key);
    if (!chunk) return;
    this.chunks.delete(key);
    for (const mesh of chunk.meshes) mesh?.removeFromParent();
    chunk.dispose();
  }
}
