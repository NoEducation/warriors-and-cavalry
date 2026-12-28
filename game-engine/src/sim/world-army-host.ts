// The world as its army sees it: the world's read-only questions plus the damage the army may deal.
import type { ArmyHost } from './army-host';
import { type ArmySkills, NO_SKILLS } from './army-skills';
import type { Economy } from './economy';
import type { HomeArea } from './home-area';
import type { MapObject } from './map-object';
import type { ObjectIndex } from './object-index';
import type { Owner } from './owner';
import type { UnitKind } from './unit-kind';
import type { PeasantView } from './peasant-view';
import type { Realms } from './realms';
import { blowTaken } from './structure-levels';
import type { Structures } from './structures';
import type { TileCoord } from './tile-coord';
import type { UnitView } from './unit-view';
import type { WalkClass } from './walk-rules';
import type { World } from './world';

/** The parts of a world the army's damage goes to. */
export interface ArmyTargets {
  readonly index: ObjectIndex;
  readonly structures: Structures;
  readonly realms: Realms;
  /** Removes a building without a refund (see `ObjectLifecycle.remove`). */
  readonly destroy: (object: MapObject) => void;
}

export class WorldArmyHost implements ArmyHost {
  /** The army's view of `world`, dealing damage to `targets`. Create once per world. */
  public constructor(private readonly world: World, private readonly targets: ArmyTargets) {}

  public get map(): World['map'] { return this.world.map; }
  public get tickCount(): number { return this.world.tickCount; }
  public get homeArea(): HomeArea | null {
    return this.world.homeAreas.find((area) => area.slot === this.world.homeSlot) ?? null;
  }

  /** Wall height for archers follows the remaining masonry. */
  public buildingHitPoints(id: number): ReturnType<World['buildingHitPoints']> {
    return this.world.buildingHitPoints(id);
  }

  /** See `Research.unitLevel`. */
  public unitLevel(owner: Owner, kind: UnitKind): number { return this.targets.realms.of(owner)?.research.unitLevel(kind) ?? 0; }
  /** See `Research.skills`. */
  public armySkills(owner: Owner): ArmySkills { return this.targets.realms.of(owner)?.research.skills ?? NO_SKILLS; }
  /** See `Research.canTrain`. */
  public canTrain(owner: Owner, kind: UnitKind): boolean { return this.targets.realms.of(owner)?.research.canTrain(kind) ?? false; }
  /** Shared limit for living and queued soldiers. */
  public soldierLimit(owner: Owner): number { return this.targets.realms.of(owner)?.limits.soldiers ?? 0; }
  /** Slot `owner`'s economy (from its realm); null for an owner that is not a playing slot. */
  public economyOf(owner: Owner): Economy | null { return this.targets.realms.of(owner)?.economy ?? null; }
  /** See `World.allied`. */
  public allied(a: Owner | undefined, b: Owner | undefined): boolean { return this.world.allied(a, b); }
  /** See `World.isWalkable`. */
  public isWalkable(tx: number, ty: number): boolean { return this.world.isWalkable(tx, ty); }
  /** Whether the ground would be passable without buildings. */
  public isPassable(tx: number, ty: number): boolean { return this.targets.index.isPassable(tx, ty); }
  /** See `World.walkClass`. */
  public walkClass(tx: number, ty: number): WalkClass { return this.world.walkClass(tx, ty); }
  /** See `World.accessTiles`. */
  public accessTiles(objectId: number): TileCoord[] { return this.world.accessTiles(objectId); }
  /** See `World.objectById`. */
  public objectById(id: number): MapObject | undefined { return this.world.objectById(id); }
  /** See `World.objectAt`. */
  public objectAt(tx: number, ty: number): MapObject | undefined { return this.world.objectAt(tx, ty); }
  /** See `World.objects`. */
  public objects(): Iterable<MapObject> { return this.world.objects(); }
  /** See `World.treeChopsTaken`. */
  public treeChopsTaken(objectId: number): number { return this.world.treeChopsTaken(objectId); }
  /** See `World.units`. */
  public units(): Iterable<UnitView> { return this.world.units(); }
  /** See `World.peasants`. */
  public peasants(): Iterable<PeasantView> { return this.targets.realms.peasants(); }
  /** The peasant `id`, or undefined. */
  public peasantById(id: number): PeasantView | undefined { return this.targets.realms.peasantById(id); }

  /** Takes `amount` hit points from peasant `id`. */
  public damagePeasant(id: number, amount: number): void {
    this.targets.realms.damagePeasant(id, amount);
  }

  /** A blow of `amount` on building `id` (see `Structures.damage` for `hardness`), which an improved one may partly shrug off; one that falls is removed without a refund. True when it fell. */
  public damageBuilding(id: number, amount: number, hardness: number): boolean {
    const object = this.world.objectById(id);
    if (!object || !this.targets.structures.damage(id, blowTaken(object.kind, object.level, amount), hardness)) return false;
    this.targets.destroy(object);
    return true;
  }

  /** True when `id` is a standing building that can be attacked. */
  public isAttackable(id: number): boolean {
    return this.targets.structures.has(id);
  }

  /** Removes the peasants killed this tick. */
  public removeDeadPeasants(): void {
    this.targets.realms.removeDeadPeasants();
  }
}
