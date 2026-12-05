// Breaching: when buildings wall raiders off from what they march on, the building in their way.
import type { ArmyHost } from './army-host';
import type { TargetPlace } from './battlefield';
import type { MapObject } from './map-object';
import type { Owner } from './owner';
import { OBJECT_KINDS } from './object-kind';
import type { StepWalker } from './step-walker';
import type { TileCoord } from './tile-coord';
import { TileType } from './tiles';
import type { Unit } from './unit';
import { isGroundLevel, WalkClass, type WalkClassOf, WalkMode } from './walk-rules';

export class Breach {
  /** Every tile but water (and outside the map) counts as ground: the way a raider would go if no building stood. */
  private readonly throughBuildings: WalkClassOf;

  /** Breaches in `world`, searched with `walker`. Create once per world. */
  public constructor(
    private readonly world: ArmyHost,
    private readonly walker: StepWalker,
  ) {
    this.throughBuildings = (tx, ty) => {
      const tile = world.map.tileAt(tx, ty);
      return tile === undefined || tile === TileType.Water ? WalkClass.Blocked : WalkClass.Ground;
    };
  }

  /**
   * The id of the first building on the way from `unit` to the building at `goal` if no building of another owner
   * stood (water, and `owner`'s own buildings that cannot be walked through, still stop it), not counting `goalId`
   * itself; null when it is cut off or no other building is in the way. Never one of `owner`'s buildings.
   */
  public find(unit: Unit, goal: TargetPlace, goalId: number, owner: Owner): number | null {
    const classes: WalkClassOf = (tx, ty) => {
      const c = this.throughBuildings(tx, ty);
      if (c === WalkClass.Blocked || this.world.objectAt(tx, ty)?.owner !== owner) return c;
      return isGroundLevel(this.world.walkClass(tx, ty)) ? c : WalkClass.Blocked;
    };
    const path = this.walker.findPath({ tx: unit.nextTx, ty: unit.nextTy }, footprintTiles(goal), classes, WalkMode.Ground);
    if (!path) return null;
    for (const { tx, ty } of path) {
      const object = this.world.objectAt(tx, ty);
      if (!object || object.owner === owner || !this.world.isAttackable(object.id)) continue;
      return object.id === goalId ? null : object.id;
    }
    return null;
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
