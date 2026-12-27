// While soldiers are selected: finds the wall, tower or keep top under the cursor and shows what a right click does
// there: the spot each soldier takes up on it, or that it is an enemy's and will be attacked.
import type * as THREE from 'three';
import type { Pointer } from '../input/pointer';
import type { TileHighlight } from '../render/tile-highlight';
import type { TilePicker } from '../render/tile-picker';
import type { WallTargetHighlight } from '../render/wall-target-highlight';
import type { MapObject } from '../sim/map-object';
import { isPlayerSlot } from '../sim/owner';
import { ALL_SEEN, type Sight } from '../sim/sight';
import type { TileCoord } from '../sim/tile-coord';
import { canClimb } from '../sim/unit-kind';
import type { World } from '../sim/world';

export class WallTargetHover {
  /** The wall walk tile under the cursor at the last update; null when there is none or no soldier is selected. */
  private hovered: TileCoord | null = null;

  /**
   * Uses the given pointer, picker, target highlight and hover outline; owns none of them. `commanded` gives the
   * selected unit ids, none while a build tool is chosen; walls the current `sight` does not know are passed over.
   */
  public constructor(
    private readonly pointer: Pointer,
    private readonly picker: TilePicker,
    private readonly highlight: WallTargetHighlight,
    private readonly outline: TileHighlight,
    private readonly commanded: () => readonly number[],
    private readonly sight: () => Sight = () => ALL_SEEN,
  ) {}

  /** The wall walk tile a right click would send the soldiers onto, or null. Read when handling a click. */
  public get target(): TileCoord | null {
    return this.hovered;
  }

  /** Finds the wall walk under the cursor in `world` and shows the order there, hiding the plain hover outline. Call per frame, after `TileHover`. */
  public update(camera: THREE.Camera, world: World): void {
    const ndc = this.pointer.ndc;
    const unitIds = this.commanded();
    const top = ndc && unitIds.length > 0 ? this.picker.pickWallTop(ndc, camera, world) : null;
    const object = top ? world.objectAt(top.tx, top.ty) : undefined;
    const hit = object && this.sight().knows(object) ? top : null;
    this.hovered = hit ? { tx: hit.tx, ty: hit.ty } : null;
    if (hit && object && this.show(world, object, hit, unitIds)) this.outline.hide();
    else this.highlight.hide();
  }

  /** Forgets the target; it belongs to the old map. Call when a new map is loaded. */
  public reset(): void {
    this.hovered = null;
    this.highlight.hide();
  }

  /** Shows what the soldiers `unitIds` would do at `tile` on top of `object`; false, showing nothing, when none of them can go up. */
  private show(world: World, object: MapObject, tile: TileCoord, unitIds: readonly number[]): boolean {
    if (isPlayerSlot(object.owner) && !world.allied(object.owner, world.homeSlot) && world.buildingHitPoints(object.id)) {
      this.highlight.showAttack(world, object);
      return true;
    }
    const spots = world.moveSpots(unitIds, tile.tx, tile.ty).filter(({ unitId }) => {
      const unit = world.unitById(unitId);
      return unit !== undefined && canClimb(unit.kind);
    });
    if (spots.length === 0) return false;
    this.highlight.showMove(world, object, spots);
    return true;
  }
}
