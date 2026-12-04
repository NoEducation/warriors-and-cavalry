// A glow over the wall walk soldiers would be sent onto: the run of wall and tower tops under the cursor, with the
// hovered tile brighter. Drawn on top of everything, like the hover outline.
import * as THREE from 'three';
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';
import { walkHeight } from './walk-height';

/** Glow tuning (tiles, sRGB); frozen, tune by editing the source. */
export const WALL_TARGET_CONFIG = Object.freeze({
  /** Most wall walk tiles lit at once. */
  capacity: 160,
  lift: 0.04,
  thickness: 0.05,
  /** Share of a tile each lit plate covers, leaving a gap that shows the tiles. */
  inset: 0.86,
  run: 0x4fc3f7,
  hovered: 0xffffff,
  opacity: 0.55,
});

export class WallTargetHighlight {
  /** Add this to the scene once; the instanced plates (`wall-target`). */
  public readonly object: THREE.InstancedMesh;
  private readonly matrix = new THREE.Matrix4();
  private readonly color = new THREE.Color();

  /** Starts hidden. */
  public constructor() {
    const c = WALL_TARGET_CONFIG;
    const material = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: c.opacity, depthTest: false });
    this.object = new THREE.InstancedMesh(new THREE.BoxGeometry(c.inset, c.thickness, c.inset), material, c.capacity);
    this.object.name = 'wall-target';
    this.object.renderOrder = 1;
    this.object.frustumCulled = false;
    this.object.count = 0;
    this.object.visible = false;
    this.object.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.object.setColorAt(0, this.color.set(c.run));
  }

  /** Lights the wall walk tiles `run` of `world`, the first one (the hovered tile) brighter. Call per frame. */
  public show(world: World, run: readonly TileCoord[]): void {
    const c = WALL_TARGET_CONFIG;
    const count = Math.min(run.length, c.capacity);
    for (let i = 0; i < count; i++) {
      const { tx, ty } = run[i];
      this.object.setMatrixAt(i, this.matrix.makeTranslation(tx + 0.5, walkHeight(world, tx, ty) + c.lift, ty + 0.5));
      this.object.setColorAt(i, this.color.set(i === 0 ? c.hovered : c.run));
    }
    this.object.count = count;
    this.object.visible = count > 0;
    this.object.instanceMatrix.needsUpdate = true;
    if (this.object.instanceColor) this.object.instanceColor.needsUpdate = true;
  }

  /** Hides the glow. */
  public hide(): void {
    this.object.visible = false;
  }
}
