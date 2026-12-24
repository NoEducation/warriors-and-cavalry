// Shows where a right click sends the selected soldiers up on a wall, tower or keep: a ring on the spot each of them
// takes, and a thin line round the walk under the cursor; or only that line, in red, on a building they would attack.
// Drawn on top of everything, like the hover outline.
import * as THREE from 'three';
import type { MapObject } from '../sim/map-object';
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';
import { onRoof, walkHeight } from './walk-height';
import { walkOutline } from './walk-outline';

/** Look of the target (tiles, sRGB); frozen, tune by editing the source. */
export const WALL_TARGET_CONFIG = Object.freeze({
  /** Most spots ringed at once. */
  capacity: 128,
  /** Most outline points: two for each edge of a building's footprint and of the step between its roofs. */
  outlinePoints: 96,
  /** Height above the walk. */
  lift: 0.04,
  /** Rings a little wider than the ones round the feet of selected soldiers, so both show on one spot. */
  inner: 0.28,
  outer: 0.33,
  ring: 0xf4e27a,
  ringOpacity: 0.85,
  outline: 0xf4e9c0,
  attack: 0xff5a4a,
  outlineOpacity: 0.75,
});

export class WallTargetHighlight {
  /** Add this to the scene once (`wall-target`): the rings and the outline. */
  public readonly object = new THREE.Group();
  private readonly rings: THREE.InstancedMesh;
  private readonly outline: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private readonly positions: THREE.BufferAttribute;
  private readonly matrix = new THREE.Matrix4();

  /** Starts hidden. */
  public constructor() {
    const c = WALL_TARGET_CONFIG;
    const ring = new THREE.RingGeometry(c.inner, c.outer, 24).rotateX(-Math.PI / 2);
    const ringMaterial = new THREE.MeshBasicMaterial({ color: c.ring, transparent: true, opacity: c.ringOpacity, depthTest: false });
    this.rings = new THREE.InstancedMesh(ring, ringMaterial, c.capacity);
    this.rings.name = 'wall-target-rings';
    this.rings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.positions = new THREE.BufferAttribute(new Float32Array(c.outlinePoints * 3), 3);
    const lines = new THREE.BufferGeometry().setAttribute('position', this.positions);
    this.outline = new THREE.LineSegments(lines, new THREE.LineBasicMaterial({ transparent: true, opacity: c.outlineOpacity, depthTest: false }));
    this.outline.name = 'wall-target-outline';
    for (const part of [this.outline, this.rings]) {
      part.renderOrder = 1;
      part.frustumCulled = false; // bounds change every time the target moves
      this.object.add(part);
    }
    this.object.name = 'wall-target';
    this.object.visible = false;
  }

  /** Outlines the walk of `target` in `world` and rings each of `spots`, a spot shared by several soldiers once. Call per frame. */
  public showMove(world: World, target: MapObject, spots: readonly TileCoord[]): void {
    this.showOutline(world, target, WALL_TARGET_CONFIG.outline);
    const ringed = new Set<number>();
    for (const { tx, ty } of spots) {
      const key = ty * world.map.width + tx;
      if (ringed.has(key) || ringed.size >= WALL_TARGET_CONFIG.capacity) continue;
      const { x, z } = onRoof(world, tx, ty, { x: tx + 0.5, z: ty + 0.5 });
      this.rings.setMatrixAt(ringed.size, this.matrix.makeTranslation(x, walkHeight(world, tx, ty) + WALL_TARGET_CONFIG.lift, z));
      ringed.add(key);
    }
    this.rings.count = ringed.size;
    this.rings.instanceMatrix.needsUpdate = true;
  }

  /** Outlines the walk of `target`, an enemy building the soldiers would attack, in red. Call per frame. */
  public showAttack(world: World, target: MapObject): void {
    this.showOutline(world, target, WALL_TARGET_CONFIG.attack);
    this.rings.count = 0;
  }

  /** Hides the rings and the outline. */
  public hide(): void {
    this.object.visible = false;
  }

  private showOutline(world: World, target: MapObject, color: number): void {
    const points = walkOutline(world, target);
    const count = Math.min(points.length / 3, WALL_TARGET_CONFIG.outlinePoints);
    for (let i = 0; i < count; i++) this.positions.setXYZ(i, points[i * 3], points[i * 3 + 1] + WALL_TARGET_CONFIG.lift, points[i * 3 + 2]);
    this.outline.geometry.setDrawRange(0, count);
    this.positions.needsUpdate = true;
    this.outline.material.color.set(color);
    this.object.visible = true;
  }
}
