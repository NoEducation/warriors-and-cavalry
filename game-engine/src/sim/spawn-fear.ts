// Why new workers stay away from the Keep: for a while after any of them were killed (each death adds to the wait),
// and while an enemy soldier or raider stands near the Keep's door.
import type { Owner } from './owner';
import { POPULATION_CONFIG } from './population-config';
import type { TileCoord } from './tile-coord';
import type { UnitView } from './unit-view';

export class SpawnFear {
  private left = 0;

  /** The fear of the workers of player slot `owner`. */
  public constructor(private readonly owner: Owner) {}

  /** Ticks the workers still stay away because of their dead; 0 when they are not afraid of them. */
  public get ticksLeft(): number {
    return this.left;
  }

  /** `deaths` workers were killed: adds `fearTicksPerDeath` each, up to `maxFearTicks`. */
  public scare(deaths: number): void {
    if (deaths <= 0) return;
    this.left = Math.min(POPULATION_CONFIG.maxFearTicks, this.left + deaths * POPULATION_CONFIG.fearTicksPerDeath);
  }

  /** Advances one tick: the fear of the dead fades. */
  public tick(): void {
    if (this.left > 0) this.left--;
  }

  /**
   * Whether no new worker may step out at `spawn` now: the workers still fear their dead, or a living unit of another
   * owner stands within `fearRadius` tiles of it (`units` in any order).
   */
  public blocks(spawn: TileCoord, units: Iterable<UnitView>): boolean {
    if (this.left > 0) return true;
    const r = POPULATION_CONFIG.fearRadius;
    for (const u of units) {
      if (u.owner === this.owner || u.hitPoints <= 0) continue;
      if (Math.abs(u.tx - spawn.tx) <= r && Math.abs(u.ty - spawn.ty) <= r) return true;
    }
    return false;
  }
}
