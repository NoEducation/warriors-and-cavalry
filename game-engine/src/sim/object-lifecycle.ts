// Adding and removing objects: the building rules and cost, then every part of the world that follows the objects,
// updated in one fixed order.
import type { Army } from './army';
import { enemyNearby } from './enemy-nearby';
import { autoFacing, type Facing, isTurnable } from './facing';
import { Footprint } from './footprint';
import type { GameMap } from './game-map';
import { blocksKeepDoor, keepDoorstep } from './keep-door';
import { moreStorage, storageOf } from './building-storage';
import { keepUpgradeCost } from './keep-config';
import { keepStage } from './keep-stage';
import type { Listeners } from './listeners';
import type { Owner } from './owner';
import type { MapObject } from './map-object';
import { OBJECT_KINDS, ObjectKind } from './object-kind';
import type { MatchRules } from './match-rules';
import type { ObjectIndex } from './object-index';
import { checkPlacement } from './placement-rules';
import type { Realms } from './realms';
import type { Structures } from './structures';
import type { Stumps } from './stumps';
import type { WallSite } from './wall-builder';
import type { WallKind } from './wall-kind';
import type { ObjectCommandResult, PlacementCheck, WorldChange } from './world-command';

/** The parts of a world that follow its objects, in the order they are told about a change. */
export interface ObjectFollowers {
  readonly index: ObjectIndex;
  readonly realms: Realms;
  readonly structures: Structures;
  readonly army: Army;
  readonly stumps: Stumps;
  readonly listeners: Listeners<WorldChange>;
  readonly match: MatchRules;
}

export class ObjectLifecycle implements WallSite {
  private nextId = 1;

  /** Adds and removes objects on `map`, keeping `parts` in step. Create once per world. */
  public constructor(
    private readonly map: GameMap,
    private readonly parts: ObjectFollowers,
  ) {}

  /** Whether `slot` may place a building of `kind` at (tx, ty); see `World.canPlace`. Does not look at resources. */
  public canPlace(kind: ObjectKind, tx: number, ty: number, slot: Owner): PlacementCheck {
    const { index, match, army } = this.parts;
    if (!OBJECT_KINDS[kind]?.buildable) return { ok: false, reason: 'NotBuildable' };
    const matchFailure = match.placeFailure(kind, slot);
    if (matchFailure) return { ok: false, reason: matchFailure };
    const realm = this.parts.realms.of(slot);
    if (realm && !realm.research.canBuild(kind)) return { ok: false, reason: 'NotResearched' };
    if (realm?.buildingsLeft(kind) === 0) return { ok: false, reason: 'BuildingLimit' };
    const isFree = (footprint: Footprint): boolean => index.isFree(footprint);
    const kindAt = (x: number, y: number): ObjectKind | undefined => index.objectAt(x, y)?.kind;
    const check = checkPlacement(this.map, kind, tx, ty, isFree, kindAt, (info, footprint) => match.areaFailure(info, footprint, slot));
    if (!check.ok) return check;
    if (this.shutsKeepDoor(kind, tx, ty)) return { ok: false, reason: 'BlocksKeepDoor' };
    // Last, so any other reason is told first. Not in the opening: an enemy on the start spot would keep the Keep from standing.
    if (match.openingOf(slot)?.phase === 'opening') return check;
    return enemyNearby(army.units(), Footprint.of(kind, tx, ty), slot, match.allied) ? { ok: false, reason: 'EnemyNearby' } : check;
  }

  /** True when a building of `kind` at (tx, ty) would shut a Keep's door, or is a Keep whose door would open onto no walkable tile. */
  private shutsKeepDoor(kind: ObjectKind, tx: number, ty: number): boolean {
    const { index } = this.parts;
    if (kind === ObjectKind.Keep && !keepDoorstep(tx, ty).some((tile) => index.isWalkable(tile.tx, tile.ty))) return true;
    return blocksKeepDoor(kind, Footprint.of(kind, tx, ty), (x, y) => index.objectAt(x, y));
  }

  /**
   * Checks the building rules as slot `owner`, pays the cost and adds the building for `owner`. Call for a
   * `placeBuilding` command.
   */
  public placeBuilding(kind: ObjectKind, tx: number, ty: number, facing: Facing | undefined, owner: Owner): ObjectCommandResult {
    const check = this.canPlace(kind, tx, ty, owner);
    if (!check.ok) return check;
    const realm = this.parts.realms.of(owner);
    if (!realm) return { ok: false, reason: 'UnknownCommand' };
    if (!realm.economy.spend(this.parts.match.costOf(kind, owner))) return { ok: false, reason: 'NotEnoughResources' };
    return { ok: true, object: this.add(kind, tx, ty, facing, owner) };
  }

  /**
   * Raises the Keep to its next stage in place, without restarting the opening, raids or housing: first the corner tower,
   * then, once researched, the gothic keep. The home area grows with it. Call for an `upgradeKeep` command.
   */
  public upgradeKeep(objectId: number, slot: Owner): ObjectCommandResult {
    const { index, realms, structures, listeners } = this.parts;
    const keep = index.objectById(objectId);
    if (!keep) return { ok: false, reason: 'UnknownObject' };
    if (keep.owner !== slot) return { ok: false, reason: 'NotYours' };
    const stage = keepStage(keep);
    const cost = keep.kind === ObjectKind.Keep ? keepUpgradeCost(stage) : null;
    if (!cost) return { ok: false, reason: 'CannotUpgradeKeep' };
    const realm = realms.of(slot);
    if (stage === 1 && !realm?.research.gothicKeep) return { ok: false, reason: 'NotResearched' };
    if (!realm || !realm.economy.spend(cost)) return { ok: false, reason: 'NotEnoughResources' };
    const object: MapObject = Object.freeze(stage === 0 ? { ...keep, upgraded: true } : { ...keep, gothic: true });
    index.replace(object);
    structures.improved(object);
    realm.economy.addCapacity(moreStorage(keep, object));
    (stage === 0 ? realm.upgradedKeeps : realm.gothicKeeps).add(objectId);
    this.fitArea(slot);
    listeners.notify({ type: 'upgraded', object });
    return { ok: true, object };
  }

  /** The object on tile (tx, ty), if any. */
  public objectAt(tx: number, ty: number): MapObject | undefined {
    return this.parts.index.objectAt(tx, ty);
  }

  /** Whether `slot` may now raise its standing `wall` to `kind`: that is researched, and no enemy is near. Does not look at resources. */
  public canRaiseWall(wall: MapObject, kind: WallKind, slot: Owner): PlacementCheck {
    if (!this.parts.realms.of(slot)?.research.canBuild(kind)) return { ok: false, reason: 'NotResearched' };
    const footprint = Footprint.of(wall.kind, wall.tx, wall.ty);
    return enemyNearby(this.parts.army.units(), footprint, slot, this.parts.match.allied) ? { ok: false, reason: 'EnemyNearby' } : { ok: true };
  }

  /**
   * Turns the standing `wall` into one of `kind`, whole and at its owner's researched level, keeping its id, so soldiers stay on it.
   * Skips the building rules and the cost: `WallBuilder` has seen to both.
   */
  public raiseWall(wall: MapObject, kind: WallKind): void {
    const { index, realms, structures, army, listeners } = this.parts;
    const { level: _, ...plain } = wall;
    const level = realms.ownerOf(wall)?.research.buildingLevel(kind) ?? 0;
    const object: MapObject = Object.freeze({ ...plain, kind, ...(level > 0 ? { level } : {}) });
    index.replace(object);
    structures.added(object);
    realms.removed(wall);
    realms.added(object);
    army.buildingImproved(object);
    listeners.notify({ type: 'upgraded', object });
  }

  /** Raises every standing building of `kinds` owned by `slot` to `level`; one captured at a higher level keeps it. Call when a technology is finished. */
  public improve(kinds: readonly ObjectKind[], level: number, slot: Owner): void {
    const { index, realms, structures, army, listeners } = this.parts;
    const standing = [...index.objects()].filter((object) => object.owner === slot && kinds.includes(object.kind) && (object.level ?? 0) < level);
    for (const old of standing) {
      const object: MapObject = Object.freeze({ ...old, level });
      index.replace(object);
      structures.improved(object);
      realms.of(slot)?.economy.addCapacity(moreStorage(old, object));
      realms.of(slot)?.production.improved(object);
      army.buildingImproved(object);
      listeners.notify({ type: 'upgraded', object });
    }
  }

  /**
   * Removes a building of `slot`, then refunds part of its cost into its owner's capacity that remains. A building of
   * another slot is `NotYours` and stays. Call for `demolish`.
   */
  public demolish(objectId: number, slot: Owner): ObjectCommandResult {
    const object = this.parts.index.objectById(objectId);
    if (!object) return { ok: false, reason: 'UnknownObject' };
    if (!OBJECT_KINDS[object.kind].buildable) return { ok: false, reason: 'NotDemolishable' };
    if (object.owner !== slot) return { ok: false, reason: 'NotYours' };
    const refused = this.parts.match.demolishFailure(object);
    if (refused) return refused;
    this.detach(object, this.parts.match.refunds(object));
    return { ok: true, object };
  }

  /**
   * Hands the building `object` to `owner`, keeping its id, place and hit points, and returns it as it now stands.
   * Fixed order: occupancy -> realms -> army -> match -> listeners (`captured`). Call from `World.tick` only.
   */
  public transfer(object: MapObject, owner: Owner): MapObject {
    const { index, realms, army, listeners, match } = this.parts;
    const next: MapObject = Object.freeze({ ...object, owner });
    index.replace(next);
    realms.removed(object);
    realms.added(next);
    army.buildingRemoved(object);
    army.buildingAdded(next);
    match.removed(object);
    match.added(next);
    listeners.notify({ type: 'captured', object: next });
    return next;
  }

  /** Every building of `slot` collapses, newest first, without a refund; its workers go with them. Call from `World.tick` only. */
  public raze(slot: Owner): void {
    const standing = [...this.parts.index.objects()].filter((object) => object.owner === slot);
    for (const object of standing.reverse()) this.remove(object);
  }

  /** Removes `object` without any rule or refund: a felled tree, a cleared stump, a wrecked building. Call from `World.tick` only. */
  public remove(object: MapObject): void {
    this.detach(object, false);
  }

  /** Adds an object without building rules or cost; see `World.spawn`. A buildable kind belongs to slot 0. Throws a RangeError where it cannot stand. */
  public spawn(kind: ObjectKind, tx: number, ty: number): MapObject {
    const footprint = Footprint.of(kind, tx, ty);
    if (!footprint.inBounds(this.map)) throw new RangeError(`footprint at (${tx}, ${ty}) out of bounds`);
    if (!this.parts.index.isFree(footprint)) throw new RangeError(`footprint at (${tx}, ${ty}) occupied`);
    return this.add(kind, tx, ty, undefined, 0);
  }

  /**
   * Adds the object, its storage capacity, production and housing (in its owner's realm), then tells the listeners. Checks no building rule
   * and pays nothing: the callers have done both, or (the map generator) skip them on purpose. A turnable kind faces
   * `facing`, or its automatic facing without one; other kinds carry no facing. A buildable kind carries `owner` (slot 0
   * without one); other kinds carry none.
   */
  public add(kind: ObjectKind, tx: number, ty: number, facing?: Facing, owner?: Owner): MapObject {
    const { index, realms, structures, army, stumps, listeners, match } = this.parts;
    const object: MapObject = Object.freeze(this.describe(kind, tx, ty, facing, owner));
    // Fixed order: occupancy -> the owner realm's capacity -> hit points -> production -> population (see
    // `Realms.added`) -> army -> match (which may end the opening and let the raids start) -> stumps -> listeners
    // (who see the end state).
    index.insert(object);
    realms.ownerOf(object)?.economy.addCapacity(storageOf(object));
    structures.added(object);
    realms.added(object);
    army.buildingAdded(object);
    if (match.added(object)) army.releaseRaids();
    stumps.added(object);
    listeners.notify({ type: 'added', object });
    return object;
  }

  /**
   * Fixed order: occupancy -> the owner realm's capacity (and, with `refund`, half the cost back) -> hit points ->
   * production -> population (see `Realms.removed`) -> army -> match -> stumps -> listeners (who see the end state).
   */
  private detach(object: MapObject, refund: boolean): void {
    const { index, realms, structures, army, stumps, listeners, match } = this.parts;
    const info = OBJECT_KINDS[object.kind];
    const economy = realms.ownerOf(object)?.economy;
    index.remove(object);
    economy?.removeCapacity(storageOf(object));
    if (refund) economy?.refund(info.cost);
    structures.removed(object);
    realms.removed(object);
    army.buildingRemoved(object);
    match.removed(object);
    if (object.kind === ObjectKind.Keep && object.owner !== undefined) this.fitArea(object.owner);
    stumps.removed(object);
    listeners.notify({ type: 'removed', object });
  }

  /** Brings the home area of `slot` in line with its best standing Keep. */
  private fitArea(slot: Owner): void {
    const { realms, match } = this.parts;
    match.growArea(slot, realms.of(slot)?.limits.areaGrowth ?? 0);
  }

  /** The plain data of a new object; `facing` only on turnable kinds, `owner` only on buildable ones, `level` only above 0. */
  private describe(kind: ObjectKind, tx: number, ty: number, facing: Facing | undefined, owner: Owner | undefined): MapObject {
    const id = this.nextId++;
    const level = this.parts.realms.of(owner ?? 0)?.research.buildingLevel(kind) ?? 0;
    const owned = OBJECT_KINDS[kind].buildable ? { owner: owner ?? 0, ...(level > 0 ? { level } : {}) } : {};
    if (!isTurnable(kind)) return { id, kind, tx, ty, ...owned };
    const kindAt = (x: number, y: number): ObjectKind | undefined => this.parts.index.objectAt(x, y)?.kind;
    return { id, kind, tx, ty, facing: facing ?? autoFacing(kind, tx, ty, kindAt), ...owned };
  }
}
