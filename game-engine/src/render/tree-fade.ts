// How see-through each tree is: crowns between the camera and a soldier the player sees thin out, so nobody can hide from
// the player in a forest they look into. Kept as a texture with one texel per tile, which the shaders of the trees and
// their shadows read.
import * as THREE from 'three';
import type { GameMap } from '../sim/game-map';
import { ObjectKind } from '../sim/object-kind';
import type { World } from '../sim/world';

/** Tuning in world units; frozen, tune by editing the source. */
export const TREE_FADE_CONFIG = Object.freeze({
  /** Share of a tree still drawn over a soldier. */
  crownLeft: 0.1875,
  /** Seconds a crown takes to thin out or to grow back. */
  fadeSeconds: 0.3,
  /** Seconds between two steps of the fade: each uploads the texture. */
  stepSeconds: 1 / 30,
  /** How far to either side of the line of view, and behind the soldier, a tree still covers them. */
  halfWidth: 1.4,
  behind: 1.1,
  /** Farthest tree towards the camera that thins out, for views along the ground. */
  reach: 9,
  /** Top of the tallest trees above their tile. */
  treeTop: 4.8,
  /** The middle of a soldier above their feet. */
  bodyHeight: 0.5,
});

export class TreeFade {
  /** One texel per tile: 0 where trees are whole, 1 where they are as thin as they get. */
  public readonly texture: THREE.DataTexture;
  private readonly now: Uint8Array;
  /** 1 where a tree stood when the world was shown. */
  private readonly trees: Uint8Array;
  private readonly map: GameMap;
  private readonly wanted = new Set<number>();
  private readonly covering: number[] = [];
  /** Tiles that are not whole now. */
  private readonly thin = new Set<number>();
  private waited = 0;

  /** Every tree of `world` whole. Create once per world; it only reads it. */
  public constructor(world: World) {
    this.map = world.map;
    const { width, height } = world.map;
    this.now = new Uint8Array(width * height);
    this.trees = new Uint8Array(width * height);
    for (const { kind, tx, ty } of world.objects()) if (kind === ObjectKind.Tree) this.trees[ty * width + tx] = 1;
    this.texture = new THREE.DataTexture(this.now, width, height, THREE.RedFormat);
    // Between tiles, shadows fade smoothly; the trees read their own texel.
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.unpackAlignment = 1;
    this.texture.needsUpdate = true;
  }

  /** Forgets who was to be seen. Call first in every frame, then `reveal` for each soldier, then `ease`. */
  public begin(): void {
    this.wanted.clear();
  }

  /**
   * Thins the wood that covers a soldier standing at `feet` from a camera at `eye`: its trees, and the ground between
   * them, whose shadows lift. Does nothing where no tree is in the way.
   */
  public reveal(feet: THREE.Vector3, eye: THREE.Vector3): void {
    const c = TREE_FADE_CONFIG;
    const { width, height } = this.map;
    const { covering } = this;
    covering.length = 0;
    let wooded = false;
    const away = Math.hypot(eye.x - feet.x, eye.z - feet.z);
    const dx = away > 0 ? (eye.x - feet.x) / away : 0;
    const dz = away > 0 ? (eye.z - feet.z) / away : 0;
    const body = feet.y + c.bodyHeight;
    const climb = (eye.y - body) / Math.max(away, 1e-3);
    const endX = feet.x + dx * c.reach;
    const endZ = feet.z + dz * c.reach;
    const x1 = Math.min(width - 1, Math.floor(Math.max(feet.x, endX) + c.halfWidth));
    const y1 = Math.min(height - 1, Math.floor(Math.max(feet.z, endZ) + c.halfWidth));
    for (let ty = Math.max(0, Math.floor(Math.min(feet.z, endZ) - c.halfWidth)); ty <= y1; ty++) {
      for (let tx = Math.max(0, Math.floor(Math.min(feet.x, endX) - c.halfWidth)); tx <= x1; tx++) {
        const x = tx + 0.5 - feet.x;
        const z = ty + 0.5 - feet.z;
        const along = x * dx + z * dz;
        if (along < -c.behind || along > c.reach || Math.abs(x * dz - z * dx) > c.halfWidth) continue;
        // The line of view leaves the wood where it climbs over the near edge of a crown.
        const line = body + climb * Math.max(0, along - c.halfWidth);
        if (line >= this.map.tileHeight(tx, ty) + c.treeTop) continue;
        const tile = ty * width + tx;
        covering.push(tile);
        wooded ||= this.trees[tile] === 1;
      }
    }
    if (wooded) for (const tile of covering) this.wanted.add(tile);
  }

  /** Moves every tile `seconds` further towards what the soldiers of this frame need. */
  public ease(seconds: number): void {
    const c = TREE_FADE_CONFIG;
    this.waited += seconds;
    if (this.waited < c.stepSeconds) return;
    const step = Math.max(1, Math.round((255 * this.waited) / c.fadeSeconds));
    this.waited = 0;
    let moved = false;
    for (const tile of this.wanted) {
      if (this.now[tile] === 255) continue;
      this.now[tile] = Math.min(255, this.now[tile] + step);
      this.thin.add(tile);
      moved = true;
    }
    for (const tile of this.thin) {
      if (this.wanted.has(tile)) continue;
      this.now[tile] = Math.max(0, this.now[tile] - step);
      if (this.now[tile] === 0) this.thin.delete(tile);
      moved = true;
    }
    if (moved) this.texture.needsUpdate = true;
  }

  /** How thin the wood on tile (tx, ty) is: 0 whole, 1 as thin as it gets. */
  public at(tx: number, ty: number): number {
    return this.now[ty * this.map.width + tx] / 255;
  }

  /** Frees the texture. Call once. */
  public dispose(): void {
    this.texture.dispose();
  }
}
