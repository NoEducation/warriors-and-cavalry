// While soldiers are selected: finds the wall walk under the cursor and lights its whole run, so the player sees that a
// right click sends the soldiers up onto it.
import type * as THREE from 'three';
import type { Pointer } from '../input/pointer';
import type { TileHighlight } from '../render/tile-highlight';
import type { TilePicker } from '../render/tile-picker';
import { WALL_TARGET_CONFIG, type WallTargetHighlight } from '../render/wall-target-highlight';
import { wallRun } from '../render/wall-top-raycast';
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';

export class WallTargetHover {
  /** The wall walk tile under the cursor at the last update; null when there is none or no soldier is selected. */
  private hovered: TileCoord | null = null;

  /**
   * Uses the given pointer, picker, glow and hover outline; owns none of them. `isActive` says whether soldiers are
   * selected with no build tool chosen.
   */
  public constructor(
    private readonly pointer: Pointer,
    private readonly picker: TilePicker,
    private readonly glow: WallTargetHighlight,
    private readonly outline: TileHighlight,
    private readonly isActive: () => boolean,
  ) {}

  /** The wall walk tile a right click would send the soldiers onto, or null. Read when handling a click. */
  public get target(): TileCoord | null {
    return this.hovered;
  }

  /** Finds the wall walk under the cursor in `world` and lights its run, hiding the plain hover outline. Call per frame, after `TileHover`. */
  public update(camera: THREE.Camera, world: World): void {
    const ndc = this.pointer.ndc;
    const hit = ndc && this.isActive() ? this.picker.pickWallTop(ndc, camera, world) : null;
    this.hovered = hit ? { tx: hit.tx, ty: hit.ty } : null;
    if (!hit) {
      this.glow.hide();
      return;
    }
    this.glow.show(world, wallRun(world, hit.tx, hit.ty, WALL_TARGET_CONFIG.capacity));
    this.outline.hide();
  }

  /** Forgets the target; it belongs to the old map. Call when a new map is loaded. */
  public reset(): void {
    this.hovered = null;
    this.glow.hide();
  }
}
