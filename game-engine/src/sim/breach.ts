// Breaching: when buildings wall raiders off from what they march on, the building in their way.
import type { ArmyHost } from './army-host';
import type { TargetPlace } from './battlefield';
import type { MapObject } from './map-object';
import type { Owner } from './owner';
import { OBJECT_KINDS } from './object-kind';
import type { StepWalker } from './step-walker';
import type { TileCoord } from './tile-coord';
import type { Unit } from './unit';
import { isGroundLevel, WalkClass, type WalkClassOf, WalkMode } from './walk-rules';

export class Breach {
  /** The route if no buildings stood. Water, cliffs and peaks still block it. */
  private readonly throughBuildings: WalkClassOf;

  /** Breaches in `world`, searched with `walker`. Create once per world. */
  public constructor(
    private readonly world: ArmyHost,
    private readonly walker: StepWalker,
  ) {
    this.throughBuildings = (tx, ty) => world.isPassable(tx, ty) ? WalkClass.Ground : WalkClass.Blocked;
  }

  /**
   * The id of the first building on the way from `unit` to the building at `goal` if no enemy building
   * stood (terrain and buildings of `owner`'s own team that cannot be walked through still stop it), not counting `goalId`
   * itself; where the way slips diagonally between two of them, which nobody can walk, one of those two. Null when it is cut off or no other building is in the way. Never one of `owner`'s or an ally's.
   */
  public find(unit: Unit, goal: TargetPlace, goalId: number, owner: Owner): number | null {
    const classes: WalkClassOf = (tx, ty) => {
      const c = this.throughBuildings(tx, ty);
      if (c === WalkClass.Blocked || !this.world.allied(this.world.objectAt(tx, ty)?.owner, owner)) return c;
      return isGroundLevel(this.world.walkClass(tx, ty)) ? c : WalkClass.Blocked;
    };
    const path = this.walker.findPath({ tx: unit.nextTx, ty: unit.nextTy }, footprintTiles(goal), classes, WalkMode.Ground);
    if (!path) return null;
    let from: TileCoord = { tx: unit.nextTx, ty: unit.nextTy };
    for (const step of path) {
      const object = this.inWay(step.tx, step.ty, owner);
      if (object) return object.id === goalId ? null : object.id;
      if (step.tx !== from.tx && step.ty !== from.ty) {
        const beside = this.inWay(step.tx, from.ty, owner);
        if (beside && beside.id !== goalId && this.inWay(from.tx, step.ty, owner)) return beside.id;
      }
      from = step;
    }
    return null;
  }

  /** The building on tile (tx, ty) that `owner`'s soldiers would have to break; undefined when there is none. */
  private inWay(tx: number, ty: number, owner: Owner): MapObject | undefined {
    const object = this.world.objectAt(tx, ty);
    return object && !this.world.allied(object.owner, owner) && this.world.isAttackable(object.id) ? object : undefined;
  }

  /** True when a raider at `from` could get to `building` by breaking through whatever stands in the way. */
  public reaches(from: TileCoord, building: MapObject): boolean {
    const { width, height } = OBJECT_KINDS[building.kind];
    const goals = footprintTiles({ tx: building.tx, ty: building.ty, width, height });
    return this.walker.findPath(from, goals, this.throughBuildings, WalkMode.Ground) !== null;
  }
}

/** Every tile of the footprint `place`, row by row. */
function footprintTiles(place: { tx: number; ty: number; width: number; height: number }): TileCoord[] {
  const tiles: TileCoord[] = [];
  for (let ty = place.ty; ty < place.ty + place.height; ty++) for (let tx = place.tx; tx < place.tx + place.width; tx++) tiles.push({ tx, ty });
  return tiles;
}
