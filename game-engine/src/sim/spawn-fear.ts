import type { Allied, Owner } from './owner';
import { POPULATION_CONFIG } from './population-config';
import type { TileCoord } from './tile-coord';
import type { UnitView } from './unit-view';

export class SpawnFear {

  /** The fear of the workers of player slot `owner`, whose friends `allied` knows. */
  public constructor(
    private readonly owner: Owner,
    private readonly allied: Allied,
  ) {}

  /** Check the Keep door for enemies before dispatching a worker. */
  public blocks(spawn: TileCoord, units: Iterable<UnitView>): boolean {
    const r = POPULATION_CONFIG.fearRadius;
    for (const u of units) {
      if (this.allied(u.owner, this.owner) || u.hitPoints <= 0) continue;
      if (Math.abs(u.tx - spawn.tx) <= r && Math.abs(u.ty - spawn.ty) <= r) return true;
    }
    return false;
  }
}
