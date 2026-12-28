// Finds tiles where the computer may place buildings: rings out from its Keep, resumable across thinks.
import { ObjectKind, OBJECT_KINDS } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';
import type { CastlePlan } from './castle-ground';
import type { RealmSnapshot } from './realm-snapshot';
import { HutTrees } from './hut-trees';
import { PlotOffers } from './plot-offers';
import { SiteBudget } from './site-budget';
import { touchesRing, worthTrying } from './site-checks';
import type { Plot } from './town-plan';
import { groundWithin, ringStart, ringTiles, searchCentre, searchRadius } from './site-rings';

/**
 * Where the search for one kind stands: the ring being walked, the step in it, whether all rings are done, and, for
 * Woodcutter huts, the placeable tile with the most nearby trees passed so far.
 */
interface Search {
  ring: number;
  step: number;
  done: boolean;
  sparse: TileCoord | null;
  sparseTrees: number;
}

/** Where the search for a kind starts and what ground it wants. */
export class SiteFinder {
  private readonly searches = new Map<ObjectKind, Search>();
  /** Per ground-needing kind, whether its search square holds none of its ground (see `impossible`). */
  private readonly noGround = new Map<ObjectKind, boolean>();
  private readonly budget = new SiteBudget();
  private readonly trees = new HutTrees();
  /** The planned castle of this think, whose tiles and their neighbours no site may cover. */
  private ring: CastlePlan | null = null;
  private readonly plots: PlotOffers;

  /** A finder for slot `slot`'s sites; `seed` (the map seed) picks where each ring's walk starts. */
  public constructor(private readonly slot: number, private readonly seed: number) {
    this.plots = new PlotOffers(slot);
  }

  /**
   * The next free plot for `kind` in the planned castle's town, each offered once a think; null while one is
   * worth waiting for (`PlotOffers`). Once the town has none (null then with `inTown`), a tile outside the castle where `kind` may be placed for the slot, searching on from where the last search for `kind` stopped; null
   * when this think's budgets (`AI_CONFIG.siteTriesPerThink` canPlace calls and `siteScansPerThink` examined tiles,
   * shared by all kinds) or the current `share` of them ran out, or every ring up to the search radius was tried
   * (then `exhausted(kind)` is true). No other site touching the planned castle (see `newThink`) is offered. A
   * Woodcutter hut search that met no tile with `hutMinTrees` trees ends on the placeable tile with the most trees it
   * passed, even zero if a forest stands farther away. The returned tile is consumed, so call
   * this only when about to place, and call `reset(kind)` after a placement.
   */
  public find(world: World, kind: ObjectKind, snapshot: RealmSnapshot, inTown = false): TileCoord | null {
    const area = world.homeAreas.find((a) => a.slot === this.slot);
    if (area === undefined) return null;
    const plot = this.ring === null ? null : this.plots.next(world, this.ring.town, kind);
    if (plot !== null) return plot === 'waiting' ? null : { tx: plot.ground.tx, ty: plot.ground.ty };
    if (inTown) return null;
    const search = this.searchFor(kind);
    const centre = searchCentre(area, snapshot);
    const maxRing = searchRadius(kind, area);
    while (!search.done) {
      const ring = ringTiles(centre, search.ring);
      const offset = ringStart(this.seed, this.slot, search.ring, ring.length);
      while (search.step < ring.length) {
        if (!this.budget.canScan) return null;
        const tile = ring[(search.step + offset) % ring.length]!;
        if (touchesRing(this.ring, kind, tile)) {
          this.spendScan(search);
          continue;
        }
        const trees = this.trees.count(world, kind, tile, centre, maxRing);
        if (!worthTrying(world, kind, tile, trees)) {
          this.spendScan(search);
          if (trees !== null && trees > search.sparseTrees) this.trySparse(world, kind, tile, trees, search);
          continue;
        }
        if (!this.budget.canTry) return null;
        this.budget.spendTry();
        this.spendScan(search);
        if (world.canPlace(kind, tile.tx, tile.ty, this.slot).ok) return tile;
      }
      search.ring++;
      search.step = 0;
      if (search.ring > maxRing) search.done = true;
    }
    const sparse = search.sparse;
    search.sparse = null;
    if (sparse && search.sparseTrees === 0 && !this.trees.anywhere(world)) return null;
    return sparse !== null && world.canPlace(kind, sparse.tx, sparse.ty, this.slot).ok ? sparse : null;
  }

  /** The planned castle of this think (see `newThink`), or null. */
  public get reserved(): CastlePlan | null {
    return this.ring;
  }

  /** The plots offered this think: one still free after the builder was asked was turned down, or is built on right away. */
  public get offeredPlots(): ReadonlySet<Plot> {
    return this.plots.offered;
  }

  /** Whether every ring up to the search radius of `kind` was tried without finding a site. */
  public exhausted(kind: ObjectKind): boolean {
    return this.searchFor(kind).done;
  }

  /**
   * True when `kind` needs a ground (quarry ground, iron ore) of which no tile lies anywhere its search would look:
   * ground never changes, so no search can ever succeed. One look over the whole search square, outside the think's
   * budgets, remembered for the world once the Keep stands (the search centre is then fixed).
   */
  public impossible(world: World, kind: ObjectKind, snapshot: RealmSnapshot): boolean {
    const ground = OBJECT_KINDS[kind].ground;
    if (ground === null) return false;
    const known = this.noGround.get(kind);
    if (known !== undefined) return known;
    const area = world.homeAreas.find((a) => a.slot === this.slot);
    if (area === undefined) return false;
    const none = !groundWithin(world, ground, searchCentre(area, snapshot), searchRadius(kind, area));
    if (snapshot.keep !== null) this.noGround.set(kind, none);
    return none;
  }

  /**
   * Starts a new think's budget (all of it for the next search) with `ring` the planned castle to keep clear (null:
   * none); call once at the start of every think.
   */
  public newThink(ring: CastlePlan | null = null): void {
    this.ring = ring;
    this.plots.newThink();
    this.budget.newThink();
    this.trees.newThink();
  }

  /**
   * Limits the searches until the next call to an even share of what is left of this think's budgets, split among
   * `requests` (this one and those after it); what a search leaves unspent goes to the later ones. Call before
   * searching for each request of a think.
   */
  public share(requests: number): void {
    this.budget.share(requests);
  }

  /** Forgets the search state for `kind` (after a placement, so the next search starts near the centre again). */
  public reset(kind: ObjectKind): void {
    this.searches.delete(kind);
  }

  /** The search state for `kind`, started at the centre when there is none. */
  private searchFor(kind: ObjectKind): Search {
    let search = this.searches.get(kind);
    if (search === undefined) {
      search = { ring: 0, step: 0, done: false, sparse: null, sparseTrees: -1 };
      this.searches.set(kind, search);
    }
    return search;
  }

  /** Counts one examined tile against this think's scans and the current share, and steps `search` past it. */
  private spendScan(search: Search): void {
    this.budget.spendScan();
    search.step++;
  }

  /** Notes `tile` (with `trees` trees, more than the best so far) as the sparse fallback when it may be placed. */
  private trySparse(world: World, kind: ObjectKind, tile: TileCoord, trees: number, search: Search): void {
    if (!this.budget.canTry) return;
    this.budget.spendTry();
    if (!world.canPlace(kind, tile.tx, tile.ty, this.slot).ok) return;
    search.sparse = tile;
    search.sparseTrees = trees;
  }
}
