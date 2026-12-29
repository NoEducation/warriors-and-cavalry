// Finds tiles where the computer may place buildings: rings out from its Keep, resumable across thinks.
import { ObjectKind, OBJECT_KINDS } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';
import type { CastlePlan } from './castle-ground';
import type { RealmSnapshot } from './realm-snapshot';
import { HutTrees } from './hut-trees';
import { MineSites } from './mine-sites';
import { PlotOffers } from './plot-offers';
import { SiteBudget } from './site-budget';
import { touchesRing, worthTrying } from './site-checks';
import type { Plot } from './town-plan';
import { ringStart, ringTiles, searchCentre, searchRadius } from './site-rings';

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

/** Offers one slot's building sites, kind by kind. */
export class SiteFinder {
  private readonly searches = new Map<ObjectKind, Search>();
  private readonly budget = new SiteBudget();
  private readonly trees = new HutTrees();
  /** The planned castle of this think, whose tiles and their neighbours no site may cover. */
  private ring: CastlePlan | null = null;
  private readonly plots: PlotOffers;
  /** The sites of the kinds that need their own ground, which are looked for on the whole island. */
  private readonly mines: MineSites;

  /** A finder for slot `slot`'s sites; `seed` (the map seed) picks where each ring's walk starts. */
  public constructor(private readonly slot: number, private readonly seed: number) {
    this.plots = new PlotOffers(slot);
    this.mines = new MineSites(slot);
  }

  /**
   * The next free plot for `kind` in the planned castle's town, each offered once a think; null while one is
   * worth waiting for (`PlotOffers`). Once the town has none (null then with `inTown`), a tile outside the castle where `kind` may be placed for the slot, searching on from where the last search for `kind` stopped; null
   * when this think's budgets (`AI_CONFIG.siteTriesPerThink` canPlace calls and `siteScansPerThink` examined tiles,
   * shared by all kinds) or the current `share` of them ran out, or every ring up to the search radius was tried
   * (then `exhausted(kind)` is true). No other site touching the planned castle (see `newThink`) is offered. A
   * Woodcutter hut search that met no tile with `hutMinTrees` trees ends on the placeable tile with the most trees it
   * passed, even zero if a forest stands farther away. A kind that needs its own ground is sited on the patches the
   * scout found instead (`MineSites`). The returned tile is consumed, so call
   * this only when about to place, and call `reset(kind)` after a placement.
   */
  public find(world: World, kind: ObjectKind, snapshot: RealmSnapshot, inTown = false): TileCoord | null {
    const area = world.homeAreas.find((a) => a.slot === this.slot);
    if (area === undefined) return null;
    const plot = this.ring === null ? null : this.plots.next(world, this.ring.town, kind);
    if (plot !== null) return plot === 'waiting' ? null : { tx: plot.ground.tx, ty: plot.ground.ty };
    if (inTown) return null;
    if (OBJECT_KINDS[kind].ground !== null) return this.mines.next(world, kind, snapshot, this.ring, this.budget);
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
        if (!worthTrying(trees)) {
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

  /** Whether every ring up to the search radius of `kind` (every patch of its ground) was tried without finding a site. */
  public exhausted(kind: ObjectKind): boolean {
    if (OBJECT_KINDS[kind].ground !== null) return this.mines.exhausted(kind);
    return this.searchFor(kind).done;
  }

  /**
   * True when `kind` needs a ground (quarry ground, iron ore) that lies nowhere on the island but in other players' home
   * areas, so no search can succeed while those keep their size.
   */
  public impossible(world: World, kind: ObjectKind): boolean {
    return OBJECT_KINDS[kind].ground !== null && this.mines.impossible(world, kind);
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
    this.mines.reset(kind);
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
