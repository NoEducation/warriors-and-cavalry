// An attack group under attack: some of it turns on the enemies who hit it or come for it, then goes on with the attack.
import type { TileCoord } from '../sim/tile-coord';
import { isRanged, isSiege } from '../sim/unit-kind';
import type { UnitView } from '../sim/unit-view';
import { isTopLevel } from '../sim/walk-rules';
import type { World } from '../sim/world';
import type { WorldCommand } from '../sim/world-command';
import { AI_CONFIG } from './ai-config';
import type { RealmSnapshot } from './realm-snapshot';

/** Tiles by which another foe must be nearer before a soldier leaves the one it fights. */
const KEEP_FOE_LEAD = 3;

/** One soldier who could fight one foe. */
interface Match {
  readonly soldier: UnitView;
  readonly foe: UnitView;
  /** Tiles between them, less `KEEP_FOE_LEAD` when it fights that foe already. */
  readonly distance: number;
}

/** Remembers one attack group's fights from one think to the next. Plain data. */
export class FightBack {
  /** The foe each fighting soldier was sent at, both by id. */
  private readonly fights = new Map<number, number>();
  /** Foes nobody found a way to, by id, with the tick until which they are left alone. */
  private readonly skipped = new Map<number, number>();

  /** The soldiers who fight now, as of the last `join`. */
  public get fighters(): ReadonlySet<number> {
    return new Set(this.fights.keys());
  }

  /** Forgets the fights. Call when the attack ends. */
  public reset(): void {
    this.fights.clear();
  }

  /**
   * `orders` (this think's commands for the attack `group`) with the soldiers who fight taken out, and the orders that
   * send them at their foes added. A foe is an enemy unit who hit one of the group lately or goes for one now; the
   * nearest soldiers within `AI_CONFIG.scoutRadius` take it on, at most `AI_CONFIG.fightersPerFoe` each. Call once per think.
   */
  public join(world: World, snapshot: RealmSnapshot, group: readonly UnitView[], orders: readonly WorldCommand[]): WorldCommand[] {
    this.noteUnreachable(snapshot, group);
    this.fights.clear();
    const taken = new Map<number, number[]>();
    const sent = new Map<number, number[]>();
    for (const { soldier, foe } of this.matches(world, group, this.foes(snapshot, group))) {
      const team = taken.get(foe.id) ?? [];
      if (this.fights.has(soldier.id) || team.length >= AI_CONFIG.fightersPerFoe) continue;
      taken.set(foe.id, [...team, soldier.id]);
      this.fights.set(soldier.id, foe.id);
      if (!goesFor(soldier, foe.id)) sent.set(foe.id, [...(sent.get(foe.id) ?? []), soldier.id]);
    }
    const out = orders.map((order) => this.without(order)).filter((order) => order !== null);
    for (const [targetUnitId, unitIds] of sent) out.push({ type: 'orderAttack', unitIds, targetUnitId });
    return out;
  }

  /** Leaves alone, for a while, every foe that a soldier sent at it has given up on though it lives. */
  private noteUnreachable(snapshot: RealmSnapshot, group: readonly UnitView[]): void {
    for (const [id, until] of this.skipped) if (snapshot.tick >= until) this.skipped.delete(id);
    const living = new Set(snapshot.enemyUnits.map((enemy) => enemy.id));
    for (const soldier of group) {
      const foe = this.fights.get(soldier.id);
      if (foe !== undefined && living.has(foe) && !goesFor(soldier, foe)) this.skipped.set(foe, snapshot.tick + AI_CONFIG.foeSkipTicks);
    }
  }

  /** The enemy units who hit one of `group` lately or go for one now, but for the skipped, ascending id. */
  private foes(snapshot: RealmSnapshot, group: readonly UnitView[]): UnitView[] {
    const members = new Set(group.map((s) => s.id));
    const attackers = new Set(group.map((s) => s.attackerId));
    return snapshot.enemyUnits.filter(({ id, target }) =>
      !this.skipped.has(id) && (attackers.has(id) || (target?.type === 'unit' && members.has(target.id))));
  }

  /** Every pair of a soldier and a foe near enough that it may strike, the nearest first, then by ascending ids. */
  private matches(world: World, group: readonly UnitView[], foes: readonly UnitView[]): Match[] {
    const out: Match[] = [];
    for (const foe of foes) {
      for (const soldier of group) {
        const gap = Math.max(Math.abs(foe.tx - soldier.tx), Math.abs(foe.ty - soldier.ty));
        if (gap > AI_CONFIG.scoutRadius || !mayStrike(world, soldier, foe)) continue;
        out.push({ soldier, foe, distance: goesFor(soldier, foe.id) ? gap - KEEP_FOE_LEAD : gap });
      }
    }
    return out.sort((a, b) => a.distance - b.distance || a.foe.id - b.foe.id || a.soldier.id - b.soldier.id);
  }

  /** `order` without the soldiers who fight; null when nobody is left in it. */
  private without(order: WorldCommand): WorldCommand | null {
    if (order.type !== 'orderAttack' && order.type !== 'orderMove') return order;
    const unitIds = order.unitIds.filter((id) => !this.fights.has(id));
    return unitIds.length === 0 ? null : { ...order, unitIds };
  }
}

/** True when `soldier` has the order to attack the unit `foeId`. */
function goesFor(soldier: UnitView, foeId: number): boolean {
  return soldier.order === 'attack' && soldier.target?.type === 'unit' && soldier.target.id === foeId;
}

/** True when `soldier` can hurt `foe` at all: siege engines never, and hand to hand only on one level (wall top or ground). */
function mayStrike(world: World, soldier: UnitView, foe: UnitView): boolean {
  if (isSiege(soldier.kind)) return false;
  const onTop = ({ tx, ty }: TileCoord): boolean => isTopLevel(world.walkClass(tx, ty));
  return isRanged(soldier.kind) || onTop(soldier) === onTop(foe);
}
