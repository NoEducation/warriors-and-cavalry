// The town inside the computer's castle: a plot for every building it will want, and the streets between them.
import { Footprint } from '../sim/footprint';
import type { ObjectKind } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';

/** The ground set aside for one building of `kind`. */
export interface Plot {
  readonly kind: ObjectKind;
  readonly ground: Footprint;
}

/** The plots of a castle, planned together with its walls so that nothing ever has to give way to anything else. */
export class TownPlan {
  /** A town of `plots`, those to be built on first leading, with `streets` the tiles that stay open to walk on. */
  public constructor(public readonly plots: readonly Plot[], private readonly streets: readonly Footprint[] = []) {}

  /** True when tile (tx, ty) belongs to a plot or a street. */
  public takes(tx: number, ty: number): boolean {
    return this.covers(tx, ty) || this.streets.some((street) => street.covers(tx, ty));
  }

  /** True when a plot covers tile (tx, ty). */
  public covers(tx: number, ty: number): boolean {
    return this.plots.some(({ ground }) => ground.covers(tx, ty));
  }

  /** True when a plot for `kind` has its corner on `tile`. */
  public has(kind: ObjectKind, tile: TileCoord): boolean {
    return this.plots.some((plot) => plot.kind === kind && plot.ground.tx === tile.tx && plot.ground.ty === tile.ty);
  }

  /** The plots for `kind` nothing stands on, in the order they are to be built on. */
  public free(world: World, kind: ObjectKind): readonly Plot[] {
    return this.plots.filter((plot) => plot.kind === kind && this.empty(world, plot));
  }

  /** The first plot for one of `kinds` nothing stands on, or undefined. */
  public next(world: World, kinds: readonly ObjectKind[]): Plot | undefined {
    return this.plots.find((plot) => kinds.includes(plot.kind) && this.empty(world, plot));
  }

  /** True when no object stands on `plot`. */
  private empty(world: World, { ground }: Plot): boolean {
    for (const { tx, ty } of ground.tiles()) if (world.objectAt(tx, ty) !== undefined) return false;
    return true;
  }
}
