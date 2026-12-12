// A two-sided attack: half the gathered group walks to a point beside the enemy Keep, then strikes from there.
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
  /** Sent at the main target at once. */
  readonly main: number[];
  /** Walks to the flank point first. */
  readonly flank: number[];
}

/** No soldiers: what `holding` returns when the flank is free to be re-sent. */
const NONE: ReadonlySet<number> = new Set<number>();

/** One attack's flank: its members, when the attack started and, once it struck, its target. Plain data. */
export class FlankPlan {
  /** The flank's soldiers (dead ones are skipped, not removed). */
  private readonly members = new Set<number>();
  /** Members already ordered to the flank point: each is sent once, so a point out of reach costs one search each. */
  private readonly sent = new Set<number>();
  /** True once the flank was sent at its target. */
  private struck = false;
  /** The building the flank struck at; null before it struck or when it found none. */
  private targetId: number | null = null;

  /**
   * @param startTick the tick the attack started; `AI_CONFIG.flankWaitTicks` count from it.
   * @param raidsEconomy passed on to `attackTarget` when the flank strikes.
   */
  public constructor(
    private readonly startTick: number,
    private readonly raidsEconomy: boolean,
  ) {}

  /** True until the flank has been sent at its target. */
  public get waiting(): boolean {
    return !this.struck;
  }

  /**
   * Splits `gathered` by alternating ids in ascending order (the 1st, 3rd, … to the main group, so it gets the
   * lowest id) and remembers the flank's half. Call once, when the attack starts.
   */
  public split(gathered: readonly UnitView[]): FlankSplit {
    const ids = gathered.map((s) => s.id).sort((a, b) => a - b);
    const main = ids.filter((_, i) => i % 2 === 0);
    const flank = ids.filter((_, i) => i % 2 === 1);
    for (const id of flank) this.members.add(id);
    return { main, flank };
  }

  /**
   * The first walkable ground tile, ring by ring, around the point `AI_CONFIG.flankDistance` tiles from the enemy
   * Keep's centre, square to the line from the own Keep to the enemy Keep on its left-hand side as seen from the
   * own Keep (with ty growing southward: facing (dx, dy), left is (dy, −dx)). Null without both Keeps.
   */
  public flankPoint(world: World, snapshot: RealmSnapshot): TileCoord | null {
    if (snapshot.keep === null || snapshot.enemyKeep === null) return null;
    const from = centreOf(snapshot.keep);
    const to = centreOf(snapshot.enemyKeep);
    const dx = to.tx - from.tx;
    const dy = to.ty - from.ty;
    const length = Math.sqrt(dx * dx + dy * dy);
    if (length === 0) return null;
    const reach = AI_CONFIG.flankDistance / length;
    return walkableNear(world, { tx: to.tx + Math.floor(dy * reach + 0.5), ty: to.ty + Math.floor(-dx * reach + 0.5) });
  }

  /**
   * The flank members the planner must not re-send at its own target: all of them while the flank waits or while
   * the building it struck at still stands; none after.
   */
  public holding(world: World, snapshot: RealmSnapshot): ReadonlySet<number> {
    if (!this.struck) return this.members;
    return this.targetId !== null && targetStands(world, snapshot, this.targetId) ? this.members : NONE;
  }

  /**
   * The flank's commands for this think at `tick`. While waiting, members away from the flank point that were not
   * yet sent there are moved there (once each: one that finds no way stands where it stopped). Once every living member stands within `AI_CONFIG.rallyRadius` of it, or
   * `AI_CONFIG.flankWaitTicks` passed since the attack started (or there is no flank point), they are sent at
   * `attackTarget` taken from their centre, and the flank is done: none after that.
   */
  public commands(world: World, snapshot: RealmSnapshot, tick: number): WorldCommand[] {
    if (this.struck) return [];
    const living = snapshot.soldiers.filter((s) => this.members.has(s.id));
    const point = this.flankPoint(world, snapshot);
    const waited = tick - this.startTick >= AI_CONFIG.flankWaitTicks;
    if (point !== null && !waited && !living.every((s) => nearPoint(s.tx, s.ty, point))) {
      const walkers = living.filter((s) => !nearPoint(s.tx, s.ty, point) && !this.sent.has(s.id)).map((s) => s.id);
      for (const id of walkers) this.sent.add(id);
      return walkers.length === 0 ? [] : [{ type: 'orderMove', unitIds: walkers, tx: point.tx, ty: point.ty }];
    }
    this.struck = true;
    if (living.length === 0) return [];
    this.targetId = attackTarget(world, snapshot, groupCentre(living), this.raidsEconomy);
    if (this.targetId === null) return [];
    return [{ type: 'orderAttack', unitIds: living.map((s) => s.id), targetObjectId: this.targetId }];
  }
}
