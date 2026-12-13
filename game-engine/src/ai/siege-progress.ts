// Whether an attack still hurts the enemy: the last tick an enemy building lost hit points or fell.
import type { World } from '../sim/world';
import type { RealmSnapshot } from './realm-snapshot';

/** Remembers the enemy buildings' hit points from one look to the next and when they last went down. */
export class SiegeProgress {
  /** Enemy building hit points by id at the last look, inserted in ascending id order. */
  private seen = new Map<number, number>();
  /** The tick of the last progress (or of the last `restart`). */
  private lastTick = 0;

  /** Starts counting afresh at `snapshot`'s tick, as if progress was made then. Call when an attack starts. */
  public restart(world: World, snapshot: RealmSnapshot): void {
    this.seen = this.read(world, snapshot);
    this.lastTick = snapshot.tick;
  }

  /**
   * Looks at the enemy buildings again and says whether no progress was made for `ticks` ticks: an enemy building seen
   * at the last look that has fewer hit points now, or no longer stands, is progress at this tick. While `staging`
   * (the group still gathers at its points) the count starts afresh instead. Call once per think while attacking.
   */
  public stalled(world: World, snapshot: RealmSnapshot, staging: boolean, ticks: number): boolean {
    if (staging) this.restart(world, snapshot);
    else this.look(world, snapshot);
    return snapshot.tick - this.lastTick >= ticks;
  }

  /** Notes progress at this tick when an enemy building seen at the last look lost hit points or fell. */
  private look(world: World, snapshot: RealmSnapshot): void {
    const now = this.read(world, snapshot);
    for (const [id, hitPoints] of this.seen) {
      const current = now.get(id);
      if (current === undefined || current < hitPoints) {
        this.lastTick = snapshot.tick;
        break;
      }
    }
    this.seen = now;
  }

  /** The standing enemy buildings' current hit points by id, ascending id. */
  private read(world: World, snapshot: RealmSnapshot): Map<number, number> {
    const out = new Map<number, number>();
    for (const building of snapshot.enemyBuildings) {
      const hitPoints = world.buildingHitPoints(building.id);
      if (hitPoints !== null) out.set(building.id, hitPoints.current);
    }
    return out;
  }
}
