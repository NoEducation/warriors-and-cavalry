// Finds tiles where the computer may place buildings: rings out from its Keep, resumable across thinks.
import type { HomeArea } from '../sim/home-area';
import { ObjectKind, OBJECT_KINDS } from '../sim/object-kind';
import { hash2 } from '../sim/rng';
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';
import { AI_CONFIG } from './ai-config';
import type { RealmSnapshot } from './realm-snapshot';
import { TreeTally, treeReach } from './tree-tally';

/** Where the search for one kind stands: the ring being walked, the step in it, and whether all rings are done. */
interface Search {
  ring: number;
  step: number;
  done: boolean;
}

/** Where the search for a kind starts and what ground it wants. */
export class SiteFinder {
  private readonly searches = new Map<ObjectKind, Search>();
  private budget: number = AI_CONFIG.siteTriesPerThink;
  private scans: number = AI_CONFIG.siteScansPerThink;
  /** This think's tree count over the hut search area; made by the first hut search of the think. */
  private trees: TreeTally | null = null;

  public constructor(private readonly slot: number, private readonly seed: number) {}

  /**
   * A tile where `kind` may be placed for the slot, searching on from where the last search for `kind` stopped; null
   * when this think's budgets (`AI_CONFIG.siteTriesPerThink` canPlace calls and `siteScansPerThink` examined tiles,
   * both shared by all kinds) ran out or every ring up to the search radius was tried (then `exhausted(kind)` is
   * true). The returned tile is consumed: later searches for `kind` skip it until `reset(kind)`, so call this only
   * when about to place, and call `reset(kind)` after a placement.
   */
  public find(world: World, kind: ObjectKind, snapshot: RealmSnapshot): TileCoord | null {
    const area = world.homeAreas.find((a) => a.slot === this.slot);
    if (area === undefined) return null;
    const search = this.searchFor(kind);
    const centre = this.centreOf(area, snapshot);
    const maxRing = this.maxRing(kind, area);
    while (!search.done) {
      const ring = this.ringTiles(centre, search.ring);
      const offset = this.startOffset(search.ring, ring.length);
      while (search.step < ring.length) {
        if (this.scans <= 0) return null;
        const tile = ring[(search.step + offset) % ring.length]!;
        if (!this.worthTrying(world, kind, tile, centre, maxRing)) {
          this.scans--;
          search.step++;
          continue;
        }
        if (this.budget <= 0) return null;
        this.budget--;
        this.scans--;
        search.step++;
        if (world.canPlace(kind, tile.tx, tile.ty, this.slot).ok) return tile;
      }
      search.ring++;
      search.step = 0;
      if (search.ring > maxRing) search.done = true;
    }
    return null;
  }

  /** Whether every ring up to the search radius of `kind` was tried without finding a site. */
  public exhausted(kind: ObjectKind): boolean {
    return this.searchFor(kind).done;
  }

  /** Starts a new think's budget; call once at the start of every think. */
  public newThink(): void {
    this.budget = AI_CONFIG.siteTriesPerThink;
    this.scans = AI_CONFIG.siteScansPerThink;
    this.trees = null;
  }

  /** Forgets the search state for `kind` (after a placement, so the next search starts near the centre again). */
  public reset(kind: ObjectKind): void {
    this.searches.delete(kind);
  }

  private searchFor(kind: ObjectKind): Search {
    let search = this.searches.get(kind);
    if (search === undefined) {
      search = { ring: 0, step: 0, done: false };
      this.searches.set(kind, search);
    }
    return search;
  }

  /** The Keep's centre tile, or the home area's centre before the Keep stands. */
  private centreOf(area: HomeArea, snapshot: RealmSnapshot): TileCoord {
    const keep = snapshot.keep;
    if (keep === null) return { tx: area.cx, ty: area.cy };
    const size = OBJECT_KINDS[keep.kind];
    return { tx: keep.tx + Math.floor(size.width / 2), ty: keep.ty + Math.floor(size.height / 2) };
  }

  /** The last ring searched: the area radius for home kinds, farther for gatherers that need special ground. */
  private maxRing(kind: ObjectKind, area: HomeArea): number {
    const info = OBJECT_KINDS[kind];
    if (info.ground !== null) return area.radius * 2;
    if (kind === ObjectKind.WheatFarm || kind === ObjectKind.WoodcutterHut) return Math.floor((area.radius * 3) / 2);
    return area.radius;
  }

  /** The tiles of ring `r` around `centre`, row by row. */
  private ringTiles(centre: TileCoord, r: number): TileCoord[] {
    const tiles: TileCoord[] = [];
    for (let ty = centre.ty - r; ty <= centre.ty + r; ty++) {
      for (let tx = centre.tx - r; tx <= centre.tx + r; tx++) {
        if (Math.max(Math.abs(tx - centre.tx), Math.abs(ty - centre.ty)) === r) tiles.push({ tx, ty });
      }
    }
    return tiles;
  }

  /** Where in a ring of `count` tiles its walk starts: the seed picks one of four quadrants per ring. */
  private startOffset(ring: number, count: number): number {
    return Math.floor((Math.floor(hash2(this.seed, this.slot, ring) * 4) * count) / 4);
  }

  /** The cheap checks that skip a tile without spending budget: wrong ground, too few trees in a hut's reach. */
  private worthTrying(world: World, kind: ObjectKind, tile: TileCoord, centre: TileCoord, maxRing: number): boolean {
    const info = OBJECT_KINDS[kind];
    if (info.ground !== null) return world.map.tileAt(tile.tx, tile.ty) === info.ground;
    const radius = info.production?.treeRadius;
    if (radius == null) return true;
    const reach = treeReach(tile.tx, tile.ty, info.width, info.height, radius);
    return this.treeTally(world, centre, maxRing + Math.max(info.width, info.height) + radius).count(reach) >=
      AI_CONFIG.hutMinTrees;
  }

  /** This think's tree count over the tiles within `extent` of `centre`, made on first use. */
  private treeTally(world: World, centre: TileCoord, extent: number): TreeTally {
    this.trees ??= new TreeTally(world, {
      x0: centre.tx - extent,
      y0: centre.ty - extent,
      x1: centre.tx + extent,
      y1: centre.ty + extent,
    });
    return this.trees;
  }
}
