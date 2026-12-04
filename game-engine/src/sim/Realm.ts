// One player slot's own part of the world: its stores, its production buildings and its workers.
import type { Economy } from './Economy';
import type { GameMap } from './GameMap';
import type { IdCounter } from './IdCounter';
import { Population } from './Population';
import type { PopulationHost } from './PopulationHost';
import { Production } from './Production';
import type { TreeClaims } from './TreeClaims';

/** What every realm of a world shares: the world, its map, the tree test, the peasant ids and the tree claims. */
export interface RealmShared {
  readonly world: PopulationHost;
  readonly map: GameMap;
  readonly isTreeAt: (tx: number, ty: number) => boolean;
  readonly ids: IdCounter;
  readonly claims: TreeClaims;
}

export class Realm {
  public readonly production: Production;
  public readonly population: Population;

  /** The realm of player slot `slot`, holding `economy`, in the world `shared` describes. Create through `Realms`. */
  public constructor(
    public readonly slot: number,
    public readonly economy: Economy,
    shared: RealmShared,
  ) {
    this.production = new Production(shared.map, economy, shared.isTreeAt);
    this.population = new Population(shared.world, economy, slot, shared.ids, shared.claims);
  }
}
