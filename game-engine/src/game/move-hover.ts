// While soldiers are selected and no enemy is under the cursor: shows where a right click sends them, or that they
// cannot get there.
import type { TileHighlight } from '../render/tile-highlight';
import type { WallTargetHighlight } from '../render/wall-target-highlight';
import { Footprint } from '../sim/footprint';
import { ALL_SEEN, type Sight } from '../sim/sight';
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';
import { MoveReach } from './move-reach';

/** What the hover reads and draws on; owned elsewhere. */
export interface MoveHoverTargets {
  readonly outline: TileHighlight;
  readonly wallHighlight: WallTargetHighlight;
  /** The selected unit ids, none while a build tool is chosen. */
  readonly commanded: () => readonly number[];
  /** The tile a right click orders to: the lit wall walk tile, else the tile under the cursor. */
  readonly orderTile: () => TileCoord | null;
  /** True while a right click would attack instead. */
  readonly attacking: () => boolean;
  /** Tells whether the cursor is where the soldiers cannot go. */
  readonly onBlocked: (blocked: boolean) => void;
  readonly sight?: () => Sight;
}

export class MoveHover {
  private readonly reach = new MoveReach();
  private isBlocked = false;

  /** Shows move orders on `targets`. */
  public constructor(private readonly targets: MoveHoverTargets) {}

  /** True when none of the selected soldiers could get to the tile under the cursor at the last update. Read when handling a click. */
  public get blocked(): boolean {
    return this.isBlocked;
  }

  /** Shows the move order under the cursor in `world`. Call once per frame, after `EnemyHover`. */
  public update(world: World): void {
    const { commanded, orderTile, attacking, outline, wallHighlight, sight = () => ALL_SEEN } = this.targets;
    const unitIds = commanded();
    const tile = unitIds.length > 0 && !attacking() ? orderTile() : null;
    const spots = tile ? this.reach.spots(world, unitIds, tile, sight()) : [];
    this.setBlocked(tile !== null && spots.length === 0);
    if (!tile) return;
    if (this.isBlocked) {
      wallHighlight.hide();
      outline.showBlocked(world, tile);
    } else if (!wallHighlight.object.visible) {
      const object = world.objectAt(tile.tx, tile.ty);
      const known = object?.owner !== undefined && sight().knows(object);
      outline.showMove(world, known ? Footprint.of(object.kind, object.tx, object.ty) : new Footprint(tile.tx, tile.ty, 1, 1), spots);
    }
  }

  /** Forgets the order under the cursor. Call when a new map is loaded. */
  public reset(): void {
    this.setBlocked(false);
  }

  private setBlocked(blocked: boolean): void {
    if (blocked !== this.isBlocked) this.targets.onBlocked((this.isBlocked = blocked));
  }
}
