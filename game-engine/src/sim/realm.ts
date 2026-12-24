import type { ObjectKind } from './object-kind';
// One player slot's own part of the world: its stores, its production buildings and its workers.
import { KEEP_CONFIG, type KeepLimits } from './keep-config';
import type { Economy } from './economy';
import type { IdCounter } from './id-counter';
import { Population } from './population';
import type { PopulationHost } from './population-host';
import { Production } from './production';
import { Research } from './research';
import type { TreeClaims } from './tree-claims';

/** What every realm of a world shares: the world, the peasant ids and the tree claims. */
export interface RealmShared {
  readonly world: PopulationHost;
  readonly ids: IdCounter;
  readonly claims: TreeClaims;
}

export class Realm {
  public readonly upgradedKeeps = new Set<number>();

  /** The technologies of this realm; they are researched while an upgraded keep stands. */
  public readonly research = new Research(() => this.upgradedKeeps.size > 0);

  /** The highest standing keep determines the realm's limits. */
  public get limits(): KeepLimits {
    return this.upgradedKeeps.size ? KEEP_CONFIG.upgraded : KEEP_CONFIG.base;
  }

  public readonly counts = new Map<ObjectKind, number>();
  public readonly production: Production;
  public readonly population: Population;

  /** The realm of player slot `slot`, holding `economy`, in the world `shared` describes. Create through `Realms`. */
  public constructor(
    public readonly slot: number,
    public readonly economy: Economy,
    shared: RealmShared,
  ) {
    this.production = new Production(economy);
    this.population = new Population(shared.world, economy, slot, shared.ids, shared.claims, this.production);
  }
}
