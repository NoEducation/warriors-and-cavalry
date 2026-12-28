// Offers the free plots of the castle's town to the builder, and remembers which were turned down how often.
import { ObjectKind } from '../sim/object-kind';
import type { World } from '../sim/world';
import { AI_CONFIG } from './ai-config';
import type { Plot, TownPlan } from './town-plan';

/** The plots of one slot's town as the site finder hands them out, each at most once a think. */
export class PlotOffers {
  /** The plots offered this think. */
  private readonly now = new Set<Plot>();
  /** Per plot, the tick it was first offered at; one still free after that was turned down since. */
  private readonly since = new Map<Plot, number>();

  /** The offers made to slot `slot`. */
  public constructor(private readonly slot: number) {}

  /** The plots offered this think: one still free after the builder was asked was turned down, or is built on right away. */
  public get offered(): ReadonlySet<Plot> {
    return this.now;
  }

  /** Starts a new think, in which every free plot may be offered again. */
  public newThink(): void {
    this.now.clear();
  }

  /**
   * The next plot of `town` for `kind`; `waiting` while an enemy stands by a free one, or while one was first turned
   * down less than `AI_CONFIG.plotWaitTicks` ago: whoever is on it soon moves on. Null when the town has none. The
   * plots of Woodcutter huts are for clearing trees only (`clearingSite`): their woods lie elsewhere.
   */
  public next(world: World, town: TownPlan, kind: ObjectKind): Plot | 'waiting' | null {
    if (kind === ObjectKind.WoodcutterHut) return null;
    let waiting = false;
    for (const plot of town.free(world, kind)) {
      if (this.now.has(plot)) {
        waiting ||= world.tickCount - this.since.get(plot)! < AI_CONFIG.plotWaitTicks;
        continue;
      }
      const check = world.canPlace(kind, plot.ground.tx, plot.ground.ty, this.slot);
      if (check.ok) {
        this.now.add(plot);
        if (!this.since.has(plot)) this.since.set(plot, world.tickCount);
        return plot;
      }
      waiting ||= check.reason === 'EnemyNearby';
    }
    return waiting ? 'waiting' : null;
  }
}
