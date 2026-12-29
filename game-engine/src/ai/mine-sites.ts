// Offers sites for the buildings that need their own ground (Quarry, Iron mine), patch by patch as the scout ranks them.
import { OBJECT_KINDS, type ObjectKind } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';
import type { CastlePlan } from './castle-ground';
import { DepositScout } from './deposit-scout';
import type { RealmSnapshot } from './realm-snapshot';
import type { SiteBudget } from './site-budget';
import { touchesRing } from './site-checks';

/** Where the search for one kind stands: the patch, the next tile of it, and whether every patch was tried. */
interface Search {
  patch: number;
  tile: number;
  done: boolean;
}

/** The mine sites of one slot, resumable across thinks. */
export class MineSites {
  private readonly searches = new Map<ObjectKind, Search>();
  private readonly scout: DepositScout;

  /** The mine sites of slot `slot`. */
  public constructor(private readonly slot: number) {
    this.scout = new DepositScout(slot);
  }

  /**
   * The next site for `kind` off the planned `castle` on a patch workers can walk to, or null when `budget` has no
   * canPlace try left or every patch was tried (then `exhausted(kind)`). The site is consumed until `reset(kind)`.
   */
  public next(world: World, kind: ObjectKind, snapshot: RealmSnapshot, castle: CastlePlan | null, budget: SiteBudget): TileCoord | null {
    const deposits = this.scout.best(world, OBJECT_KINDS[kind].ground!, snapshot);
    const search = this.searchFor(kind);
    for (; search.patch < deposits.length; search.patch++, search.tile = 0) {
      const deposit = deposits[search.patch]!;
      while (search.tile < deposit.tiles.length) {
        if (!budget.canTry) return null;
        const site = deposit.tiles[search.tile++]!;
        if (touchesRing(castle, kind, site)) continue;
        budget.spendTry();
        if (!world.canPlace(kind, site.tx, site.ty, this.slot).ok) continue;
        if (this.scout.reachable(world, deposit, snapshot)) return site;
        break; // nobody can walk to this patch
      }
    }
    search.done = true;
    return null;
  }

  /** Whether every patch was tried for `kind` without finding a site. */
  public exhausted(kind: ObjectKind): boolean {
    return this.searchFor(kind).done;
  }

  /** True when no site for `kind` can ever exist (see `DepositScout.nowhere`). */
  public impossible(world: World, kind: ObjectKind): boolean {
    return this.scout.nowhere(world, OBJECT_KINDS[kind].ground!);
  }

  /** Forgets the search for `kind`: the next one starts at the best patch again. */
  public reset(kind: ObjectKind): void {
    this.searches.delete(kind);
  }

  private searchFor(kind: ObjectKind): Search {
    let search = this.searches.get(kind);
    if (search === undefined) this.searches.set(kind, (search = { patch: 0, tile: 0, done: false }));
    return search;
  }
}
