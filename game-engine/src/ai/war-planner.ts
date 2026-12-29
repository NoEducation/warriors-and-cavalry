// The war planner: gathers soldiers at the rally point, sends them at the enemy and pulls them back when losing.
import type { TileCoord } from '../sim/tile-coord';
import type { UnitView } from '../sim/unit-view';
import type { World } from '../sim/world';
import type { WorldCommand } from '../sim/world-command';
import { KEEP_CONFIG } from '../sim/keep-config';
import { ObjectKind } from '../sim/object-kind';
import type { CastlePlan } from './castle-ground';
import { castleRally } from './castle-rally';
import { AI_CONFIG, type LevelProfile } from './ai-config';
import { FightBack } from './fight-back';
import { FlankPlan } from './flank-plan';
import { type HomeAlarm, HomeWatch } from './home-watch';
import type { OutpostWatch } from './outpost-watch';
import { nearPoint, needsRally } from './rally-point';
import type { RealmSnapshot } from './realm-snapshot';
import { SiegeProgress } from './siege-progress';
import { outmatched, strengthOf } from './strength';
import { attackTarget, groupCentre, targetStands } from './war-target';

/** Where the planner is in its round: gathering soldiers, or sending its group at a target. */
type WarPhase = 'gathering' | 'attacking';

/** Plans one slot's attacks; its state (phase, group, target, last attack tick) is plain data. */
export class WarPlanner {
  private growth = 0;
  private lastSize = 0;

  /** Recruitment and Barracks goals for the next wave, bounded by the keep's army and building limits. */
  public armyProfile(base: LevelProfile, upgraded = false): LevelProfile {
    if (!this.growth) return base;
    const limits = upgraded ? KEEP_CONFIG.upgraded : KEEP_CONFIG.base;
    const wantedArmy = Math.min(base.wantedArmy + this.growth, limits.soldiers);
    const perQueue = AI_CONFIG.troopsPerQueue;
    const queues = Math.floor((wantedArmy + perQueue - 1) / perQueue);
    const barracks = Math.min(limits.buildings[ObjectKind.Barracks]!, Math.max(base.barracks, queues));
    return { ...base, wantedArmy, barracks };
  }

  private phase: WarPhase = 'gathering';
  /** Soldiers of the attack group, ascending id. */
  private readonly members = new Set<number>();
  /** The enemy building the group goes for, or null. */
  private targetId: number | null = null;
  /** The tick the last attack started; null before the first (then `firstAttackTick` stands in). */
  private lastAttackTick: number | null = null;
  /** True when the last `livingGroup` call dropped a member. */
  private groupShrank = false;
  /** Watches the home for intruders and the Keep's hit points. */
  private readonly watch = new HomeWatch();
  /** The current attack's flank (profiles with `flanks`); null without one. */
  private flank: FlankPlan | null = null;
  /** When the current attack last hurt an enemy building. */
  private readonly progress = new SiegeProgress();
  /** Who of the group fights the enemies attacking it. */
  private readonly fightBack = new FightBack();

  /**
   * The planner of one slot. Neither `posted` (the tower watch's live set) nor the live sets of `outposts` (`OutpostWatch`)
   * are counted among its free soldiers; the outposts' guards are part of the home guard.
   */
  public constructor(
    private readonly posted: ReadonlySet<number> = new Set(),
    private readonly outposts: Pick<OutpostWatch, 'guards' | 'helpers'> = { guards: new Set(), helpers: new Set() },
  ) {}

  /** The ids of soldiers in the current attack group (empty between attacks). */
  public get group(): ReadonlySet<number> {
    return this.members;
  }

  /**
   * The war's commands for this think. Gathering: soldiers beyond `homeGuard` (the guard is those at the outposts, then
   * the lowest ids; posted tower archers and helpers of an outpost left out) walk to the rally point (`castleRally`), and an attack starts when the gathered are many and strong
   * enough, or the deadline passed; with `flanks`, a group of `attackMinSoldiers` or more splits in two and stages
   * before striking (`FlankPlan`; enemies near either half count against the whole group). Attacking: the group (but
   * a staging group, or a flank busy with its own target) is sent at its target, re-targeted only when it fell or the
   * group shrank; it pulls back when losing or when no enemy building lost hit points for `attackDeadlineTicks` after
   * staging (the deadline clock restarts then), and is called home when an intruder hurts the Keep or nears it.
   * Soldiers of the group whom enemies attack fight those first (`FightBack`).
   * Gathering holds still while the home is threatened, and for an idle intruder at most `gatherPauseThinks` thinks.
   * None once the slot is out or the match ended. Call once per think, after the army advisor's commands.
   */
  public plan(world: World, snapshot: RealmSnapshot, profile: LevelProfile, castle: CastlePlan | null = null): readonly WorldCommand[] {
    const outcome = world.outcome;
    if (outcome.phase === 'ended' || outcome.out.includes(snapshot.slot)) return [];
    const alarm = this.watch.look(world, snapshot);
    const group = this.livingGroup(snapshot);
    if (this.phase === 'attacking' && group.length === 0) this.endAttack();
    const rally = castleRally(world, snapshot, castle);
    if (this.phase === 'attacking') return this.underAttack(world, snapshot, group, this.attack(world, snapshot, profile, group, rally, alarm));
    return rally === null || alarm.hold ? [] : this.gather(world, snapshot, profile, rally);
  }

  /** Moves the free soldiers (beyond the guard, none posted) to `rally` and starts an attack when it is time. */
  private gather(world: World, snapshot: RealmSnapshot, profile: LevelProfile, rally: TileCoord): WorldCommand[] {
    const { guards, helpers } = this.outposts;
    const own = snapshot.soldiers.filter((s) => !this.posted.has(s.id) && !guards.has(s.id));
    const atHome = guards.size + this.posted.size;
    const free = own.slice(Math.max(0, profile.homeGuard - atHome)).filter((s) => !helpers.has(s.id));
    const gathered = free.filter((s) => s.order === 'idle' && nearPoint(s.tx, s.ty, rally));
    const commands: WorldCommand[] = [];
    const walkers = free.filter((s) => needsRally(s, rally)).map((s) => s.id);
    if (walkers.length > 0) commands.push({ type: 'orderMove', unitIds: walkers, tx: rally.tx, ty: rally.ty });
    const since = snapshot.tick - (this.lastAttackTick ?? profile.firstAttackTick);
    const strong = strengthOf(gathered, snapshot.rivalUnits) * 10 >= strengthOf(snapshot.rivalUnits, gathered) * profile.attackMarginTenths;
    const capacity = this.armyProfile(profile, snapshot.keep?.upgraded).wantedArmy - Math.max(profile.homeGuard, atHome);
    const desired = Math.max(profile.attackMinSoldiers + this.growth, this.lastSize + AI_CONFIG.waveGrowth);
    const goal = Math.max(profile.attackMinSoldiers, Math.min(capacity, desired));
    const ready = snapshot.tick >= profile.firstAttackTick && gathered.length >= goal && strong;
    const fewest = Math.max(1, Math.floor(goal / 2));
    const overdue = since >= profile.attackDeadlineTicks && gathered.length >= fewest;
    if (!ready && !overdue) return commands;
    const target = attackTarget(world, snapshot, groupCentre(gathered), gathered.length < profile.attackMinSoldiers);
    if (target === null) return commands;
    this.lastSize = gathered.length;
    this.growth += AI_CONFIG.waveGrowth;
    this.phase = 'attacking';
    this.targetId = target;
    this.lastAttackTick = snapshot.tick;
    this.progress.restart(world, snapshot);
    for (const soldier of gathered) this.members.add(soldier.id);
    if (!profile.flanks || gathered.length < profile.attackMinSoldiers) {
      return [{ type: 'orderAttack', unitIds: gathered.map((s) => s.id), targetObjectId: target }];
    }
    this.flank = new FlankPlan(snapshot.tick, false);
    this.flank.split(gathered);
    return this.flank.commands(world, snapshot, snapshot.tick);
  }

  /** The attack's `orders`, but the soldiers who take on enemies attacking the group are sent at those; as given once the attack ended. */
  private underAttack(world: World, snapshot: RealmSnapshot, group: readonly UnitView[], orders: readonly WorldCommand[]): readonly WorldCommand[] {
    if (this.phase !== 'attacking') return orders;
    const joined = this.fightBack.join(world, snapshot, group, orders);
    this.flank?.release(this.fightBack.fighters);
    return joined;
  }

  /** The attacking group's commands: called home, pulled back, or (re-)sent at its target. */
  private attack(
    world: World,
    snapshot: RealmSnapshot,
    profile: LevelProfile,
    group: readonly UnitView[],
    rally: TileCoord | null,
    alarm: HomeAlarm,
  ): WorldCommand[] {
    const unitIds = group.map((s) => s.id);
    if (alarm.threat && alarm.intruder !== null) {
      this.endAttack();
      return [{ type: 'orderAttack', unitIds, targetUnitId: alarm.intruder.id }];
    }
    const raid = group.length < profile.attackMinSoldiers;
    if (raid) this.flank = null;
    const flankCommands = this.flank?.commands(world, snapshot, snapshot.tick) ?? [];
    this.targetId = this.flank?.takeMainTarget() ?? this.targetId;
    const held = this.flank?.holding(world, snapshot);
    const main = held === undefined ? group : group.filter((s) => !held.has(s.id));
    const centre = groupCentre(main.length > 0 ? main : group);
    const centres = this.flank?.staging === true ? this.flank.centres(snapshot) : [centre];
    const losing = outmatched(group, snapshot.enemyUnits, centres, profile.retreatBelowTenths);
    const stalled = this.progress.stalled(world, snapshot, this.flank?.staging === true, profile.attackDeadlineTicks);
    if (rally !== null && ((profile.retreatBelowTenths > 0 && losing) || stalled)) {
      this.endAttack();
      this.lastAttackTick = snapshot.tick; // the deadline counts from the regroup, so a half group is not sent back
      return [{ type: 'orderMove', unitIds, tx: rally.tx, ty: rally.ty }];
    }
    if (this.groupShrank || this.targetId === null || !targetStands(world, snapshot, this.targetId)) {
      this.targetId = attackTarget(world, snapshot, centre, raid);
    }
    const target = this.targetId;
    if (target === null) return this.endAttack();
    if (flankCommands.length > 0) return flankCommands; // the strike orders both halves already
    const resend = main.filter((s) => s.order !== 'attack' || s.target?.type !== 'building' || s.target.id !== target);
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

  /** Back to gathering: the group is let go, the target and flank forgotten; `lastAttackTick` stays. No commands. */
  private endAttack(): WorldCommand[] {
    this.phase = 'gathering';
    this.members.clear();
    this.targetId = null;
    this.flank = null;
    this.fightBack.reset();
    return [];
  }
}
