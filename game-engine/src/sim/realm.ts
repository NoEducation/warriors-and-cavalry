import type { ObjectKind } from './object-kind';
// One player slot's own part of the world: its stores, its production buildings and its workers.
import { type KeepLimits, keepLimits } from './keep-config';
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
  /** Those of the upgraded keeps that have been rebuilt in the gothic style. */
  public readonly gothicKeeps = new Set<number>();

  /** The technologies of this realm; they are researched while an upgraded keep stands. */
  public readonly research = new Research(() => this.upgradedKeeps.size > 0);

  /** The highest standing keep determines the realm's limits. */
  public get limits(): KeepLimits {
    return keepLimits(this.gothicKeeps.size > 0 ? 2 : this.upgradedKeeps.size > 0 ? 1 : 0);
  }

  public readonly counts = new Map<ObjectKind, number>();

  /** How many more buildings of `kind` the realm may place; null when there is no limit. */
  public buildingsLeft(kind: ObjectKind): number | null {
    const limit = this.limits.buildings[kind];
    return limit === undefined ? null : Math.max(0, limit - (this.counts.get(kind) ?? 0));
  }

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
