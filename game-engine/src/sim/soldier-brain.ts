// One tick of a player soldier: walking to its move tile, attacking its named enemy unit or building (breaking through
// the walls in the way), or acting on its own by its stance.
import type { Battlefield, TargetPlace } from './battlefield';
import type { Breach } from './breach';
import type { StanceBrain } from './stance-brain';
import type { Unit } from './unit';
import type { UnitWalks } from './unit-walks';

export class SoldierBrain {
  /** Soldiers fighting on `field`, walking with `walks`, breaking through with `breach`, on their own acting by `stances`. Create once per world. */
  public constructor(
    private readonly field: Battlefield,
    private readonly walks: UnitWalks,
    private readonly breach: Breach,
    private readonly stances: StanceBrain,
  ) {}

  /** Advances the player soldier `unit` by one tick of its order. Call once per tick per living soldier, by id. */
  public tick(unit: Unit): void {
    if (unit.order === 'move') this.move(unit);
    else if (unit.order === 'attack') this.attack(unit);
    else this.stances.tick(unit);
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
   * Walled off from it, it breaks through the nearest enemy building in the way (never one of its own side). When the building
   * has fallen, or no way and no hole is left, it becomes idle.
   */
  private attackBuilding(unit: Unit, goalId: number): void {
    const goal = this.field.place({ type: 'building', id: goalId });
    if (!goal || this.field.allied(this.field.ownerOf(goalId), unit.owner)) return this.giveUp(unit); // fallen, or captured by its side
    const enemy = this.field.nearestEnemy(unit, true, 'reach');
    const enemyPlace = enemy ? this.field.place(enemy) : null;
    if (enemy && enemyPlace && this.walks.pursue(unit, enemy, enemyPlace) === 'busy') return unit.forgetChase();
    const hole = unit.breachId;
    if (hole !== 0 && (!this.field.place({ type: 'building', id: hole }) || this.field.allied(this.field.ownerOf(hole), unit.owner))) unit.setBreach(0);
    if (unit.breachId !== 0 && this.pursueBuilding(unit, unit.breachId)) return;
    if (unit.breachId === 0 && this.pursueBuilding(unit, goalId)) return;
    const next = unit.breachId === 0 ? this.breach.find(unit, goal, goalId, unit.owner) : null;
    if (next !== null) {
      unit.setBreach(next);
      if (this.pursueBuilding(unit, next)) return;
    }
    if (unit.stance === 'raze') unit.ignoreBuilding(goalId);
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
}
