// Lays out the town inside a planned castle: finds a plot for every wanted building before the first one is placed.
import { Footprint } from '../sim/footprint';
import { OBJECT_KINDS, ObjectKind } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import { WalkClass } from '../sim/walk-rules';
import type { World } from '../sim/world';
import { AI_CONFIG } from './ai-config';
import { placeableInPeace } from './castle-pieces';
import type { TileBox } from './gate-corridor';
import type { OuterWard } from './outer-ward';
import { centreOf } from './rally-point';
import type { RealmSnapshot } from './realm-snapshot';
import { type Plot, TownPlan } from './town-plan';
import { townStreets } from './town-streets';
import { hutDistance } from './tree-gaps';
import type { WallRing } from './wall-ring';

const STEPS: readonly (readonly [number, number])[] = [[0, -1], [-1, 0], [1, 0], [0, 1]];

/** A place a plot may take: how many of the tiles round it are built on (`snug`) and how far it lies from the Keep. */
interface Candidate {
  readonly ground: Footprint;
  readonly snug: number;
  readonly far: number;
}

/** True for the buildings whose worker makes one thing out of another. */
function forges(kind: ObjectKind): boolean {
  return OBJECT_KINDS[kind].production?.input !== undefined;
}

/** Plans one town inside `ring`, and inside `ward` when there is one. Make one per plan. */
export class TownPlanner {
  private readonly box: TileBox;
  private readonly width: number;
  private readonly streets: readonly Footprint[];
  /** Per tile of the box, 1 where people may walk: open ground and Gates, without the plots found so far. */
  private readonly open: Uint8Array;
  /** The ground of the plots found so far. */
  private readonly built: Plot[] = [];

  /** A planner for the town of `snapshot`'s slot. */
  public constructor(
    private readonly world: World,
    private readonly snapshot: RealmSnapshot,
    ring: WallRing,
    ward: OuterWard | null,
  ) {
    this.box = ward?.box ?? ring;
    this.width = this.box.x1 - this.box.x0 + 1;
    this.streets = townStreets(snapshot.keep, ring, ward);
    this.open = new Uint8Array(this.width * (this.box.y1 - this.box.y0 + 1));
    for (let ty = this.box.y0; ty <= this.box.y1; ty++) {
      for (let tx = this.box.x0; tx <= this.box.x1; tx++) {
        const walled = (ring.holds(tx, ty) && !ring.passes(tx, ty)) || (ward !== null && ward.holds(tx, ty) && !ward.passes(tx, ty));
        const walkable = world.walkClass(tx, ty) === WalkClass.Ground || ring.passes(tx, ty) || ward?.passes(tx, ty);
        if (!walled && walkable) this.open[this.index(tx, ty)] = 1;
      }
    }
  }

  /**
   * Plots for as many of `wanted` as fit, found in that order (big buildings first pack best). Each lies against walls and
   * other plots where it can, off the streets, and never cuts open ground off from the rest, so every building keeps a way
   * to its door. Among the plots of a kind those nearest the Keep lead. Before all others, every one of `trees` (those on
   * the inner wall) gets a plot in reach for the Woodcutter hut that will fell it. Reads the world only.
   */
  public plan(wanted: readonly ObjectKind[], trees: readonly TileCoord[] = []): TownPlan {
    const plots: { plot: Plot; far: number }[] = this.hutPlots(trees);
    const full = new Set<ObjectKind>();
    for (const kind of wanted) {
      if (full.has(kind)) continue;
      const found = this.candidates(kind).find(({ ground }) => this.staysOpen(ground));
      if (found === undefined) {
        full.add(kind);
        continue;
      }
      const plot = { kind, ground: found.ground };
      this.build(plot);
      plots.push({ plot, far: found.far });
    }
    plots.sort((a, b) => a.far - b.far);
    return new TownPlan(plots.map(({ plot }) => plot), this.streets);
  }

  /** One plot for a Woodcutter hut by each of `trees` that no earlier one reaches; none for a tree without room by it. */
  private hutPlots(trees: readonly TileCoord[]): { plot: Plot; far: number }[] {
    const kind = ObjectKind.WoodcutterHut;
    const out: { plot: Plot; far: number }[] = [];
    const reaches = ({ tx, ty }: Footprint, tree: TileCoord): boolean => hutDistance(tx, ty, tree) <= AI_CONFIG.clearingHutReach;
    for (const tree of trees) {
      if (out.some(({ plot }) => reaches(plot.ground, tree))) continue;
      const found = this.candidates(kind).find(({ ground }) => reaches(ground, tree) && this.staysOpen(ground));
      if (found === undefined) continue;
      const plot = { kind, ground: found.ground };
      this.build(plot);
      out.push({ plot, far: found.far });
    }
    return out;
  }

  /** Marks the ground of `plot` as built on. */
  private build(plot: Plot): void {
    this.built.push(plot);
    for (const { tx, ty } of plot.ground.tiles()) this.open[this.index(tx, ty)] = 0;
  }

  /** Every place `kind` may take, the snuggest first, then the nearest to the Keep. */
  private candidates(kind: ObjectKind): Candidate[] {
    const out: Candidate[] = [];
    const keep = centreOf(this.snapshot.keep!);
    for (let ty = this.box.y0 + 1; ty < this.box.y1; ty++) {
      for (let tx = this.box.x0 + 1; tx < this.box.x1; tx++) {
        const ground = Footprint.of(kind, tx, ty);
        if (!this.fits(ground) || this.crowdsSmith(kind, ground) || !placeableInPeace(this.world, kind, tx, ty, this.snapshot.slot)) continue;
        const [dx, dy] = [2 * tx + ground.width - 2 * keep.tx, 2 * ty + ground.height - 2 * keep.ty];
        const snug = [...ground.edgeNeighbours()].filter((tile) => !this.isOpen(tile)).length;
        out.push({ ground, snug, far: dx * dx + dy * dy });
      }
    }
    return out.sort((a, b) => b.snug - a.snug || a.far - b.far);
  }

  /**
   * True when `kind` on `ground` would share an edge with another plot and either is a smithy: a smith stands beside the
   * forge while working, for hundreds of ticks at a time, and nothing can be built where somebody stands.
   */
  private crowdsSmith(kind: ObjectKind, ground: Footprint): boolean {
    return this.built.some((plot) => (forges(kind) || forges(plot.kind)) && [...ground.edgeNeighbours()].some(({ tx, ty }) => plot.ground.covers(tx, ty)));
  }

  /** True when every tile of `ground` is open and none is on a street. */
  private fits(ground: Footprint): boolean {
    for (const tile of ground.tiles()) {
      if (!this.isOpen(tile) || this.streets.some((street) => street.covers(tile.tx, tile.ty))) return false;
    }
    return true;
  }

  /** True when, with `ground` built on, its door, every other door and all other open ground can still be reached from the streets. */
  private staysOpen(ground: Footprint): boolean {
    const before = this.reached(null);
    const after = this.reached(ground);
    const taken = [...ground.tiles()].filter(({ tx, ty }) => before.has(this.index(tx, ty))).length;
    const hasDoor = (plot: Footprint): boolean =>
      [...plot.edgeNeighbours()].some((tile) => this.inside(tile) && after.has(this.index(tile.tx, tile.ty)));
    return hasDoor(ground) && this.built.every((plot) => hasDoor(plot.ground)) && after.size === before.size - taken;
  }

  /** The open tiles people reach from the Keep once `blocked` is built on. */
  private reached(blocked: Footprint | null): ReadonlySet<number> {
    const seen = new Set<number>();
    const queue: TileCoord[] = [];
    const visit = (tile: TileCoord): void => {
      if (!this.isOpen(tile) || blocked?.covers(tile.tx, tile.ty)) return;
      const index = this.index(tile.tx, tile.ty);
      if (seen.has(index)) return;
      seen.add(index);
      queue.push(tile);
    };
    const { tx, ty, kind } = this.snapshot.keep!;
    for (const tile of Footprint.of(kind, tx, ty).edgeNeighbours()) visit(tile);
    for (const at of queue) for (const [dx, dy] of STEPS) visit({ tx: at.tx + dx, ty: at.ty + dy });
    return seen;
  }

  /** True when `tile` is open ground or a Gate inside the box. */
  private isOpen(tile: TileCoord): boolean {
    return this.inside(tile) && this.open[this.index(tile.tx, tile.ty)] === 1;
  }

  /** True when `tile` lies in the box, walls included. */
  private inside({ tx, ty }: TileCoord): boolean {
    return tx >= this.box.x0 && tx <= this.box.x1 && ty >= this.box.y0 && ty <= this.box.y1;
  }

  /** The place of tile (tx, ty) in `open`. */
  private index(tx: number, ty: number): number {
    return (ty - this.box.y0) * this.width + tx - this.box.x0;
  }
}
