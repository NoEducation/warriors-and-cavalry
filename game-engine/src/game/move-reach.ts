// Which soldiers can carry out a move order, and to which tiles: what the move indicator shows and a right click obeys.
import type { MoveSpot } from '../sim/move-spot';
import { isPlayerSlot } from '../sim/owner';
import { ownerWalkClass } from '../sim/owner-walk-class';
import { ReachMap } from '../sim/reach-map';
import { ALL_SEEN, type Sight } from '../sim/sight';
import type { TileCoord } from '../sim/tile-coord';
import { canClimb } from '../sim/unit-kind';
import type { UnitView } from '../sim/unit-view';
import { WalkClass, type WalkClassOf, WalkMode } from '../sim/walk-rules';
import type { World } from '../sim/world';

/** Ticks after which what soldiers can reach is worked out again although nothing was built: the player may know more by now. */
const KEEP_TICKS = 300;

export class MoveReach {
  /** The maps worked out so far for soldiers on foot who climb, and for those who keep to the ground. */
  private maps: { readonly mode: WalkMode; readonly map: ReachMap }[] = [];
  private world: World | null = null;
  private sight: Sight = ALL_SEEN;
  private since = 0;
  private unsubscribe = (): void => {};

  /**
   * Where the soldiers `unitIds` would go for a move order to `tile` of `world`, only those who can get there; [] when
   * the order cannot be carried out. Buildings `sight` does not know count as open ground, and ground the player has
   * never seen always as reachable, so nothing hidden is given away. Cheap to call every frame.
   */
  public spots(world: World, unitIds: readonly number[], tile: TileCoord, sight: Sight): readonly MoveSpot[] {
    const { tx, ty } = tile;
    const spots = world.moveSpots(unitIds, tx, ty);
    if (!sight.explored(tx, ty)) return spots;
    // Water, cliffs and peaks: soldiers would only go to their edge. Beside a building is where one is sent to it.
    if (world.walkClass(tx, ty) === WalkClass.Blocked && !world.objectAt(tx, ty)) return [];
    this.refresh(world, sight);
    return spots.filter((spot) => {
      const unit = world.unitById(spot.unitId);
      return unit !== undefined && this.canReach(world, unit, spot, sight);
    });
  }

  private canReach(world: World, unit: UnitView, spot: TileCoord, sight: Sight): boolean {
    const mode = canClimb(unit.kind) ? WalkMode.Climb : WalkMode.Ground;
    let inRegion = false;
    for (const known of this.maps) {
      if (known.mode !== mode || !known.map.has(unit.nextTx, unit.nextTy)) continue;
      if (known.map.has(spot.tx, spot.ty)) return true;
      inRegion = true;
    }
    if (inRegion) return false;
    const map = new ReachMap(world.map.width, world.map.height, { tx: unit.nextTx, ty: unit.nextTy }, knownClasses(world, sight), mode);
    this.maps.push({ mode, map });
    return map.has(spot.tx, spot.ty);
  }

  /** Forgets the maps when the world is another one, something the player knows of was built or fell, or they have grown old. */
  private refresh(world: World, sight: Sight): void {
    this.sight = sight;
    if (world !== this.world) {
      this.unsubscribe();
      this.world = world;
      this.maps = [];
      this.unsubscribe = world.onChange(({ type, object }) => {
        if (object.owner !== undefined && type !== 'repaired' && this.sight.knows(object)) this.maps = [];
      });
    }
    if (world.tickCount - this.since < KEEP_TICKS && this.maps.length > 0) return;
    this.maps = [];
    this.since = world.tickCount;
  }
}

/** The home slot's walk classes, with other players' buildings the player does not know of left out. */
function knownClasses(world: World, sight: Sight): WalkClassOf {
  const classes = ownerWalkClass(world, world.homeSlot);
  return (tx, ty) => {
    const object = world.objectAt(tx, ty);
    const hidden = object && isPlayerSlot(object.owner) && object.owner !== world.homeSlot && !sight.knows(object);
    return hidden ? WalkClass.Ground : classes(tx, ty);
  };
}
