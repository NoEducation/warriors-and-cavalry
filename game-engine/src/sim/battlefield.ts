// What units fight over: where a target stands, who is in reach or in sight, who may strike whom, and the strike.
import type { ArmyHost } from './army-host';
import { COMBAT_CONFIG } from './combat-config';
import { Footprint } from './footprint';
import { matchupDamage } from './matchups';
import type { Owner } from './owner';
import type { TileCoord } from './tile-coord';
import type { Unit } from './unit';
import { isWall } from './wall-kind';
import { isRanged, isSiege, UnitKind, UNIT_KINDS } from './unit-kind';
import { unitStats } from './unit-levels';
import type { StrikeAim, UnitTarget } from './unit-view';
import { standHeight } from './stand-height';
import { isTopLevel } from './walk-rules';
import { clearShot, kindBlocksShot } from './line-of-fire';

/** Where a living target stands: its tile, or a building's footprint. */
export interface TargetPlace {
  readonly tx: number;
  readonly ty: number;
  readonly width: number;
  readonly height: number;
  /** True for a unit or peasant on the top level (a wall top or a lookout). */
  readonly onTop: boolean;
  readonly building?: boolean;
}

/** `max(|dx|, |dy|)` from (tx, ty) to the nearest tile of `place`; 0 on it. */
export function distanceTo(tx: number, ty: number, place: TargetPlace): number {
  const dx = Math.max(place.tx - tx, 0, tx - (place.tx + place.width - 1));
  const dy = Math.max(place.ty - ty, 0, ty - (place.ty + place.height - 1));
  return Math.max(dx, dy);
}

/**
 * How far a unit of `kind` at `level` strikes at a target `drop` world units below it: its reach, and for a shooter more
 * the higher it stands (see `COMBAT_CONFIG.heightReachFactor`); standing level with it or below changes nothing.
 */
export function reachFor(kind: UnitKind, drop: number, level = 0): number {
  const { reach } = unitStats(kind, level);
  if (!isRanged(kind) || drop <= 0) return reach;
  const { heightReachFactor, heightReachMax } = COMBAT_CONFIG;
  return reach + Math.min(heightReachMax, Math.floor(heightReachFactor * Math.sqrt(drop)));
}

/** The most `kind` at `level` can reach from anywhere: its reach with the whole height bonus. Bounds searches for targets. */
export function maxReach(kind: UnitKind, level = 0): number {
  return unitStats(kind, level).reach + (isRanged(kind) ? COMBAT_CONFIG.heightReachMax : 0);
}

export interface FlyingRock {
  readonly aim: StrikeAim;
  readonly targetId: number;
  readonly owner: Owner;
  readonly launch: number;
  readonly unitId: number;
}

export class Battlefield {
  private readonly shots: FlyingRock[] = [];

  /** In launch order, for rendering and checksums. */
  public get rocks(): readonly FlyingRock[] {
    return this.shots;
  }

  /** Resolve even a destroyed catapult's shots, before new strikes this tick. */
  public landRocks(): void {
    while (this.shots.length && this.shots[0].launch + COMBAT_CONFIG.rockFlightTicks <= this.tick) {
      const { targetId, owner } = this.shots.shift()!;
      if (this.ownerOf(targetId) === owner) this.damageBuilding(targetId, UNIT_KINDS[UnitKind.Catapult].damage);
    }
  }

  /** Fights in `world` between the units `units` (ascending id order). Create once per world. */
  public constructor(
    private readonly world: ArmyHost,
    private readonly units: ReadonlyMap<number, Unit>,
    /** Takes hit points from a building; one at 0 falls (see `ArmyHost.damageBuilding`). */
    private readonly damageBuilding: (objectId: number, amount: number) => void,
  ) {}

  /** The tick being run. */
  public get tick(): number {
    return this.world.tickCount;
  }

  /** True when tile (tx, ty) is on the top level: a wall top or a lookout (tower, keep roof). */
  public isTop(tx: number, ty: number): boolean {
    return isTopLevel(this.world.walkClass(tx, ty));
  }

  /** Where `target` stands; null when it is gone or dead. */
  public place(target: UnitTarget): TargetPlace | null {
    if (target.type === 'building') {
      const object = this.world.objectById(target.id);
      if (!object || !this.world.isAttackable(target.id)) return null;
      const { width, height } = Footprint.of(object.kind, object.tx, object.ty);
      return { tx: object.tx, ty: object.ty, width, height, onTop: false, building: true };
    }
    const walker = target.type === 'unit' ? this.units.get(target.id) : this.world.peasantById(target.id);
    if (!walker || walker.hitPoints <= 0) return null;
    return { tx: walker.tx, ty: walker.ty, width: 1, height: 1, onTop: this.isTop(walker.tx, walker.ty) };
  }

  /** The owner of the object `id`; undefined when it is gone or has none. */
  public ownerOf(id: number): Owner | undefined {
    return this.world.objectById(id)?.owner;
  }

  /** True when `a` and `b` are the same owner or on one team; see `Teams.allied`. */
  public allied(a: Owner | undefined, b: Owner | undefined): boolean {
    return this.world.allied(a, b);
  }

  /** How far `unit` strikes at `place` standing on tile (tx, ty): more for a shooter the higher it is above it. */
  public reachAt(unit: Unit, tx: number, ty: number, place: TargetPlace): number {
    if (place.building && unit.kind !== UnitKind.Catapult) return 1;
    if (!isRanged(unit.kind)) return unit.stats.reach;
    const nx = Math.min(Math.max(tx, place.tx), place.tx + place.width - 1);
    const ny = Math.min(Math.max(ty, place.ty), place.ty + place.height - 1);
    return reachFor(unit.kind, standHeight(this.world, tx, ty) - standHeight(this.world, nx, ny), unit.level);
  }

  /** True when `unit` may strike something at `place`: melee soldiers only strike on their own level (wall top or ground). */
  public canStrike(unit: Unit, place: TargetPlace): boolean {
    if (isSiege(unit.kind)) return !!place.building;
    return (isRanged(unit.kind) && !place.building) || place.onTop === this.isTop(unit.tx, unit.ty);
  }

  /** True when `place` is within `unit`'s reach from where it stands, it may strike there and its shot is clear. */
  public inReach(unit: Unit, place: TargetPlace): boolean {
    return (
      this.canStrike(unit, place) &&
      distanceTo(unit.tx, unit.ty, place) <= this.reachAt(unit, unit.tx, unit.ty, place) &&
      this.hasClearShot(unit, unit.tx, unit.ty, place)
    );
  }

  /**
   * True when `unit` standing on tile (tx, ty) has a clear shot at `place`. Only a shooter on the ground shooting at a
   * target on the ground can be blocked: by a wall, gate, tower or building on a tile between them (never the target's
   * own). A shooter up on a wall or tower shoots over everything, and a target up on one stands above it all.
   */
  public hasClearShot(unit: Unit, tx: number, ty: number, place: TargetPlace): boolean {
    if (place.building || !isRanged(unit.kind) || place.onTop || this.isTop(tx, ty)) return true;
    const nx = Math.min(Math.max(tx, place.tx), place.tx + place.width - 1);
    const ny = Math.min(Math.max(ty, place.ty), place.ty + place.height - 1);
    return clearShot(tx, ty, nx, ny, (x, y) => {
      if (x >= place.tx && y >= place.ty && x < place.tx + place.width && y < place.ty + place.height) return false;
      const object = this.world.objectAt(x, y);
      return object !== undefined && kindBlocksShot(object.kind);
    });
  }

  /**
   * The nearest enemy `unit` may strike within `range` tiles (by default its sight; `'reach'` for only those in its
   * reach from where it stands): units of any other side, then (with `peasants`) workers of any other side; ties go
   * to units, then to the lowest id. Its ignored target is skipped. With `around` (and a range in tiles), only those
   * within that range of `around` too.
   */
  public nearestEnemy(unit: Unit, peasants: boolean, range: number | 'reach' = unit.stats.sight, around: TileCoord | null = null): UnitTarget | null {
    if (isSiege(unit.kind)) return null;
    const inReach = range === 'reach';
    let best: UnitTarget | null = null;
    let bestDistance = (inReach ? maxReach(unit.kind, unit.level) : range) + 1;
    for (const other of this.units.values()) {
      if (this.allied(other.owner, unit.owner) || !other.alive || other.id === unit.ignoreId) continue;
      if (around && !inReach && Math.max(Math.abs(other.tx - around.tx), Math.abs(other.ty - around.ty)) > range) continue;
      const d = this.closer(unit, other, bestDistance, inReach);
      if (d < bestDistance) [best, bestDistance] = [{ type: 'unit', id: other.id }, d];
    }
    if (!peasants) return best;
    for (const p of this.world.peasants()) {
      if (p.hitPoints <= 0 || this.allied(p.owner, unit.owner) || p.id === unit.ignoreId) continue;
      const d = this.closer(unit, p, bestDistance, inReach);
      if (d < bestDistance) [best, bestDistance] = [{ type: 'peasant', id: p.id }, d];
    }
    return best;
  }

  /** `unit` strikes `target` now: the damage lands, and a building at 0 falls. */
  public strike(unit: Unit, target: UnitTarget, place: TargetPlace): void {
    const { damage } = unit.stats;
    const aim: StrikeAim = {
      fromTx: unit.tx, fromTy: unit.ty, tx: place.tx, ty: place.ty, width: place.width, height: place.height,
      unitId: target.type === 'unit' ? target.id : null,
    };
    unit.strike(this.tick, isRanged(unit.kind) && target.type === 'building', aim);
    if (target.type === 'unit') {
      const other = this.units.get(target.id);
      if (!other) return;
      if (other.kind === UnitKind.BatteringRam && isRanged(unit.kind)) other.takeShot();
      else other.hitPoints -= matchupDamage(unit.kind, other.kind, damage);
      other.hitBy(unit.id, !this.units.get(other.attackerId)?.alive);
    } else if (target.type === 'peasant') {
      this.world.damagePeasant(target.id, damage);
    } else if (unit.kind === UnitKind.Catapult) {
      this.shots.push({ aim, targetId: target.id, owner: this.ownerOf(target.id)!, launch: this.tick, unitId: unit.id });
    } else {
      const resisted = !isSiege(unit.kind) && isWall(this.world.objectById(target.id)?.kind);
      const amount = resisted ? Math.max(1, Math.floor(damage / COMBAT_CONFIG.wallArmourDivisor)) : damage;
      this.damageBuilding(target.id, amount);
    }
  }

  /**
   * The distance from `unit` to `other` when `unit` may strike it (with `inReach`, only from where it stands) and it
   * is nearer than `limit`; else `limit`.
   */
  private closer(unit: Unit, other: TileCoord, limit: number, inReach: boolean): number {
    const d = Math.max(Math.abs(other.tx - unit.tx), Math.abs(other.ty - unit.ty));
    if (d >= limit) return limit;
    const place = { tx: other.tx, ty: other.ty, width: 1, height: 1, onTop: this.isTop(other.tx, other.ty) };
    if (!this.canStrike(unit, place)) return limit;
    if (!inReach) return d;
    return d > this.reachAt(unit, unit.tx, unit.ty, place) || !this.hasClearShot(unit, unit.tx, unit.ty, place) ? limit : d;
  }
}
