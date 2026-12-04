// One tick of a raider: fight the nearest soldier or worker in sight, else march on the Keep (or the nearest
// building), breaking through the building in its way when walls cut it off.
import { type Battlefield, distanceTo, type TargetPlace } from './battlefield';
import type { Breach } from './breach';
import type { MapObject } from './map-object';
import { ObjectKind } from './object-kind';
import type { Unit } from './unit';
import { RAIDERS } from './owner';
import { UNIT_KINDS } from './unit-kind';
import type { UnitTarget } from './unit-view';
import type { UnitWalks } from './unit-walks';

/** What a raider brain reads of the army: the units, and the standing buildings raiders may attack. */
export interface RaidGround {
  readonly units: ReadonlyMap<number, Unit>;
  /** Attackable buildings in ascending id order. */
  readonly buildings: ReadonlyMap<number, MapObject>;
}

export class RaiderBrain {
  /** The last place and tick a building was found out of reach, so raiders standing together search for it once. */
  private readonly failed = { tick: -1, goalId: 0, tx: -1, ty: -1 };

  /** Raiders fighting on `field` over `ground`, walking with `walks` and breaking through with `breach`. */
  public constructor(
    private readonly field: Battlefield,
    private readonly walks: UnitWalks,
    private readonly breach: Breach,
    private readonly ground: RaidGround,
  ) {}

  /** Advances the raider `unit` by one tick. Call once per tick per living raider, in ascending id order. */
  public tick(unit: Unit): void {
    let target = this.choose(unit);
    unit.setTarget(target);
    let place = target ? this.field.place(target) : null;
    if (target && place && target.type !== 'building') {
      if (this.walks.pursue(unit, target, place) === 'busy') return;
      unit.ignoreTarget(); // out of every way: give up chasing for a while and march on this tick
      const march = this.marchTarget(unit);
      target = march ? { type: 'building', id: march.id } : null;
      unit.setTarget(target);
      place = target ? this.field.place(target) : null;
    }
    if (!target || !place) return this.walks.halt(unit);
    if (!this.failedHereThisTick(unit, target.id) && this.walks.pursue(unit, target, place) === 'busy') return;
    this.noteFailure(unit, target.id);
    const hole = this.holeFor(unit, target.id, place);
    const holePlace = hole === null ? null : this.field.place({ type: 'building', id: hole });
    if (hole !== null && holePlace) {
      unit.setTarget({ type: 'building', id: hole });
      if (this.walks.pursue(unit, unit.target!, holePlace) === 'busy') return;
    }
    unit.waitToRetry();
    this.walks.halt(unit);
  }

  /**
   * True when, this tick, a raider standing where `unit` stands has already found no way to building `goalId`, and
   * `unit` has no walk there yet: a wave on one tile searches once, not once per raider.
   */
  private failedHereThisTick(unit: Unit, goalId: number): boolean {
    const f = this.failed;
    const fresh = unit.chaseTx < 0 && unit.waitTicks === 0;
    return fresh && f.tick === this.field.tick && f.goalId === goalId && f.tx === unit.nextTx && f.ty === unit.nextTy;
  }

  /** Remembers that from where `unit` stands there is no way to building `goalId` this tick. */
  private noteFailure(unit: Unit, goalId: number): void {
    Object.assign(this.failed, { tick: this.field.tick, goalId, tx: unit.nextTx, ty: unit.nextTy });
  }

  /**
   * Its target this tick: the unit or worker it fights while it lives and stays in sight; else the nearest enemy in
   * sight (only within reach while it has given up chasing); else the building it already goes for; else the
   * building it marches on.
   */
  private choose(unit: Unit): UnitTarget | null {
    const reachOnly = unit.ignoreTicks > 0;
    const sight = UNIT_KINDS[unit.kind].sight;
    const current = unit.target;
    const place = current ? this.field.place(current) : null;
    const keeps = place && (reachOnly ? this.field.inReach(unit, place) : distanceTo(unit.tx, unit.ty, place) <= sight);
    if (current && place && current.type !== 'building' && keeps) return current;
    const enemy = this.field.nearestEnemy(unit, true, reachOnly ? 'reach' : sight);
    if (enemy) return enemy;
    if (current?.type === 'building' && place) return current;
    const march = this.marchTarget(unit);
    return march ? { type: 'building', id: march.id } : null;
  }

  /** The lowest-id Keep; with none, the nearest attackable building (ties to the lowest id); null with none. */
  private marchTarget(unit: Unit): MapObject | null {
    let nearest: MapObject | null = null;
    let best = Infinity;
    for (const building of this.ground.buildings.values()) {
      if (building.kind === ObjectKind.Keep) return building;
      const place = this.field.place({ type: 'building', id: building.id });
      const d = place ? distanceTo(unit.tx, unit.ty, place) : Infinity;
      if (d < best) [nearest, best] = [building, d];
    }
    return nearest;
  }

  /**
   * The building to break so `unit` gets through to building `goalId`: the hole another raider in sight is already
   * breaking (so a group hacks at one), else the first building on its own way there.
   */
  private holeFor(unit: Unit, goalId: number, goal: TargetPlace): number | null {
    const sight = UNIT_KINDS[unit.kind].sight;
    for (const other of this.ground.units.values()) {
      if (other === unit || other.owner !== RAIDERS || !other.alive || other.target?.type !== 'building') continue;
      if (other.target.id === goalId) continue;
      const near = Math.max(Math.abs(other.tx - unit.tx), Math.abs(other.ty - unit.ty)) <= sight;
      if (near && this.field.place(other.target)) return other.target.id;
    }
    return this.breach.find(unit, goal, goalId, RAIDERS);
  }
}
