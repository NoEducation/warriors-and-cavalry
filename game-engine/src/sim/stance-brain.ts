// One tick of a player soldier without an order: whom it fights and how far it goes for that, by its stance.
import { type Battlefield, distanceTo, type TargetPlace } from './battlefield';
import type { MapObject } from './map-object';
import { ObjectKind } from './object-kind';
import { isPlayerSlot } from './owner';
import { STANCE_CONFIG } from './stance';
import type { Unit } from './unit';
import { isRanged } from './unit-kind';
import type { UnitTarget } from './unit-view';
import type { UnitWalks } from './unit-walks';
import { isWall } from './wall-kind';

export class StanceBrain {
  /** Soldiers fighting on `field`, walking with `walks`, razing among the standing `buildings` (ascending ids). Create once per world. */
  public constructor(
    private readonly field: Battlefield,
    private readonly walks: UnitWalks,
    private readonly buildings: ReadonlyMap<number, MapObject>,
  ) {}

  /** Advances the idle player soldier `unit` by one tick of its stance. Call once per tick. */
  public tick(unit: Unit): void {
    const target = this.choose(unit);
    if (!target && unit.stance === 'raze' && this.raze(unit)) return;
    unit.setTarget(target);
    const place = target ? this.field.place(target) : null;
    if (!target || !place) return this.rest(unit);
    if (this.walks.pursue(unit, target, place) === 'noWay') {
      unit.ignoreTarget();
      this.walks.halt(unit);
    }
  }

  /**
   * Whom `unit` goes for now. A shooter takes whoever is in reach before anyone it would have to walk to; a melee
   * soldier keeps to its enemy. An enemy peasant is only struck in reach, never walked after.
   */
  private choose(unit: Unit): UnitTarget | null {
    const kept = unit.target?.type === 'unit' ? unit.target : null;
    const place = kept ? this.field.place(kept) : null;
    const roams = this.roams(unit);
    const answer = this.answer(unit);
    const walksOn = place !== null && ((roams && this.inRange(unit, place)) || kept?.id === answer?.id);
    if (kept && place && this.field.inReach(unit, place)) return kept;
    const ranged = isRanged(unit.kind);
    if (!ranged && kept && walksOn && kept.id !== answer?.id) return kept;
    const near = ranged || !roams ? this.field.nearestEnemy(unit, false, 'reach') : null;
    if (near) return near;
    if (kept && walksOn && ranged) return kept;
    const seen = roams ? this.field.nearestEnemy(unit, false, noticeRange(unit), guardedPost(unit)) : null;
    return seen ?? answer ?? this.field.nearestEnemy(unit, true, 'reach');
  }

  /** True when `unit` may walk after enemies it notices: shooters only when aggressive, and never down from a wall or tower. */
  private roams(unit: Unit): boolean {
    if (unit.stance === 'stand' || unit.gaveUpChase) return false;
    return !isRanged(unit.kind) || (unit.stance === 'aggressive' && !this.field.isTop(unit.tx, unit.ty));
  }

  /**
   * Who hit `unit` lately, when it answers by going for them: shooters on the ground, and every aggressive soldier.
   * Null for those up on a wall, tower or keep, for `stand`, and for an attacker it cannot strike.
   */
  private answer(unit: Unit): UnitTarget | null {
    if (unit.attackerId === 0 || unit.stance === 'stand' || unit.gaveUpChase) return null;
    if (!isRanged(unit.kind) && unit.stance !== 'aggressive') return null;
    if (this.field.isTop(unit.tx, unit.ty)) return null;
    const target = { type: 'unit', id: unit.attackerId } as const;
    const place = this.field.place(target);
    return place && this.field.canStrike(unit, place) ? target : null;
  }

  /** True when an enemy at `place` is one `unit` goes on walking after: near itself when aggressive, else near its post. */
  private inRange(unit: Unit, place: TargetPlace): boolean {
    const centre = guardedPost(unit) ?? unit;
    return this.field.canStrike(unit, place) && distanceTo(centre.tx, centre.ty, place) <= noticeRange(unit);
  }

  /** Sends `unit` against the nearest enemy building; false when it is not time to look or none is near. */
  private raze(unit: Unit): boolean {
    if ((this.field.tick + unit.id) % STANCE_CONFIG.razeSearchTicks !== 0) return false;
    let best: number | null = null;
    let bestDistance = STANCE_CONFIG.razeRange + 1;
    for (const { id, kind, owner } of this.buildings.values()) {
      if (!isPlayerSlot(owner) || this.field.allied(owner, unit.owner) || isWall(kind) || kind === ObjectKind.Stairs || unit.skipsBuilding(id)) continue;
      const place = this.field.place({ type: 'building', id });
      const d = place ? distanceTo(unit.tx, unit.ty, place) : bestDistance;
      if (d < bestDistance) [best, bestDistance] = [id, d];
    }
    if (best === null) return false;
    unit.setOrder('attack', { type: 'building', id: best });
    return true;
  }

  /** With nobody to fight: back to its post, or, for a soldier who keeps none, a halt where it is. */
  private rest(unit: Unit): void {
    const post = guardedPost(unit);
    if (post) {
      if (unit.walkDone && unit.tx === post.tx && unit.ty === post.ty) return;
      const end = unit.path.at(-1);
      const homeward = end !== undefined && end.tx === post.tx && end.ty === post.ty && !this.walks.isStuck(unit);
      if (homeward || this.walks.plan(unit, [post])) return this.walks.step(unit);
    }
    this.walks.halt(unit);
    unit.takePost();
  }
}

/** How far off `unit` notices enemies on its own. */
function noticeRange(unit: Unit): number {
  return unit.stats.sight + (unit.stance === 'aggressive' ? STANCE_CONFIG.aggressiveSightBonus : 0);
}

/** The tile `unit` guards and returns to; null for one that settles wherever it ends up. */
function guardedPost(unit: Unit): { readonly tx: number; readonly ty: number } | null {
  return unit.stance === 'aggressive' || unit.stance === 'stand' ? null : { tx: unit.moveTx, ty: unit.moveTy };
}
