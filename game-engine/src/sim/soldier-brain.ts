// One tick of a player soldier: walking to its move tile, attacking its named enemy unit or building (breaking through
// the walls in the way), or standing and fighting.
import type { Battlefield, TargetPlace } from './battlefield';
import type { Breach } from './breach';
import type { Unit } from './unit';
import { UnitKind, UNIT_KINDS } from './unit-kind';
import type { UnitWalks } from './unit-walks';

export class SoldierBrain {
  /** Soldiers fighting on `field`, walking with `walks`, breaking through with `breach`. Create once per world. */
  public constructor(
    private readonly field: Battlefield,
    private readonly walks: UnitWalks,
    private readonly breach: Breach,
  ) {}

  /** Advances the player soldier `unit` by one tick of its order. Call once per tick per living soldier, by id. */
  public tick(unit: Unit): void {
    if (unit.order === 'move') this.move(unit);
    else if (unit.order === 'attack') this.attack(unit);
    else this.stand(unit);
  }

  /**
   * Walks to the move tile, ignoring enemies; standing on it at the end of the walk, it becomes idle. A move tile it
   * cannot reach (now or after its way is built over) leaves it idle where it stands.
   */
  private move(unit: Unit): void {
    const there = unit.tx === unit.moveTx && unit.ty === unit.moveTy;
    if (unit.walkDone && there) return unit.setOrder('idle', null);
    if (this.walks.isStuck(unit) && !this.walks.plan(unit, [{ tx: unit.moveTx, ty: unit.moveTy }])) {
      this.walks.halt(unit);
      return unit.setOrder('idle', null);
    }
    this.walks.step(unit);
  }

  /** Goes for its named enemy wherever it is; when the enemy is dead or out of every way, it becomes idle. */
  private attack(unit: Unit): void {
    if (unit.target?.type === 'building') return this.attackBuilding(unit, unit.target.id);
    const target = unit.target;
    const place = target ? this.field.place(target) : null;
    if (target && place && this.walks.pursue(unit, target, place) === 'busy') return;
    this.walks.halt(unit);
    unit.setOrder('idle', null);
  }

  /**
   * Goes for its ordered building `goalId`: strikes an enemy unit or peasant in reach first; else goes for the building
   * it is breaking through on the way (until it falls or its side captures it), or the ordered building itself.
   * Walled off from it, it breaks through the nearest enemy building in the way (never its own). When the building
   * has fallen, or no way and no hole is left, it becomes idle.
   */
  private attackBuilding(unit: Unit, goalId: number): void {
    const goal = this.field.place({ type: 'building', id: goalId });
    if (!goal || this.field.ownerOf(goalId) === unit.owner) return this.giveUp(unit); // fallen, or captured by its side
    const enemy = this.field.nearestEnemy(unit, true, 'reach');
    const enemyPlace = enemy ? this.field.place(enemy) : null;
    if (enemy && enemyPlace && this.walks.pursue(unit, enemy, enemyPlace) === 'busy') return unit.forgetChase();
    const hole = unit.breachId;
    if (hole !== 0 && (!this.field.place({ type: 'building', id: hole }) || this.field.ownerOf(hole) === unit.owner)) unit.setBreach(0);
    if (unit.breachId !== 0 && this.pursueBuilding(unit, unit.breachId)) return;
    if (unit.breachId === 0 && this.pursueBuilding(unit, goalId)) return;
    const next = unit.breachId === 0 ? this.breach.find(unit, goal, goalId, unit.owner) : null;
    if (next !== null) {
      unit.setBreach(next);
      if (this.pursueBuilding(unit, next)) return;
    }
    this.giveUp(unit);
  }

  /** One tick of `unit` going for the standing building `id`; false when it has no way there. */
  private pursueBuilding(unit: Unit, id: number): boolean {
    const target = { type: 'building', id } as const;
    const place: TargetPlace | null = this.field.place(target);
    return place !== null && this.walks.pursue(unit, target, place) === 'busy';
  }

  /** Stops `unit` after its step and makes it idle. */
  private giveUp(unit: Unit): void {
    this.walks.halt(unit);
    unit.setOrder('idle', null);
  }

  /**
   * Fights what comes near: a Spearman goes for the nearest enemy unit in sight it may strike (only within reach for a
   * while after one was out of every way), an Archer only shoots the nearest in reach and never walks on its own (so
   * archers stay on the walls). With no enemy unit, either strikes an enemy peasant in reach but never walks after one.
   * With none it stands.
   */
  private stand(unit: Unit): void {
    const chases = unit.kind !== UnitKind.Archer && unit.ignoreTicks === 0;
    const sight = UNIT_KINDS[unit.kind].sight;
    const kept = unit.target ? this.field.place(unit.target) : null;
    const walksAfter = chases && unit.target?.type === 'unit';
    const keep =
      kept && unit.target && (walksAfter ? this.field.canStrike(unit, kept) && distanceOk(unit, kept, sight) : this.field.inReach(unit, kept));
    if (!keep || unit.target?.type === 'peasant') unit.setTarget(this.field.nearestEnemy(unit, false, chases ? sight : 'reach') ?? this.field.nearestEnemy(unit, true, 'reach'));
    const target = unit.target;
    const place = target ? this.field.place(target) : null;
    if (!target || !place) return this.walks.halt(unit);
    if (this.walks.pursue(unit, target, place) === 'noWay') {
      unit.ignoreTarget();
      this.walks.halt(unit);
    }
  }
}

/** True when `place` is within `range` of where `unit` stands. */
function distanceOk(unit: Unit, place: { tx: number; ty: number }, range: number): boolean {
  return Math.max(Math.abs(place.tx - unit.tx), Math.abs(place.ty - unit.ty)) <= range;
}
