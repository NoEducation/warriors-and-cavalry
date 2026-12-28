// The best town for a castle: the planner tried with the wanted buildings in different orders.
import type { ObjectKind } from '../sim/object-kind';
import type { TileCoord } from '../sim/tile-coord';
import type { World } from '../sim/world';
import type { OuterWard } from './outer-ward';
import type { RealmSnapshot } from './realm-snapshot';
import type { TownPlan } from './town-plan';
import { TownPlanner } from './town-planner';
import type { WallRing } from './wall-ring';

/**
 * The town inside `ring` and `ward` with a plot for all of `wanted`, else the one that builds on the most ground: which
 * buildings fit together depends on the one found first, so each kind of `wanted` gets a turn at leading. `trees` as in
 * `TownPlanner.plan`. Reads the world only.
 */
export function planTown(
  world: World,
  snapshot: RealmSnapshot,
  ring: WallRing,
  ward: OuterWard | null,
  wanted: readonly ObjectKind[],
  trees: readonly TileCoord[] = [],
): TownPlan {
  const tried = [...new Set(wanted)].map((first) => {
    const order = [...wanted.filter((kind) => kind === first), ...wanted.filter((kind) => kind !== first)];
    return (): TownPlan => new TownPlanner(world, snapshot, ring, ward).plan(order, trees);
  });
  let best = new TownPlanner(world, snapshot, ring, ward).plan(wanted, trees);
  for (const plan of tried.slice(1)) {
    if (wanted.every((kind) => count(best.plots.map((plot) => plot.kind), kind) >= count(wanted, kind))) break;
    const other = plan();
    if (ground(other) > ground(best)) best = other;
  }
  return best;
}

/** How often `kind` stands in `kinds`. */
function count(kinds: readonly ObjectKind[], kind: ObjectKind): number {
  return kinds.filter((other) => other === kind).length;
}

/** The tiles `town`'s plots cover. */
function ground(town: TownPlan): number {
  return town.plots.reduce((sum, plot) => sum + plot.ground.width * plot.ground.height, 0);
}
