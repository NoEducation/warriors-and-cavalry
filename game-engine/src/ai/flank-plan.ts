// A two-sided attack: the gathered group splits, each half walks to its own point by the enemy Keep, both strike.
import type { TileCoord } from '../sim/tile-coord';
import type { UnitView } from '../sim/unit-view';
import type { World } from '../sim/world';
import type { WorldCommand } from '../sim/world-command';
import { AI_CONFIG } from './ai-config';
import { centreOf, nearPoint, walkableNear } from './rally-point';
import type { RealmSnapshot } from './realm-snapshot';
import { attackTarget, groupCentre, targetStands } from './war-target';

/** A gathered group split in two, ascending ids each. */
export interface FlankSplit {
  /** Stages at the front point, on the line between the Keeps. */
  readonly main: number[];
  /** Stages at the flank point, to the left of that line. */
  readonly flank: number[];
}

/** One attack's two halves: who is in each, when the attack started, what each struck at. Plain data. */
export class FlankPlan {
  /** Both halves (dead ones are skipped, not removed). */
  private readonly members = new Set<number>();
  private readonly mainIds = new Set<number>();
  private readonly flankIds = new Set<number>();
  /** Members already ordered to their point: each is sent once, so a point out of reach costs one search each. */
  private readonly sent = new Set<number>();
  /** True once both halves were sent at their targets. */
  private struck = false;
  /** The building the flank struck at; null before the strike or when it found none. */
  private flankTarget: number | null = null;
  /** The main half's target from the strike, until `takeMainTarget` hands it over. */
  private mainTarget: number | null = null;

  /** `startTick`: when the attack started (`flankWaitTicks` count from it); `raidsEconomy` goes to `attackTarget`. */
  public constructor(
    private readonly startTick: number,
    private readonly raidsEconomy: boolean,
  ) {}

  /** True until the halves have struck: they are walking to, or waiting at, their points. */
  public get staging(): boolean {
    return !this.struck;
  }

  /** Splits `gathered` by alternating ascending ids (the main half gets the lowest); call once as an attack starts. */
  public split(gathered: readonly UnitView[]): FlankSplit {
    const ids = gathered.map((s) => s.id).sort((a, b) => a - b);
    for (const [i, id] of ids.entries()) {
      (i % 2 === 0 ? this.mainIds : this.flankIds).add(id);
      this.members.add(id);
    }
    return { main: [...this.mainIds], flank: [...this.flankIds] };
  }

  /** The main half's point: walkable ground around `flankDistance` tiles from the enemy Keep toward the own Keep. */
  public frontPoint(world: World, snapshot: RealmSnapshot): TileCoord | null {
    return this.aimed(world, snapshot, false);
  }

  /**
   * The flank's point: walkable ground around `flankDistance` tiles from the enemy Keep's centre, square to the line
   * between the Keeps on its left as seen from the own Keep (ty grows southward: facing (dx, dy), left is (dy, −dx)).
   */
  public flankPoint(world: World, snapshot: RealmSnapshot): TileCoord | null {
    return this.aimed(world, snapshot, true);
  }

  /** The centres of the halves that still have living members (main first). */
  public centres(snapshot: RealmSnapshot): TileCoord[] {
    const halves = [this.living(snapshot, this.mainIds), this.living(snapshot, this.flankIds)];
    return halves.filter((half) => half.length > 0).map((half) => groupCentre(half));
  }

  /**
   * The members the planner must not re-send at its own target: all of them while staging; after the strike, the
   * flank members that are not idle and empty-handed and not sent at an enemy unit, while the building the flank struck at stands; else none.
   */
  public holding(world: World, snapshot: RealmSnapshot): ReadonlySet<number> {
    if (!this.struck) return this.members;
    if (this.flankTarget === null || !targetStands(world, snapshot, this.flankTarget)) return new Set<number>();
    const busy = this.living(snapshot, this.flankIds).filter((s) => !fightsUnit(s) && (s.order !== 'idle' || s.target !== null));
    return new Set(busy.map((s) => s.id));
  }

  /** Lets `ids`, who were sent to fight somebody, be sent to their point again when they are done. */
  public release(ids: ReadonlySet<number>): void {
    for (const id of ids) this.sent.delete(id);
  }

  /** The main half's target, once, on the think it struck; null otherwise. The planner adopts it as its own. */
  public takeMainTarget(): number | null {
    const target = this.mainTarget;
    this.mainTarget = null;
    return target;
  }

  /**
   * This think's commands at `tick`. Staging: members away from their point and not yet sent are moved there (once
   * each). Both halves strike together, each at `attackTarget` from its own centre, once every living member is
   * within `AI_CONFIG.rallyRadius` of its point or idle (it got there, or its way failed), or
   * `AI_CONFIG.flankWaitTicks` passed since the attack started, or a point is missing. None after the strike.
   */
  public commands(world: World, snapshot: RealmSnapshot, tick: number): WorldCommand[] {
    if (this.struck) return [];
    const main = this.living(snapshot, this.mainIds);
    const flank = this.living(snapshot, this.flankIds);
    const front = this.frontPoint(world, snapshot);
    const side = this.flankPoint(world, snapshot);
    if (front !== null && side !== null && tick - this.startTick < AI_CONFIG.flankWaitTicks) {
      const moves = [...this.send(main, front), ...this.send(flank, side)];
      if (moves.length > 0 || !settled(main, front) || !settled(flank, side)) return moves;
    }
    this.struck = true;
    const commands: WorldCommand[] = [];
    this.mainTarget = this.strike(world, snapshot, main, commands);
    this.flankTarget = this.strike(world, snapshot, flank, commands);
    return commands;
  }

  /** `ids`' living soldiers in `snapshot`, ascending id. */
  private living(snapshot: RealmSnapshot, ids: ReadonlySet<number>): UnitView[] {
    return snapshot.soldiers.filter((s) => ids.has(s.id));
  }

  /** A move of `half`'s members away from `point`, or after a fight, and not yet sent there (marked sent); empty when none. */
  private send(half: readonly UnitView[], point: TileCoord): WorldCommand[] {
    const walkers = half.filter((s) => (fightsUnit(s) || !nearPoint(s.tx, s.ty, point)) && !this.sent.has(s.id)).map((s) => s.id);
    for (const id of walkers) this.sent.add(id);
    return walkers.length === 0 ? [] : [{ type: 'orderMove', unitIds: walkers, tx: point.tx, ty: point.ty }];
  }

  /** Adds `half`'s attack (at `attackTarget` from its centre) to `out`; returns the target, null for none. */
  private strike(world: World, snapshot: RealmSnapshot, half: readonly UnitView[], out: WorldCommand[]): number | null {
    if (half.length === 0) return null;
    const target = attackTarget(world, snapshot, groupCentre(half), this.raidsEconomy);
    if (target !== null) out.push({ type: 'orderAttack', unitIds: half.map((s) => s.id), targetObjectId: target });
    return target;
  }

  /** Walkable ground near `flankDistance` tiles from the enemy Keep: to the left of the Keeps' line, or back on it. */
  private aimed(world: World, snapshot: RealmSnapshot, left: boolean): TileCoord | null {
    if (snapshot.keep === null || snapshot.enemyKeep === null) return null;
    const from = centreOf(snapshot.keep);
    const to = centreOf(snapshot.enemyKeep);
    const [dx, dy] = [to.tx - from.tx, to.ty - from.ty];
    const length = Math.sqrt(dx * dx + dy * dy);
    if (length === 0) return null;
    const reach = AI_CONFIG.flankDistance / length;
    const [ox, oy] = left ? [dy, -dx] : [-dx, -dy];
    return walkableNear(world, { tx: to.tx + Math.floor(ox * reach + 0.5), ty: to.ty + Math.floor(oy * reach + 0.5) });
  }
}

/** True when every one of `half` stands within `AI_CONFIG.rallyRadius` of `point` or is idle. */
function settled(half: readonly UnitView[], point: TileCoord): boolean {
  return half.every((s) => s.order === 'idle' || nearPoint(s.tx, s.ty, point));
}

/** True when `soldier` was sent at an enemy unit (see `FightBack`). */
function fightsUnit(soldier: UnitView): boolean {
  return soldier.order === 'attack' && soldier.target?.type === 'unit';
}
