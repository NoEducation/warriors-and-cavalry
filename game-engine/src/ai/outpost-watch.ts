// The outpost watch: the home guard stands by the quarries and iron mines outside the walls, and the soldiers waiting at
// home come to help when an enemy shows up there.
import type { TileCoord } from '../sim/tile-coord';
import type { UnitView } from '../sim/unit-view';
import { isGroundLevel } from '../sim/walk-rules';
import type { World } from '../sim/world';
import type { WorldCommand } from '../sim/world-command';
import type { LevelProfile } from './ai-config';
import type { CastlePlan } from './castle-ground';
import { castleRally } from './castle-rally';
import { type Outpost, guardPosts, outpostsOf, threatens } from './outposts';
import { nearPoint } from './rally-point';
import type { RealmSnapshot } from './realm-snapshot';
import { strengthOf } from './strength';
import { groupCentre } from './war-target';

/** Posts the guards and calls the helpers; its state is plain data. */
export class OutpostWatch {
  /** The guards' ids, each at the index of its post in `posts`; null for a post nobody holds. */
  private slots: (number | null)[] = [];
  private posts: readonly TileCoord[] = [];
  /** The mines `posts` were chosen for; other mines mean new posts. */
  private watched = '';
  private readonly guardIds = new Set<number>();
  private readonly helperIds = new Set<number>();

  /** The ids of the soldiers posted at outposts, never more than the profile's `homeGuard`: they are part of it. */
  public get guards(): ReadonlySet<number> {
    return this.guardIds;
  }

  /** The ids of the soldiers sent to help an outpost. */
  public get helpers(): ReadonlySet<number> {
    return this.helperIds;
  }

  /**
   * The watch's commands for this think. The soldiers beyond an attack's `profile.attackMinSoldiers` and the tower Archers
   * `posted`, at most `profile.homeGuard` (the lowest ids outside the attack `group`; the first already once the army
   * could spare it without Towers), are shared out among the outposts, and walk back to their posts whenever they are
   * idle elsewhere. An enemy near an outpost brings everyone but the `group`, tower
   * Archers included, all at once, unless `homeThreatened`; when together they are too weak, the guards fall back to
   * where the army gathers. They are called off when the enemy is gone. Call once per think, after the tower watch and
   * before the home defence and the war planner.
   */
  public commands(
    world: World,
    snapshot: RealmSnapshot,
    profile: LevelProfile,
    castle: CastlePlan | null,
    group: ReadonlySet<number>,
    posted: ReadonlySet<number>,
    homeThreatened: boolean,
  ): WorldCommand[] {
    const outposts = outpostsOf(snapshot, castle);
    const home = snapshot.soldiers.filter(({ id }) => !group.has(id));
    this.choosePosts(world, profile, outposts, castle);
    const army = snapshot.soldiers.length;
    const lookout = army >= profile.attackMinSoldiers + profile.homeGuard ? 1 : 0;
    const spare = Math.max(lookout, army - posted.size - profile.attackMinSoldiers);
    this.fillPosts(home.filter(({ id }) => !posted.has(id)), Math.min(spare, profile.homeGuard));
    const helping = home.filter(({ id, order }) => this.helperIds.has(id) && order === 'attack');
    this.helperIds.clear();
    const foes = homeThreatened ? [] : snapshot.enemyUnits.filter((unit) => outposts.some((outpost) => threatens(unit, outpost)));
    const rally = castleRally(world, snapshot, castle);
    if (foes.length === 0) return [...this.callOff(helping, rally), ...this.toPosts(home.filter(isFree))];
    if (strengthOf(home, foes) * 10 < strengthOf(foes, home) * profile.retreatBelowTenths) {
      return moveTo(rally, home.filter((s) => helping.includes(s) || (this.guardIds.has(s.id) && s.order === 'idle' && !atPoint(s, rally))));
    }
    for (const { id } of home) this.helperIds.add(id);
    const called = home.filter(({ order }) => order !== 'attack').map(({ id }) => id);
    return called.length === 0 ? [] : [{ type: 'orderAttack', unitIds: called, targetUnitId: nearest(foes, home).id }];
  }

  /** Chooses the posts anew when the mines changed or one was built over: `homeGuard` of them, dealt out in turns. */
  private choosePosts(world: World, profile: LevelProfile, outposts: readonly Outpost[], castle: CastlePlan | null): void {
    const mines = outposts.flatMap((outpost) => outpost.mines.map(({ id }) => id)).join();
    if (mines === this.watched && this.posts.every(({ tx, ty }) => isGroundLevel(world.walkClass(tx, ty)))) return;
    this.watched = mines;
    const count = profile.homeGuard;
    const share = Math.floor((count + outposts.length - 1) / Math.max(1, outposts.length));
    const each = outposts.map((outpost) => guardPosts(world, outpost, castle, share));
    const dealt: TileCoord[] = [];
    for (let turn = 0; turn < share; turn++) for (const posts of each) if (posts[turn]) dealt.push(posts[turn]!);
    this.posts = dealt.slice(0, count);
    const guards = this.slots.filter((id) => id !== null);
    this.slots = this.posts.map((_, index) => guards[index] ?? null);
  }

  /** Keeps the guards still among `free` on their posts and fills the first `wanted` posts from the others of `free`. */
  private fillPosts(free: readonly UnitView[], wanted: number): void {
    this.slots = this.slots.map((id) => (free.some((soldier) => soldier.id === id) ? id : null));
    const others = free.map(({ id }) => id).filter((id) => !this.slots.includes(id));
    this.slots = this.slots.map((id, index) => (index < wanted ? (id ?? others.shift() ?? null) : null));
    this.guardIds.clear();
    for (const id of this.slots) if (id !== null) this.guardIds.add(id);
  }

  /** Sends the `helping` whose enemy went away back to `rally`, the guards among them to their posts. */
  private callOff(helping: readonly UnitView[], rally: TileCoord | null): WorldCommand[] {
    return [...moveTo(rally, helping.filter(({ id }) => !this.guardIds.has(id))), ...this.toPosts(helping)];
  }

  /** One `orderMove` for each guard among `soldiers` that does not stand on its post. */
  private toPosts(soldiers: readonly UnitView[]): WorldCommand[] {
    const commands: WorldCommand[] = [];
    this.slots.forEach((id, index) => {
      const guard = soldiers.find((soldier) => soldier.id === id);
      const { tx, ty } = this.posts[index]!;
      if (guard !== undefined && (guard.tx !== tx || guard.ty !== ty)) commands.push({ type: 'orderMove', unitIds: [guard.id], tx, ty });
    });
    return commands;
  }
}

/** True for a soldier with no order and nobody to fight. */
function isFree({ order, target }: UnitView): boolean {
  return order === 'idle' && target === null;
}

/** True when `soldier` is where the army gathers at `rally`. */
function atPoint(soldier: UnitView, rally: TileCoord | null): boolean {
  return rally !== null && nearPoint(soldier.tx, soldier.ty, rally);
}

/** The order that walks `soldiers` to `point`; none without either. */
function moveTo(point: TileCoord | null, soldiers: readonly UnitView[]): WorldCommand[] {
  if (point === null || soldiers.length === 0) return [];
  return [{ type: 'orderMove', unitIds: soldiers.map(({ id }) => id), tx: point.tx, ty: point.ty }];
}

/** The one of `foes` nearest the middle of `group` (lowest id on a tie). */
function nearest(foes: readonly UnitView[], group: readonly UnitView[]): UnitView {
  const { tx, ty } = groupCentre(group);
  const gap = (foe: UnitView): number => (foe.tx - tx) ** 2 + (foe.ty - ty) ** 2;
  return foes.reduce((best, foe) => (gap(foe) < gap(best) ? foe : best));
}
