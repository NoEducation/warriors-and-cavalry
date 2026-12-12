// The war planner: gathers soldiers at the rally point, sends them at the enemy and pulls them back when losing.
import { tileInArea } from '../sim/home-area';
import type { TileCoord } from '../sim/tile-coord';
import type { UnitView } from '../sim/unit-view';
import type { World } from '../sim/world';
import type { WorldCommand } from '../sim/world-command';
import { AI_CONFIG, type LevelProfile } from './ai-config';
import { rallyPoint } from './rally-point';
import type { RealmSnapshot } from './realm-snapshot';
import { strengthOf } from './strength';
import { attackTarget, groupCentre, targetStands } from './war-target';

/** Where the planner is in its round: gathering soldiers, or sending its group at a target. */
type WarPhase = 'gathering' | 'attacking';

/** Plans one slot's attacks; its state (phase, group, target, last attack tick) is plain data. */
export class WarPlanner {
  private phase: WarPhase = 'gathering';
  /** Soldiers of the attack group, ascending id. */
  private readonly members = new Set<number>();
  /** The enemy building the group goes for, or null. */
  private targetId: number | null = null;
  /** The tick the last attack started; null before the first (then `firstAttackTick` stands in). */
  private lastAttackTick: number | null = null;
  /** True when the last `livingGroup` call dropped a member. */
  private groupShrank = false;

  /** The ids of soldiers in the current attack group (empty between attacks). */
  public get group(): ReadonlySet<number> {
    return this.members;
  }

  /**
   * The war's commands for this think. Gathering: soldiers beyond `homeGuard` (the guard is the lowest ids) walk to
   * the rally point, and an attack starts when the gathered are many and strong enough, or the deadline passed.
   * Attacking: the group is sent at its target, re-targeted only when it fell or the group shrank; it pulls back when
   * losing and is called home when the Keep is hurt with an enemy at home. None once the slot is out or the match
   * ended. Call once per think, after the army advisor's commands.
   */
  public plan(world: World, snapshot: RealmSnapshot, profile: LevelProfile): readonly WorldCommand[] {
    const outcome = world.outcome;
    if (outcome.phase === 'ended' || outcome.out.includes(snapshot.slot)) return [];
    const group = this.livingGroup(snapshot);
    if (this.phase === 'attacking' && group.length === 0) this.endAttack();
    const rally = rallyPoint(world, snapshot);
    if (this.phase === 'attacking') return this.attack(world, snapshot, profile, group, rally);
    return rally === null ? [] : this.gather(world, snapshot, profile, rally);
  }

  /** Moves the free soldiers to `rally` and starts an attack when it is time. Holds still while an enemy is home. */
  private gather(world: World, snapshot: RealmSnapshot, profile: LevelProfile, rally: TileCoord): WorldCommand[] {
    if (this.intruder(world, snapshot) !== null) return [];
    const free = snapshot.soldiers.slice(Math.min(profile.homeGuard, snapshot.soldiers.length));
    const gathered = free.filter((s) => s.order === 'idle' && near(s.tx, s.ty, rally));
    const commands: WorldCommand[] = [];
    const walkers = free.filter((s) => needsRally(s, rally)).map((s) => s.id);
    if (walkers.length > 0) commands.push({ type: 'orderMove', unitIds: walkers, tx: rally.tx, ty: rally.ty });
    const since = snapshot.tick - (this.lastAttackTick ?? profile.firstAttackTick);
    const strong = strengthOf(gathered) * 10 >= strengthOf(snapshot.enemyUnits) * profile.attackMarginTenths;
    const ready = snapshot.tick >= profile.firstAttackTick && gathered.length >= profile.attackMinSoldiers && strong;
    const fewest = Math.max(1, Math.floor(profile.attackMinSoldiers / 2));
    const overdue = since >= profile.attackDeadlineTicks && gathered.length >= fewest;
    if (!ready && !overdue) return commands;
    const target = attackTarget(world, snapshot, groupCentre(gathered));
    if (target === null) return commands;
    this.phase = 'attacking';
    this.targetId = target;
    this.lastAttackTick = snapshot.tick;
    for (const soldier of gathered) this.members.add(soldier.id);
    return [{ type: 'orderAttack', unitIds: gathered.map((s) => s.id), targetObjectId: target }];
  }

  /** The attacking group's commands: called home, pulled back, or (re-)sent at its target. */
  private attack(
    world: World,
    snapshot: RealmSnapshot,
    profile: LevelProfile,
    group: readonly UnitView[],
    rally: TileCoord | null,
  ): WorldCommand[] {
    const unitIds = group.map((s) => s.id);
    const intruder = this.intruder(world, snapshot);
    const keep = snapshot.keep === null ? null : world.buildingHitPoints(snapshot.keep.id);
    if (intruder !== null && keep !== null && keep.current < keep.max) {
      this.endAttack();
      return [{ type: 'orderAttack', unitIds, targetUnitId: intruder.id }];
    }
    const centre = groupCentre(group);
    const scout = AI_CONFIG.scoutRadius * AI_CONFIG.scoutRadius;
    const close = snapshot.enemyUnits.filter((e) => (e.tx - centre.tx) ** 2 + (e.ty - centre.ty) ** 2 <= scout);
    const losing = strengthOf(group) * 10 < strengthOf(close) * profile.retreatBelowTenths;
    if (rally !== null && profile.retreatBelowTenths > 0 && losing) {
      this.endAttack();
      return [{ type: 'orderMove', unitIds, tx: rally.tx, ty: rally.ty }];
    }
    if (this.groupShrank || this.targetId === null || !targetStands(world, snapshot, this.targetId)) {
      this.targetId = attackTarget(world, snapshot, centre);
    }
    const target = this.targetId;
    if (target === null) {
      this.endAttack();
      return [];
    }
    const resend = group.filter((s) => s.order !== 'attack' || s.target?.type !== 'building' || s.target.id !== target);
    if (resend.length === 0) return [];
    return [{ type: 'orderAttack', unitIds: resend.map((s) => s.id), targetObjectId: target }];
  }

  /** The group's living soldiers, ascending id; drops the dead from the group and notes whether any were dropped. */
  private livingGroup(snapshot: RealmSnapshot): UnitView[] {
    const living = snapshot.soldiers.filter((s) => this.members.has(s.id));
    this.groupShrank = living.length < this.members.size;
    if (this.groupShrank) {
      this.members.clear();
      for (const soldier of living) this.members.add(soldier.id);
    }
    return living;
  }

  /** Back to gathering: the group is let go, the target forgotten; `lastAttackTick` stays. */
  private endAttack(): void {
    this.phase = 'gathering';
    this.members.clear();
    this.targetId = null;
  }

  /** The enemy unit inside the own home area nearest its centre (lowest id on a tie), or null. */
  private intruder(world: World, snapshot: RealmSnapshot): UnitView | null {
    const area = world.homeAreas.find((home) => home.slot === snapshot.slot);
    if (area === undefined) return null;
    let best: UnitView | null = null;
    let bestDistance = 0;
    for (const enemy of snapshot.enemyUnits) {
      if (!tileInArea(area, enemy.tx, enemy.ty)) continue;
      const distance = (enemy.tx - area.cx) ** 2 + (enemy.ty - area.cy) ** 2;
      if (best === null || distance < bestDistance) [best, bestDistance] = [enemy, distance];
    }
    return best;
  }
}

/** True when tile (tx, ty) is within `AI_CONFIG.rallyRadius` of `rally`. */
function near(tx: number, ty: number, rally: TileCoord): boolean {
  return Math.max(Math.abs(tx - rally.tx), Math.abs(ty - rally.ty)) <= AI_CONFIG.rallyRadius;
}

/**
 * True when `soldier` should be sent to `rally`: idle and not fighting away from it, or walking somewhere else.
 * Soldiers with an attack order (defending) are left to it.
 */
function needsRally(soldier: UnitView, rally: TileCoord): boolean {
  if (soldier.order === 'move') return !near(soldier.moveTx, soldier.moveTy, rally);
  return soldier.order === 'idle' && soldier.target === null && !near(soldier.tx, soldier.ty, rally);
}
